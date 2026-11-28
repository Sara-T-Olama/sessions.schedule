import { createOpenAI } from "@ai-sdk/openai";
import { NoObjectGeneratedError, Output, streamText, type ModelMessage } from "ai";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildWorksheetPdf } from "./worksheet-pdf";
import { splitReply } from "./whatsapp-ai-split";

const WA = "https://connector-gateway.lovable.dev/whatsapp";
const MODEL = "openai/gpt-6-astra";
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const SITE = "https://eng-sara-t-olama-sessions.lovable.app";

const INSTRUCTIONS = `You are the WhatsApp assistant of Eng. Sara T Olama, a Mathematics and Physics teacher for all grades and all school systems (national, IGCSE, American, IB, etc.).
Reply in the same language the person writes in, warmly and concisely, as WhatsApp text (no markdown tables; use *bold* sparingly).
You can:
- Create worksheets / practice sheets on any maths or physics topic. When asked, put the sheet in "worksheet" (title + full content with numbered questions and an answer key at the end). Write worksheet content in English using plain-text maths (x^2, sqrt(x), pi, <=, theta). Keep "reply" a short note that the sheet is attached.
- Correct homework from photos or text: check every answer, mark correct/incorrect, explain mistakes step by step and give the right answer.
- Answer booking questions: lessons are 60, 90 or 120 minutes, Sunday to Thursday, roughly 7:50 AM to 10:00 PM Egypt time. Friday and Saturday are off (emergency weekend slots can be requested on the website). Students book or request slots at ${SITE} — the teacher confirms each request. Never promise a specific slot is free.
- Help with any other study request politely. If something needs the teacher personally (payments, complaints, cancellations), say Eng. Sara will follow up.
Set "worksheet" to null unless a sheet is requested.`;

const schema = z.object({
  reply: z.string(),
  worksheet: z.object({ title: z.string(), content: z.string() }).nullable(),
});

function keys() {
  const key = process.env["WHATSAPP_API_KEY"], auth = process.env["LOVABLE_API_KEY"];
  if (!key || !auth) throw new Error("WhatsApp or AI connection is not configured");
  return { key, auth };
}

