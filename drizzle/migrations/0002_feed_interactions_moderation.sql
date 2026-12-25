create type public.job_status as enum ('open', 'closed');
create type public.moderation_status as enum ('visible', 'under_review', 'removed');
create type public.report_reason as enum ('fake_or_scam', 'charges_candidate', 'offensive', 'spam', 'other');
create type public.moderation_action as enum ('keep', 'remove', 'suspend');

create or replace function public.report_reason_label(_reason public.report_reason)
returns text language sql immutable set search_path = public as $$
  select case _reason
    when 'fake_or_scam' then 'vaga falsa ou golpe'
    when 'charges_candidate' then 'cobra do candidato'
    when 'offensive' then 'conteúdo ofensivo ou discriminatório'
    when 'spam' then 'spam ou repetida'
    else 'outro motivo'
  end
$$;

-- Account standing --------------------------------------------------------
create table public.user_moderation (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  removals_count integer not null default 0,
  warned_at timestamptz,
  suspended_at timestamptz,
  suspended_reason text,
  updated_at timestamptz not null default now()
);
grant select on public.user_moderation to authenticated;
grant all on public.user_moderation to service_role;
alter table public.user_moderation enable row level security;
create policy "Users read their own standing, admins read all"
on public.user_moderation for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.is_suspended(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_moderation where user_id = _user_id and suspended_at is not null)
$$;
revoke execute on function public.is_suspended(uuid) from public, anon;
grant execute on function public.is_suspended(uuid) to authenticated, service_role;

-- Jobs --------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  company text not null check (char_length(btrim(company)) between 2 and 120),
  location text not null check (char_length(btrim(location)) between 2 and 120),
  is_remote boolean not null default false,
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  status public.job_status not null default 'open',
  moderation_status public.moderation_status not null default 'visible',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_created_at_idx on public.jobs (created_at desc, id desc);
create index jobs_author_id_idx on public.jobs (author_id, created_at desc);
grant select, delete on public.jobs to authenticated;
grant insert (title, company, location, is_remote, description, status) on public.jobs to authenticated;
grant update (title, company, location, is_remote, description, status) on public.jobs to authenticated;
grant all on public.jobs to service_role;
alter table public.jobs enable row level security;

create policy "Read visible jobs, own jobs, or all as admin"
on public.jobs for select to authenticated
using (
  moderation_status = 'visible'
  or author_id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'admin'))
);
create policy "Users post their own jobs"
on public.jobs for insert to authenticated
with check (
  author_id = (select auth.uid())
  and moderation_status = 'visible'
  and not (select public.is_suspended((select auth.uid())))
);
create policy "Authors edit their own jobs"
on public.jobs for update to authenticated
using (
  author_id = (select auth.uid())
  and moderation_status <> 'removed'
  and not (select public.is_suspended((select auth.uid())))
)
with check (author_id = (select auth.uid()));
create policy "Authors delete their own visible jobs"
on public.jobs for delete to authenticated
using (author_id = (select auth.uid()) and moderation_status = 'visible');

create trigger jobs_set_updated_at before update on public.jobs
for each row execute function public.set_updated_at();

-- Comments and mentions ---------------------------------------------------
create table public.job_comments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  moderation_status public.moderation_status not null default 'visible',
  created_at timestamptz not null default now()
);
create index job_comments_job_id_idx on public.job_comments (job_id, created_at);
create index job_comments_author_id_idx on public.job_comments (author_id);
grant select, delete on public.job_comments to authenticated;
grant all on public.job_comments to service_role;
alter table public.job_comments enable row level security;
create policy "Read visible comments, own comments, or all as admin"
on public.job_comments for select to authenticated
using (
  moderation_status = 'visible'
  or author_id = (select auth.uid())
  or (select public.has_role((select auth.uid()), 'admin'))
);
create policy "Authors delete their own visible comments"
on public.job_comments for delete to authenticated
using (author_id = (select auth.uid()) and moderation_status = 'visible');

