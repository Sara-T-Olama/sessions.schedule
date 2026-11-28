CREATE TABLE public.platforms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100), color text NOT NULL UNIQUE CHECK (color ~ '^#[0-9a-f]{6}$'), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.platforms TO authenticated;
GRANT ALL ON public.platforms TO service_role;
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin reads platforms" ON public.platforms FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin adds platforms" ON public.platforms FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE UNIQUE INDEX platforms_name_unique ON public.platforms (lower(btrim(name)));
INSERT INTO public.platforms(name, color) SELECT name, '#' || substr(md5(name),1,6) FROM (SELECT DISTINCT ON (lower(btrim(platform))) btrim(platform) AS name FROM public.sessions ORDER BY lower(btrim(platform)), platform) existing;
ALTER TABLE public.sessions ADD COLUMN recurrence_id uuid, ADD COLUMN recurrence_until date;
CREATE INDEX sessions_recurrence_idx ON public.sessions(recurrence_id, session_date);
CREATE OR REPLACE FUNCTION public.handle_new_user_role() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN INSERT INTO public.user_roles(user_id, role) VALUES (new.id, 'user'); RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.save_session_series(_session jsonb, _id uuid DEFAULT NULL, _weekly boolean DEFAULT false, _until date DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE first_day date := (_session->>'session_date')::date; last_day date; series uuid; old_day date; saved_id uuid; st time := (_session->>'start_time')::time; et time := (_session->>'end_time')::time; occurrence date;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Teacher access only'; END IF;
 IF first_day IS NULL OR st IS NULL OR et IS NULL OR et <= st OR st < '07:30'::time OR et > '22:00'::time OR (st < '17:00'::time AND et > '15:30'::time) THEN RAISE EXCEPTION 'Invalid session date or time; respect daily hours and break'; END IF;
 IF length(btrim(coalesce(_session->>'student_name',''))) = 0 THEN RAISE EXCEPTION 'Student name is required'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.platforms WHERE name = _session->>'platform') THEN RAISE EXCEPTION 'Choose a saved platform'; END IF;
 IF _weekly AND (_until IS NULL OR _until < first_day) THEN RAISE EXCEPTION 'End date must be on or after the session date'; END IF;
 IF _id IS NOT NULL THEN SELECT recurrence_id, session_date INTO series, old_day FROM public.sessions WHERE id = _id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF; END IF;
 last_day := CASE WHEN _weekly THEN _until ELSE first_day END;
 IF series IS NOT NULL THEN DELETE FROM public.sessions WHERE recurrence_id = series AND session_date >= old_day AND id <> _id; END IF;
 IF _weekly THEN series := coalesce(series, gen_random_uuid()); ELSE series := NULL; END IF;
 IF _id IS NOT NULL THEN
 UPDATE public.sessions SET session_date=first_day, start_time=st, end_time=et, student_name=btrim(_session->>'student_name'), platform=_session->>'platform', grade=_session->>'grade', past_topics=_session->>'past_topics', next_topics=_session->>'next_topics', notes=_session->>'notes', contact=_session->>'contact', meeting_link=_session->>'meeting_link', file_link=_session->>'file_link', recurrence_id=series, recurrence_until=CASE WHEN _weekly THEN _until ELSE NULL END WHERE id=_id;
 saved_id := _id;
 END IF;
 FOR occurrence IN SELECT d::date FROM generate_series(first_day::timestamp, last_day::timestamp, interval '7 days') d LOOP
 IF _id IS NOT NULL AND occurrence=first_day THEN CONTINUE; END IF;
 INSERT INTO public.sessions(session_date,start_time,end_time,student_name,platform,grade,past_topics,next_topics,notes,contact,meeting_link,file_link,recurrence_id,recurrence_until) VALUES (occurrence,st,et,btrim(_session->>'student_name'),_session->>'platform',_session->>'grade',_session->>'past_topics',_session->>'next_topics',_session->>'notes',_session->>'contact',_session->>'meeting_link',_session->>'file_link',series,CASE WHEN _weekly THEN _until ELSE NULL END) RETURNING id INTO saved_id;
 END LOOP;
 RETURN saved_id;
END $$;
REVOKE ALL ON FUNCTION public.save_session_series(jsonb,uuid,boolean,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_session_series(jsonb,uuid,boolean,date) TO authenticated;
CREATE OR REPLACE FUNCTION public.protect_platform_identity() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.name IS DISTINCT FROM OLD.name OR NEW.color IS DISTINCT FROM OLD.color THEN RAISE EXCEPTION 'Saved platform names and colors are permanent'; END IF; RETURN NEW; END $$;
CREATE TRIGGER platforms_permanent_identity BEFORE UPDATE ON public.platforms FOR EACH ROW EXECUTE FUNCTION public.protect_platform_identity();