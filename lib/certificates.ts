// Certificates of attendance (Sprint 2 of the Afon build plan, 30 Dec 2026).
//
// Issued only for attendances Chris has confirmed on the register
// (lib/attendance.ts). Each gets a reference like AFT-C-27-7K3M9 and a
// public page, /certificates/<reference>, where anyone (an employer, a CQC
// inspector) can check it's genuine. The page shows only the name, course,
// date and trainer. The PDF is drawn here with pdf-lib and emailed to the
// attendee from bookings@.
//
// Wording: a certificate of ATTENDANCE, never of competence or
// accreditation; "may count towards CPD" only.
import { randomBytes } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { findCourse, formatDate, formatTimeRange } from "./courses";
import { findBespoke } from "./bespoke";
import { sendEmailWithError, SITE_URL } from "./email";
import { BOOKINGS_EMAIL, SITE_NAME } from "./site";
import { db } from "./supabase/admin";
import { tableMissing } from "./customers";

const SITE = (SITE_URL || "https://www.afontraining.co.uk").replace(/\/$/, "");
export const verifyUrl = (ref: string) => `${SITE}/certificates/${ref}`;

/** AFT-C-27-7K3M9: year of the course, then five characters with no 0/O/1/I. */
export function newRef(courseDate: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(5);
  const tail = [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
  return `AFT-C-${courseDate.slice(2, 4)}-${tail}`;
}

export type CertificateData = {
  ref: string;
  name: string;
  courseTitle: string;
  courseDate: string;
  hours: string;
  trainer: string;
  organisation: string;
};

/** How long the course ran, from its times ("09:30 to 12:30, 3 hours"), or "". */
async function hoursFor(slug: string): Promise<string> {
  const bespoke = slug.match(/^bespoke:(.+)$/);
  let start = "";
  let end = "";
  if (bespoke) {
    const b = await findBespoke(bespoke[1]);
    start = b?.start_time ?? "";
    end = b?.end_time ?? "";
  } else {
    const c = findCourse(slug);
    if (c) return `${formatTimeRange(c)}${duration(c.startTime, c.endTime)}`;
  }
  if (!start || !end) return "";
  return `${start} to ${end}${duration(start, end)}`;
}

function duration(start: string, end: string): string {
  const m = (t: string) => {
    const x = t.match(/^(\d{1,2}):(\d{2})/);
    return x ? Number(x[1]) * 60 + Number(x[2]) : NaN;
  };
  const mins = m(end) - m(start);
  if (!(mins > 0)) return "";
  const h = mins / 60;
  return `, ${Number.isInteger(h) ? h : h.toFixed(1)} ${h === 1 ? "hour" : "hours"}`;
}

/** The built-in PDF fonts only cover Western European letters: "Łucja" → "Lucja". */
const safe = (t: string) =>
  t
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/Ł/g, "L")
    .replace(/ł/g, "l")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

const PLUM = rgb(0x3b / 255, 0x1f / 255, 0x45 / 255);
const HEATHER = rgb(0x8a / 255, 0x5a / 255, 0x9e / 255);
const GREY = rgb(0.35, 0.35, 0.38);

