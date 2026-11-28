CREATE TABLE public.booking_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_date date NOT NULL, start_time time NOT NULL,
 duration_minutes integer NOT NULL CHECK (duration_minutes IN (60,90,120)), frequency text NOT NULL CHECK (frequency IN ('once','two_weeks','academic_year')),
 student_name text NOT NULL CHECK (length(btrim(student_name)) BETWEEN 1 AND 100), contact text NOT NULL CHECK (length(btrim(contact)) BETWEEN 1 AND 200), notes text NOT NULL DEFAULT '' CHECK (length(notes)<=1000),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined')), dismissed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.booking_requests TO authenticated;
GRANT INSERT (session_date,start_time,duration_minutes,frequency,student_name,contact,notes) ON public.booking_requests TO anon, authenticated;
GRANT ALL ON public.booking_requests TO service_role;
ALTER TABLE public.booking_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public submits booking requests" ON public.booking_requests FOR INSERT TO anon,authenticated WITH CHECK (status='pending' AND dismissed_at IS NULL);
CREATE POLICY "teacher reads bookings" ON public.booking_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY "teacher reviews bookings" ON public.booking_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE INDEX booking_requests_notifications ON public.booking_requests (created_at DESC) WHERE dismissed_at IS NULL;
CREATE FUNCTION public.booking_last_day(_date date,_frequency text) RETURNS date LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT CASE _frequency WHEN 'two_weeks' THEN _date+7 WHEN 'academic_year' THEN DATE '2027-08-31' ELSE _date END $$;
CREATE FUNCTION public.validate_booking_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE last_day date; occurrence date; et time;
BEGIN
 last_day:=public.booking_last_day(NEW.session_date,NEW.frequency); et:=(NEW.start_time+make_interval(mins=>NEW.duration_minutes))::time;
 IF NEW.session_date<(now() AT TIME ZONE 'Africa/Cairo')::date OR last_day<NEW.session_date OR NEW.session_date>DATE '2027-08-31' OR extract(dow FROM NEW.session_date) IN (5,6) OR NEW.start_time<'07:30' OR et> '22:00' OR et<=NEW.start_time OR (NEW.start_time<'17:00' AND et>'15:30') OR (NEW.session_date+NEW.start_time) AT TIME ZONE 'Africa/Cairo'<=now() THEN RAISE EXCEPTION 'Please choose a future available weekday slot within the academic year and daily hours.'; END IF;
 FOR occurrence IN SELECT d::date FROM generate_series(NEW.session_date::timestamp,last_day::timestamp,interval '7 days') d LOOP
 IF EXISTS(SELECT 1 FROM public.sessions WHERE session_date=occurrence AND start_time<et AND end_time>NEW.start_time) THEN RAISE EXCEPTION 'This time is unavailable on one or more requested weeks. Please choose another slot.'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_public_booking BEFORE INSERT ON public.booking_requests FOR EACH ROW EXECUTE FUNCTION public.validate_booking_request();
