"use client";

import * as React from "react";
import {
  FileCodeIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EvaluatedLine } from "@/engine";
import {
  ExportFormatId,
  buildCsvExport,
  buildMarkdownExport,
  exportSheetInFormat,
} from "@/lib/auth/export-helpers";
import { isDesktop, saveFileNative } from "@/lib/desktop/desktop-bridge";
import { SheetDocument } from "@/types/sheets";
import { ShareUiStrings } from "@/components/share/collaborator-sections";

export function QuickExportBar(props: {
  readonly sheet: SheetDocument;
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
  readonly strings: ShareUiStrings;
}): React.JSX.Element {
  const triggerExport = (format: ExportFormatId): void => {
    if (
      isDesktop() &&
      (format === "md" || format === "csv" || format === "json")
    ) {
      const content =
        format === "md"
          ? buildMarkdownExport(
              props.sheet,
              props.evaluatedLines,
              props.formattedTotal
            )
          : format === "csv"
            ? buildCsvExport(props.evaluatedLines, props.formattedTotal)
            : JSON.stringify(
                { sheet: props.sheet, formattedTotal: props.formattedTotal },
                null,
                2
              );

      void saveFileNative({
        title: props.strings.exportHeading,
        defaultName: props.sheet.title || "tapy-sheet",
        content,
        extension: format,
      });
      return;
    }

    exportSheetInFormat({
      format,
      sheet: props.sheet,
      evaluatedLines: props.evaluatedLines,
      formattedTotal: props.formattedTotal,
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-ui font-medium text-foreground">
        {props.strings.exportHeading}
      </span>
      <div className="grid grid-cols-4 gap-2">
        <Button variant="outline" size="sm" onClick={() => triggerExport("md")}>
          <FileCodeIcon data-icon="inline-start" />
          MD
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => triggerExport("pdf")}
        >
          <FileTextIcon data-icon="inline-start" />
          PDF
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => triggerExport("csv")}
        >
          <FileSpreadsheetIcon data-icon="inline-start" />
          CSV
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => triggerExport("png")}
        >
          <ImageIcon data-icon="inline-start" />
          PNG
        </Button>
      </div>
    </div>
  );
}
