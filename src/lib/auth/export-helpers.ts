import { EvaluatedLine } from "@/engine";
import { SheetDocument } from "@/types/sheets";

export type ExportFormatId = "md" | "pdf" | "csv" | "png" | "json";

export const ALL_EXPORT_FORMATS: ReadonlyArray<{
  readonly id: ExportFormatId;
  readonly label: string;
  readonly extension: string;
}> = [
  { id: "md", label: "Markdown (.md)", extension: ".md" },
  { id: "pdf", label: "PDF-Dokument (.pdf)", extension: ".pdf" },
  { id: "csv", label: "CSV-Tabelle (.csv)", extension: ".csv" },
  { id: "png", label: "Bild (.png)", extension: ".png" },
  { id: "json", label: "JSON-Daten (.json)", extension: ".json" },
];

function sanitizeFilename(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9äöüß_-]+/gi, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "tapy-sheet";
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  if (typeof window === "undefined") return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function buildMarkdownExport(
  sheet: SheetDocument,
  evaluatedLines: ReadonlyArray<EvaluatedLine>,
  formattedTotal: string
): string {
  const rows = evaluatedLines.map((line) => {
    const res = line.calculationResult;
    if (res.status === "Success") {
      return `${line.rawText}  =>  **${res.formattedResultString}**`;
    }
    return line.rawText;
  });
  return `# ${sheet.title}\n\n${rows.join("\n")}\n\n---\n**Total: ${formattedTotal}**\n`;
}

export function buildCsvExport(
  evaluatedLines: ReadonlyArray<EvaluatedLine>,
  formattedTotal: string
): string {
  const escapeCsv = (val: string): string => `"${val.replace(/"/g, '""')}"`;
  const lines = ["Line,Expression,Result"];
  for (const item of evaluatedLines) {
    const res =
      item.calculationResult.status === "Success"
        ? item.calculationResult.formattedResultString
        : "";
    lines.push(
      `${item.lineIndex},${escapeCsv(item.rawText)},${escapeCsv(res)}`
    );
  }
  lines.push(`Total,"Total",${escapeCsv(formattedTotal)}`);
  return lines.join("\n");
}

function buildMinimalPdfString(
  sheet: SheetDocument,
  evaluatedLines: ReadonlyArray<EvaluatedLine>,
  formattedTotal: string
): string {
  const sanitizePdfText = (txt: string): string =>
    txt.replace(/[()\\]/g, "\\$&").replace(/[^\x20-\x7E]/g, " ");
  const textCommands: string[] = [
    "BT /F1 14 Tf 50 780 Td",
    `(${sanitizePdfText(sheet.title)}) Tj`,
    "/F1 10 Tf 0 -24 Td",
  ];
  for (const line of evaluatedLines.slice(0, 32)) {
    const res =
      line.calculationResult.status === "Success"
        ? ` = ${line.calculationResult.formattedResultString}`
        : "";
    textCommands.push(
      `(${sanitizePdfText(`${line.rawText}${res}`)}) Tj 0 -16 Td`
    );
  }
  textCommands.push(`(Total: ${sanitizePdfText(formattedTotal)}) Tj ET`);
  const stream = textCommands.join("\n");
  return `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${stream.length} >> stream
${stream}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Courier >> endobj
xref
0 6
0000000000 65535 f 
trailer << /Size 6 /Root 1 0 R >>
startxref
0
%%EOF`;
}

function exportSheetAsPng(
  sheet: SheetDocument,
  evaluatedLines: ReadonlyArray<EvaluatedLine>,
  formattedTotal: string,
  baseName: string
): void {
  if (typeof document === "undefined") return;
  const visibleLines = evaluatedLines.slice(0, 28);
  const canvas = document.createElement("canvas");
  canvas.width = 920;
  canvas.height = Math.max(320, 140 + visibleLines.length * 28);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(sheet.title, 36, 48);
  ctx.font = "14px monospace";
  visibleLines.forEach((line, idx) => {
    const y = 92 + idx * 28;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(line.rawText.slice(0, 68), 36, y);
    if (line.calculationResult.status === "Success") {
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(line.calculationResult.formattedResultString, 680, y);
    }
  });
  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 16px monospace";
  ctx.fillText(`Total ${formattedTotal}`, 640, canvas.height - 28);
  canvas.toBlob((blob) => {
    if (blob) triggerBlobDownload(blob, `${baseName}.png`);
  }, "image/png");
}

export function exportSheetInFormat(params: {
  readonly format: ExportFormatId;
  readonly sheet: SheetDocument;
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
}): void {
  const { format, sheet, evaluatedLines, formattedTotal } = params;
  const baseName = sanitizeFilename(sheet.title);
  if (format === "png") {
    exportSheetAsPng(sheet, evaluatedLines, formattedTotal, baseName);
    return;
  }
  if (format === "md") {
    const md = buildMarkdownExport(sheet, evaluatedLines, formattedTotal);
    triggerBlobDownload(
      new Blob([md], { type: "text/markdown" }),
      `${baseName}.md`
    );
    return;
  }
  if (format === "csv") {
    const csv = buildCsvExport(evaluatedLines, formattedTotal);
    triggerBlobDownload(
      new Blob([csv], { type: "text/csv" }),
      `${baseName}.csv`
    );
    return;
  }
  if (format === "pdf") {
    const pdf = buildMinimalPdfString(sheet, evaluatedLines, formattedTotal);
    triggerBlobDownload(
      new Blob([pdf], { type: "application/pdf" }),
      `${baseName}.pdf`
    );
    return;
  }
  const json = JSON.stringify({ sheet, formattedTotal }, null, 2);
  triggerBlobDownload(
    new Blob([json], { type: "application/json" }),
    `${baseName}.json`
  );
}
