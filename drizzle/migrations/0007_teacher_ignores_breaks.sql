CREATE OR REPLACE FUNCTION public.overlaps_break(_date date, _st time, _et time) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT _st < '08:00'::time
 OR (NOT public.has_role(auth.uid(), 'admin') AND (
   EXISTS (SELECT 1 FROM (VALUES (0,'15:30'::time,'16:00'::time),(0,'18:00','20:00'),(1,'14:00','16:00'),(2,'14:00','16:00'),(2,'18:30','20:00'),(3,'14:00','16:00'),(3,'18:00','20:00'),(4,'14:00','16:00')) b(dow,s,e) WHERE b.dow=extract(dow FROM _date) AND _st<b.e AND _et>b.s)
   OR EXISTS (SELECT 1 FROM public.time_off t WHERE t.weekday=extract(dow FROM _date) AND _date>=t.from_date AND (t.to_date IS NULL OR _date<=t.to_date) AND _st<t.end_time AND _et>t.start_time)))
$$;