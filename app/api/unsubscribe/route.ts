// One-click unsubscribe (RFC 8058): mail apps POST here from the
// List-Unsubscribe header in outreach emails, with ?e=…&t=… in the URL.
import { checkToken, decodeEmail, unsubscribe } from "@/lib/outreach";

export async function POST(req: Request) {
  const url = new URL(req.url);
  const email = decodeEmail(url.searchParams.get("e") ?? "");
  if (!email || !checkToken(email, url.searchParams.get("t") ?? "")) return new Response("Bad link", { status: 400 });
  await unsubscribe(email, "One-click");
  return new Response("Unsubscribed", { status: 200 });
}
