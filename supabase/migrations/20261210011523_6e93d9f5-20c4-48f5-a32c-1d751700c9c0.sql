CREATE POLICY "member photos: read by contract access"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'church-member-photos'
  AND (storage.foldername(name))[1] = ANY((SELECT platform_private.accessible_module_contracts('church_members'))::text[])
);

CREATE POLICY "member photos: insert by contract access"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'church-member-photos'
  AND (storage.foldername(name))[1] = ANY((SELECT platform_private.accessible_module_contracts('church_members'))::text[])
);

CREATE POLICY "member photos: update by contract access"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'church-member-photos'
  AND (storage.foldername(name))[1] = ANY((SELECT platform_private.accessible_module_contracts('church_members'))::text[])
)
WITH CHECK (
  bucket_id = 'church-member-photos'
  AND (storage.foldername(name))[1] = ANY((SELECT platform_private.accessible_module_contracts('church_members'))::text[])
);

CREATE POLICY "member photos: delete by contract access"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'church-member-photos'
  AND (storage.foldername(name))[1] = ANY((SELECT platform_private.accessible_module_contracts('church_members'))::text[])
);