import { certificatePdf, findCertificate } from "@/lib/certificates";
import { requireStaff } from "@/lib/staff";

/** The certificate PDF, for staff (e.g. to send by hand to someone with no email). */
export async function GET(_req: Request, { params }: { params: Promise<{ ref: string }> }) {
  await requireStaff();
  const { ref } = await params;
  const c = await findCertificate(ref);
  if (!c) return new Response("Not found", { status: 404 });
  const pdf = await certificatePdf(c);
  return new Response(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Afon Training certificate ${c.ref}.pdf"` },
  });
}
