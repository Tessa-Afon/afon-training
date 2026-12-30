// Resend calls this for every email that arrives at REPLY_DOMAIN (outreach
// replies). Signed by Resend; anything unsigned is refused. See
// lib/outreach-replies.ts.
import { NextResponse, type NextRequest } from "next/server";
import { receive, verifySignature, type Outline } from "@/lib/outreach-replies";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const ok = verifySignature(body, {
    id: req.headers.get("svix-id"),
    timestamp: req.headers.get("svix-timestamp"),
    signature: req.headers.get("svix-signature"),
  });
  if (!ok) return new NextResponse("Invalid signature", { status: 401 });

  let event: { type?: string; data?: Outline };
  try {
    event = JSON.parse(body);
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }
  if (event.type !== "email.received" || !event.data?.email_id) return NextResponse.json({ ignored: event.type ?? "unknown" });
  try {
    const what = await receive(event.data);
    console.log(`Inbound email ${event.data.email_id}: ${what}`);
    return NextResponse.json({ ok: true, what });
  } catch (err) {
    console.error("Inbound email failed", err);
    // 500 makes Resend try again later.
    return new NextResponse("Couldn't store it", { status: 500 });
  }
}
