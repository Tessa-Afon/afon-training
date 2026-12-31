// Reading research files into Outreach (22 Dec 2026). Any spreadsheet or
// CSV with a header row: known columns are matched by name (many spellings,
// e.g. "GPPracticeName", "Practice name" or "Organisation"), and every other
// column is kept in `extra`, so nothing in a research file is lost.
import { LEGAL_FORMS, type LegalForm } from "./outreach";

type Field =
  | "organisation" | "name" | "job_title" | "email" | "email_type" | "email_source" | "email_confidence"
  | "email_checked_on" | "confirmed_source" | "phone" | "mobile" | "website" | "address" | "town" | "postcode"
  | "nation" | "area" | "org_code" | "code_type" | "nhs_area" | "sub_area" | "cluster_pcn" | "training_hub"
  | "size" | "size_unit" | "contract_type" | "legal_form" | "sector" | "notes";

/** Header spellings (lower case, letters and digits only) for each field. */
const ALIASES: Record<Field, string[]> = {
  organisation: ["organisation", "organization", "organisationname", "organizationname", "practicename", "gppracticename", "practice", "providername", "locationname", "company", "companyname", "hubname", "business", "businessname", "carehome", "carehomename", "servicename"],
  name: ["name", "contactname", "contact", "person", "fullname", "contactperson"],
  job_title: ["jobtitle", "role", "position", "title"],
  email: ["email", "emailaddress", "contactemail"],
  email_type: ["emailtype", "mailboxtype"],
  email_source: ["emailsource", "sourceofemail"],
  email_confidence: ["confidence", "emailconfidence"],
  email_checked_on: ["datechecked", "checkedon", "emailcheckedon", "lastchecked"],
  confirmed_source: ["confirmedsource", "confirmedfrom", "verifiedsource", "verifiedfrom"],
  phone: ["phone", "telephone", "telephonenumber", "tel", "phonenumber", "landline"],
  mobile: ["mobile", "mobilenumber", "whatsapp", "sms"],
  website: ["website", "web", "url", "site", "websiteurl"],
  address: ["address", "fulladdress", "streetaddress"],
  town: ["town", "city", "posttown"],
  postcode: ["postcode", "postalcode", "zip"],
  nation: ["nation", "country"],
  area: ["area", "region", "county"],
  org_code: ["orgcode", "practicecode", "odscode", "code", "locationid", "cqclocationid", "organisationcode", "providerid", "careinspectoratenumber", "serviceid", "gdcnumber"],
  code_type: ["codetype"],
  nhs_area: ["nhsarea", "healthboardname", "healthboard", "icb", "icbname", "nhsboard", "hsctrust"],
  sub_area: ["subarea", "hscp", "hscpname", "place", "subicb", "subicbname", "locality"],
  cluster_pcn: ["clusterpcn", "cluster", "gpcluster", "pcn", "pcnname"],
  training_hub: ["traininghub", "traininghubname"],
  size: ["size", "listsize", "practicelistsize", "patients", "registeredpatients", "beds", "numberofbeds"],
  size_unit: ["sizeunit"],
  contract_type: ["contracttype", "practicetype", "contract"],
  legal_form: ["legalform", "typeoforganisation", "organisationtype", "companytype"],
  sector: ["sector"],
  notes: ["notes", "note", "comments", "comment"],
};
const ADDRESS_LINE = /^(addressline|address|line|street)\d$/;

const CODE_TYPES: Record<string, string> = {
  practicecode: "Practice code",
  odscode: "ODS code",
  cqclocationid: "CQC location ID",
  locationid: "CQC location ID",
  careinspectoratenumber: "Care Inspectorate number",
  gdcnumber: "GDC number",
};
const SIZE_UNITS: Record<string, string> = {
  listsize: "patients",
  practicelistsize: "patients",
  patients: "patients",
  registeredpatients: "patients",
  beds: "beds",
  numberofbeds: "beds",
};