CREATE FUNCTION public.review_booking_request(_id uuid,_approve boolean,_platform text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r public.booking_requests; last_day date; occurrence date; et time;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Teacher access only'; END IF;
 LOCK TABLE public.sessions IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO r FROM public.booking_requests WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'This request has already been reviewed or is unavailable.'; END IF;
 IF _approve THEN
 last_day:=public.booking_last_day(r.session_date,r.frequency); et:=(r.start_time+make_interval(mins=>r.duration_minutes))::time;
 IF (r.session_date+r.start_time) AT TIME ZONE 'Africa/Cairo'<=now() THEN RAISE EXCEPTION 'The requested start time has passed.'; END IF;
 FOR occurrence IN SELECT d::date FROM generate_series(r.session_date::timestamp,last_day::timestamp,interval '7 days') d LOOP
 IF EXISTS(SELECT 1 FROM public.sessions WHERE session_date=occurrence AND start_time<et AND end_time>r.start_time) THEN RAISE EXCEPTION 'One or more requested weeks conflict with an existing session.'; END IF;
 END LOOP;
 PERFORM public.save_session_series(jsonb_build_object('session_date',r.session_date,'start_time',r.start_time,'end_time',et,'student_name',r.student_name,'platform',_platform,'contact',r.contact,'notes',r.notes),NULL,r.frequency<>'once',CASE WHEN r.frequency<>'once' THEN last_day ELSE NULL END);
 END IF;
 UPDATE public.booking_requests SET status=CASE WHEN _approve THEN 'approved' ELSE 'declined' END,dismissed_at=NULL WHERE id=_id;
END $$;
REVOKE ALL ON FUNCTION public.review_booking_request(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.review_booking_request(uuid,boolean,text) TO authenticated;
REVOKE UPDATE ON public.booking_requests FROM authenticated;
GRANT UPDATE(dismissed_at) ON public.booking_requests TO authenticated;
ALTER TABLE public.emergency_requests ADD COLUMN whatsapp_number text, ADD COLUMN phone_country text, ADD COLUMN requester_timezone text, ADD COLUMN dismissed_at timestamptz;
ALTER TABLE public.emergency_requests ADD CONSTRAINT emergency_whatsapp_format CHECK (whatsapp_number IS NULL OR whatsapp_number ~ '^\+[1-9][0-9]{7,14}$');
DROP POLICY "anyone can request" ON public.emergency_requests;
CREATE POLICY "anyone can request with WhatsApp" ON public.emergency_requests FOR INSERT TO anon,authenticated WITH CHECK (status='pending' AND dismissed_at IS NULL AND requested_day IN ('Friday','Saturday') AND length(btrim(student_name)) BETWEEN 1 AND 100 AND length(btrim(reason)) BETWEEN 1 AND 1000 AND length(btrim(preferred_hours)) BETWEEN 1 AND 200 AND whatsapp_number IS NOT NULL AND phone_country IS NOT NULL AND length(phone_country)=2 AND requester_timezone IS NOT NULL);
REVOKE INSERT ON public.emergency_requests FROM anon,authenticated;
GRANT INSERT(requested_day,requested_date,preferred_hours,student_name,reason,whatsapp_number,phone_country,requester_timezone) ON public.emergency_requests TO anon,authenticated;
CREATE TABLE public.whatsapp_outbound (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL REFERENCES public.emergency_requests(id), decision text NOT NULL CHECK(decision IN ('approved','declined')), recipient text NOT NULL,
 template_name text NOT NULL, state text NOT NULL DEFAULT 'queued', provider_id text UNIQUE, attempts integer NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(), error text,
 accepted_at timestamptz, sent_at timestamptz, delivered_at timestamptz, read_at timestamptz, failed_at timestamptz, status_errors jsonb, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(request_id,decision)
);
GRANT SELECT ON public.whatsapp_outbound TO authenticated;
GRANT ALL ON public.whatsapp_outbound TO service_role;
ALTER TABLE public.whatsapp_outbound ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher reads WhatsApp replies" ON public.whatsapp_outbound FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.whatsapp_webhook_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), delivery_id text NOT NULL UNIQUE, event text NOT NULL, payload jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), processed_at timestamptz, processing_error text, next_attempt_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.whatsapp_webhook_events TO authenticated;
GRANT ALL ON public.whatsapp_webhook_events TO service_role;
ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher reads WhatsApp inbox" ON public.whatsapp_webhook_events FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.whatsapp_status_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), delivery_id text NOT NULL, item_index integer NOT NULL, provider_id text NOT NULL, status text NOT NULL, provider_at timestamptz NOT NULL, errors jsonb, applied_at timestamptz, UNIQUE(delivery_id,item_index)
);
GRANT SELECT ON public.whatsapp_status_events TO authenticated;
GRANT ALL ON public.whatsapp_status_events TO service_role;
ALTER TABLE public.whatsapp_status_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher reads delivery statuses" ON public.whatsapp_status_events FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.whatsapp_connection_state (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.whatsapp_connection_state TO authenticated;
GRANT ALL ON public.whatsapp_connection_state TO service_role;
ALTER TABLE public.whatsapp_connection_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY "teacher reads WhatsApp connection state" ON public.whatsapp_connection_state FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.queue_emergency_reply() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','declined') AND NEW.whatsapp_number IS NOT NULL THEN
 INSERT INTO public.whatsapp_outbound(request_id,decision,recipient,template_name) VALUES(NEW.id,NEW.status,replace(NEW.whatsapp_number,'+',''),'sara_emergency_'||NEW.status) ON CONFLICT(request_id,decision) DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER queue_emergency_decision AFTER UPDATE OF status ON public.emergency_requests FOR EACH ROW EXECUTE FUNCTION public.queue_emergency_reply();
CREATE FUNCTION public.reconcile_whatsapp_statuses() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.whatsapp_status_events;
BEGIN
 FOR s IN SELECT e.* FROM public.whatsapp_status_events e JOIN public.whatsapp_outbound o ON o.provider_id=e.provider_id WHERE e.applied_at IS NULL ORDER BY e.provider_at FOR UPDATE OF e SKIP LOCKED LIMIT 200 LOOP
 UPDATE public.whatsapp_outbound SET
 sent_at=CASE WHEN s.status='sent' THEN coalesce(sent_at,s.provider_at) ELSE sent_at END,
 delivered_at=CASE WHEN s.status='delivered' THEN coalesce(delivered_at,s.provider_at) ELSE delivered_at END,
 read_at=CASE WHEN s.status='read' THEN coalesce(read_at,s.provider_at) ELSE read_at END,
 failed_at=CASE WHEN s.status='failed' THEN coalesce(failed_at,s.provider_at) ELSE failed_at END,
 status_errors=CASE WHEN s.errors IS NOT NULL THEN s.errors ELSE status_errors END,
 state=CASE WHEN s.status='read' OR read_at IS NOT NULL THEN 'read' WHEN s.status='delivered' OR delivered_at IS NOT NULL THEN 'delivered' WHEN s.status='failed' OR failed_at IS NOT NULL THEN 'failed' WHEN s.status='sent' THEN 'sent' ELSE state END
 WHERE provider_id=s.provider_id;
 UPDATE public.whatsapp_status_events SET applied_at=now() WHERE id=s.id;
 END LOOP;
END $$;
CREATE FUNCTION public.process_whatsapp_inbox(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.whatsapp_webhook_events; v jsonb; s jsonb; i integer:=0; account_event text;
BEGIN
 SELECT * INTO r FROM public.whatsapp_webhook_events WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.processed_at IS NOT NULL THEN RETURN; END IF;
 v:=r.payload #> '{entry,0,changes,0,value}';
 FOR s IN SELECT value FROM jsonb_array_elements(coalesce(v->'statuses','[]'::jsonb)) LOOP
 INSERT INTO public.whatsapp_status_events(delivery_id,item_index,provider_id,status,provider_at,errors) VALUES(r.delivery_id,i,s->>'id',s->>'status',to_timestamp((s->>'timestamp')::double precision),s->'errors') ON CONFLICT(delivery_id,item_index) DO NOTHING; i:=i+1;
 END LOOP;
 IF r.event='whatsapp.account_update' THEN
 account_event:=v->>'event';
 IF account_event IN ('PARTNER_REMOVED','PARTNER_APP_UNINSTALLED','ACCOUNT_OFFBOARDED') OR (account_event='DISABLED_UPDATE' AND v#>>'{ban_info,waba_ban_state}'='DISABLE') OR (account_event='ACCOUNT_DELETED' AND regexp_replace(coalesce(v->>'phone_number',''),'[^0-9]','','g')='966559745691') THEN
 INSERT INTO public.whatsapp_connection_state(key,value) VALUES('sending',jsonb_build_object('paused',true,'reason',account_event)) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now();
 ELSIF account_event='ACCOUNT_RECONNECTED' THEN
 INSERT INTO public.whatsapp_connection_state(key,value) VALUES('sending','{"paused":false}'::jsonb) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now();
 END IF;
 END IF;
 PERFORM public.reconcile_whatsapp_statuses();
 UPDATE public.whatsapp_webhook_events SET processed_at=now(),processing_error=NULL WHERE id=r.id;
END $$;
CREATE FUNCTION public.recover_whatsapp_inbox() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r record;
BEGIN
 FOR r IN SELECT id FROM public.whatsapp_webhook_events WHERE processed_at IS NULL AND next_attempt_at<=now() ORDER BY next_attempt_at LIMIT 10 FOR UPDATE SKIP LOCKED LOOP
 BEGIN PERFORM public.process_whatsapp_inbox(r.id);
 EXCEPTION WHEN OTHERS THEN UPDATE public.whatsapp_webhook_events SET processing_error=SQLERRM,next_attempt_at=now()+interval '5 minutes' WHERE id=r.id; END;
 END LOOP;
 PERFORM public.reconcile_whatsapp_statuses();
END $$;
CREATE FUNCTION public.claim_whatsapp_reply(_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.whatsapp_outbound SET state='sending',attempts=attempts+1,next_attempt_at=now()+interval '10 minutes' WHERE id=_id AND state IN ('queued','waiting_template') AND provider_id IS NULL AND next_attempt_at<=now();
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.reconcile_whatsapp_statuses(),public.process_whatsapp_inbox(uuid),public.recover_whatsapp_inbox(),public.claim_whatsapp_reply(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_whatsapp_statuses(),public.process_whatsapp_inbox(uuid),public.recover_whatsapp_inbox(),public.claim_whatsapp_reply(uuid) TO service_role;
CREATE INDEX whatsapp_pending_events ON public.whatsapp_webhook_events(next_attempt_at) WHERE processed_at IS NULL;
CREATE INDEX whatsapp_pending_replies ON public.whatsapp_outbound(next_attempt_at) WHERE state IN ('queued','waiting_template');