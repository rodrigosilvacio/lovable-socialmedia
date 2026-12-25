-- Allowed values ------------------------------------------------------------
ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type in (
  'comment', 'mention', 'match', 'follow',
  'job_under_review', 'job_restored', 'job_removed', 'comment_removed', 'warning', 'suspended',
  'reinstated', 'warning_cleared', 'match_status', 'job_auto_closed'
));
ALTER TABLE public.moderation_actions DROP CONSTRAINT moderation_actions_target_type_check;
ALTER TABLE public.moderation_actions ADD CONSTRAINT moderation_actions_target_type_check CHECK (target_type in ('job', 'comment', 'account'));

-- Blocks ---------------------------------------------------------------------
CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_idx ON public.user_blocks (blocked_id);
GRANT SELECT, DELETE ON public.user_blocks TO authenticated;
GRANT INSERT (blocked_id) ON public.user_blocks TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "See own blocks" ON public.user_blocks FOR SELECT TO authenticated USING (blocker_id = (select auth.uid()));
CREATE POLICY "Block as yourself" ON public.user_blocks FOR INSERT TO authenticated WITH CHECK (blocker_id = (select auth.uid()));
CREATE POLICY "Unblock as yourself" ON public.user_blocks FOR DELETE TO authenticated USING (blocker_id = (select auth.uid()));

-- True when the caller and the other person have a block in either direction.
CREATE FUNCTION public.blocked_with(_other uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = auth.uid() and blocked_id = _other) or (blocker_id = _other and blocked_id = auth.uid())
  )
