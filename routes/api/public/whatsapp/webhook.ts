import { createFileRoute } from '@tanstack/react-router';
import { verifyWebhookRequest } from '@lovable.dev/webhooks-js';
import type { Json } from '@/integrations/supabase/types';
export const Route=createFileRoute('/api/public/whatsapp/webhook')({server:{handlers:{POST:async({request})=>{
  const secret=process.env['WHATSAPP_API_KEY'];if(!secret)return new Response('Not configured',{status:503});
  const delivery=request.headers.get('X-Lovable-Delivery'),event=request.headers.get('X-Lovable-Event');if(!delivery?.trim()||!event?.trim())return new Response('Missing delivery headers',{status:400});
  let payload:Json;
  try{({payload}=await verifyWebhookRequest<Json>({req:request,secret,maxBodyBytes:4*1024*1024}));}catch{return new Response('Invalid signature',{status:401});}
  try{const {receiveWhatsApp}=await import('@/lib/whatsapp.server');await receiveWhatsApp(delivery,event,payload);const {runInBackground}=await import('@/lib/background');runInBackground((async()=>{const {runWhatsAppAi}=await import('@/lib/whatsapp-ai.server');await runWhatsAppAi();})());return new Response('ok');}catch(e){console.error('WhatsApp callback processing failed',e);return new Response('Receipt processing failed',{status:500});}
}}}});