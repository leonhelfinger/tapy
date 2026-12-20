"use client";

import * as React from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { AuthModal } from "@/components/auth-modal";
import { CommandSearchHost } from "@/components/command-search-host";
import { HistoryDrawer } from "@/components/history-drawer";
import { MainEditor } from "@/components/main-editor";
import { useShellView } from "@/hooks/use-shell-view";
import { SheetComposerDialog } from "@/components/my-sheets/sheet-composer-dialog";
import { NotificationsModal } from "@/components/notifications-modal";
import { RenameSheetDialog } from "@/components/rename-sheet-dialog";
import { SettingsDialog } from "@/components/settings-dialog";
import { ShareModal } from "@/components/share-modal";
import { SyntaxHelpDialog } from "@/components/syntax-help-dialog";
import { EditorErrorBoundary } from "@/components/editor-error-boundary";
import { SidebarProvider } from "@/components/ui/sidebar";
import { showToast, ToastContainer } from "@/components/ui/toast";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import { accountsEnabled } from "@/lib/features";
import { useOAuthCallbackNotice } from "@/hooks/use-oauth-callback";
import { usePageShortcuts } from "@/hooks/use-page-shortcuts";
import { useSettingsDialog } from "@/hooks/use-settings-dialog";
import { useDesktopIntegration } from "@/hooks/use-desktop-integration";
import { useSettings } from "@/lib/settings-store";
import { useExchangeRates } from "@/hooks/use-exchange-rates";
import { useSheets } from "@/hooks/use-sheets";
import { useOpenViewWhenEmpty } from "@/hooks/use-zero-sheets-view";
import { SheetDocument } from "@/types/sheets";

