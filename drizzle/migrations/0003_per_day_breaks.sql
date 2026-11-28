CREATE OR REPLACE FUNCTION public.overlaps_break(_date date, _st time, _et time) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
SELECT EXISTS (SELECT 1 FROM (VALUES (0,'15:30'::time,'16:00'::time),(0,'18:00','20:00'),(1,'14:00','16:00'),(2,'14:00','16:00'),(2,'18:00','20:00'),(3,'14:00','16:00'),(3,'18:00','20:00'),(4,'14:00','16:00')) b(dow,s,e) WHERE b.dow=extract(dow FROM _date) AND _st<b.e AND _et>b.s)
$$;
CREATE OR REPLACE FUNCTION public.save_session_series(_session jsonb, _id uuid DEFAULT NULL, _weekly boolean DEFAULT false, _until date DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE first_day date := (_session->>'session_date')::date; last_day date; series uuid; old_day date; saved_id uuid; st time := (_session->>'start_time')::time; et time := (_session->>'end_time')::time; occurrence date;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Teacher access only'; END IF;
 IF first_day IS NULL OR st IS NULL OR et IS NULL OR et <= st OR st < '07:30'::time OR et > '22:00'::time OR public.overlaps_break(first_day, st, et) THEN RAISE EXCEPTION 'Invalid session date or time; respect daily hours and break'; END IF;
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
CREATE OR REPLACE FUNCTION public.validate_booking_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE last_day date; occurrence date; et time;
BEGIN
 last_day:=public.booking_last_day(NEW.session_date,NEW.frequency); et:=(NEW.start_time+make_interval(mins=>NEW.duration_minutes))::time;
 IF NEW.session_date<(now() AT TIME ZONE 'Africa/Cairo')::date OR last_day<NEW.session_date OR NEW.session_date>DATE '2027-08-31' OR extract(dow FROM NEW.session_date) IN (5,6) OR NEW.start_time<'07:30' OR et> '22:00' OR et<=NEW.start_time OR public.overlaps_break(NEW.session_date,NEW.start_time,et) OR (NEW.session_date+NEW.start_time) AT TIME ZONE 'Africa/Cairo'<=now() THEN RAISE EXCEPTION 'Please choose a future available weekday slot within the academic year and daily hours.'; END IF;
 FOR occurrence IN SELECT d::date FROM generate_series(NEW.session_date::timestamp,last_day::timestamp,interval '7 days') d LOOP
 IF EXISTS(SELECT 1 FROM public.sessions WHERE session_date=occurrence AND start_time<et AND end_time>NEW.start_time) THEN RAISE EXCEPTION 'This time is unavailable on one or more requested weeks. Please choose another slot.'; END IF;
 END LOOP;
 RETURN NEW;
END $$;