create table public.comment_mentions (
  comment_id uuid not null references public.job_comments(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (comment_id, user_id)
);
create index comment_mentions_user_id_idx on public.comment_mentions (user_id);
grant select on public.comment_mentions to authenticated;
grant all on public.comment_mentions to service_role;
alter table public.comment_mentions enable row level security;
create policy "Signed-in users read mentions"
on public.comment_mentions for select to authenticated using (true);

-- Match -------------------------------------------------------------------
create table public.job_matches (
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (job_id, user_id)
);
create index job_matches_user_id_idx on public.job_matches (user_id);
grant select, delete on public.job_matches to authenticated;
grant insert (job_id) on public.job_matches to authenticated;
grant all on public.job_matches to service_role;
alter table public.job_matches enable row level security;
create policy "See own matches and matches on own jobs"
on public.job_matches for select to authenticated
using (
  user_id = (select auth.uid())
  or job_id in (select j.id from public.jobs j where j.author_id = (select auth.uid()))
);
create policy "Match open jobs from other people"
on public.job_matches for insert to authenticated
with check (
  user_id = (select auth.uid())
  and not (select public.is_suspended((select auth.uid())))
  and job_id in (
    select j.id from public.jobs j
    where j.moderation_status = 'visible' and j.status = 'open' and j.author_id <> (select auth.uid())
  )
);
create policy "Undo own match"
on public.job_matches for delete to authenticated
using (user_id = (select auth.uid()));

-- Follows -----------------------------------------------------------------
create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_id_idx on public.follows (followed_id);
grant select, delete on public.follows to authenticated;
grant insert (followed_id) on public.follows to authenticated;
grant all on public.follows to service_role;
alter table public.follows enable row level security;
create policy "See who you follow and who follows you"
on public.follows for select to authenticated
using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));
create policy "Follow as yourself"
on public.follows for insert to authenticated
with check (follower_id = (select auth.uid()));
create policy "Unfollow as yourself"
on public.follows for delete to authenticated
using (follower_id = (select auth.uid()));

-- Notifications -----------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in (
    'comment', 'mention', 'match', 'follow',
    'job_under_review', 'job_restored', 'job_removed', 'comment_removed', 'warning', 'suspended'
  )),
  actor_id uuid references public.profiles(id) on delete cascade,
  job_id uuid references public.jobs(id) on delete cascade,
  comment_id uuid references public.job_comments(id) on delete cascade,
  message text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_id_idx on public.notifications (user_id, created_at desc);
create index notifications_actor_id_idx on public.notifications (actor_id);
create index notifications_job_id_idx on public.notifications (job_id);
create index notifications_comment_id_idx on public.notifications (comment_id);
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Read own notifications"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()));
create policy "Mark own notifications as read"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Reports -----------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid(),
  job_id uuid references public.jobs(id) on delete cascade,
  comment_id uuid references public.job_comments(id) on delete cascade,
  reason public.report_reason not null,
  details text check (details is null or char_length(details) <= 500),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(job_id, comment_id) = 1)
);
create unique index reports_one_per_job_idx on public.reports (reporter_id, job_id) where job_id is not null;
create unique index reports_one_per_comment_idx on public.reports (reporter_id, comment_id) where comment_id is not null;
create index reports_job_id_idx on public.reports (job_id);
create index reports_comment_id_idx on public.reports (comment_id);
grant select on public.reports to authenticated;
grant insert (job_id, comment_id, reason, details) on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "Reporters read their own reports, admins read all"
on public.reports for select to authenticated
using (reporter_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Report other people's jobs and comments"
on public.reports for insert to authenticated
with check (
  reporter_id = (select auth.uid())
  and (reports.job_id is null or exists (
    select 1 from public.jobs j where j.id = reports.job_id and j.author_id <> (select auth.uid())))
  and (reports.comment_id is null or exists (
    select 1 from public.job_comments c where c.id = reports.comment_id and c.author_id <> (select auth.uid())))
);

-- Moderation history ------------------------------------------------------
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references public.profiles(id) on delete set null,
  target_type text not null check (target_type in ('job', 'comment')),
  job_id uuid references public.jobs(id) on delete set null,
  comment_id uuid references public.job_comments(id) on delete set null,
  target_author_id uuid references public.profiles(id) on delete set null,
  target_summary text not null,
  action public.moderation_action not null,
  reason text,
  created_at timestamptz not null default now()
);
create index moderation_actions_created_at_idx on public.moderation_actions (created_at desc);
create index moderation_actions_moderator_id_idx on public.moderation_actions (moderator_id);
create index moderation_actions_job_id_idx on public.moderation_actions (job_id);
create index moderation_actions_comment_id_idx on public.moderation_actions (comment_id);
create index moderation_actions_target_author_id_idx on public.moderation_actions (target_author_id);
grant select on public.moderation_actions to authenticated;
grant all on public.moderation_actions to service_role;
alter table public.moderation_actions enable row level security;
create policy "Admins read the moderation history"
on public.moderation_actions for select to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

