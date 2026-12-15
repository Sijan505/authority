import { deflateSync } from "node:zlib";

/**
 * A small streaming PDF writer for plain text reports (the database backup): A4 pages, Courier
 * (fixed width, so lines wrap by character count), regular and bold. Pages are written as they
 * fill, so a large report never sits in memory whole.
 *
 * The built-in PDF fonts cover Latin-1 only; other characters (for example Devanagari) print as
 * "?". The JSON backup keeps every character exactly.
 */
const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 40;
const SIZE = 8;
const LEADING = 10.5;
export const PDF_LINE_CHARS = Math.floor((PAGE_W - 2 * MARGIN) / (SIZE * 0.6));
const LINES_PER_PAGE = Math.floor((PAGE_H - 2 * MARGIN - 14) / LEADING);

const latin1 = (s: string) =>
  s.replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, "?");
const esc = (s: string) => latin1(s).replace(/[\\()]/g, (c) => `\\${c}`);

/** Splits text into lines of at most `width` characters, keeping its own line breaks. */
export function wrap(text: string, width = PDF_LINE_CHARS) {
  const out: string[] = [];
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    let line = raw.replace(/\t/g, "  ");
    if (!line) out.push("");
    while (line.length > 0) {
      if (line.length <= width) {
        out.push(line);
        break;
      }
      const cut = line.lastIndexOf(" ", width);
      const at = cut > width * 0.5 ? cut : width;
      out.push(line.slice(0, at));
      line = line.slice(at).replace(/^ /, "");
    }
  }
  return out;
}

export class PdfWriter {
  private offset = 0;
  private offsets: number[] = [];
  private kids: number[] = [];
  private nextId = 5; // 1 catalog, 2 page tree, 3 Courier, 4 Courier-Bold
  private lines: { text: string; bold: boolean }[] = [];
  private pageNo = 0;

  constructor(
    private push: (chunk: Uint8Array) => void,
    private footer: string,
  ) {
    this.raw("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
    this.object(
      3,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
    );
    this.object(
      4,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
    );
  }

  private raw(s: string | Uint8Array) {
    const b = typeof s === "string" ? Buffer.from(s, "latin1") : s;
    this.offset += b.length;
    this.push(b);
  }

  private object(id: number, body: string, stream?: Uint8Array) {
    this.offsets[id] = this.offset;
    this.raw(`${id} 0 obj\n${body}\n`);
    if (stream) {
      this.raw("stream\n");
      this.raw(stream);
      this.raw("\nendstream\n");
    }
    this.raw("endobj\n");
  }

  /** Adds text, wrapped to the page width. Bold for headings. */
  text(text: string, bold = false) {
    for (const line of wrap(text)) this.line(line, bold);
  }

  /** Keeps a heading with what follows it: breaks first if fewer than `lines` remain. */
  keep(lines: number) {
    if (this.lines.length && this.lines.length + lines > LINES_PER_PAGE)
      this.flushPage();
  }

  private line(text: string, bold: boolean) {
    this.lines.push({ text, bold });
    if (this.lines.length >= LINES_PER_PAGE) this.flushPage();
  }

  private flushPage() {
    this.pageNo += 1;
    let y = PAGE_H - MARGIN - SIZE;
    let ops = "BT\n";
    for (const l of this.lines) {
      ops += `/${l.bold ? "F2" : "F1"} ${SIZE} Tf 1 0 0 1 ${MARGIN} ${y.toFixed(1)} Tm (${esc(l.text)}) Tj\n`;
      y -= LEADING;
    }
    ops += `/F1 7 Tf 1 0 0 1 ${MARGIN} ${MARGIN - 18} Tm (${esc(`${this.footer}  -  page ${this.pageNo}`)}) Tj\nET\n`;
    const content = deflateSync(Buffer.from(ops, "latin1"));
    const contentId = this.nextId++;
    const pageId = this.nextId++;
    this.object(
      contentId,
      `<< /Length ${content.length} /Filter /FlateDecode >>`,
      content,
    );
    this.object(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    this.kids.push(pageId);
    this.lines = [];
  }

  /** Writes the last page, the page tree and the cross-reference table. */
  end() {
    if (this.lines.length || this.kids.length === 0) this.flushPage();
    this.object(
      2,
      `<< /Type /Pages /Kids [${this.kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${this.kids.length} >>`,
    );
    this.object(1, "<< /Type /Catalog /Pages 2 0 R >>");
    const xref = this.offset;
    const count = this.nextId;
    let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
    for (let i = 1; i < count; i++)
      table += `${String(this.offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`;
    this.raw(
      `${table}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
    );
  }
}
