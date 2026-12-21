"use server";

import { redirect } from "next/navigation";
import { checkToken, decodeEmail, unsubscribe } from "@/lib/outreach";

export async function confirmUnsubscribe(form: FormData) {
  const e = String(form.get("e") ?? "");
  const t = String(form.get("t") ?? "");
  const email = decodeEmail(e);
  if (!email || !checkToken(email, t)) redirect("/unsubscribe?bad=1");
  await unsubscribe(email, "Unsubscribe page");
  redirect("/unsubscribe?done=1");
}