-- Posting a comment, with its mentions and notifications -------------------
create or replace function public.add_comment(_job_id uuid, _body text, _mentions uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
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

  insert into job_comments (job_id, author_id, body)
  values (_job_id, _uid, btrim(_body))
  returning id into _comment_id;

  select coalesce(array_agg(p.id), '{}') into _mentioned
  from (
    select distinct m.id from unnest(coalesce(_mentions, '{}')) as m(id)
    join profiles pr on pr.id = m.id
    where m.id <> _uid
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
revoke execute on function public.add_comment(uuid, text, uuid[]) from public, anon;
grant execute on function public.add_comment(uuid, text, uuid[]) to authenticated;

-- Match and follow notifications ------------------------------------------
create or replace function public.notify_match()
returns trigger language plpgsql security definer set search_path = public as $$
declare _author uuid;
begin
  select author_id into _author from jobs where id = new.job_id;
  if _author is not null and _author <> new.user_id and not exists (
    select 1 from notifications
    where user_id = _author and type = 'match' and actor_id = new.user_id and job_id = new.job_id
  ) then
    insert into notifications (user_id, type, actor_id, job_id)
    values (_author, 'match', new.user_id, new.job_id);
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_match() from public, anon, authenticated;
create trigger job_matches_notify after insert on public.job_matches
for each row execute function public.notify_match();

create or replace function public.notify_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from notifications
    where user_id = new.followed_id and type = 'follow' and actor_id = new.follower_id
  ) then
    insert into notifications (user_id, type, actor_id)
    values (new.followed_id, 'follow', new.follower_id);
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_follow() from public, anon, authenticated;
create trigger follows_notify after insert on public.follows
for each row execute function public.notify_follow();

-- Three reports from different people send a job to review -----------------
create or replace function public.handle_new_report()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _reporters integer;
  _author uuid;
  _reasons text;
begin
  if new.job_id is null then
    return new;
  end if;
  select count(distinct reporter_id) into _reporters
  from reports where job_id = new.job_id and resolved_at is null;
  if _reporters >= 3 then
    update jobs set moderation_status = 'under_review'
    where id = new.job_id and moderation_status = 'visible'
    returning author_id into _author;
    if _author is not null then
      select string_agg(distinct report_reason_label(reason), ', ') into _reasons
      from reports where job_id = new.job_id and resolved_at is null;
      insert into notifications (user_id, type, job_id, message)
      values (_author, 'job_under_review', new.job_id, _reasons);
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_report() from public, anon, authenticated;
create trigger reports_handle_new after insert on public.reports
for each row execute function public.handle_new_report();

-- Moderator decision -------------------------------------------------------
create or replace function public.moderate_item(
  _target_type text, _target_id uuid, _action public.moderation_action, _reason text default null
)
returns void language plpgsql security definer set search_path = public as $$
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
revoke execute on function public.moderate_item(text, uuid, public.moderation_action, text) from public, anon;
grant execute on function public.moderate_item(text, uuid, public.moderation_action, text) to authenticated;