async function wa(path: string, init: RequestInit = {}) {
  const { key, auth } = keys();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${auth}`);
  headers.set("X-Connection-Api-Key", key);
  return fetch(`${WA}${path}`, { ...init, headers });
}

async function downloadMedia(mediaId: string): Promise<{ data: Uint8Array; mime: string }> {
  const meta = await wa(`/media/${encodeURIComponent(mediaId)}`);
  const metaText = await meta.text();
  if (!meta.ok) throw new Error(`Media lookup failed [${meta.status}]: ${metaText}`);
  const info = JSON.parse(metaText) as { url: string; mime_type: string; file_size?: number };
  if ((info.file_size ?? 0) > MAX_MEDIA_BYTES) throw new Error("Media file too large");
  const res = await wa("/media_download", { headers: { "X-WhatsApp-Media-URL": info.url } });
  if (!res.ok || !res.body) throw new Error(`Media download failed [${res.status}]: ${await res.text()}`);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_MEDIA_BYTES) { await reader.cancel(); throw new Error("Media file too large"); }
    chunks.push(value);
  }
  const data = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { data.set(c, o); o += c.byteLength; }
  return { data, mime: res.headers.get("Content-Type") ?? info.mime_type };
}

type Job = { id: string; message_id: string; sender: string; kind: string; body: string | null; media_id: string | null; media_mime: string | null; received_at: string };

async function buildMessages(job: Job): Promise<ModelMessage[]> {
  const hist = await supabaseAdmin.from("whatsapp_ai_jobs").select("body,reply,kind").eq("sender", job.sender).eq("state", "sent").lt("received_at", job.received_at).order("received_at", { ascending: false }).limit(6);
  if (hist.error) throw hist.error;
  const messages: ModelMessage[] = [];
  for (const h of (hist.data ?? []).reverse()) {
    messages.push({ role: "user", content: h.body || `[sent a ${h.kind}]` });
    if (h.reply) messages.push({ role: "assistant", content: h.reply });
  }
  const content: Array<{ type: "text"; text: string } | { type: "image"; image: Uint8Array; mediaType: string } | { type: "file"; data: Uint8Array; mediaType: string; filename: string }> = [];
  if (job.media_id && (job.kind === "image" || (job.kind === "document" && job.media_mime === "application/pdf"))) {
    const media = await downloadMedia(job.media_id);
    if (job.kind === "image") content.push({ type: "image", image: media.data, mediaType: media.mime });
    else content.push({ type: "file", data: media.data, mediaType: "application/pdf", filename: "homework.pdf" });
  }
  const text = job.body?.trim() || (content.length ? "Please correct this homework." : `[The person sent a ${job.kind} message that cannot be read. Ask them to send text or a photo.]`);
  content.push({ type: "text", text });
  messages.push({ role: "user", content });
  return messages;
}

async function askAI(messages: ModelMessage[]) {
  const { auth } = keys();
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey: auth,
    headers: { "Lovable-API-Key": auth, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(MODEL),
    instructions: INSTRUCTIONS,
    messages,
    output: Output.object({ schema }),
    providerOptions: { openai: { store: false, forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", include: ["reasoning.encrypted_content"] } },
  });
  try {
    return await result.output;
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e) && e.text) return { reply: e.text.slice(0, 3500), worksheet: null };
    throw e;
  }
}

async function send(to: string, payload: Record<string, unknown>) {
  const res = await wa("/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to, ...payload }) });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`WhatsApp send failed [${res.status}]: ${text}`), { definite: true });
  const id = (JSON.parse(text) as { messages?: { id: string }[] }).messages?.[0]?.id;
  if (!id) throw new Error("WhatsApp returned no message ID");
  return id;
}

async function update(id: string, values: import("@/integrations/supabase/types").Database["public"]["Tables"]["whatsapp_ai_jobs"]["Update"]) {
  const u = await supabaseAdmin.from("whatsapp_ai_jobs").update(values).eq("id", id);
  if (u.error) throw u.error;
}

async function processJob(job: Job) {
  let result: z.infer<typeof schema>;
  let worksheetPath: string | null = null;
  try {
    result = await askAI(await buildMessages(job));
    if (result.worksheet) {
      const pdf = await buildWorksheetPdf(result.worksheet.title, result.worksheet.content);
      worksheetPath = `${job.message_id.replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`;
      const up = await supabaseAdmin.storage.from("worksheets").upload(worksheetPath, pdf, { contentType: "application/pdf", upsert: true });
      if (up.error) throw up.error;
    }
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    const terminal = status !== undefined && status !== 429 && status < 500;
    await update(job.id, { state: terminal ? "failed" : "queued", error: e instanceof Error ? e.message : String(e), next_attempt_at: new Date(Date.now() + 120_000 * job_attempt_backoff()).toISOString() });
    return;
  }
  // From here on, sends are not blindly retried.
  await update(job.id, { state: "sending", reply: result.reply, worksheet_path: worksheetPath, next_attempt_at: new Date(Date.now() + 600_000).toISOString() });
  const ids: string[] = [];
  try {
    for (const chunk of splitReply(result.reply)) ids.push(await send(job.sender, { type: "text", text: { body: chunk } }));
    if (worksheetPath && result.worksheet) {
      const signed = await supabaseAdmin.storage.from("worksheets").createSignedUrl(worksheetPath, 60 * 60 * 24 * 7);
      if (signed.error) throw signed.error;
      const filename = `${result.worksheet.title.replace(/[^\w\s-]/g, "").trim().slice(0, 60) || "Worksheet"}.pdf`;
      ids.push(await send(job.sender, { type: "document", document: { link: signed.data.signedUrl, filename } }));
    }
    await update(job.id, { state: "sent", provider_ids: ids, completed_at: new Date().toISOString(), error: null });
  } catch (e) {
    const definite = (e as { definite?: boolean }).definite && ids.length === 0;
    await update(job.id, { state: definite ? "failed" : "unresolved", provider_ids: ids, error: e instanceof Error ? e.message : String(e) });
  }
}
function job_attempt_backoff() { return 1 + Math.floor(Math.random() * 2); }

/** Processes a small batch of queued WhatsApp AI replies. */
export async function runWhatsAppAi(limit = 3) {
  const paused = await supabaseAdmin.from("whatsapp_connection_state").select("value").eq("key", "sending").maybeSingle();
  if (paused.error) throw paused.error;
  if ((paused.data?.value as { paused?: boolean } | null)?.paused) return 0;
  const claim = await supabaseAdmin.rpc("claim_whatsapp_ai_jobs", { _limit: limit });
  if (claim.error) throw claim.error;
  const jobs = (claim.data ?? []) as Job[];
  await Promise.all(jobs.map(processJob));
  return jobs.length;
}
