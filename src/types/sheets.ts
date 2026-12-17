export const DEFAULT_FOLDER_ID = "folder-general";

export interface SheetFolder {
  readonly id: string;
  readonly name: string;
  readonly isCollapsed?: boolean;
  readonly createdAt: number;
}

export interface SheetHistoryEntry {
  readonly id: string;
  readonly timestamp: number;
  readonly title: string;
  readonly content: string;
  readonly characterCount: number;
  readonly wordCount: number;
  readonly editedBy?: string;
}

/**
 * Die feste Palette der Sheet-Tags. Kein freier Farbwähler: ein Tag trägt
 * genau eine dieser acht Farben, die in `globals.css` als Token liegt.
 */
export const TAG_COLOR_IDS = [
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const;

export type SheetTagColor = (typeof TAG_COLOR_IDS)[number];

export interface SheetTag {
  readonly id: string;
  readonly name: string;
  readonly color: SheetTagColor;
}

export function isSheetTagColor(value: unknown): value is SheetTagColor {
  return (
    typeof value === "string" &&
    (TAG_COLOR_IDS as ReadonlyArray<string>).includes(value)
  );
}

export interface SheetDocument {
  readonly id: string;
  readonly userId?: string;
  readonly title: string;
  readonly content: string;
  readonly updatedAt: number;
  readonly folderId?: string;
  readonly deletedAt?: number | null;
  readonly isFavorite?: boolean;
  readonly isLocked?: boolean;
  readonly isOfflineAvailable?: boolean;
  readonly history?: ReadonlyArray<SheetHistoryEntry>;
  /* Additiv: alte Stände haben das Feld nicht und laden unverändert. */
  readonly tagIds?: ReadonlyArray<string>;
}

/** Die naechste freie Palettenfarbe: beim Anlegen vorausgewaehlt. */
export function nextTagColor(
  tags: ReadonlyArray<SheetTag>
): SheetTagColor {
  const used = new Set<SheetTagColor>(tags.map((tag) => tag.color));
  return TAG_COLOR_IDS.find((color) => !used.has(color)) ?? TAG_COLOR_IDS[0];
}

/** Tags, die ein Sheet beim Anlegen mitbekommt: bestehende und neue. */
export interface CreateSheetOptions {
  readonly newTags?: ReadonlyArray<SheetTag>;
  readonly tagIds?: ReadonlyArray<string>;
}

export type SidebarViewMode = "list" | "grid";

export const DEFAULT_FOLDERS: ReadonlyArray<SheetFolder> = [
  {
    id: DEFAULT_FOLDER_ID,
    name: "Allgemein",
    isCollapsed: false,
    createdAt: 0,
  },
];
