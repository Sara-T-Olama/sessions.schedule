import { describe, expect, it } from "vitest";
import { supabase } from "@/integrations/supabase/client";

describe("live sign-in-only security", () => {
  it("matches the saved Tuesday openings and blocks the teacher's saved break", async () => {
    for (const [start, end, blocked] of [["14:00", "15:00", false], ["18:30", "19:30", false], ["15:00", "16:00", true]] as const) {
      const { data, error } = await supabase.rpc("public_slot_unavailable", { _date: "2026-12-01", _st: start, _et: end });
      expect(error).toBeNull();
      expect(data).toBe(blocked);
    }
  });
  it("keeps direct time-off records private to teachers", async () => {
    const { data } = await supabase.from("time_off").select("id");
    expect(data ?? []).toEqual([]);
  });
  it("does not allow anonymous booking approval after restoring teacher review permissions", async () => {
    const { error } = await supabase.rpc("review_booking_request", { _id: "00000000-0000-0000-0000-000000000001", _approve: true, _platform: "Private" });
    expect(error).not.toBeNull();
  });
  it("returns public three-week sessions without student names", async () => {
    const { data, error } = await supabase.rpc("get_public_schedule", {
      _from: "2026-10-23", _to: "2026-11-12",
    });
    expect(error).toBeNull();
    expect((data ?? []).length).toBeGreaterThan(0);
    for (const row of data ?? []) {
      expect(row).not.toHaveProperty("student_name");
      expect(row).not.toHaveProperty("student_id");
      expect(row.session_date >= "2026-10-23" && row.session_date <= "2026-11-12").toBe(true);
    }
  });

  it("rejects registration at the auth service, not only in the UI", async () => {
    const { error } = await supabase.auth.signUp({
      email: "registration-disabled-check@example.invalid",
      password: "DisabledSignupCheck-2026!",
    });
    expect(error?.code).toBe("signup_disabled");
  });
  it("rejects unauthenticated weekly-session creation", async () => {
    const { data, error } = await supabase.rpc("save_session_series", {
      _session: { session_date: "2027-07-18", start_time: "17:00", end_time: "18:00", student_name: "Denied request", platform: "Private" },
      _weekly: true, _until: "2027-08-08",
    });
    expect(data).toBeNull();
    expect(error).not.toBeNull();
    expect(error?.code).toBe("42501");
  });
});