drop policy if exists "avatars read signed in" on storage.objects;
create policy "avatars read own or linked" on storage.objects for select to authenticated using (
  bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.students s
      where (select auth.uid()) in (s.tutor_id, s.student_user_id, s.parent_user_id)
        and (storage.foldername(name))[1] in (s.tutor_id::text, s.student_user_id::text, s.parent_user_id::text)
    )
  )
);