$$;
REVOKE EXECUTE ON FUNCTION public.blocked_with(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.blocked_with(uuid) TO authenticated, service_role;

CREATE FUNCTION public.apply_block() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.follows
  WHERE (follower_id = NEW.blocker_id AND followed_id = NEW.blocked_id)
     OR (follower_id = NEW.blocked_id AND followed_id = NEW.blocker_id);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.apply_block() FROM public, anon, authenticated;
CREATE TRIGGER user_blocks_apply AFTER INSERT ON public.user_blocks FOR EACH ROW EXECUTE FUNCTION public.apply_block();

CREATE POLICY "Hide jobs across blocks" ON public.jobs AS RESTRICTIVE FOR SELECT TO authenticated
USING (author_id = (select auth.uid()) OR NOT public.blocked_with(author_id) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Hide comments across blocks" ON public.job_comments AS RESTRICTIVE FOR SELECT TO authenticated
USING (author_id = (select auth.uid()) OR NOT public.blocked_with(author_id) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Hide matches across blocks" ON public.job_matches AS RESTRICTIVE FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR NOT public.blocked_with(user_id));
CREATE POLICY "No follow across blocks" ON public.follows AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (NOT public.blocked_with(followed_id));

CREATE OR REPLACE FUNCTION public.start_match_conversation(_job_id uuid, _candidate_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _author uuid; _title text; _id uuid;
BEGIN
 IF auth.uid() IS NULL OR public.is_suspended(auth.uid()) THEN RAISE EXCEPTION 'Não autorizado'; END IF;
 SELECT author_id, title INTO _author, _title FROM public.jobs WHERE id=_job_id AND moderation_status='visible';
 IF _author IS DISTINCT FROM auth.uid() OR _candidate_id=auth.uid() OR public.is_suspended(_candidate_id) OR public.blocked_with(_candidate_id) THEN RAISE EXCEPTION 'Conversa não permitida'; END IF;
 SELECT id INTO _id FROM public.conversations WHERE job_id=_job_id AND candidate_id=_candidate_id;
 IF _id IS NOT NULL THEN RETURN _id; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.job_matches WHERE job_id=_job_id AND user_id=_candidate_id) THEN RAISE EXCEPTION 'Esta pessoa não deu Match'; END IF;
 INSERT INTO public.conversations(job_id, job_title, author_id, candidate_id) VALUES(_job_id, _title, _author, _candidate_id)
 ON CONFLICT(job_id, candidate_id) DO UPDATE SET job_title=excluded.job_title RETURNING id INTO _id;
 RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.prepare_direct_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _conversation public.conversations%ROWTYPE;
BEGIN
 SELECT * INTO _conversation FROM public.conversations WHERE id=NEW.conversation_id;
 IF NOT FOUND OR NEW.sender_id NOT IN (_conversation.author_id, _conversation.candidate_id) THEN RAISE EXCEPTION 'Não autorizado'; END IF;
 NEW.recipient_id := CASE WHEN NEW.sender_id=_conversation.author_id THEN _conversation.candidate_id ELSE _conversation.author_id END;
 IF public.is_suspended(NEW.sender_id) OR public.is_suspended(NEW.recipient_id) THEN RAISE EXCEPTION 'Conta suspensa'; END IF;
 IF EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = NEW.sender_id AND blocked_id = NEW.recipient_id) OR (blocker_id = NEW.recipient_id AND blocked_id = NEW.sender_id)) THEN
   RAISE EXCEPTION 'blocked' USING errcode = 'LJ403';
 END IF;
 NEW.body := btrim(NEW.body);
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.add_comment(_job_id uuid, _body text, _mentions uuid[] default '{}')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _uid uuid := auth.uid();
  _job_author uuid;
  _comment_id uuid;
  _mentioned uuid[];
begin
  if _uid is null or not exists (select 1 from profiles where id = _uid) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if is_suspended(_uid) then
    raise exception 'account suspended' using errcode = '42501';
  end if;
  select author_id into _job_author from jobs where id = _job_id and moderation_status = 'visible';
  if not found then
    raise exception 'job not available' using errcode = 'P0002';
  end if;
  if blocked_with(_job_author) then
    raise exception 'blocked' using errcode = 'LJ403';
  end if;

  insert into job_comments (job_id, author_id, body)
  values (_job_id, _uid, btrim(_body))
  returning id into _comment_id;

  select coalesce(array_agg(p.id), '{}') into _mentioned
  from (
    select distinct m.id from unnest(coalesce(_mentions, '{}')) as m(id)
    join profiles pr on pr.id = m.id
    where m.id <> _uid and not blocked_with(m.id)
    limit 10
  ) p;

  insert into comment_mentions (comment_id, user_id)
  select _comment_id, unnest(_mentioned);

  insert into notifications (user_id, type, actor_id, job_id, comment_id)
  select unnest(_mentioned), 'mention', _uid, _job_id, _comment_id;

  if _job_author <> _uid and not (_job_author = any (_mentioned)) then
    insert into notifications (user_id, type, actor_id, job_id, comment_id)
    values (_job_author, 'comment', _uid, _job_id, _comment_id);
  end if;

  return _comment_id;
end;
$$;

-- Moderation: undo a suspension or a warning -----------------------------------
CREATE FUNCTION public.review_account(_user_id uuid, _action public.moderation_action, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _uid uuid := auth.uid();
  _name text;
  _why text := nullif(btrim(coalesce(_reason, '')), '');
begin
  if _uid is null or not has_role(_uid, 'admin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if _action::text not in ('reinstate', 'clear_warning') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if _why is null then
    raise exception 'reason required' using errcode = '22023';
  end if;
  select full_name into _name from profiles where id = _user_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;

  if _action::text = 'reinstate' then
    update user_moderation
      set suspended_at = null, suspended_reason = null, removals_count = least(removals_count, 2), updated_at = now()
      where user_id = _user_id and suspended_at is not null;
    if not found then raise exception 'not suspended' using errcode = 'P0002'; end if;
    insert into notifications (user_id, type, message) values (_user_id, 'reinstated', _why);
  else
    update user_moderation
      set warned_at = null, removals_count = 0, updated_at = now()
      where user_id = _user_id and warned_at is not null and suspended_at is null;
    if not found then raise exception 'no warning' using errcode = 'P0002'; end if;
    insert into notifications (user_id, type, message) values (_user_id, 'warning_cleared', _why);
  end if;

  insert into moderation_actions (moderator_id, target_type, target_author_id, target_summary, action, reason)
  values (_uid, 'account', _user_id, _name, _action, _why);
end;
$$;
REVOKE EXECUTE ON FUNCTION public.review_account(uuid, public.moderation_action, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_account(uuid, public.moderation_action, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.moderate_item(
  _target_type text, _target_id uuid, _action public.moderation_action, _reason text default null
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _uid uuid := auth.uid();
  _author uuid;
  _summary text;
  _job uuid;
  _comment uuid;
  _prev public.moderation_status;
  _count integer;
  _was_suspended boolean;
  _why text := nullif(btrim(coalesce(_reason, '')), '');
begin
  if _uid is null or not has_role(_uid, 'admin') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if _action::text not in ('keep', 'remove', 'suspend') then
    raise exception 'unknown action' using errcode = '22023';
  end if;
  if _action <> 'keep' and _why is null then
    raise exception 'reason required' using errcode = '22023';
  end if;

  if _target_type = 'job' then
    select author_id, title, moderation_status into _author, _summary, _prev
    from jobs where id = _target_id for update;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    _job := _target_id;
    if _action = 'keep' then
      update jobs set moderation_status = 'visible' where id = _target_id;
      if _prev <> 'visible' then
        insert into notifications (user_id, type, job_id) values (_author, 'job_restored', _job);
      end if;
    else
      update jobs set moderation_status = 'removed' where id = _target_id;
      if _prev <> 'removed' then
        insert into notifications (user_id, type, job_id, message) values (_author, 'job_removed', _job, _why);
      end if;
    end if;
    update reports set resolved_at = now() where job_id = _target_id and resolved_at is null;
  elsif _target_type = 'comment' then
    select author_id, left(body, 140), moderation_status, job_id into _author, _summary, _prev, _job
    from job_comments where id = _target_id for update;
    if not found then raise exception 'not found' using errcode = 'P0002'; end if;
    _comment := _target_id;
    if _action = 'keep' then
      update job_comments set moderation_status = 'visible' where id = _target_id;
    else
      update job_comments set moderation_status = 'removed' where id = _target_id;
      if _prev <> 'removed' then
        insert into notifications (user_id, type, job_id, comment_id, message)
        values (_author, 'comment_removed', _job, _comment, _why);
      end if;
    end if;
    update reports set resolved_at = now() where comment_id = _target_id and resolved_at is null;
  else
    raise exception 'unknown target' using errcode = '22023';
  end if;

  insert into moderation_actions (moderator_id, target_type, job_id, comment_id, target_author_id, target_summary, action, reason)
  values (_uid, _target_type, case when _target_type = 'job' then _job end, _comment, _author, _summary, _action, _why);

  if _action <> 'keep' then
    _was_suspended := is_suspended(_author);
    if _prev <> 'removed' then
      insert into user_moderation (user_id, removals_count) values (_author, 1)
      on conflict (user_id) do update
        set removals_count = user_moderation.removals_count + 1, updated_at = now()
      returning removals_count into _count;
      if _count = 1 then
        update user_moderation set warned_at = now() where user_id = _author;
        insert into notifications (user_id, type, job_id, message) values (_author, 'warning', _job, _why);
      end if;
    end if;
    if not _was_suspended and (_action = 'suspend' or coalesce(_count, 0) >= 3) then
      insert into user_moderation (user_id, suspended_at, suspended_reason) values (_author, now(), _why)
      on conflict (user_id) do update
        set suspended_at = now(), suspended_reason = excluded.suspended_reason, updated_at = now();
      insert into notifications (user_id, type, message) values (_author, 'suspended', _why);
    end if;
  end if;
end;
$$;

-- Send limits per person, per minute -------------------------------------------
CREATE FUNCTION public.enforce_send_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _recent integer;
BEGIN
  IF _uid IS NULL THEN RETURN NEW; END IF;
  EXECUTE format('select count(*) from public.%I where %I = $1 and created_at > now() - interval ''1 minute''', TG_TABLE_NAME, TG_ARGV[0])
    INTO _recent USING _uid;
  IF _recent >= TG_ARGV[1]::integer THEN
    RAISE EXCEPTION 'send limit reached' USING errcode = 'LJ429';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_send_limit() FROM public, anon, authenticated;
CREATE TRIGGER jobs_send_limit BEFORE INSERT ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.enforce_send_limit('author_id', '3');
CREATE TRIGGER job_comments_send_limit BEFORE INSERT ON public.job_comments FOR EACH ROW EXECUTE FUNCTION public.enforce_send_limit('author_id', '10');
CREATE TRIGGER direct_messages_send_limit BEFORE INSERT ON public.direct_messages FOR EACH ROW EXECUTE FUNCTION public.enforce_send_limit('sender_id', '20');

-- Jobs: new fields, expiry -------------------------------------------------------
ALTER TABLE public.jobs
  ADD COLUMN work_model text NOT NULL DEFAULT 'presencial' CHECK (work_model in ('presencial', 'hibrido', 'remoto')),
  ADD COLUMN contract_type text CHECK (contract_type is null or contract_type in ('clt', 'pj', 'estagio', 'temporario', 'freelancer', 'outro')),
  ADD COLUMN seniority text CHECK (seniority is null or seniority in ('estagio', 'junior', 'pleno', 'senior', 'especialista', 'gestao')),
  ADD COLUMN salary_min integer CHECK (salary_min is null or salary_min between 1 and 1000000),
  ADD COLUMN salary_max integer CHECK (salary_max is null or salary_max between 1 and 1000000),
  ADD COLUMN closed_at timestamptz,
  ADD COLUMN expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days');
UPDATE public.jobs SET
  work_model = CASE WHEN is_remote THEN 'remoto' ELSE 'presencial' END,
  closed_at = CASE WHEN status = 'closed' THEN updated_at END,
  expires_at = greatest(created_at + interval '30 days', now() + interval '7 days');
ALTER TABLE public.jobs ADD CONSTRAINT jobs_salary_range CHECK (salary_min is null or salary_max is null or salary_min <= salary_max);
CREATE INDEX jobs_expires_at_idx ON public.jobs (expires_at) WHERE status = 'open';
GRANT INSERT (work_model, contract_type, seniority, salary_min, salary_max) ON public.jobs TO authenticated;
GRANT UPDATE (work_model, contract_type, seniority, salary_min, salary_max) ON public.jobs TO authenticated;

CREATE FUNCTION public.jobs_sync() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.is_remote := (NEW.work_model = 'remoto');
  IF TG_OP = 'INSERT' THEN
    NEW.expires_at := now() + interval '30 days';
    NEW.closed_at := CASE WHEN NEW.status = 'closed' THEN now() END;
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'closed' THEN
      NEW.closed_at := now();
    ELSE
      NEW.closed_at := NULL;
      NEW.expires_at := now() + interval '30 days';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.jobs_sync() FROM public, anon, authenticated;
CREATE TRIGGER jobs_sync BEFORE INSERT OR UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.jobs_sync();

-- Search text: title, company, description and the author's job title.
CREATE FUNCTION public.job_search_text(public.jobs) RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  select concat_ws(' ', $1.title, $1.company, $1.description, (select p.job_title from public.profiles p where p.id = $1.author_id))
$$;
REVOKE EXECUTE ON FUNCTION public.job_search_text(public.jobs) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.job_search_text(public.jobs) TO authenticated, service_role;

-- Saved jobs -----------------------------------------------------------------------
CREATE TABLE public.saved_jobs (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);
CREATE INDEX saved_jobs_job_idx ON public.saved_jobs (job_id);
GRANT SELECT, DELETE ON public.saved_jobs TO authenticated;
GRANT INSERT (job_id) ON public.saved_jobs TO authenticated;
GRANT ALL ON public.saved_jobs TO service_role;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "See own saved jobs" ON public.saved_jobs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Save as yourself" ON public.saved_jobs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Unsave as yourself" ON public.saved_jobs FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Candidacy: status, shared profile resume, Word files ------------------------------
ALTER TABLE public.job_matches
  ADD COLUMN share_profile_resume boolean NOT NULL DEFAULT false,
  ADD COLUMN status text NOT NULL DEFAULT 'under_review' CHECK (status in ('under_review', 'selected', 'not_selected')),
  ADD COLUMN status_updated_at timestamptz;
GRANT UPDATE (share_profile_resume) ON public.job_matches TO authenticated;
ALTER TABLE public.job_matches DROP CONSTRAINT match_resume_path;
ALTER TABLE public.job_matches ADD CONSTRAINT match_resume_path CHECK (resume_path IS NULL OR resume_path ~ ('^' || user_id::text || '/' || job_id::text || '/[^/]+\.(pdf|docx)$'));

CREATE FUNCTION public.set_match_status(_job_id uuid, _candidate_id uuid, _status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _author uuid;
BEGIN
  IF _status NOT IN ('under_review', 'selected', 'not_selected') THEN RAISE EXCEPTION 'unknown status' USING errcode = '22023'; END IF;
  SELECT author_id INTO _author FROM public.jobs WHERE id = _job_id;
  IF _uid IS NULL OR _author IS DISTINCT FROM _uid OR public.is_suspended(_uid) THEN RAISE EXCEPTION 'not allowed' USING errcode = '42501'; END IF;
  UPDATE public.job_matches SET status = _status, status_updated_at = now()
  WHERE job_id = _job_id AND user_id = _candidate_id AND status IS DISTINCT FROM _status;
  IF FOUND AND _status <> 'under_review' THEN
    INSERT INTO public.notifications (user_id, type, actor_id, job_id, message) VALUES (_candidate_id, 'match_status', _uid, _job_id, _status);
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_match_status(uuid, uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_match_status(uuid, uuid, text) TO authenticated;

CREATE TABLE public.profile_resumes (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 1500),
  experiences jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(experiences) = 'array' AND jsonb_array_length(experiences) <= 10 AND pg_column_size(experiences) <= 20000),
  skills text[] NOT NULL DEFAULT '{}' CHECK (cardinality(skills) <= 30),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.profile_resumes TO authenticated;
GRANT INSERT (summary, experiences, skills), UPDATE (summary, experiences, skills) ON public.profile_resumes TO authenticated;
GRANT ALL ON public.profile_resumes TO service_role;
ALTER TABLE public.profile_resumes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or job authors it was shared with read the resume" ON public.profile_resumes FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.job_matches m JOIN public.jobs j ON j.id = m.job_id
    WHERE m.user_id = profile_resumes.user_id AND m.share_profile_resume AND j.author_id = (select auth.uid())
  )
);
CREATE POLICY "Owner writes the resume" ON public.profile_resumes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner edits the resume" ON public.profile_resumes FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owner deletes the resume" ON public.profile_resumes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE TRIGGER profile_resumes_set_updated_at BEFORE UPDATE ON public.profile_resumes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Files waiting to be erased from storage --------------------------------------------
CREATE TABLE public.storage_cleanup_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bucket text NOT NULL,
  path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.storage_cleanup_queue TO service_role;
ALTER TABLE public.storage_cleanup_queue ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.queue_resume_cleanup() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.resume_path IS NOT NULL AND (TG_OP = 'DELETE' OR NEW.resume_path IS DISTINCT FROM OLD.resume_path) THEN
    INSERT INTO public.storage_cleanup_queue (bucket, path) VALUES ('resumes', OLD.resume_path);
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.queue_resume_cleanup() FROM public, anon, authenticated;
CREATE TRIGGER job_matches_queue_resume_cleanup AFTER DELETE OR UPDATE OF resume_path ON public.job_matches FOR EACH ROW EXECUTE FUNCTION public.queue_resume_cleanup();

-- Daily upkeep: close expired jobs, erase old application materials -------------------
CREATE FUNCTION public.run_daily_maintenance() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _closed integer; _expired integer;
BEGIN
  WITH closed AS (
    UPDATE public.jobs SET status = 'closed'
    WHERE status = 'open' AND expires_at < now() AND moderation_status <> 'removed'
    RETURNING id, author_id
  ), notified AS (
    INSERT INTO public.notifications (user_id, type, job_id) SELECT author_id, 'job_auto_closed', id FROM closed RETURNING 1
  )
  SELECT count(*) INTO _closed FROM notified;

  DELETE FROM public.candidate_analyses a USING public.jobs j
  WHERE j.id = a.job_id AND (
    (j.status = 'closed' AND j.closed_at < now() - interval '90 days')
    OR (j.moderation_status = 'removed' AND j.updated_at < now() - interval '90 days'));

  WITH expired AS (
    UPDATE public.job_matches m
    SET resume_path = NULL, resume_name = NULL, linkedin_url = NULL, analysis_consent = false, share_profile_resume = false
    FROM public.jobs j
    WHERE j.id = m.job_id
      AND (m.resume_path IS NOT NULL OR m.linkedin_url IS NOT NULL OR m.share_profile_resume)
      AND ((j.status = 'closed' AND j.closed_at < now() - interval '90 days')
        OR (j.moderation_status = 'removed' AND j.updated_at < now() - interval '90 days'))
    RETURNING 1
  )
  SELECT count(*) INTO _expired FROM expired;
  RETURN jsonb_build_object('closed', _closed, 'expired', _expired);
END $$;
REVOKE EXECUTE ON FUNCTION public.run_daily_maintenance() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_daily_maintenance() TO service_role;