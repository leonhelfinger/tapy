"use client";

import * as React from "react";
import { DesktopResizableWorkspace } from "@/components/editor/desktop-workspace";
import { PersistenceWarning } from "@/components/editor/persistence-warning";
import { WorkspaceRecoveryDialog } from "@/components/editor/workspace-recovery-dialog";
import { HtmlLangSync } from "@/components/html-lang-sync";
import { NotebookFolderNotice } from "@/components/notebook/notebook-folder-notice";
import { NotebookConflictBanner } from "@/components/notebook/notebook-conflict-banner";
import { createShellWorkspaceView } from "@/components/my-sheets/shell-workspace-view";
import { ShellFooterBar } from "@/components/shell/shell-footer-bar";
import { MobileWorkspace } from "@/components/editor/mobile-workspace";
import { useWorkspaceInteractions } from "@/components/editor/workspace-interactions";
import { useFileDrop } from "@/hooks/use-file-drop";
import { showToast } from "@/components/ui/toast";
import { useSidebar } from "@/components/ui/sidebar";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import { useSettings, useTranslations } from "@/lib/settings-store";
import { MainEditorProps } from "@/components/editor/main-editor-types";

function MainEditorComponent(props: MainEditorProps): React.JSX.Element {
  const {
    sidebar,
    activeSheet,
    sheets,
    folders,
    tags,
    openTabSheets,
    recentSheets,
    exchangeRates,
    onContentChange,
    onSelectSheet,
    onCloseTab,
    onCreateSheet,
    onDeleteSheet,
    onDuplicateSheet,
    onMoveSheetToFolder,
    onToggleFavorite,
    onToggleLock,
    onToggleOffline,
    onRequestRenameActive,
    onOpenShare,
    onOpenHistory,
    onOpenCommandSearch,
    historyEntries,
    onRestoreHistoryEntry,
    shell,
  } = props;

  const { isMobile } = useSidebar();
  const settings = useSettings();
  const translations = useTranslations();

  /* Ohne Blatt bleibt die Arbeitsflaeche leer; Hooks laufen weiter, damit
     die Aufrufreihenfolge gleich bleibt. */
  const activeContent = activeSheet?.content ?? "";

  const fallbackEvaluationResult = React.useMemo(() => {
    return evaluateSheetWithSettings(
      activeContent,
      exchangeRates.ratesInUsd,
      settings
    );
  }, [activeContent, exchangeRates.ratesInUsd, settings]);

  const evaluationResult = props.evaluationResult ?? fallbackEvaluationResult;

  const interactions = useWorkspaceInteractions(
    activeContent,
    settings,
    onContentChange
  );

  const activeSheetId = activeSheet?.id ?? null;
  const activeFolderId = activeSheet?.folderId ?? null;

  /* Ein Klick auf einen Sheet-Tab macht die Ansicht inaktiv, schliesst sie
     aber nicht: sie bleibt als Tab in der Leiste stehen. */
  const handleSelectSheet = React.useCallback(
    (sheetId: string) => {
      shell.deactivateView();
      onSelectSheet(sheetId);
    },
    [shell, onSelectSheet]
  );

  const handleDuplicateActive = React.useCallback(() => {
    if (activeSheetId !== null) onDuplicateSheet(activeSheetId);
  }, [activeSheetId, onDuplicateSheet]);

  const handleMoveActiveToFolder = React.useCallback(
    (folderId: string) => {
      if (activeSheetId !== null) onMoveSheetToFolder(activeSheetId, folderId);
    },
    [activeSheetId, onMoveSheetToFolder]
  );

  const handleDeleteActive = React.useCallback(() => {
    if (activeSheetId !== null) onDeleteSheet(activeSheetId);
  }, [activeSheetId, onDeleteSheet]);

  const handleToggleFavorite = React.useCallback(() => {
    if (activeSheetId !== null) onToggleFavorite(activeSheetId);
  }, [activeSheetId, onToggleFavorite]);

  const handleToggleLock = React.useCallback(() => {
    if (activeSheetId !== null) onToggleLock(activeSheetId);
  }, [activeSheetId, onToggleLock]);

  const handleToggleOffline = React.useCallback(() => {
    if (activeSheetId !== null) onToggleOffline(activeSheetId);
  }, [activeSheetId, onToggleOffline]);

  const { isDragOver, handleDragOver, handleDragLeave, handleDrop } =
    useFileDrop({
      onDropFile: props.onDropFile,
      fallbackSheetFolderId: activeFolderId ?? undefined,
      onCreateSheet,
      onContentChange,
      onUnsupportedFiles: () =>
        showToast(translations.fileDropUnsupported),
    });

  const shellWorkspace = createShellWorkspaceView({
    shell,
    sheets,
    folders,
    tags,
    locale: settings.language,
    translations,
    onSelectSheet: handleSelectSheet,
    onRequestRename: onRequestRenameActive,
    onDeleteSheet,
    onMoveSheetToFolder,
    onDuplicateSheet,
    onToggleFavorite,
    onToggleLock,
    onToggleOffline,
    onOpenHistory,
    onSetSheetTags: props.onSetSheetTags,
    onCreateTag: props.onCreateTag,
  });

  const workspaceProps = {
    sidebar,
    activeSheet,
    sheets,
    folders,
    tags,
    openTabSheets,
    recentSheets,
    content: activeContent,
    settings,
    translations,
    evaluatedLines: evaluationResult.evaluatedLines,
    formattedTotal: evaluationResult.formattedTotal,
    interactions,
    onSelectSheet: handleSelectSheet,
    onCloseTab,
    onOpenNewTab: shell.openComposer,
    onRenameTitle: onRequestRenameActive,
    onOpenFullSearch: onOpenCommandSearch,
    onOpenShare,
    onOpenHistory,
    onToggleFavorite: handleToggleFavorite,
    onToggleLock: handleToggleLock,
    onToggleOffline: handleToggleOffline,
    onDuplicateSheet: handleDuplicateActive,
    onMoveSheetToFolder: handleMoveActiveToFolder,
    onDeleteSheet: handleDeleteActive,
    onToggleFavoriteSheet: onToggleFavorite,
    onRequestRename: () => onRequestRenameActive(),
    viewTab: shellWorkspace.viewTab,
    isMySheetsOpen: shellWorkspace.isMySheetsOpen,
    mySheets: shellWorkspace.mySheets,
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative h-full w-full flex-1 min-w-0 min-h-0 flex flex-col ${
        isDragOver ? "ring-1 ring-primary/40 ring-inset" : ""
      }`}
    >
      <PersistenceWarning />
      <WorkspaceRecoveryDialog />
      <HtmlLangSync />
      <NotebookFolderNotice />
      <NotebookConflictBanner />
      {isMobile ? (
        <MobileWorkspace {...workspaceProps} />
      ) : (
        <DesktopResizableWorkspace {...workspaceProps} />
      )}

      {props.onOpenSettings && props.onOpenHelp && (
        <ShellFooterBar
          onOpenSettings={props.onOpenSettings}
          onOpenSyntaxHelp={props.onOpenHelp}
          onOpenAbout={props.onOpenAbout ?? props.onOpenSettings}
          onOpenHistory={onOpenHistory}
          historyEntries={historyEntries}
          onRestoreHistoryEntry={onRestoreHistoryEntry}
          trashedSheets={props.trashedSheets}
          onRestoreSheet={props.onRestoreSheet}
          onPermanentlyDeleteSheet={props.onPermanentlyDeleteSheet}
        />
      )}
    </div>
  );
}

export const MainEditor = React.memo(MainEditorComponent);
