"use client";
// Uploads one file straight to Supabase Storage with a signed link from the
// server (so big PowerPoints don't go through Netlify), then tells the
// server to record it. Used for trainer documents and course packs.
import { createClient } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Prepared = { path: string; token: string } | { error: string };

export default function FileUpload({
  prepare,
  finish,
  extra,
  label = "Upload",
  maxBytes,
  bucket,
}: {
  /** Server action: checks the request and returns a signed upload link. */
  prepare: (fileName: string, size: number) => Promise<Prepared>;
  /** Server action: records the uploaded file. Gets the form's other fields. */
  finish: (path: string, fileName: string, form: FormData) => Promise<string | null>;
  extra?: React.ReactNode;
  label?: string;
  maxBytes: number;
  bucket: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return setMessage("Choose a file first.");
    if (file.size > maxBytes) return setMessage(`That file is over ${Math.round(maxBytes / 1024 / 1024)} MB. Make it smaller (e.g. compress the pictures) and try again.`);
    setBusy(true);
    setMessage("Uploading…");
    try {
      const p = await prepare(file.name, file.size);
      if ("error" in p) throw new Error(p.error);
      const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
      const { error } = await supabase.storage.from(bucket).uploadToSignedUrl(p.path, p.token, file, { contentType: file.type || undefined });
      if (error) throw new Error(error.message);
      form.delete("file");
      const problem = await finish(p.path, file.name, form);
      if (problem) throw new Error(problem);
      setMessage("Uploaded.");
      (e.target as HTMLFormElement).reset();
      router.refresh();
    } catch (err) {
      setMessage(`Not uploaded: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="site-form admin-upload">
      {extra}
      <div className="field">
        <label htmlFor="upload-file">File (up to {Math.round(maxBytes / 1024 / 1024)} MB)</label>
        <input id="upload-file" name="file" type="file" required />
      </div>
      <button className="btn btn-primary btn-small" disabled={busy}>{busy ? "Uploading…" : label}</button>
      {message && <p className="form-note" role="status">{message}</p>}
    </form>
  );
}