export default function TapyPage(): React.JSX.Element {
  const sheetsState = useSheets();
  const exchangeRates = useExchangeRates();
  const settings = useSettings();

  const [sheetToRename, setSheetToRename] =
    React.useState<SheetDocument | null>(null);
  const [isHelpOpen, setIsHelpOpen] = React.useState<boolean>(false);
  const settingsDialog = useSettingsDialog();

  const [isShareOpen, setIsShareOpen] = React.useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = React.useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] =
    React.useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState<boolean>(false);
  const [isCommandSearchOpen, setIsCommandSearchOpen] =
    React.useState<boolean>(false);
  const shell = useShellView();

  // Ein Modalfenster offen? Dann schweigen die Kuerzel im Hintergrund.
  const isAnyModalOpen = Boolean(sheetToRename || isHelpOpen || settingsDialog.isOpen || isShareOpen || isAuthOpen || isNotificationsOpen || isHistoryOpen || isCommandSearchOpen || shell.isComposerOpen);

  const activeSheet = sheetsState.activeSheet;
  const evaluationResult = React.useMemo(
    () =>
      evaluateSheetWithSettings(
        activeSheet?.content ?? "",
        exchangeRates.ratesInUsd,
        settings
      ),
    [activeSheet?.content, exchangeRates.ratesInUsd, settings]
  );
  const { evaluatedLines, formattedTotal } = evaluationResult;

  const handleOpenSettings = settingsDialog.open;
  const handleOpenProfileSettings = settingsDialog.openProfile;

  useOAuthCallbackNotice(settings.language);

  usePageShortcuts({
    sheetsState,
    isAnyModalOpen,
    isCommandSearchOpen,
    settings,
    onToggleCommandSearch: () => setIsCommandSearchOpen((prev) => !prev),
    onOpenSettings: handleOpenSettings,
    onCreateSheet: () => shell.openComposer(),
    onOpenShareModal: () => setIsShareOpen(true),
    showToast,
  });

  useDesktopIntegration({
    onCreateSheet: () => shell.openComposer(),
    onOpenSettings: handleOpenSettings,
    onToggleSidebar: () =>
      window.dispatchEvent(new CustomEvent("tapy:toggle-left-sidebar")),
    onToggleResults: () =>
      window.dispatchEvent(new CustomEvent("tapy:toggle-right-results")),
    onFocusEditor: () =>
      window.dispatchEvent(new CustomEvent("tapy:focus-editor")),
  });

  useOpenViewWhenEmpty(sheetsState.activeSheet?.id ?? null, shell.openMySheets);

  const handleInsertSnippet = (snippet: string): void => {
    if (sheetsState.activeSheet === null) return;
    const trimmed = sheetsState.activeSheet.content.trimEnd();
    sheetsState.updateActiveSheetContent(
      trimmed.length > 0 ? `${trimmed}\n\n${snippet}` : snippet
    );
  };

  return (
    <div className="h-[100dvh] min-h-[100dvh] w-screen overflow-hidden flex flex-col bg-shell-canvas text-foreground select-none">
      <SidebarProvider className="flex h-full min-h-0 flex-1 overflow-hidden bg-transparent">
        <EditorErrorBoundary
          fallbackContent={activeSheet?.content ?? ""}
          onReset={() => sheetsState.createSheet()}
        >
          <MainEditor
            sidebar={
              <AppSidebar
                isMySheetsActive={shell.isMySheetsActive}
                onOpenMySheets={shell.openMySheets}
                onOpenComposer={shell.openComposer}
                onOpenCommandSearch={() => setIsCommandSearchOpen(true)}
                onOpenSettings={handleOpenSettings}
              />
            }
            activeSheet={activeSheet}
            sheets={sheetsState.sheets}
            folders={sheetsState.folders}
            tags={sheetsState.tags}
            openTabSheets={sheetsState.openTabSheets}
            recentSheets={sheetsState.recentSheets}
            exchangeRates={exchangeRates}
            evaluationResult={evaluationResult}
            onContentChange={sheetsState.updateActiveSheetContent}
            onSelectSheet={sheetsState.selectSheet}
            onOpenTab={sheetsState.openTab}
            onCloseTab={sheetsState.closeTab}
            onCreateSheet={sheetsState.createSheet}
            onDeleteSheet={sheetsState.deleteSheet}
            onDuplicateSheet={sheetsState.duplicateSheet}
            onMoveSheetToFolder={sheetsState.moveSheetToFolder}
            onToggleFavorite={sheetsState.toggleFavoriteSheet}
            onSetSheetTags={sheetsState.setTagOnSheets} onCreateTag={sheetsState.createTag}
            onToggleLock={sheetsState.toggleLockSheet}
            onToggleOffline={sheetsState.toggleOfflineAvailable}
            onRequestRenameActive={(sheet) => {
              const target = sheet ?? sheetsState.activeSheet;
              if (target !== null) setSheetToRename(target);
            }}
            onResetSheets={sheetsState.resetToDefaultSheets}
            onOpenShare={() => setIsShareOpen(true)}
            onOpenHistory={() => setIsHistoryOpen(true)}
            onOpenCommandSearch={() => setIsCommandSearchOpen(true)}
            historyEntries={activeSheet?.history ?? []}
            onRestoreHistoryEntry={sheetsState.restoreActiveSheetVersion}
            shell={shell}
            onOpenSettings={handleOpenSettings}
            onOpenProfileSettings={handleOpenProfileSettings}
            onOpenAuth={() => setIsAuthOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenHelp={() => setIsHelpOpen(true)}
            onOpenAbout={() => handleOpenSettings("about")}
            trashedSheets={sheetsState.trashedSheets}
            onRestoreSheet={sheetsState.restoreSheet}
            onPermanentlyDeleteSheet={sheetsState.permanentlyDeleteSheet}
            onDropFile={(fileName, text, folderId) => sheetsState.createSheet(folderId, fileName, text)}
          />
        </EditorErrorBoundary>
      </SidebarProvider>

      <SheetComposerDialog
        isOpen={shell.isComposerOpen}
        folders={sheetsState.folders}
        tags={sheetsState.tags}
        defaultFolderId={activeSheet?.folderId ?? sheetsState.folders[0]?.id ?? ""}
        onClose={shell.closeComposer}
        onCreateSheet={(values) => {
          sheetsState.createSheet(values.folderId, values.title, values.description, {
            newTags: values.newTags,
            tagIds: values.tagIds,
          });
          shell.deactivateView();
        }}
        onCreateFolder={sheetsState.createFolder}
      />
      {sheetToRename && (
        <RenameSheetDialog
          sheet={sheetToRename}
          onClose={() => setSheetToRename(null)}
          onConfirmRename={sheetsState.renameSheet}
        />
      )}
      {isHelpOpen && (
        <SyntaxHelpDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
      )}
      {settingsDialog.isOpen && (
        <SettingsDialog
          open={settingsDialog.isOpen}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) settingsDialog.close();
          }}
          defaultTab={settingsDialog.tab}
          sheets={sheetsState.sheets}
          exchangeRates={exchangeRates}
          onResetSheets={sheetsState.resetToDefaultSheets}
          onInsertSnippet={handleInsertSnippet}
          onOpenSyntaxHelp={() => setIsHelpOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
        />
      )}
      {accountsEnabled && isShareOpen && activeSheet !== null && (
        <ShareModal
          open={isShareOpen}
          onOpenChange={setIsShareOpen}
          sheet={activeSheet}
          evaluatedLines={evaluatedLines}
          formattedTotal={formattedTotal}
        />
      )}
      {accountsEnabled && isAuthOpen && (
        <AuthModal open={isAuthOpen} onOpenChange={setIsAuthOpen} />
      )}
      {accountsEnabled && isNotificationsOpen && (
        <NotificationsModal
          open={isNotificationsOpen}
          onOpenChange={setIsNotificationsOpen}
        />
      )}
      {isHistoryOpen && activeSheet !== null && (
        <HistoryDrawer
          open={isHistoryOpen}
          onOpenChange={setIsHistoryOpen}
          sheet={activeSheet}
          locale={settings.language}
          onRestoreVersion={(entry) => {
            sheetsState.restoreActiveSheetVersion({ title: entry.title, content: entry.content });
            setIsHistoryOpen(false);
          }}
        />
      )}
      {isCommandSearchOpen && (
        <CommandSearchHost
          open
          onOpenChange={setIsCommandSearchOpen}
          sheets={sheetsState.sheets}
          onSelectSheet={sheetsState.selectSheet}
          onOpenTab={sheetsState.openTab}
          onCreateSheet={sheetsState.createSheet}
        />
      )}
      <ToastContainer />
    </div>
  );
}
