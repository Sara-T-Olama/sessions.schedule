import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
export const Route=createFileRoute('/api/public/whatsapp/recover')({server:{handlers:{POST:async({request})=>{
  const denied=await authenticateCronRequest(request);if(denied)return denied;
  try{const {sendQueuedReply}=await import('@/lib/whatsapp.server');await sendQueuedReply();return Response.json({ok:true});}catch(e){console.error('WhatsApp recovery failed',e);return new Response('Recovery failed',{status:500});}
}}}});