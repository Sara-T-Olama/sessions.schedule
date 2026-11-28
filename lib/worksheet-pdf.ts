import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const MAP: Record<string, string> = { "²": "^2", "³": "^3", "√": "sqrt", "π": "pi", "θ": "theta", "≤": "<=", "≥": ">=", "≠": "!=", "×": "x", "÷": "/", "−": "-", "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "…": "...", "α": "alpha", "β": "beta", "Δ": "Delta", "λ": "lambda", "μ": "mu", "Ω": "Ohm", "°": " deg", "→": "->", "∞": "infinity", "≈": "~" };

/** Keeps text printable by the built-in PDF font. */
export function toPdfSafe(text: string): string {
  return [...text].map((c) => MAP[c] ?? (c === "\n" || (c >= " " && c <= "~") ? c : "?")).join("");
}

function wrap(line: string, width: number, measure: (s: string) => number): string[] {
  const words = line.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next) > width && cur) { out.push(cur); cur = w; } else cur = next;
  }
  out.push(cur);
  return out;
}

export async function buildWorksheetPdf(title: string, content: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M, size] = [595, 842, 50, 11];
  let page = doc.addPage([W, H]);
  let y = H - M;
  const copper = rgb(0.6, 0.36, 0.2);
  page.drawText(toPdfSafe(title).slice(0, 80), { x: M, y: y - 6, size: 18, font: bold, color: copper });
  y -= 26;
  page.drawText("Eng. Sara T Olama - Mathematics & Physics", { x: M, y, size: 10, font, color: rgb(0.4, 0.4, 0.4) });
  y -= 24;
  for (const raw of toPdfSafe(content).split("\n")) {
    const lines = raw.trim() ? wrap(raw, W - 2 * M, (s) => font.widthOfTextAtSize(s, size)) : [""];
    for (const l of lines) {
      if (y < M) { page = doc.addPage([W, H]); y = H - M; }
      page.drawText(l, { x: M, y, size, font });
      y -= size * 1.5;
    }
  }
  return doc.save();
}
