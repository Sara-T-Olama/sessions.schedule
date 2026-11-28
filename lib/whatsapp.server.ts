import { supabaseAdmin } from '@/integrations/supabase/client.server';
import type { Json } from '@/integrations/supabase/types';
async function gateway(path:string, body?:unknown){
  const key=process.env['WHATSAPP_API_KEY'],auth=process.env['LOVABLE_API_KEY'];
  if(!key||!auth)throw new Error('WhatsApp connection is not configured');
  const r=await fetch(`https://connector-gateway.lovable.dev/whatsapp${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${auth}`,'X-Connection-Api-Key':key,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(2500)});
  const text=await r.text();if(!r.ok){console.error(`WhatsApp request failed [${r.status}]: ${text}`);throw new Error(`WhatsApp request failed [${r.status}]: ${text}`);}return JSON.parse(text);
}
export async function recoverWhatsApp(){const {error}=await supabaseAdmin.rpc('recover_whatsapp_inbox');if(error)throw error;}
export async function sendQueuedReply(id?:string){
  await recoverWhatsApp();
  const paused=await supabaseAdmin.from('whatsapp_connection_state').select('value').eq('key','sending').maybeSingle();if(paused.error)throw paused.error;if((paused.data?.value as {paused?:boolean})?.paused)return {message:'WhatsApp sending is paused. Check the connection.'};
  // Stale sends are ambiguous, not automatically resent.
  const stale=await supabaseAdmin.from('whatsapp_outbound').update({state:'unresolved',error:'Send outcome unknown. Review delivery records before retrying.'}).eq('state','sending').lt('next_attempt_at',new Date().toISOString());if(stale.error)throw stale.error;
  let query=supabaseAdmin.from('whatsapp_outbound').select('*').in('state',['queued','waiting_template']).lte('next_attempt_at',new Date().toISOString()).order('next_attempt_at').limit(1);if(id)query=query.eq('request_id',id);
  const rows=await query;if(rows.error)throw rows.error;const row=rows.data?.[0];if(!row)return {message:'Decision saved.'};
  const templates=await gateway('/message_templates?limit=100');
  const approved=templates.data?.some((t:{name:string;status:string;language:string})=>t.name===row.template_name&&t.status==='APPROVED'&&t.language==='en_US');
  if(!approved){const u=await supabaseAdmin.from('whatsapp_outbound').update({state:'waiting_template',error:'Waiting for Meta template approval',next_attempt_at:new Date(Date.now()+300_000).toISOString()}).eq('id',row.id).in('state',['queued','waiting_template']);if(u.error)throw u.error;return {message:'Decision saved. WhatsApp reply queued until Meta approves the message.'};}
  const claim=await supabaseAdmin.rpc('claim_whatsapp_reply',{_id:row.id});if(claim.error)throw claim.error;if(!claim.data)return {message:'Reply already being processed.'};
  let response;
  try{response=await gateway('/messages',{messaging_product:'whatsapp',to:row.recipient,type:'template',template:{name:row.template_name,language:{code:'en_US'}}});}
  catch(e){const message=e instanceof Error?e.message:'Unknown send error';const definite=message.startsWith('WhatsApp request failed [');const u=await supabaseAdmin.from('whatsapp_outbound').update({state:definite?'failed':'unresolved',error:message}).eq('id',row.id);if(u.error)throw u.error;return {message};}
  const providerId=response.messages?.[0]?.id;
  if(!providerId){const u=await supabaseAdmin.from('whatsapp_outbound').update({state:'unresolved',error:'No message ID returned; do not resend without review.'}).eq('id',row.id);if(u.error)throw u.error;throw new Error('WhatsApp returned no message ID');}
  const u=await supabaseAdmin.from('whatsapp_outbound').update({provider_id:providerId,state:'accepted',accepted_at:new Date().toISOString(),error:null}).eq('id',row.id);if(u.error)throw u.error;
  await recoverWhatsApp();return {message:'Decision saved. WhatsApp accepted the reply; delivery is awaiting confirmation.'};
}
export async function receiveWhatsApp(delivery:string,event:string,payload:Json){
  const insert=await supabaseAdmin.from('whatsapp_webhook_events').upsert({delivery_id:delivery,event,payload},{onConflict:'delivery_id',ignoreDuplicates:true});if(insert.error)throw insert.error;
  const row=await supabaseAdmin.from('whatsapp_webhook_events').select('id,processed_at').eq('delivery_id',delivery).single();if(row.error)throw row.error;
  if(!row.data.processed_at){const process=await supabaseAdmin.rpc('process_whatsapp_inbox',{_id:row.data.id});if(process.error){const u=await supabaseAdmin.from('whatsapp_webhook_events').update({processing_error:process.error.message,next_attempt_at:new Date(Date.now()+300_000).toISOString()}).eq('id',row.data.id);if(u.error)throw u.error;throw process.error;}}
  await recoverWhatsApp();
}