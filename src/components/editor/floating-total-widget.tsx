"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { SYNTAX_COLOR_TEXT_CLASS } from "@/components/editor/syntax-highlight";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { TranslationDictionary } from "@/lib/i18n";
import { SyntaxColorId } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

export function getResultsColorClass(resultsColorId: SyntaxColorId): string {
  if (resultsColorId === "green") {
    return "text-emerald-600 dark:text-linear-emerald";
  }
  if (resultsColorId === "standard") {
    return "text-foreground";
  }
  if (resultsColorId === "blue") {
    return "text-indigo-600 dark:text-linear-accent-hover";
  }
  return SYNTAX_COLOR_TEXT_CLASS[resultsColorId] ?? "text-foreground";
}

export interface FloatingTotalWidgetProps {
  readonly formattedTotal: string;
  readonly resultsColorClass: string;
  readonly translations: TranslationDictionary;
  readonly activeSheetId: string;
  readonly isEnglish: boolean;
  readonly className?: string;
}

export function FloatingTotalWidget(
  props: FloatingTotalWidgetProps
): React.JSX.Element | null {
  const [hiddenSheetId, setHiddenSheetId] = React.useState<string | null>(null);

  if (hiddenSheetId === props.activeSheetId) {
    return null;
  }

  const hideLabel = props.isEnglish ? "Hide total" : "Total ausblenden";

  return (
    <div
      role="status"
      aria-label={`${props.translations.totalLabel}: ${props.formattedTotal}`}
      className={cn(
        "group/total pointer-events-auto flex select-none items-center gap-2 rounded-lg border border-hairline-strong bg-popover/95 px-3.5 py-1.5 text-ui font-mono font-medium text-foreground backdrop-blur-md transition-all duration-200 animate-in fade-in zoom-in-95",
        props.className
      )}
    >
      <span className="font-medium text-muted-foreground uppercase text-meta tracking-wider">
        {props.translations.totalLabel}
      </span>
      <span
        className={cn(
          "font-mono text-ui font-medium tabular-nums",
          props.resultsColorClass
        )}
      >
        {props.formattedTotal}
      </span>
      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setHiddenSheetId(props.activeSheetId);
              }}
              aria-label={hideLabel}
              className="size-4 -mr-1 flex items-center justify-center rounded-full text-muted-foreground hover:bg-surface-hover opacity-0 group-hover/total:opacity-100 transition-all duration-150 focus:opacity-100 cursor-pointer"
            >
              <XIcon className="size-3" />
            </button>
          }
        />
        <TooltipContent side="top">{hideLabel}</TooltipContent>
      </Tooltip>
    </div>
  );
}
