// TPS/CTPS screening for Outreach phone numbers (Peter, 22 Dec 2026: check
// automatically; if a number is registered, don't keep it).
//
// - New numbers are checked straight after an import, as many as fit in a
//   few seconds; the rest by "Check phone numbers" or the morning job.
// - A registered number is wiped from the contact. A contact left with no
//   email and no number that hasn't been contacted yet is deleted outright.
// - Numbers on the phone list are re-checked every 28 days (a new
//   registration takes effect after 28 days), and a number can only be
//   logged as called while its check is current.
import { db } from "./supabase/admin";
import { TPS_CONFIGURED, TPS_VALID_DAYS, checkTps } from "./tps";

export type PhoneCheck = { checked: number; wiped: number; deleted: number; failed: number; left: number };

const stale = () => new Date(Date.now() - TPS_VALID_DAYS * 86_400_000).toISOString();

/** Contacts with a number that needs checking (never checked, or on the phone list and older than 28 days). */
async function pending(limit: number, streamId?: string) {
  let q = db()
    .from("outreach_contacts")
    .select("id, stream_id, email, phone, mobile, stage, last_step, notes, tps_checked_at", { count: "exact" })
    .or(
      `and(tps_checked_at.is.null,phone.neq.),and(tps_checked_at.is.null,mobile.neq.),and(stage.eq.phone,tps_checked_at.lt."${stale()}")`,
    )
    .order("tps_checked_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (streamId) q = q.eq("stream_id", streamId);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: data ?? [], count: count ?? 0 };
}

export async function phonesWaiting(streamId?: string): Promise<number> {
  if (!TPS_CONFIGURED) return 0;
  return (await pending(1, streamId)).count;
}

/** Checks waiting numbers until the time budget runs out. */
export async function checkPhones(budgetMs: number, streamId?: string): Promise<PhoneCheck> {
  const out: PhoneCheck = { checked: 0, wiped: 0, deleted: 0, failed: 0, left: 0 };
  if (!TPS_CONFIGURED) return out;
  const stop = Date.now() + budgetMs;
  const { rows, count } = await pending(200, streamId);
  let i = 0;
  const worker = async () => {
    while (i < rows.length && Date.now() < stop) {
      const c = rows[i++];
      const numbers = [c.phone, c.mobile].filter(Boolean) as string[];
      const results = await Promise.all(numbers.map(checkTps));
      if (results.includes("error")) {
        out.failed++;
        continue;
      }
      out.checked++;
      const registered = numbers.filter((_, k) => results[k] === "registered");
      if (!registered.length) {
        await db().from("outreach_contacts").update({ tps_checked_at: new Date().toISOString() }).eq("id", c.id);
        continue;
      }
      out.wiped += registered.length;
      const phone = registered.includes(c.phone) ? "" : c.phone;
      const mobile = registered.includes(c.mobile) ? "" : c.mobile;
      if (!c.email && !phone && !mobile && c.last_step === 0) {
        await db().from("outreach_contacts").delete().eq("id", c.id);
        out.deleted++;
        continue;
      }
      const note = `${new Date().toLocaleDateString("en-GB")}: ${registered.length === 1 ? "number" : "numbers"} removed (registered with TPS/CTPS).`;
      await db()
        .from("outreach_contacts")
        .update({
          phone,
          mobile,
          tps_checked_at: new Date().toISOString(),
          notes: [c.notes, note].filter(Boolean).join("\n"),
          ...(c.stage === "phone" && !phone && !mobile ? { stage: "set_aside" } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", c.id);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  out.left = Math.max(0, count - out.checked - out.deleted);
  return out;
}

export function describe(r: PhoneCheck): string {
  if (!TPS_CONFIGURED) return "Phone numbers not checked: add DATASOAP_API_KEY in Netlify to turn on TPS/CTPS checks.";
  const parts = [`${r.checked} checked against TPS/CTPS`];
  if (r.wiped) parts.push(`${r.wiped} registered ${r.wiped === 1 ? "number" : "numbers"} removed`);
  if (r.deleted) parts.push(`${r.deleted} with no other way to reach them not kept`);
  if (r.failed) parts.push(`${r.failed} couldn't be checked (will try again)`);
  if (r.left) parts.push(`${r.left} still waiting`);
  return parts.join(", ") + ".";
}

/** Whether a contact's numbers may be called now. */
export const callable = (c: { tpsCheckedAt: string | null }) =>
  Boolean(c.tpsCheckedAt && Date.now() - new Date(c.tpsCheckedAt).getTime() < TPS_VALID_DAYS * 86_400_000);
