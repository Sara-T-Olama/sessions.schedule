GRANT UPDATE ON public.booking_requests TO authenticated;
CREATE OR REPLACE FUNCTION public.review_booking_request(_id uuid, _approve boolean, _platform text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SET search_path TO 'public'
AS $$
DECLARE r public.booking_requests; last_day date; occurrence date; et time;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Teacher access only'; END IF;
 LOCK TABLE public.sessions IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO r FROM public.booking_requests WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'This request has already been reviewed or is unavailable.'; END IF;
 IF _approve THEN
   last_day:=public.booking_last_day(r.session_date,r.frequency);
   et:=(r.start_time+make_interval(mins=>r.duration_minutes))::time;
   IF (r.session_date+r.start_time) AT TIME ZONE 'Africa/Cairo'<=now() THEN RAISE EXCEPTION 'The requested start time has passed.'; END IF;
   FOR occurrence IN SELECT d::date FROM generate_series(r.session_date::timestamp,last_day::timestamp,interval '7 days') d LOOP
     IF public.public_slot_unavailable(occurrence,r.start_time,et)
     OR EXISTS(SELECT 1 FROM public.sessions WHERE session_date=occurrence AND start_time<et AND end_time>r.start_time)
     THEN RAISE EXCEPTION 'One or more requested weeks are no longer available. Please review the current calendar.'; END IF;
   END LOOP;
   PERFORM public.save_session_series(jsonb_build_object('session_date',r.session_date,'start_time',r.start_time,'end_time',et,'student_name',r.student_name,'platform',_platform,'contact',r.contact,'notes',r.notes),NULL,r.frequency<>'once',CASE WHEN r.frequency<>'once' THEN last_day ELSE NULL END);
 END IF;
 UPDATE public.booking_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'declined' END,dismissed_at=NULL WHERE id=_id;
END $$;