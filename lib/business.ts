// Business details shown across the public site. Anything still null is
// waiting for Tess: the sandbox shows a "For Tess" marker in its place and
// the live site leaves it out.

// Afon Training is run by a sole trader (Peter, 1 Jan 2027). A sole trader
// using a business name must show the owner's name and an address on the
// website (Electronic Commerce Regulations 2002; Trading Standards guide:
// businesscompanion.info "Company and business names"). Fill in the owner's
// name as registered with HMRC once Tess confirms it; the footer then says
// "Afon Training is the trading name of <owner>, <postal address>".
export const SOLE_TRADER_OWNER: string | null = null;

// Every trainer must hold insurance before they teach (Peter, 1 Jan 2027);
// the trainer hub checks it with DBS and a signed agreement.
export const TRAINER_INSURANCE_LINE =
  "Every Afon trainer is insured, and we check their insurance before they teach.";

// The person behind the business side. Peter asked not to be named.
export const CONSULTANT_LINE =
  "Afon Training was developed by Tess with the support of an experienced business consultant, who has worked for and advised large public companies, banks and overseas investors, and has over 40 years' experience developing businesses and business systems.";

// Quotes from past attendees, used on the home page and course pages. Only
// real quotes, with permission; never invented. The feedback form on each
// certificate email collects comments that can be used here.
export type Testimonial = { quote: string; who: string; course?: string };
export const TESTIMONIALS: Testimonial[] = [];

// The Thornfields message runs until Thornfields closes.
export const THORNFIELDS_CLOSES = "2027-03-31";
export function showThornfields(today = new Date()) {
  return today.toISOString().slice(0, 10) <= THORNFIELDS_CLOSES;
}
