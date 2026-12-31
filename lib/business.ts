// Business details shown across the public site. Anything still null is
// waiting for Tess: the sandbox shows a "For Tess" marker in its place and
// the live site leaves it out.

// The registered business, shown in the footer. Fill in once Tess confirms
// how Afon Training is registered (e.g. a limited company and its number).
export const COMPANY: { legalName: string; number?: string; registeredIn?: string } | null = null;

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
