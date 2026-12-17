"use client";

import { MySheetsFilter } from "@/hooks/use-shell-view";
import { TranslationDictionary } from "@/lib/i18n";

export interface MySheetsEmptyStateProps {
  readonly filter: MySheetsFilter;
  readonly translations: TranslationDictionary;
}

/* Leere Liste: je Filter ein eigener Satz, darunter der Hinweis. */
export function MySheetsEmptyState(
  props: MySheetsEmptyStateProps
): React.JSX.Element {
  const favorites = props.filter === "favorites";
  const translations = props.translations;
  return (
    <div className="px-1 text-ui text-muted-foreground">
      <p>
        {favorites
          ? translations.mySheetsEmptyFavorites
          : translations.mySheetsEmpty}
      </p>
      <p className="text-muted-foreground/80">
        {favorites
          ? translations.mySheetsEmptyFavoritesHint
          : translations.mySheetsEmptyHint}
      </p>
    </div>
  );
}
