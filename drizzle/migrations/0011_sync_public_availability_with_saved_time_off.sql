CREATE OR REPLACE FUNCTION public.public_slot_unavailable(_date date, _st time, _et time)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
 SELECT _date IS NULL OR _st IS NULL OR _et IS NULL OR _et <= _st
 OR _st < '07:50'::time OR _et > '22:00'::time
 OR extract(dow FROM _date) IN (5,6)
 OR CASE WHEN EXISTS (
   SELECT 1 FROM public.time_off t WHERE t.weekday=extract(dow FROM _date)
     AND _date>=t.from_date AND (t.to_date IS NULL OR _date<=t.to_date)
 ) THEN EXISTS (
   SELECT 1 FROM public.time_off t WHERE t.weekday=extract(dow FROM _date)
     AND _date>=t.from_date AND (t.to_date IS NULL OR _date<=t.to_date)
     AND _st<t.end_time AND _et>t.start_time
 ) ELSE EXISTS (
   SELECT 1 FROM (VALUES (0,'15:30'::time,'16:00'::time),(0,'18:00','20:00'),(1,'14:00','16:00'),(2,'14:00','16:00'),(2,'18:30','20:00'),(3,'14:00','16:00'),(3,'18:00','20:00'),(4,'14:00','16:00')) b(dow,s,e)
   WHERE b.dow=extract(dow FROM _date) AND _st<b.e AND _et>b.s
 ) END;
$$;
REVOKE ALL ON FUNCTION public.public_slot_unavailable(date,time,time) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_slot_unavailable(date,time,time) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.overlaps_break(_date date, _st time, _et time)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
 SELECT _st < '07:50'::time OR _et > '22:00'::time
 OR (NOT public.has_role(auth.uid(), 'admin') AND public.public_slot_unavailable(_date,_st,_et));
$$;

CREATE OR REPLACE FUNCTION public.validate_booking_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE last_day date; occurrence date; et time;
BEGIN
 last_day:=public.booking_last_day(NEW.session_date,NEW.frequency);
 et:=(NEW.start_time+make_interval(mins=>NEW.duration_minutes))::time;
 IF NEW.session_date<(now() AT TIME ZONE 'Africa/Cairo')::date
 OR last_day<NEW.session_date OR NEW.session_date>DATE '2027-08-31'
 OR (NEW.session_date+NEW.start_time) AT TIME ZONE 'Africa/Cairo'<=now()
 THEN RAISE EXCEPTION 'Please choose a future available weekday slot within the academic year and daily hours.'; END IF;
 FOR occurrence IN SELECT d::date FROM generate_series(NEW.session_date::timestamp,last_day::timestamp,interval '7 days') d LOOP
   IF public.public_slot_unavailable(occurrence,NEW.start_time,et)
   OR EXISTS(SELECT 1 FROM public.sessions WHERE session_date=occurrence AND start_time<et AND end_time>NEW.start_time)
   THEN RAISE EXCEPTION 'This time is unavailable on one or more requested weeks. Please choose another slot.'; END IF;
 END LOOP;
 RETURN NEW;
END $$;