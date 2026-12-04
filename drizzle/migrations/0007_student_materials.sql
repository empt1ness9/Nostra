CREATE TABLE public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  tutor_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  kind text NOT NULL DEFAULT 'file',
  file_path text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  size_bytes bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.materials TO authenticated;
GRANT ALL ON public.materials TO service_role;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
CREATE INDEX materials_student_idx ON public.materials (student_id, created_at DESC);
CREATE INDEX materials_tutor_idx ON public.materials (tutor_id);
CREATE POLICY "view materials" ON public.materials FOR SELECT TO authenticated USING (public.can_access_student(student_id));
CREATE POLICY "tutor adds materials" ON public.materials FOR INSERT TO authenticated
  WITH CHECK (tutor_id = (select auth.uid()) AND student_id IN (SELECT s.id FROM public.students s WHERE s.tutor_id = (select auth.uid())));
CREATE POLICY "tutor deletes materials" ON public.materials FOR DELETE TO authenticated USING (tutor_id = (select auth.uid()));

CREATE POLICY "materials read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'materials' AND public.can_access_student(((storage.foldername(name))[1])::uuid));
CREATE POLICY "materials upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'materials' AND ((storage.foldername(name))[1]) IN (SELECT s.id::text FROM public.students s WHERE s.tutor_id = (select auth.uid())));
CREATE POLICY "materials remove" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'materials' AND ((storage.foldername(name))[1]) IN (SELECT s.id::text FROM public.students s WHERE s.tutor_id = (select auth.uid())));