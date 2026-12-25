DROP POLICY "Read own avatars and current photos of readable profiles" ON storage.objects;
CREATE POLICY "Only owners read avatar files directly" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);