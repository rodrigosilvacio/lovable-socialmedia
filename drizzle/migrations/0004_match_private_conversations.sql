CREATE TABLE public.conversations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 job_id uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
 job_title text NOT NULL,
 author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 candidate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 last_message_at timestamptz NOT NULL DEFAULT now(),
 last_message text,
 UNIQUE(job_id, candidate_id),
 CHECK(author_id <> candidate_id)
);
CREATE INDEX conversations_job_id_idx ON public.conversations(job_id);
CREATE INDEX conversations_author_idx ON public.conversations(author_id, last_message_at DESC, id DESC);
CREATE INDEX conversations_candidate_idx ON public.conversations(candidate_id, last_message_at DESC, id DESC);
GRANT SELECT ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only participants read conversations" ON public.conversations FOR SELECT TO authenticated USING(author_id = (select auth.uid()) OR candidate_id = (select auth.uid()));

CREATE TABLE public.direct_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
 recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 body text NOT NULL CHECK(char_length(btrim(body)) BETWEEN 1 AND 2000),
 created_at timestamptz NOT NULL DEFAULT now(),
 read_at timestamptz
);
CREATE INDEX direct_messages_conversation_idx ON public.direct_messages(conversation_id, created_at DESC, id DESC);
CREATE INDEX direct_messages_sender_idx ON public.direct_messages(sender_id);
CREATE INDEX direct_messages_unread_idx ON public.direct_messages(recipient_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX direct_messages_recipient_idx ON public.direct_messages(recipient_id);
GRANT SELECT ON public.direct_messages TO authenticated;
GRANT INSERT(conversation_id, body) ON public.direct_messages TO authenticated;
GRANT UPDATE(read_at) ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only participants read messages" ON public.direct_messages FOR SELECT TO authenticated USING(sender_id = (select auth.uid()) OR recipient_id = (select auth.uid()));
CREATE POLICY "Participants send as themselves" ON public.direct_messages FOR INSERT TO authenticated WITH CHECK(sender_id = (select auth.uid()) AND NOT (select public.is_suspended((select auth.uid()))) AND conversation_id IN (SELECT id FROM public.conversations WHERE author_id=(select auth.uid()) OR candidate_id=(select auth.uid())));
CREATE POLICY "Recipients mark messages read" ON public.direct_messages FOR UPDATE TO authenticated USING(recipient_id=(select auth.uid())) WITH CHECK(recipient_id=(select auth.uid()));

ALTER TABLE public.notifications ADD COLUMN conversation_id uuid REFERENCES public.conversations(id) ON DELETE CASCADE;
CREATE INDEX notifications_conversation_idx ON public.notifications(conversation_id);

CREATE FUNCTION public.start_match_conversation(_job_id uuid, _candidate_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _author uuid; _title text; _id uuid;
BEGIN
 IF auth.uid() IS NULL OR public.is_suspended(auth.uid()) THEN RAISE EXCEPTION 'Não autorizado'; END IF;
 SELECT author_id, title INTO _author, _title FROM public.jobs WHERE id=_job_id AND moderation_status='visible';
 IF _author IS DISTINCT FROM auth.uid() OR _candidate_id=auth.uid() OR public.is_suspended(_candidate_id) THEN RAISE EXCEPTION 'Conversa não permitida'; END IF;
 SELECT id INTO _id FROM public.conversations WHERE job_id=_job_id AND candidate_id=_candidate_id;
 IF _id IS NOT NULL THEN RETURN _id; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.job_matches WHERE job_id=_job_id AND user_id=_candidate_id) THEN RAISE EXCEPTION 'Esta pessoa não deu Match'; END IF;
 INSERT INTO public.conversations(job_id, job_title, author_id, candidate_id) VALUES(_job_id, _title, _author, _candidate_id)
 ON CONFLICT(job_id, candidate_id) DO UPDATE SET job_title=excluded.job_title RETURNING id INTO _id;
 RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.start_match_conversation(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.start_match_conversation(uuid, uuid) TO authenticated, service_role;

CREATE FUNCTION public.prepare_direct_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _conversation public.conversations%ROWTYPE;
BEGIN
 SELECT * INTO _conversation FROM public.conversations WHERE id=NEW.conversation_id;
 IF NOT FOUND OR NEW.sender_id NOT IN (_conversation.author_id, _conversation.candidate_id) THEN RAISE EXCEPTION 'Não autorizado'; END IF;
 NEW.recipient_id := CASE WHEN NEW.sender_id=_conversation.author_id THEN _conversation.candidate_id ELSE _conversation.author_id END;
 IF public.is_suspended(NEW.sender_id) OR public.is_suspended(NEW.recipient_id) THEN RAISE EXCEPTION 'Conta suspensa'; END IF;
 NEW.body := btrim(NEW.body);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.prepare_direct_message() FROM public, anon, authenticated;
CREATE TRIGGER prepare_direct_message BEFORE INSERT ON public.direct_messages FOR EACH ROW EXECUTE FUNCTION public.prepare_direct_message();

CREATE FUNCTION public.notify_direct_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.conversations SET last_message=left(NEW.body,160), last_message_at=NEW.created_at WHERE id=NEW.conversation_id;
 INSERT INTO public.notifications(user_id, actor_id, type, conversation_id) VALUES(NEW.recipient_id, NEW.sender_id, 'comment', NEW.conversation_id);
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_direct_message() FROM public, anon, authenticated;
CREATE TRIGGER notify_direct_message AFTER INSERT ON public.direct_messages FOR EACH ROW EXECUTE FUNCTION public.notify_direct_message();
ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;