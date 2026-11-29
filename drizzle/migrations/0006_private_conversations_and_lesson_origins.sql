ALTER TABLE public.messages ADD COLUMN channel text NOT NULL DEFAULT 'legacy', ADD COLUMN read_at timestamptz;
ALTER TABLE public.messages ADD CONSTRAINT messages_channel_check CHECK (channel IN ('student','parent','legacy'));
CREATE OR REPLACE FUNCTION public.can_access_conversation(_sid uuid, _channel text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT EXISTS (SELECT 1 FROM public.students s WHERE s.id = _sid AND (s.tutor_id = auth.uid() OR (_channel = 'student' AND s.student_user_id = auth.uid()) OR (_channel = 'parent' AND s.parent_user_id = auth.uid())))
$$;
REVOKE ALL ON FUNCTION public.can_access_conversation(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_conversation(uuid,text) TO authenticated, service_role;
DROP POLICY "view messages" ON public.messages;
DROP POLICY "send messages" ON public.messages;
CREATE POLICY "view private messages" ON public.messages FOR SELECT TO authenticated USING (public.can_access_conversation(student_id,channel));
CREATE POLICY "send private messages" ON public.messages FOR INSERT TO authenticated WITH CHECK (sender_id = (SELECT auth.uid()) AND channel IN ('student','parent') AND read_at IS NULL AND public.can_access_conversation(student_id,channel));
CREATE INDEX messages_conversation_idx ON public.messages(student_id,channel,created_at);
CREATE OR REPLACE FUNCTION public.mark_messages_read(_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
UPDATE public.messages SET read_at = now() WHERE id = ANY(_ids) AND sender_id <> auth.uid() AND read_at IS NULL AND channel IN ('student','parent') AND public.can_access_conversation(student_id,channel);
END;
$$;
REVOKE ALL ON FUNCTION public.mark_messages_read(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_messages_read(uuid[]) TO authenticated, service_role;
ALTER TABLE public.lessons ADD COLUMN original_date date, ADD COLUMN original_start_time text, ADD COLUMN original_end_time text;
CREATE OR REPLACE FUNCTION public.preserve_lesson_origin() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
IF NEW.date IS DISTINCT FROM OLD.date OR NEW.start_time IS DISTINCT FROM OLD.start_time OR NEW.end_time IS DISTINCT FROM OLD.end_time THEN
NEW.original_date := COALESCE(OLD.original_date, OLD.date);
NEW.original_start_time := COALESCE(OLD.original_start_time, OLD.start_time);
NEW.original_end_time := COALESCE(OLD.original_end_time, OLD.end_time);
ELSE
NEW.original_date := OLD.original_date;
NEW.original_start_time := OLD.original_start_time;
NEW.original_end_time := OLD.original_end_time;
END IF;
RETURN NEW;
END;
$$;
CREATE TRIGGER preserve_lesson_origin BEFORE UPDATE ON public.lessons FOR EACH ROW EXECUTE FUNCTION public.preserve_lesson_origin();