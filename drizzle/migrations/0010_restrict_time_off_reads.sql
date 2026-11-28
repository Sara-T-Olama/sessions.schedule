DROP POLICY IF EXISTS "Anyone can see time off" ON public.time_off;
REVOKE SELECT ON public.time_off FROM anon;
CREATE OR REPLACE FUNCTION public.get_public_time_off(_from date, _to date)
RETURNS TABLE(id uuid, weekday smallint, start_time time, end_time time, from_date date, to_date date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.id, t.weekday, t.start_time, t.end_time, t.from_date, t.to_date
  FROM public.time_off t
  WHERE _from IS NOT NULL AND _to IS NOT NULL AND _to >= _from AND _to - _from <= 31
    AND t.from_date <= _to AND (t.to_date IS NULL OR t.to_date >= _from)
$$;
REVOKE ALL ON FUNCTION public.get_public_time_off(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_time_off(date, date) TO anon, authenticated;