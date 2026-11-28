import { describe, expect, it } from "vitest";
import { buildWorksheetPdf, toPdfSafe } from "./worksheet-pdf";
import { splitReply } from "./whatsapp-ai-split";

describe("WhatsApp AI helpers", () => {
  it("converts maths symbols to printable text", () => {
    expect(toPdfSafe("x² + √9 ≤ π")).toBe("x^2 + sqrt9 <= pi");
  });
  it("builds a multi-page worksheet PDF", async () => {
    const pdf = await buildWorksheetPdf("Algebra", Array.from({ length: 120 }, (_, i) => `${i + 1}. Solve 2x + ${i} = 0`).join("\n"));
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
  });
  it("splits long replies under the WhatsApp limit", () => {
    const parts = splitReply("a".repeat(9000));
    expect(parts.every((p) => p.length <= 3800)).toBe(true);
    expect(parts.join("").length).toBe(9000);
  });
});
