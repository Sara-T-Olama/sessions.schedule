<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Persist platform identities and user-authored colors in `public.platforms`; unique case-insensitive names and unique immutable colors prevent selection-dependent badge changes.
- Save recurrence through the admin-authorized, security-invoker `save_session_series` database function; materialized weekly rows preserve public schedule reads and atomic future-series edits.
- Apply user-authored badge colors through scoped semantic CSS variables with computed contrasting ink; all application palette values live in global CSS tokens.
- Never assign admin automatically on account creation; existing roles are retained, and any future provisioning requires a trusted administrative process.
- The session alarm (`SessionAlarm`) mounts only inside the admin dashboard and uses Web Audio (no audio assets); due-window logic lives in `src/lib/alarm.ts` so it stays unit-testable.
- Public week tabs share one date-bounded `get_public_schedule` read and the same daily layout; never query private session rows to render future weeks.
- Active teacher-authored time-off rules replace legacy fixed breaks for that weekday/date in both public availability and anonymous booking validation; this prevents hidden defaults from masking saved openings.
- Schedule mutations invalidate all calendar and reminder queries and broadcast a data-free same-origin refresh; visible calendars also refresh every 30 seconds and on focus to cover other devices.
- Public booking requests are private pending records validated against every requested occurrence; only the admin-authorized review RPC materializes approved sessions via save_session_series, so anonymous requests never write calendar sessions.
- Teacher notifications persist dismissal independently of review status and poll under admin RLS, so reloads preserve the teacher’s choices without deleting requests.
- Prayer timing uses the pure-JavaScript Adhan Egyptian calculation and Egypt calendar dates; only the dashboard mounts audio, and timing adjustments remain unit-testable outside the component.
- Prayer alerts use CDN asset pointers for recorded Azan and its opening takbir excerpt; combine coincident prayer/lesson-end alerts and handle browser audio restrictions without simulating the reciter's voice.
- Emergency decisions atomically enqueue WhatsApp template replies via a database trigger; signed callback payloads and per-status timestamps persist in a private inbox, with scheduled recovery and unresolved ambiguous sends to prevent blind resends.
- The WhatsApp AI assistant enqueues inbound messages into `whatsapp_ai_jobs` via an inbox trigger; the webhook acknowledges first and processes jobs via Cloudflare waitUntil (no polling cron), and stale sends become unresolved instead of resending.
