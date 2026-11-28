import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Palette, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { platformStyle, validatePlatform } from "@/lib/platforms";

export function usePlatforms() {
  return useQuery({ queryKey: ["platforms"], queryFn: async () => {
    const { data, error } = await supabase.from("platforms").select("*").order("name");
    if (error) throw error;
    return data;
  } });
}

export function PlatformManager({ onAdded }: { onAdded?: (name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#b76e79");
  const [busy, setBusy] = useState(false);
  const query = usePlatforms();
  const qc = useQueryClient();
  const add = async () => {
    const error = validatePlatform(name, color, query.data ?? []);
    if (error) { toast.error(error); return; }
    setBusy(true);
    try {
      const { error: failure } = await supabase.from("platforms").insert({ name: name.trim(), color: color.toLowerCase() });
      if (failure) throw failure;
      await qc.invalidateQueries({ queryKey: ["platforms"] });
      onAdded?.(name.trim()); setName(""); toast.success("Platform saved");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save platform. The name and color must be unique."); }
    finally { setBusy(false); }
  };
  return <>
    <Button type="button" variant="outline" onClick={() => setOpen(true)} className="gap-2"><Palette className="h-4 w-4" /> Platforms</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Platform manager</DialogTitle></DialogHeader>
        <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto py-2">
          {(query.data ?? []).map((p) => <span key={p.id} style={platformStyle(p.color)} className="platform-badge rounded-full px-3 py-1 text-sm font-semibold">{p.name}</span>)}
          {query.isError && <p role="alert" className="text-sm text-destructive">Platforms could not be loaded.</p>}
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor="platform-name">New platform name</Label><Input id="platform-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="School Name, Private, Teams…" /></div>
          <div className="flex items-center justify-between gap-3"><Label htmlFor="platform-color">Badge color</Label><Input id="platform-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer p-1" /></div>
          <Button type="button" onClick={add} disabled={busy || query.isLoading || query.isError} className="w-full gap-2"><Plus className="h-4 w-4" />{busy ? "Saving…" : "Add platform"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}