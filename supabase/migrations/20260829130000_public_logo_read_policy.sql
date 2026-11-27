-- Allow anonymous visitors to read ONLY mutuelle branding logos from the private
-- "mutuelle-docs" bucket, so the public /m/:slug portal can render the real logo
-- before authentication. All other files (documents, members, payments, ...) stay private.
drop policy if exists "docs_select_anon_logo" on storage.objects;
create policy "docs_select_anon_logo" on storage.objects
  for select to anon
  using (
    bucket_id = 'mutuelle-docs'
    and array_length(storage.foldername(name), 1) = 2
    and (storage.foldername(name))[2] = 'branding'
    and storage.filename(name) ~ '^logo\.(png|jpe?g|webp)$'
  );
