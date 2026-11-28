CREATE TABLE public.whatsapp_ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id text NOT NULL UNIQUE,
  sender text NOT NULL,
  kind text NOT NULL,
  body text,
  media_id text,
  media_mime text,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','processing','sending','sent','failed','unresolved')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  reply text,
  worksheet_path text,
  provider_ids text[] NOT NULL DEFAULT '{}',
  error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.whatsapp_ai_jobs TO authenticated;
GRANT ALL ON public.whatsapp_ai_jobs TO service_role;
ALTER TABLE public.whatsapp_ai_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher reads AI replies" ON public.whatsapp_ai_jobs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX whatsapp_ai_jobs_due ON public.whatsapp_ai_jobs (next_attempt_at) WHERE state IN ('queued','processing');
CREATE INDEX whatsapp_ai_jobs_sender ON public.whatsapp_ai_jobs (sender, received_at DESC);

CREATE FUNCTION public.enqueue_whatsapp_ai(_payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m jsonb; k text;
BEGIN
  FOR m IN SELECT * FROM jsonb_array_elements(coalesce(_payload#>'{entry,0,changes,0,value,messages}','[]'::jsonb)) LOOP
    k := m->>'type';
    IF m->>'id' IS NULL OR m->>'from' IS NULL THEN CONTINUE; END IF;
    INSERT INTO public.whatsapp_ai_jobs(message_id,sender,kind,body,media_id,media_mime,received_at)
    VALUES (m->>'id', m->>'from', coalesce(k,'unknown'),
      coalesce(m#>>'{text,body}', m->k->>'caption', m#>>'{interactive,button_reply,title}', m#>>'{button,text}'),
      m->k->>'id', m->k->>'mime_type',
      coalesce(to_timestamp((m->>'timestamp')::double precision), now()))
    ON CONFLICT (message_id) DO NOTHING;
  END LOOP;
END $$;

CREATE FUNCTION public.whatsapp_events_enqueue_ai() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NEW.event = 'whatsapp.message' THEN PERFORM public.enqueue_whatsapp_ai(NEW.payload); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER whatsapp_events_enqueue_ai AFTER INSERT ON public.whatsapp_webhook_events FOR EACH ROW EXECUTE FUNCTION public.whatsapp_events_enqueue_ai();

-- Claim due jobs fairly; stale sends become unresolved instead of being resent.
CREATE FUNCTION public.claim_whatsapp_ai_jobs(_limit integer) RETURNS SETOF public.whatsapp_ai_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.whatsapp_ai_jobs SET state='unresolved', error='Send outcome unknown; review before resending.' WHERE state='sending' AND next_attempt_at < now();
  UPDATE public.whatsapp_ai_jobs SET state='failed', error=coalesce(error,'Too many attempts') WHERE state IN ('queued','processing') AND attempts >= 5;
  RETURN QUERY UPDATE public.whatsapp_ai_jobs j SET state='processing', attempts=j.attempts+1, next_attempt_at=now()+interval '3 minutes'
  WHERE j.id IN (SELECT id FROM public.whatsapp_ai_jobs WHERE state IN ('queued','processing') AND next_attempt_at <= now() ORDER BY next_attempt_at LIMIT _limit FOR UPDATE SKIP LOCKED)
  RETURNING j.*;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_whatsapp_ai(jsonb), public.claim_whatsapp_ai_jobs(integer), public.whatsapp_events_enqueue_ai() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_whatsapp_ai(jsonb), public.claim_whatsapp_ai_jobs(integer) TO service_role;