/** The certificate as a one-page A4 landscape PDF. */
export async function certificatePdf(d: CertificateData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate of attendance ${d.ref}`);
  pdf.setAuthor(SITE_NAME);
  const page = pdf.addPage([841.89, 595.28]);
  const { width, height } = page.getSize();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: PLUM, borderWidth: 2 });
  page.drawRectangle({ x: 32, y: 32, width: width - 64, height: height - 64, borderColor: HEATHER, borderWidth: 0.75 });

  const centre = (raw: string, y: number, size: number, font = regular, color = PLUM) => {
    const text = safe(raw);
    let s = size;
    while (font.widthOfTextAtSize(text, s) > width - 140 && s > 10) s -= 1;
    page.drawText(text, { x: (width - font.widthOfTextAtSize(text, s)) / 2, y, size: s, font, color });
  };

  centre(SITE_NAME.toUpperCase(), height - 95, 16, bold, HEATHER);
  centre("Certificate of attendance", height - 150, 34, bold);
  centre("This is to certify that", height - 205, 14, regular, GREY);
  centre(d.name, height - 250, 30, bold);
  if (d.organisation) centre(d.organisation, height - 278, 13, regular, GREY);
  centre("attended", height - 315, 14, regular, GREY);
  centre(d.courseTitle, height - 355, 22, bold);
  centre([formatDate(d.courseDate), d.hours].filter(Boolean).join(", "), height - 385, 13, regular, GREY);
  centre(`Delivered by ${d.trainer} for ${SITE_NAME}`, height - 410, 13, regular, GREY);

  page.drawText(safe(`Certificate ${d.ref}`), { x: 70, y: 78, size: 11, font: bold, color: PLUM });
  page.drawText(`Check it at ${verifyUrl(d.ref)}`, { x: 70, y: 62, size: 10, font: regular, color: GREY });
  const note = "Attendance only. This course may count towards your CPD.";
  page.drawText(note, { x: width - 70 - regular.widthOfTextAtSize(note, 10), y: 62, size: 10, font: regular, color: GREY });
  return pdf.save();
}

/** A certificate by reference, for the public check page and the PDF download. */
export async function findCertificate(ref: string): Promise<(CertificateData & { issuedAt: string; personEmail: string }) | null> {
  if (!/^AFT-C-\d{2}-[A-Z0-9]{5}$/.test(ref)) return null;
  const { data, error } = await db().from("attendance").select("*").eq("certificate_ref", ref).maybeSingle();
  if (tableMissing(error) || !data) return null;
  if (error) throw error;
  const { data: p } = await db().from("people").select("name, email, organisation_id").eq("id", data.person_id).single();
  const { data: o } = p?.organisation_id ? await db().from("organisations").select("name").eq("id", p.organisation_id).single() : { data: null };
  return {
    ref,
    name: p?.name ?? "",
    personEmail: p?.email ?? "",
    organisation: o?.name ?? "",
    courseTitle: data.course_title,
    courseDate: data.course_date,
    hours: await hoursFor(data.course_slug),
    trainer: data.trainer,
    issuedAt: data.certificate_issued_at,
  };
}

const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");

/** Emails one certificate to the attendee. Returns null when sent, else why not. */
export async function emailCertificate(attendanceId: string, extra = ""): Promise<string | null> {
  const { data: a } = await db().from("attendance").select("certificate_ref").eq("id", attendanceId).single();
  if (!a?.certificate_ref) return "No certificate issued";
  const c = await findCertificate(a.certificate_ref);
  if (!c) return "Certificate not found";
  if (!c.personEmail) return "No email address for this person";
  const first = c.name.split(/\s+/)[0] || "there";
  const error = await sendEmailWithError({
    to: c.personEmail,
    replyTo: BOOKINGS_EMAIL,
    subject: `Your certificate: ${c.courseTitle}, ${formatDate(c.courseDate)}`,
    text: `Dear ${first},

Thank you for attending ${c.courseTitle} on ${formatDate(c.courseDate)} with ${c.trainer}. Your certificate of attendance is attached.

Anyone who needs to check it (for example your employer or an inspector) can do so at:
${verifyUrl(c.ref)}
${extra}
Best wishes,
${SITE_NAME}`,
    attachments: [{ filename: `${SITE_NAME} certificate ${c.ref}.pdf`, content: b64(await certificatePdf(c)) }],
  });
  if (!error) await db().from("attendance").update({ certificate_emailed_at: new Date().toISOString() }).eq("id", attendanceId);
  return error;
}

export type IssueResult = { issued: number; emailed: number; noEmail: number; failed: number };

/** Issues certificates for every confirmed attendee on a register who hasn't one, and emails them. */
export async function issueCertificates(courseKey: string, courseDate: string, extraFor?: (attendanceId: string) => Promise<string>): Promise<IssueResult> {
  const out: IssueResult = { issued: 0, emailed: 0, noEmail: 0, failed: 0 };
  const { data, error } = await db()
    .from("attendance")
    .select("id, course_date, certificate_ref, person_id")
    .eq("course_slug", courseKey)
    .eq("course_date", courseDate)
    .eq("status", "attended")
    .not("verified_at", "is", null);
  if (error) throw error;
  for (const r of data ?? []) {
    if (!r.certificate_ref) {
      for (let tries = 0; tries < 3; tries++) {
        const { error: e } = await db()
          .from("attendance")
          .update({ certificate_ref: newRef(r.course_date), certificate_issued_at: new Date().toISOString() })
          .eq("id", r.id)
          .is("certificate_ref", null);
        if (!e) break;
        if (e.code !== "23505") throw e; // a clash of references: try another
      }
      out.issued++;
    }
  }
  // Email everyone confirmed whose certificate hasn't gone yet.
  const { data: unsent } = await db()
    .from("attendance")
    .select("id")
    .eq("course_slug", courseKey)
    .eq("course_date", courseDate)
    .not("certificate_ref", "is", null)
    .is("certificate_emailed_at", null);
  for (const r of unsent ?? []) {
    const why = await emailCertificate(r.id, extraFor ? await extraFor(r.id) : "");
    if (!why) out.emailed++;
    else if (why.startsWith("No email")) out.noEmail++;
    else out.failed++;
  }
  return out;
}

export function describeIssue(r: IssueResult): string {
  const parts = [`${r.issued} ${r.issued === 1 ? "certificate" : "certificates"} issued`, `${r.emailed} emailed`];
  if (r.noEmail) parts.push(`${r.noEmail} with no email address (download and send by hand)`);
  if (r.failed) parts.push(`${r.failed} couldn't be emailed (try again)`);
  return parts.join(", ") + ".";
}
