import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";

const channelName = "schedule-updated";
const scheduleKeys = ["sessions", "time-off", "public-schedule", "public-time-off", "alarm-sessions", "prayer-sessions"];

export const scheduleRefreshOptions = {
  staleTime: 0,
  refetchOnMount: "always" as const,
  refetchOnWindowFocus: "always" as const,
  refetchInterval: 30_000,
};

export async function invalidateSchedule(client: QueryClient) {
  await Promise.all(scheduleKeys.map((key) => client.invalidateQueries({ queryKey: [key] })));
}

/** No private records are broadcast: other tabs re-read through their own permissions. */
export async function notifyScheduleChanged(client: QueryClient) {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage("updated");
    channel.close();
  }
  await invalidateSchedule(client);
}

export function useScheduleSync(client: QueryClient) {
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(channelName);
    channel.onmessage = () => { void invalidateSchedule(client); };
    return () => channel.close();
  }, [client]);
}