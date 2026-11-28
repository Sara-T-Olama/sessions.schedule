import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const reviewEmergency=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input:unknown)=>z.object({id:z.string().uuid(),status:z.enum(['approved','declined'])}).parse(input)).handler(async({data,context})=>{
  const role=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(role.error||!role.data)throw new Error('Teacher access only');
  const update=await context.supabase.from('emergency_requests').update({status:data.status,dismissed_at:null}).eq('id',data.id).eq('status','pending').select('id').single();if(update.error)throw update.error;
  const {sendQueuedReply}=await import('./whatsapp.server');return sendQueuedReply(data.id);
});