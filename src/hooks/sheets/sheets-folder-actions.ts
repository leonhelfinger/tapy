import { SheetFolder } from "@/types/sheets";
import { commitWorkspaceState, getClientSnapshot } from "./sheets-store";

export function moveSheetToFolderAction(
  sheetId: string,
  targetFolderId: string
): void {
  const current = getClientSnapshot();
  const nextSheets = current.sheets.map((sheet) =>
    sheet.id === sheetId
      ? {
          ...sheet,
          folderId: targetFolderId,
          deletedAt: null,
          updatedAt: Date.now(),
        }
      : sheet
  );
  const nextFolders = current.folders.map((folder) =>
    folder.id === targetFolderId ? { ...folder, isCollapsed: false } : folder
  );
  commitWorkspaceState({
    ...current,
    folders: nextFolders,
    sheets: nextSheets,
  });
}

export function createFolderAction(folderName: string): void {
  const trimmed = folderName.trim();
  if (trimmed.length === 0) return;
  const current = getClientSnapshot();
  const newFolder: SheetFolder = {
    id: `folder-${Date.now()}-${current.folders.length + 1}`,
    name: trimmed,
    isCollapsed: false,
    createdAt: Date.now(),
  };
  commitWorkspaceState({
    ...current,
    folders: [...current.folders, newFolder],
  });
}
