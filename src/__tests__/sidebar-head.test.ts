import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

function read(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

/* Der Sidebar-Kopf traegt seit 1.0 die Form von Linear: eine Zeile mit drei
   Knoepfen. Seit „Meine Sheets" traegt die Leiste darunter nur noch eine
   Zeile — Listen und Ordner sind in die Ansicht gewandert. Diese Tests
   halten Struktur und Verdrahtung fest. */
describe("Sidebar-Kopf und Tab-Leiste", () => {
  it("haelt die Brotkrumen-Zeile aus dem Editor-Header heraus", () => {
    const header = read("src/components/editor/editor-header.tsx");
    expect(header).not.toContain("LinearSubHeader");
    expect(header).not.toContain("border-b border-hairline");
  });

  /* Seit dem Nutzer-Screenshot traegt die Leiste Linears Cluster links vor
     dem ersten Tab: Seitenleiste, Zuletzt geoeffnet, Zurueck, Vorwaerts. */
  it("traegt den Kopfleisten-Cluster links vor dem ersten Tab", () => {
    const tabBar = read("src/components/editor/top-tab-bar.tsx");
    const workspace = read("src/components/editor/desktop-workspace.tsx");
    expect(tabBar).toContain("<QuickSwitchTabs");
    expect(tabBar).not.toContain("SubHeaderRightActions");
    expect(tabBar).not.toContain("TopBarRightActions");
    for (const icon of [
      "PanelLeftIcon",
      "ClockIcon",
      "ChevronLeftIcon",
      "ChevronRightIcon",
    ]) {
      expect(tabBar).toContain(icon);
    }
    for (const wiring of [
      "onToggleLeftSidebar",
      "onGoBack",
      "onGoForward",
      "TitleRecentPopover",
    ]) {
      expect(tabBar).toContain(wiring);
    }
    expect(workspace).toContain("onToggleLeftSidebar={toggleLeftSidebar}");
    expect(tabBar.match(/\{toggleButton\}/g)?.length).toBe(2);
    expect(tabBar).toContain("aria-expanded={props.isExpanded}");
    expect(tabBar).toContain("aria-controls={props.controlsId}");
    expect(read("src/components/editor/desktop-islands.tsx")).toContain(
      "id={WORKSPACE_SIDEBAR_ID}"
    );
    expect(workspace).toContain("onGoBack={goBack}");
    expect(workspace).toContain("onGoForward={goForward}");
    expect(workspace).toContain(
      "useSheetHistoryNavigation(activeSheet?.id ?? null, props.onSelectSheet)"
    );
  });

  it("legt die Sheet-Aktionen in das Menue der Zeile", () => {
    const menu = read("src/components/sidebar/sheet-actions-dropdown.tsx");
    const view = read("src/components/my-sheets/my-sheets-view.tsx");
    for (const action of [
      "onDuplicateSheet",
      "handleCopyContent",
      "sheetFavoriteAdd",
      "onToggleLock",
      "onToggleOffline",
      "onOpenHistory",
      "onMoveSheetToFolder",
      "onDeleteSheet",
    ]) {
      expect(menu).toContain(action);
    }
    // Die Ansicht bindet das Menue an jede Zeile — Umbenennen, Duplizieren
    // und Papierkorb bleiben damit erreichbar, obwohl die Sidebar-Liste weg ist.
    expect(view).toContain("<SheetActionsDropdown");
    expect(view).toContain("onRequestRename");
    expect(view).toContain("onDeleteSheet");
    expect(view).toContain("onMoveSheetToFolder");
    expect(read("src/components/my-sheets/my-sheets-row.tsx")).toContain(
      "group-hover/row:opacity-100"
    );
  });

  it("legt Zurueck und Vorwaerts auf ⌘[ und ⌘]", () => {
    const shortcuts = read("src/hooks/use-page-shortcuts.ts");
    expect(shortcuts).toContain('e.key === "[" || e.key === "]"');
    expect(shortcuts).toContain("tapy:history-back");
    expect(read("src/components/editor/navigation-history.ts")).toContain(
      '"tapy:history-back"'
    );
    const dialog = read("src/components/shell/shortcuts-dialog.tsx");
    expect(dialog).toContain('{ keys: "⌘[", actionPath: "shortcutBack" }');
    expect(dialog).toContain('{ keys: "⌘]", actionPath: "shortcutForward" }');
  });

  it("bietet Seitenleiste und Ergebnisspalte im Logo-Menue an", () => {
    const menu = read("src/components/shell/app-menu.tsx");
    expect(menu).toContain('toggleShellRegion("tapy:toggle-left-sidebar")');
    expect(menu).toContain('toggleShellRegion("tapy:toggle-right-results")');
    expect(menu).toContain("translations.shortcutSidebar");
    expect(menu).toContain("translations.resultsAriaLabel");
  });

  it("zeigt im Kopf zwei 28er-Knoepfe: Suche und das runde Plus", () => {
    const brand = read("src/components/sidebar/sidebar-brand.tsx");
    expect(brand).toContain("translations.shortcutPalette} (⌘K)");
    expect(brand.match(/size-7/g)?.length).toBe(2);
    expect(brand).toContain("size-7 rounded-full bg-surface-composer");
    expect(brand).toContain("hover:bg-surface-composer-hover");
    expect(brand).toContain('<TapyMark className="size-5" />');
    // Beide „+" oeffnen das Erstellen-Fenster, nicht mehr ein Drei-Wege-Menue.
    expect(brand).toContain("onOpenComposer");
    expect(brand).not.toContain("translations.newFolder");
    expect(brand).not.toContain("onOpenNewTab");
    const tabs = read("src/components/quick-switch-tabs.tsx");
    expect(tabs).toContain("onClick={onOpenNewTab}");
    expect(tabs).toContain("size-7 rounded-full text-muted-foreground");
  });

  it("macht aus der Sidebar eine Zeile", () => {
    const sidebar = read("src/components/app-sidebar.tsx");
    expect(sidebar).toContain("FileTextIcon");
    expect(sidebar).toContain("translations.mySheets");
    expect(sidebar).toContain("isMySheetsActive");
    expect(sidebar).toContain("onOpenMySheets");
    expect(sidebar).toContain("aria-current");
    // Genau ein Knopf unter dem Kopf, keine Abschnittskoepfe, keine Ordner.
    expect(sidebar.match(/<button/g)?.length).toBe(1);
    for (const gone of [
      "FolderSection",
      "SidebarSheetList",
      "SidebarSectionHeader",
      "SidebarFavoritesSection",
      "sidebarSectionWorkspace",
    ]) {
      expect(sidebar).not.toContain(gone);
    }
  });

  it("behaelt Meine Sheets als Tab ohne Sheet-Bezug und baut es als Flaeche", () => {
    const tabs = read("src/components/quick-tab-items.tsx");
    expect(tabs).toContain("export function ViewTabItem");
    const shell = read("src/components/my-sheets/shell-workspace-view.tsx");
    expect(shell).toContain("label: translations.mySheets");
    expect(shell).toContain("isActive: shell.isMySheetsActive");
    expect(shell).toContain("<MySheetsView");
    const logic = read("src/hooks/use-shell-view.ts");
    expect(logic).toContain('ShellViewId = "my-sheets"');
    expect(logic).toContain("setView((current) => current ?? \"my-sheets\")");
    // Offen und aktiv sind getrennt: ein Sheet-Tab macht die Ansicht nur inaktiv.
    expect(logic).toContain("const deactivateView = React.useCallback(() => setIsActive(false), [])");
    const editor = read("src/components/main-editor.tsx");
    expect(editor).toContain("shell.deactivateView()");
    expect(editor).not.toContain("shell.closeView()");
    // Der Filter gehoert zum Tab: er ueberlebt den Sheet-Wechsel und faellt
    // erst beim Schliessen auf „Alle“ zurueck (§6j).
    expect(logic).toContain(
      'const [filter, setFilterState] = React.useState<MySheetsFilter>("all")'
    );
    expect(logic).toContain('setFilterState("all")');
    expect(shell).toContain("filter={shell.filter}");
    const view = read("src/components/my-sheets/my-sheets-view.tsx");
    expect(view).not.toContain("useState<MySheetsFilter>");
    expect(view).toContain("props.onFilterChange(next)");
  });

  it("legt das Erstellen-Fenster hinter beide Plus", () => {
    const dialog = read("src/components/my-sheets/sheet-composer-dialog.tsx");
    expect(dialog).toContain("translations.sheetTitlePlaceholder");
    expect(dialog).toContain("translations.sheetDescriptionPlaceholder");
    expect(dialog).toContain("translations.sheetComposerCreateMore");
    expect(dialog).toContain("translations.sheetComposerSubmit");
    // „Neuer Ordner" ist ein Eintrag der Ordnerwahl, kein eigener Dialog.
    const folderField = read(
      "src/components/my-sheets/sheet-composer-folder.tsx"
    );
    expect(folderField).toContain("NEW_FOLDER_VALUE");
    const tagsField = read("src/components/my-sheets/sheet-composer-tags.tsx");
    expect(tagsField).toContain("translations.tagAdd");
    const tagMenu = read("src/components/my-sheets/sheet-composer-tag-menu.tsx");
    expect(tagMenu).toContain("translations.tagsLabel");
    expect(tagMenu).toContain("translations.tagCreate");
    const page = read("src/app/page.tsx");
    expect(page).toContain("<SheetComposerDialog");
    expect(page).toContain("onOpenComposer={shell.openComposer}");
  });

  it("oeffnet am Markenknopf Linears Arbeitsbereich-Menue statt die Liste", () => {
    const brand = read("src/components/sidebar/sidebar-brand.tsx");
    expect(brand).toContain('side="bottom" align="start" className="w-[222px]"');
    expect(brand).toContain("props.translations.settingsTooltip");
    expect(brand).toContain("⌘,");
    expect(brand).toContain("props.translations.changeWorkspace");
    expect(brand).toContain("DropdownMenuSubTrigger");
    expect(brand).not.toContain("appMenuShortcuts");
    expect(brand).toContain("accountsEnabled ? (");
    expect(brand).toContain("props.translations.accountSignOut");
    expect(brand).toContain("props.translations.accountOnly");
    expect(brand).toContain("aria-disabled={!isAuthenticated}");
    expect(brand).toContain("<TapyMark");
    expect(brand).not.toContain('src="/favicon.svg"');
    expect(brand).not.toContain("onToggleSheets");
  });

  it("haelt den Sidebar-Kopf auf Linears 44 und die Marke auf 76", () => {
    const brand = read("src/components/sidebar/sidebar-brand.tsx");
    expect(brand).toContain("flex h-11 w-full items-center select-none");
    expect(brand).toContain("w-[76px]");
    expect(brand).toContain("min-w-[30px]");
    expect(brand).toContain("px-[5px]");
    const sidebar = read("src/components/app-sidebar.tsx");
    expect(sidebar).toContain('className="px-3 py-0"');
    const header = sidebar.slice(
      sidebar.indexOf("<SidebarHeader"),
      sidebar.indexOf("</SidebarHeader>")
    );
    expect(header).toContain("<SidebarWorkspaceHeader");
  });

  it("zentriert den Zeilen-Knopf an der 28er-Zeile", () => {
    const sidebar = read("src/components/ui/sidebar.tsx");
    const action = sidebar.slice(
      sidebar.indexOf("function SidebarMenuAction"),
      sidebar.indexOf("function SidebarMenuBadge")
    );
    expect(action).toContain("peer-data-[size=lg]/menu-button:top-1 ");
    expect(action).not.toContain("peer-data-[size=lg]/menu-button:top-2.5");
  });

  it("beschriftet auch die Fusszeile der Ergebnisspalte in normaler Schreibung", () => {
    const chrome = read("src/components/editor/results-column-chrome.tsx");
    const footer = chrome.slice(chrome.indexOf("ResultsTotalFooter"));
    expect(footer).toContain("text-ui font-medium text-muted-foreground");
    expect(footer).not.toContain("uppercase");
    expect(footer).not.toContain("tracking-[0.04em]");
  });

  it("beschriftet den Kopf der Ergebnisspalte in normaler Schreibung 13/18", () => {
    const chrome = read("src/components/editor/results-column-chrome.tsx");
    const header = chrome.slice(0, chrome.indexOf("ResultsTotalFooter"));
    expect(header).toContain("truncate text-ui font-medium");
    expect(header).not.toContain("uppercase");
    expect(header).not.toContain("tracking-[0.04em]");
  });

  it("setzt die Tabs auf 26 und laesst keinen 32er-Knopf im Chrome", () => {
    expect(read("src/app/globals.css")).toContain("--height-tab: 26px;");
    const tabs = read("src/components/quick-switch-tabs.tsx");
    const items = read("src/components/quick-tab-items.tsx");
    // Eine gemeinsame Tab-Flaeche (aktiv/inaktiv) fuer Sheets und Ansicht.
    expect(items.match(/w-\(--tab-w\)/g)?.length).toBe(2);
    expect(tabs).toContain("[--tab-w:220px]");
    expect(read("src/hooks/use-tab-width.ts")).toContain(
      "Math.min(Math.max(share, 28), 220)"
    );
    const chrome = [
      "src/components/sidebar/sidebar-brand.tsx",
      "src/components/editor/top-tab-bar.tsx",
      "src/components/header.tsx",
      "src/components/header-primitives.tsx",
      "src/components/sheet-actions-menu.tsx",
    ].map(read);
    for (const source of chrome) {
      expect(source).not.toContain("size-8");
    }
  });

  it("laesst die Tabs die Leiste teilen statt zu scrollen", () => {
    const tabs = read("src/components/quick-switch-tabs.tsx");
    const width = read("src/hooks/use-tab-width.ts");
    expect(width).toContain('"--tab-w"');
    expect(width).toContain("Math.min(Math.max(share, 28), 220)");
    expect(tabs).toContain("overflow-x-auto no-scrollbar");
    const css = read("src/app/globals.css");
    expect(css).toContain(".quick-tab {");
    expect(css).toContain("@container (max-width: 41px)");
    expect(css).toContain(".tab-title {");
  });

  it("gibt dem aktiven Tab eine eigene Flaeche, den inaktiven eine Spur darueber", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("--tab-active: #1f1f21;");
    expect(css).toContain("--tab-inactive: #151718;");
    expect(css).toContain("--tab-hover: #191a1c;");
    expect(css).toContain("--tab-active: #ffffff;");
    expect(css).toContain("--tab-inactive: #e9e8ea;");
    expect(css).toContain("--tab-hover: #f2f1f3;");
    expect(css).toContain("--color-tab-active: var(--tab-active);");
    expect(css).toContain("--color-tab-inactive: var(--tab-inactive);");
    expect(css).toContain("--color-tab-hover: var(--tab-hover);");

    const items = read("src/components/quick-tab-items.tsx");
    expect(items.match(/rounded-md bg-tab-active/g)?.length).toBe(1);
    expect(items.match(/rounded-md bg-tab-inactive/g)?.length).toBe(1);
    expect(items).toContain("hover:bg-tab-hover");
    expect(items).not.toContain("bg-transparent");
  });

  it("gibt jedem Tab Icon, Titel-Tooltip und ein Hover-Schliessen", () => {
    const tabs = read("src/components/quick-tab-items.tsx");
    expect(tabs.match(/className="tab-icon flex size-4/g)?.length).toBe(1);
    expect(tabs.match(/className="tab-close flex items-center/g)?.length).toBe(1);
    expect(tabs).toContain("title={props.label}");
  });

  it("normalisiert den gespeicherten Gitter-Modus beim Laden auf die Liste", () => {
    const storage = read("src/hooks/sheets/sheets-storage.ts");
    expect(storage).toContain('const viewMode: SidebarViewMode = "list";');
    expect(storage).not.toContain('parsed.viewMode === "grid"');
  });
});

describe("1.1 polish — brand, accounts and sync copy", () => {
  it("uses the real Tapy mark in the workspace switcher, composer and Sheetbooks card", () => {
    const brand = read("src/components/sidebar/sidebar-brand.tsx");
    const composer = read("src/components/my-sheets/sheet-composer-dialog.tsx");
    const card = read("src/components/settings/sheetbooks-overview-card.tsx");
    expect(brand).toContain("<TapyMark");
    expect(composer).toContain("<TapyMark");
    expect(card).toContain("<TapyMark");
    expect(brand).not.toContain('src="/favicon.svg"');
    expect(composer).not.toContain('src="/favicon.svg"');
    expect(card).not.toContain("FilesIcon");
    expect(card).not.toContain("bg-icon-blue");
  });

  it("omits the dead Sign out row while accounts are disabled", () => {
    const brand = read("src/components/sidebar/sidebar-brand.tsx");
    expect(brand).toContain("import { accountsEnabled } from \"@/lib/features\"");
    expect(brand).toContain("{accountsEnabled ? (");
    expect(brand).toContain("props.translations.accountSignOut");
    expect(brand).toContain("aria-disabled={!isAuthenticated}");
  });

  it("removes the contradictory 'Cloud sync is not part of Tapy 1.0' copy", () => {
    const sync = read("src/components/settings/cloud-sync-settings-section.tsx");
    expect(sync).not.toContain("not part of Tapy 1.0");
    expect(sync).not.toContain("nicht Teil von Tapy 1.0");
    expect(sync).toContain("if (!accountsEnabled)");
    expect(sync).toContain("return <></>;");
  });
});
