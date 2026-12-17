"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SyntaxCategoryPath,
  SyntaxDescriptionPath,
  TranslateFn,
  TranslationDictionary,
} from "@/lib/i18n";
import { useT, useTranslations } from "@/lib/settings-store";

export interface SyntaxHelpDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface SyntaxExampleItem {
  readonly categoryPath: SyntaxCategoryPath;
  readonly expressionExample: string;
  readonly descriptionPath?: SyntaxDescriptionPath;
  readonly literalOutput?: string;
}

const SYNTAX_EXAMPLES: ReadonlyArray<SyntaxExampleItem> = [
  {
    categoryPath: "syntax.categories.basicMath",
    expressionExample: "(120 + 80) * 1.5",
    literalOutput: "300",
  },
  {
    categoryPath: "syntax.categories.powers",
    expressionExample: "2 ^ 8",
    literalOutput: "256",
  },
  {
    categoryPath: "syntax.categories.percentages",
    expressionExample: "20% of 150",
    literalOutput: "30",
  },
  {
    categoryPath: "syntax.categories.markupDiscount",
    expressionExample: "100 + 19%",
    literalOutput: "119",
  },
  {
    categoryPath: "syntax.categories.fiat",
    expressionExample: "100 EUR in USD",
    descriptionPath: "syntax.descriptions.liveRateUsd",
  },
  {
    categoryPath: "syntax.categories.crypto",
    expressionExample: "0.05 BTC in EUR",
    descriptionPath: "syntax.descriptions.liveRateEur",
  },
  {
    categoryPath: "syntax.categories.mixedCurrencies",
    expressionExample: "$100 + 50 EUR",
    descriptionPath: "syntax.descriptions.sumInUsd",
  },
  {
    categoryPath: "syntax.categories.variables",
    expressionExample: "miete = 850 EUR",
    literalOutput: "850 EUR",
  },
  {
    categoryPath: "syntax.categories.labels",
    expressionExample: "Nebenkosten: 170",
    literalOutput: "170",
  },
  {
    categoryPath: "syntax.categories.lineReferences",
    expressionExample: "line3 + line4",
    descriptionPath: "syntax.descriptions.lineSum",
  },
  {
    categoryPath: "syntax.categories.prevLine",
    expressionExample: "prev * 2",
    descriptionPath: "syntax.descriptions.lastResultTimesTwo",
  },
  {
    categoryPath: "syntax.categories.total",
    expressionExample: "total",
    descriptionPath: "syntax.descriptions.totalSum",
  },
  {
    categoryPath: "syntax.categories.notes",
    expressionExample: "# Monatsbudget",
    descriptionPath: "syntax.descriptions.ignored",
  },
];

function SyntaxExampleRow({
  item,
  t,
}: {
  readonly item: SyntaxExampleItem;
  readonly t: TranslateFn;
}): React.JSX.Element {
  const categoryLabel = t(item.categoryPath);
  const outputLabel = item.descriptionPath
    ? t(item.descriptionPath)
    : (item.literalOutput ?? "");

  return (
    <tr className="border-t border-border transition-colors hover:bg-surface-hover">
      <td className="px-3 py-2 font-medium text-foreground">{categoryLabel}</td>
      <td className="px-3 py-2 font-mono text-foreground">
        {item.expressionExample}
      </td>
      <td className="px-3 py-2 font-mono text-muted-foreground tabular-nums">
        {outputLabel}
      </td>
    </tr>
  );
}

function SyntaxExamplesTable({
  translations,
  t,
}: {
  readonly translations: TranslationDictionary;
  readonly t: TranslateFn;
}): React.JSX.Element {
  return (
    <div className="max-h-96 overflow-y-auto rounded-md border border-border">
      <table className="w-full border-collapse text-start text-ui">
        <thead className="sticky top-0 bg-muted text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-start font-medium">
              {translations.categoryColumn}
            </th>
            <th className="px-3 py-2 text-start font-medium">
              {translations.inputColumn}
            </th>
            <th className="px-3 py-2 text-start font-medium">
              {translations.resultColumn}
            </th>
          </tr>
        </thead>
        <tbody>
          {SYNTAX_EXAMPLES.map((exampleItem) => (
            <SyntaxExampleRow
              key={exampleItem.categoryPath}
              item={exampleItem}
              t={t}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SyntaxHelpDialog({
  open,
  onOpenChange,
}: SyntaxHelpDialogProps): React.JSX.Element {
  const translations = useTranslations();
  const t = useT();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{translations.syntaxHelpTitle}</DialogTitle>
          <DialogDescription>
            {translations.syntaxHelpDescription}
          </DialogDescription>
        </DialogHeader>
        <SyntaxExamplesTable translations={translations} t={t} />
      </DialogContent>
    </Dialog>
  );
}
