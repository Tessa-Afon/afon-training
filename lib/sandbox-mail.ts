// Sandbox emails (30 Dec 2026): on the sandbox, an email never reaches a
// customer's address. Anything addressed to someone outside the team goes
// to whoever is signed in (or, with nobody signed in, to admin@), with
// "[Sandbox: for <address>]" in front of the subject, so the tester sees
// exactly what would have been sent. Team mailboxes and staff sign-in
// addresses still get their emails, and copies (Bcc) are dropped.
// On the live site (IS_LIVE) nothing changes.
import { IS_LIVE } from "./site-gate";
import { ADMIN_EMAIL, BOOKING_TEAM, CONTACT_EMAIL } from "./site";
import { DATABASE_CONFIGURED, db } from "./supabase/admin";
import { authClient } from "./supabase/auth";

export const REDIRECTS_EMAIL = !IS_LIVE;

const lower = (a: string) => a.trim().toLowerCase();
/** Bare address from "Name <a@b>". */
const bare = (a: string) => lower(a.match(/<([^>]+)>/)?.[1] ?? a);

async function signedInEmail(): Promise<string | null> {
  try {
    const { data } = await (await authClient()).auth.getClaims();
    const email = data?.claims?.email;
    return typeof email === "string" && email ? email : null;
  } catch {
    // No request (a scheduled job) or not signed in.
    return null;
  }
}

async function allowed(): Promise<Set<string>> {
  const list = new Set([...BOOKING_TEAM, CONTACT_EMAIL].map(lower));
  if (DATABASE_CONFIGURED) {
    const { data } = await db().from("staff").select("email");
    for (const r of data ?? []) if (r.email) list.add(lower(String(r.email)));
  }
  return list;
}

/** Where a sandbox email really goes. Returns the message unchanged on live. */
export async function sandboxAddress<M extends { to: string | string[]; subject: string; bcc?: string | string[] }>(m: M): Promise<M> {
  if (!REDIRECTS_EMAIL) return m;
  const ok = await allowed();
  const to = Array.isArray(m.to) ? m.to : [m.to];
  const outside = to.filter((a) => !ok.has(bare(a)));
  if (outside.length === 0) return { ...m, bcc: undefined };
  const tester = (await signedInEmail()) ?? ADMIN_EMAIL;
  const kept = to.filter((a) => ok.has(bare(a)));
  return {
    ...m,
    to: [...new Set([...kept, tester])],
    bcc: undefined,
    subject: `[Sandbox: for ${outside.map(bare).join(", ")}] ${m.subject}`,
  };
}
