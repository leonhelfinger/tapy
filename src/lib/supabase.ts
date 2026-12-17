import { SupabaseClient, createClient } from "@supabase/supabase-js";
import { accountsEnabled } from "@/lib/features";
import { SheetDocument } from "@/types/sheets";

export type SharePermissionLevel = "view" | "comment" | "edit";
export type ShareAccessScope = "invited" | "anyone";

export interface DatabaseSheetRow {
  readonly id: string;
  readonly user_id: string;
  readonly title: string;
  readonly content: string;
  readonly folder: string;
  readonly is_trashed: boolean;
  readonly trashed_at: string | null;
  readonly updated_at: string;
}

export interface DatabaseSheetShareRow {
  readonly id: string;
  readonly sheet_id: string;
  readonly user_id: string | null;
  readonly invited_email: string | null;
  readonly role: SharePermissionLevel;
  readonly created_at: string;
}

export interface DatabaseProfileRow {
  readonly id: string;
  readonly username: string;
  readonly display_name: string;
  readonly avatar_url: string | null;
  readonly created_at: string;
}

export function isUuid(val: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    val
  );
}

export function ensureValidUuid(rawId: string): string {
  if (isUuid(rawId)) {
    return rawId.toLowerCase();
  }
  let hash = 0;
  for (let i = 0; i < rawId.length; i++) {
    hash = (hash << 5) - hash + rawId.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  const pad = (rawId + "1234567890abcdef1234567890abcdef")
    .replace(/[^a-f0-9]/gi, "a")
    .toLowerCase();
  return `${hex.slice(0, 8)}-${pad.slice(0, 4)}-4${pad.slice(4, 7)}-a${pad.slice(7, 10)}-${pad.slice(10, 22)}`;
}

let cachedSupabaseClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && key && url.startsWith("http"));
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!accountsEnabled) return null;
  if (!isSupabaseConfigured()) return null;
  if (cachedSupabaseClient) return cachedSupabaseClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  cachedSupabaseClient = createClient(url, key);
  return cachedSupabaseClient;
}

export async function syncSheetsToSupabase(
  userId: string,
  sheets: ReadonlyArray<SheetDocument>
): Promise<boolean> {
  if (!isUuid(userId)) return false;
  const client = getSupabaseClient();
  if (!client) return false;
  const rows: DatabaseSheetRow[] = sheets.map((sheet) => ({
    id: ensureValidUuid(sheet.id),
    user_id: userId,
    title: sheet.title,
    content: sheet.content,
    folder: sheet.folderId ?? "General",
    is_trashed: typeof sheet.deletedAt === "number",
    trashed_at: sheet.deletedAt
      ? new Date(sheet.deletedAt).toISOString()
      : null,
    updated_at: new Date(sheet.updatedAt).toISOString(),
  }));
  const { error } = await client.from("sheets").upsert(rows);
  return !error;
}

export async function deleteSheetFromSupabase(
  userId: string,
  sheetId: string
): Promise<boolean> {
  if (!isUuid(userId)) return false;
  const client = getSupabaseClient();
  if (!client) return false;
  const canonicalId = ensureValidUuid(sheetId);
  const { error } = await client
    .from("sheets")
    .delete()
    .eq("id", canonicalId)
    .eq("user_id", userId);
  return !error;
}

export async function fetchUserSheetsFromSupabase(
  userId: string
): Promise<SheetDocument[] | null> {
  if (!isUuid(userId)) return null;
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("sheets")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error || !data) return null;
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    content: row.content,
    folderId: row.folder ?? "General",
    deletedAt:
      row.is_trashed && row.trashed_at
        ? new Date(row.trashed_at).getTime()
        : null,
    updatedAt: new Date(row.updated_at).getTime(),
  }));
}