export type ImportRow = Record<Field, string> & { extra: Record<string, string>; size_n: number | null };

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Reads CSV or tab-separated text with a header row. */
export function parseResearch(text: string, defaults: { nation: string; sector: string }): { rows: ImportRow[]; problems: string[]; matched: string[]; kept: string[] } {
  const lines = splitRows(text.replace(/^\uFEFF/, "").trim());
  if (lines.length < 2) return { rows: [], problems: ["Add a header row and at least one row."], matched: [], kept: [] };
  const header = lines[0].map((h) => h.trim());
  const keys = header.map(key);

  // Which column feeds which field (first match wins; organisation name
  // wins over a looser "name" match).
  const col = new Map<Field, number>();
  for (const f of Object.keys(ALIASES) as Field[]) {
    for (const alias of ALIASES[f]) {
      const i = keys.indexOf(alias);
      if (i >= 0 && ![...col.values()].includes(i)) {
        col.set(f, i);
        break;
      }
    }
  }
  const addressCols = keys.map((k, i) => (ADDRESS_LINE.test(k) ? i : -1)).filter((i) => i >= 0);
  const used = new Set([...col.values(), ...addressCols]);
  const codeType = col.has("org_code") ? CODE_TYPES[keys[col.get("org_code")!]] ?? "" : "";
  const sizeUnit = col.has("size") ? SIZE_UNITS[keys[col.get("size")!]] ?? "" : "";

  const rows: ImportRow[] = [];
  const problems: string[] = [];
  lines.slice(1).forEach((cells, n) => {
    if (cells.every((x) => !x.trim())) return;
    const get = (f: Field) => (col.has(f) ? (cells[col.get(f)!] ?? "").trim() : "");
    const r = Object.fromEntries((Object.keys(ALIASES) as Field[]).map((f) => [f, get(f)])) as unknown as ImportRow;

    // Several addresses in one cell: keep the first, note the rest.
    const emails = r.email.toLowerCase().replace(/mailto:/g, "").split(/[;,\s]+/).filter(Boolean);
    r.email = emails[0] ?? "";
    if (emails.length > 1) r.notes = [r.notes, `Other addresses: ${emails.slice(1).join(", ")}`].filter(Boolean).join(". ");
    if (r.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) {
      problems.push(`Row ${n + 2}: "${r.email}" isn't an email address, so the row was added without one.`);
      r.email = "";
    }
    if (!r.organisation && !r.email && !r.phone) {
      problems.push(`Row ${n + 2}: no organisation, email or phone, so it was left out.`);
      return;
    }
    // Address: the address lines, leaving out a repeat of the organisation name.
    const linesIn = addressCols.map((i) => (cells[i] ?? "").trim()).filter(Boolean);
    const addr = [r.address, ...linesIn].filter((x, i, a) => x && x.toLowerCase() !== r.organisation.toLowerCase() && a.indexOf(x) === i);
    r.address = addr.join(", ");

    r.nation = nation(r.nation) || defaults.nation;
    r.sector = r.sector ? sector(r.sector) : defaults.sector;
    r.code_type = r.code_type || (r.org_code ? codeType : "");
    r.size_n = /^\d[\d,]*$/.test(r.size) ? Number(r.size.replace(/,/g, "")) : null;
    r.size_unit = r.size_unit || (r.size_n !== null ? sizeUnit : "");
    r.email_confidence = confidence(r.email_confidence);
    r.email_checked_on = isoDate(r.email_checked_on);
    r.email_type = r.email ? emailType(r.email_type, r.email, r.notes) : "unknown";
    r.legal_form = legalForm(r.legal_form, r);

    r.extra = {};
    header.forEach((h, i) => {
      const v = (cells[i] ?? "").trim();
      if (!used.has(i) && v) r.extra[h] = v;
    });
    rows.push(r);
  });
  return {
    rows,
    problems,
    matched: [...col.entries()].map(([f, i]) => `${header[i]} → ${f.replace(/_/g, " ")}`).concat(addressCols.length ? [`${addressCols.map((i) => header[i]).join(", ")} → address`] : []),
    kept: header.filter((_, i) => !used.has(i)),
  };
}

function nation(v: string): string {
  const s = v.trim().toLowerCase();
  if (!s) return "";
  if (s.startsWith("scot")) return "Scotland";
  if (s.startsWith("eng")) return "England";
  if (s.startsWith("wal") || s === "cymru") return "Wales";
  if (s.includes("ireland") || s === "ni") return "Northern Ireland";
  return "";
}

function sector(v: string): string {
  const s = v.toLowerCase();
  if (/\bgp\b|general practice|surgery|medical/.test(s)) return "gp_practice";
  if (/dent/.test(s)) return "dental";
  if (/pharm/.test(s)) return "pharmacy";
  if (/care home|nursing home|residential/.test(s)) return "care_home";
  if (/home care|domiciliary/.test(s)) return "home_care";
  if (/pcn|federation/.test(s)) return "pcn_federation";
  if (/hub/.test(s)) return "training_hub";
  if (/board|icb/.test(s)) return "health_board";
  if (/trainer/.test(s)) return "trainer";
  if (/health/.test(s)) return "other_healthcare";
  return "other";
}

function confidence(v: string): string {
  const s = v.trim().toLowerCase();
  return s === "high" || s === "medium" || s === "low" ? s : "unknown";
}

function isoDate(v: string): string {
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
}

function emailType(v: string, email: string, notes: string): string {
  const s = v.trim().toLowerCase();
  if (["general", "admin", "manager", "clinical", "personal"].includes(s)) return s;
  const local = email.split("@")[0];
  if (/clinical|cli$|\.cli\b/.test(local) || /clinical mailbox|clinical-style/i.test(notes)) return "clinical";
  if (/manager|^pm\b/.test(local)) return "manager";
  if (/admin/.test(local)) return "admin";
  if (/^(info|enquir|reception|contact|hello|office|general)/.test(local)) return "general";
  return "unknown";
}

function legalForm(v: string, r: ImportRow): string {
  const s = v.trim().toLowerCase();
  if (s in LEGAL_FORMS) return s;
  const guess = guessForm(s) ?? guessForm(r.organisation.toLowerCase());
  if (guess) return guess;
  // GP practices: health-board-run (2C) practices are public bodies; the rest
  // are almost always partnerships.
  if (r.sector === "gp_practice") return /^2c$/i.test(r.contract_type.trim()) ? "public_body" : "partnership";
  if (r.sector === "health_board" || r.sector === "training_hub") return "public_body";
  return "unknown";
}

function guessForm(s: string): LegalForm | null {
  if (!s) return null;
  if (/\bllp\b/.test(s)) return "llp";
  if (/\b(ltd|limited|plc|cic)\b/.test(s)) return "company";
  if (/\b(nhs|icb|trust|council|health board)\b/.test(s)) return "public_body";
  if (/charit/.test(s)) return "charity";
  if (/partnership/.test(s)) return "partnership";
  if (/sole trader/.test(s)) return "sole_trader";
  return null;
}

/** Splits CSV or tab-separated text (pasted from a spreadsheet) into rows of cells. */
export function splitRows(text: string): string[][] {
  const tab = text.split("\n")[0].includes("\t");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && !cell) quoted = true;
    else if (ch === (tab ? "\t" : ",")) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}
