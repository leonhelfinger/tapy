"use client";

import * as React from "react";
import { AlertCircleIcon, CheckIcon } from "lucide-react";
import {
  FloatingTotalWidget,
  getResultsColorClass,
} from "@/components/editor/floating-total-widget";
import {
  ResultsColumnHeader,
  ResultsTotalFooter,
} from "@/components/editor/results-column-chrome";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EvaluatedLine } from "@/engine";
import { TranslationDictionary } from "@/lib/i18n";
import { localizeCalculationError } from "@/lib/calculation-error-i18n";
import { ResultActionHandler } from "@/lib/result-actions";
import { TapySettings } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

export { FloatingTotalWidget, getResultsColorClass };

export interface EvaluatedResultCellProps {
  readonly evaluatedLine: EvaluatedLine;
  readonly isCopied: boolean;
  readonly resultsColorClass: string;
  readonly translations: TranslationDictionary;
  readonly onTriggerAction: ResultActionHandler;
}

export function areEvaluatedCellPropsEqual(
  prev: EvaluatedResultCellProps,
  next: EvaluatedResultCellProps
): boolean {
  if (prev.isCopied !== next.isCopied) return false;
  if (prev.resultsColorClass !== next.resultsColorClass) return false;
  if (prev.translations !== next.translations) return false;
  if (prev.onTriggerAction !== next.onTriggerAction) return false;

  const prevLine = prev.evaluatedLine;
  const nextLine = next.evaluatedLine;
  if (prevLine.rawText !== nextLine.rawText) return false;
  if (prevLine.lineIndex !== nextLine.lineIndex) return false;

  const pRes = prevLine.calculationResult;
  const nRes = nextLine.calculationResult;
  if (pRes.status !== nRes.status) return false;
  if (pRes.status === "Success" && nRes.status === "Success") {
    return (
      pRes.computedValue === nRes.computedValue &&
      pRes.formattedResultString === nRes.formattedResultString
    );
  }
  if (pRes.status === "Error" && nRes.status === "Error") {
    return (
      pRes.errorMessage === nRes.errorMessage &&
      pRes.errorCode === nRes.errorCode
    );
  }
  return true;
}

function EvaluatedResultCellComponent(
  props: EvaluatedResultCellProps
): React.JSX.Element {
  const {
    evaluatedLine,
    isCopied,
    resultsColorClass,
    translations,
    onTriggerAction,
  } = props;
  const calculation = evaluatedLine.calculationResult;

  if (calculation.status === "Empty") {
    return (
      <span
        aria-hidden="true"
        className="editor-matrix-row editor-matrix-text select-none"
      />
    );
  }

  if (calculation.status === "Error") {
    const errorMessage = localizeCalculationError(calculation, translations);
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              tabIndex={0}
              aria-label={`${translations.syntaxErrorBadge} ${evaluatedLine.lineIndex}: ${errorMessage}`}
              onClick={() => onTriggerAction(evaluatedLine.lineIndex, null)}
              className="editor-matrix-row editor-matrix-text inline-flex max-w-full min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap text-muted-foreground cursor-pointer border-0 bg-transparent p-0"
            />
          }
        >
          <AlertCircleIcon className="size-3.5 shrink-0 text-destructive" />
          <span className="truncate">{translations.syntaxErrorBadge}</span>
        </TooltipTrigger>
        <TooltipContent side="left">{errorMessage}</TooltipContent>
      </Tooltip>
    );
  }

  const resultButton = (
    <button
      type="button"
      aria-label={`${translations.resultsAriaLabel} ${evaluatedLine.lineIndex}: ${calculation.formattedResultString}`}
      onClick={() =>
        onTriggerAction(evaluatedLine.lineIndex, {
          formattedResult: calculation.formattedResultString,
          numericalValue: calculation.computedValue,
          currencyCode: calculation.currencyCode,
        })
      }
      className={cn(
        "editor-matrix-row editor-matrix-text inline-flex max-w-full min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-md px-1.5 transition-colors hover:bg-surface-hover cursor-pointer",
        resultsColorClass
      )}
    />
  );

  return (
    <Tooltip>
      <TooltipTrigger render={resultButton}>
        {isCopied && (
          <CheckIcon className={cn("size-3 shrink-0", resultsColorClass)} />
        )}
        <span className="truncate">{calculation.formattedResultString}</span>
      </TooltipTrigger>
      <TooltipContent side="left">
        {isCopied
          ? translations.copiedTooltip
          : translations.resultActionTooltip}
      </TooltipContent>
    </Tooltip>
  );
}

export const EvaluatedResultCell = React.memo(
  EvaluatedResultCellComponent,
  areEvaluatedCellPropsEqual
);

export interface ResultsOutputColumnProps {
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
  readonly copiedLineIndex: number | null;
  readonly settings: TapySettings;
  readonly translations: TranslationDictionary;
  readonly activeSheetId: string;
  readonly resultsRef: React.RefObject<HTMLDivElement | null>;
  readonly hasHeader?: boolean;
  /* false, wenn der Kopf ausserhalb der Spalte steht (Desktop: Kopfleiste).
     Im Fluss ueber der Liste nimmt er 36 px weg und verschiebt jede Zeile. */
  readonly showHeader?: boolean;
  readonly hideFloatingTotal?: boolean;
  readonly onScroll: () => void;
  readonly onTriggerAction: ResultActionHandler;
}

export function ResultsOutputColumn(
  props: ResultsOutputColumnProps
): React.JSX.Element {
  const {
    evaluatedLines,
    formattedTotal,
    copiedLineIndex,
    settings,
    translations,
    activeSheetId,
    resultsRef,
    hasHeader = false,
    showHeader = true,
    onScroll,
    onTriggerAction,
  } = props;
  const resultsColorId = settings.syntaxColors?.results ?? "blue";
  const resultsColorClass = getResultsColorClass(resultsColorId);
  const alignmentClass =
    settings.answerAlignment === "left" ? "justify-start" : "justify-end";
  const totalVisible = settings.showFloatingTotal && !props.hideFloatingTotal;

  return (
    <div
      role="region"
      aria-label={translations.resultsAriaLabel}
      className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-transparent"
    >
      {showHeader && !hasHeader && (
        <ResultsColumnHeader translations={translations} />
      )}
      <div
        ref={resultsRef}
        data-matrix-layer="results"
        onScroll={onScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden editor-matrix-container-padding editor-matrix-scroll"
      >
        {evaluatedLines.map((line, index) => (
          <div
            key={index}
            data-matrix-row={index + 1}
            className={cn(
              "editor-matrix-row editor-matrix-horizontal-padding flex min-w-0 items-center",
              alignmentClass
            )}
          >
            <EvaluatedResultCell
              evaluatedLine={line}
              isCopied={copiedLineIndex === index + 1}
              resultsColorClass={resultsColorClass}
              translations={translations}
              onTriggerAction={onTriggerAction}
            />
          </div>
        ))}
      </div>
      {totalVisible && hasHeader && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-gradient-to-t from-white via-white/80 to-transparent dark:from-linear-surface dark:via-linear-surface/80"
          />
          <div className="absolute right-4 bottom-4 z-20 pointer-events-none flex justify-end">
            <FloatingTotalWidget
              formattedTotal={formattedTotal}
              resultsColorClass={resultsColorClass}
              translations={translations}
              activeSheetId={activeSheetId}
            />
          </div>
        </>
      )}
      {totalVisible && !hasHeader && (
        <ResultsTotalFooter
          formattedTotal={formattedTotal}
          resultsColorClass={resultsColorClass}
          translations={translations}
        />
      )}
    </div>
  );
}
