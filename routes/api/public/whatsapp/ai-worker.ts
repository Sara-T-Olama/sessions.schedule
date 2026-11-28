import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/whatsapp/ai-worker")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runWhatsAppAi } = await import("@/lib/whatsapp-ai.server");
          const { sendQueuedReply } = await import("@/lib/whatsapp.server");
          const handled = await runWhatsAppAi();
          await sendQueuedReply().catch((e) => console.error("Decision reply recovery failed", e));
          return Response.json({ ok: true, handled });
        } catch (e) {
          console.error("WhatsApp AI worker failed", e);
          return new Response("Worker failed", { status: 500 });
        }
      },
    },
  },
});
