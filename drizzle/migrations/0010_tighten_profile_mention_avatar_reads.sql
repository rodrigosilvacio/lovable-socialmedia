CREATE OR REPLACE FUNCTION public.is_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select exists (select 1 from public.profiles where id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_member() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_member() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.blocked_me_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  select blocker_id from public.user_blocks where blocked_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.blocked_me_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.blocked_me_ids() TO authenticated, service_role;

CREATE INDEX IF NOT EXISTS user_blocks_blocked_id_idx ON public.user_blocks (blocked_id, blocker_id);
CREATE INDEX IF NOT EXISTS profiles_avatar_path_idx ON public.profiles (avatar_path) WHERE avatar_path IS NOT NULL;

-- Profiles: own row, admin, or members who completed registration and were not blocked by that person.
DROP POLICY "Signed-in users can read profiles" ON public.profiles;
CREATE POLICY "Members read profiles of people who did not block them" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'))
    OR ((select public.is_member()) AND id NOT IN (select public.blocked_me_ids()))
  );

-- Mentions: only your own, or those on comments you are allowed to read.
DROP POLICY "Signed-in users read mentions" ON public.comment_mentions;
CREATE POLICY "Read mentions on readable comments" ON public.comment_mentions
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR comment_id IN (select id from public.job_comments)
  );

-- Avatars: your own files, or the current photo of a profile you are allowed to read.
DROP POLICY "Signed-in users can view avatars" ON storage.objects;
CREATE POLICY "Read own avatars and current photos of readable profiles" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR name IN (select avatar_path from public.profiles where avatar_path is not null)
    )
  );