// Files in Supabase Storage (Sprint 3, 30 Dec 2026): trainer documents and
// course packs, in the private bucket "afon-files" (made by
// supabase/migrations/0010_trainer_hub.sql).
//
// Uploads go straight from the browser to Supabase with a one-off signed
// upload link, because Netlify functions only accept about 6 MB and a
// PowerPoint can be far bigger. Downloads use links that last 5 minutes.
// Nothing in the bucket is ever public.
import { randomBytes } from "node:crypto";
import { db } from "./supabase/admin";

export const BUCKET = "afon-files";
/** Supabase free plan: 50 MB a file, 1 GB in all. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const FREE_PLAN_BYTES = 1024 * 1024 * 1024;
/** Warn when storage passes this (Peter to decide on Supabase Pro). */
export const WARN_BYTES = 800 * 1024 * 1024;

/** A safe storage path: folder/random-cleaned-name. */
export function pathFor(folder: string, fileName: string): string {
  const clean = fileName
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "-")
    .slice(-80) || "file";
  return `${folder}/${randomBytes(6).toString("hex")}-${clean}`;
}

export async function signedUpload(path: string): Promise<{ path: string; token: string }> {
  const { data, error } = await db().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  return { path: data.path, token: data.token };
}

/** Whether an uploaded file is really there, and its size. */
export async function uploadedSize(path: string): Promise<number | null> {
  const slash = path.lastIndexOf("/");
  const { data, error } = await db()
    .storage.from(BUCKET)
    .list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 1 });
  if (error || !data?.length) return null;
  return Number(data[0].metadata?.size ?? 0);
}

export async function downloadLink(path: string, fileName: string): Promise<string> {
  const { data, error } = await db().storage.from(BUCKET).createSignedUrl(path, 300, { download: fileName });
  if (error) throw error;
  return data.signedUrl;
}

export async function removeFile(path: string): Promise<void> {
  if (!path) return;
  const { error } = await db().storage.from(BUCKET).remove([path]);
  if (error) console.error("Storage remove failed", path, error);
}

/** Bytes stored, from the file records (documents and course packs). */
export async function storageUsed(): Promise<number> {
  let total = 0;
  for (const table of ["trainer_documents", "course_pack_files"]) {
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db().from(table).select("size_bytes").range(from, from + 999);
      if (error) return total;
      total += (data ?? []).reduce((s, r) => s + Number(r.size_bytes ?? 0), 0);
      if (!data || data.length < 1000) break;
    }
  }
  return total;
}

export function formatBytes(n: number): string {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
