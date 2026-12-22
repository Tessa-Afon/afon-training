// Telephone Preference Service checks (TPS for individuals, CTPS for
// organisations), through Data Soap (datasoap.co.uk, chosen 22 Dec 2026:
// pay as you go, from about £0.001 a check). Set DATASOAP_API_KEY in
// Netlify (the API password from the Data Soap account profile).
//
// The rules: never call (or text) a number registered with TPS or CTPS for
// marketing, and re-check any number you still mean to call every 28 days.
// Outreach never stores a registered number (lib/outreach-phones.ts).

const KEY = process.env.DATASOAP_API_KEY;
export const TPS_CONFIGURED = Boolean(KEY);

/** Days a clear check stays good for. */
export const TPS_VALID_DAYS = 28;

export type TpsResult = "clear" | "registered" | "invalid" | "error";

/** UK numbers only, digits in national form (07…, 01…, 03…), or null. */
export function ukNumber(raw: string): string | null {
  let d = raw.replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
  if (d.startsWith("+44")) d = `0${d.slice(3)}`;
  else if (d.startsWith("0044")) d = `0${d.slice(4)}`;
  else if (d.startsWith("44") && d.length === 12) d = `0${d.slice(2)}`;
  return /^0\d{9,10}$/.test(d) ? d : null;
}

export async function checkTps(raw: string): Promise<TpsResult> {
  if (!KEY) return "error";
  const n = ukNumber(raw);
  if (!n) return "invalid";
  try {
    const res = await fetch(`https://api.datasoap.co.uk/?output=JSON&type=TPS&number=${encodeURIComponent(n)}`, {
      headers: { Authorization: `Token ${KEY}` },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error(`TPS check failed (${res.status})`, (await res.text()).slice(0, 200));
      return "error";
    }
    const body = await res.json();
    const r = body?.DataSoapAPIResponse?.TPSResult ?? body?.TPSResult;
    if (!r || typeof r.TPS !== "boolean") {
      console.error("TPS check: unexpected answer", JSON.stringify(body).slice(0, 200));
      return "error";
    }
    return r.TPS || r.CTPS ? "registered" : "clear";
  } catch (err) {
    console.error("TPS check failed", err);
    return "error";
  }
}
