import type { CSSProperties } from "react";
import type { Tables } from "@/integrations/supabase/types";

export type Platform = Tables<"platforms">;
export const platformNameKey = (name: string) => name.trim().toLowerCase();
export function validatePlatform(name: string, color: string, platforms: Platform[]): string | null {
  if (!name.trim() || name.trim().length > 100) return "Enter a platform name (up to 100 characters).";
  if (!/^#[0-9a-f]{6}$/i.test(color)) return "Choose a badge color.";
  if (platforms.some((p) => platformNameKey(p.name) === platformNameKey(name))) return "This platform is already saved.";
  if (platforms.some((p) => p.color.toLowerCase() === color.toLowerCase())) return "That color belongs to another platform. Choose a unique color.";
  return null;
}
// User-authored colors are data, applied only through scoped semantic CSS variables.
export function platformStyle(color?: string): CSSProperties {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return {};
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = (rgb[0] ?? 0) * 0.2126 + (rgb[1] ?? 0) * 0.7152 + (rgb[2] ?? 0) * 0.0722;
  return { "--platform-color": color, "--platform-ink": luminance > 0.179 ? "var(--badge-dark-ink)" : "var(--badge-white-ink)" } as CSSProperties;
}