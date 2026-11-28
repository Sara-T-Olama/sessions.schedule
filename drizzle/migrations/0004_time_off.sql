CREATE TABLE public.time_off (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
 start_time time NOT NULL,
 end_time time NOT NULL CHECK (end_time > start_time),
 from_date date NOT NULL,
 to_date date,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (to_date IS NULL OR to_date >= from_date)
);
GRANT SELECT ON public.time_off TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_off TO authenticated;
GRANT ALL ON public.time_off TO service_role;
ALTER TABLE public.time_off ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can see time off" ON public.time_off FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Teacher manages time off" ON public.time_off FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.overlaps_break(_date date, _st time, _et time) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT EXISTS (SELECT 1 FROM (VALUES (0,'15:30'::time,'16:00'::time),(0,'18:00','20:00'),(1,'14:00','16:00'),(2,'14:00','16:00'),(2,'18:00','20:00'),(3,'14:00','16:00'),(3,'18:00','20:00'),(4,'14:00','16:00')) b(dow,s,e) WHERE b.dow=extract(dow FROM _date) AND _st<b.e AND _et>b.s)
 OR EXISTS (SELECT 1 FROM public.time_off t WHERE t.weekday=extract(dow FROM _date) AND _date>=t.from_date AND (t.to_date IS NULL OR _date<=t.to_date) AND _st<t.end_time AND _et>t.start_time)
$$;