import { FREE_CANCELLATION_DAYS, PAYMENT_TERMS_DAYS } from "./booking";
import { TRAINER_INSURANCE_LINE } from "./business";

// Questions that hold up a booking. Answers taken from the booking terms are
// settled; those marked `draft` were written by Claude and wait for Tess
// (sandbox shows them flagged, the live site leaves them out).
export type Faq = { q: string; a: string[]; group: FaqGroup; draft?: boolean; onCourses?: boolean };
export type FaqGroup = "Booking and paying" | "On the day" | "Training for your team";
export const FAQ_GROUPS: FaqGroup[] = ["Booking and paying", "On the day", "Training for your team"];

export const FAQS: Faq[] = [
  {
    group: "Booking and paying",
    q: "Can we pay by invoice?",
    a: [
      "Yes. Book online and we invoice your practice or organisation; there's nothing to pay when you book. You can add a purchase order number on the booking form.",
      `We send the invoice about 6 weeks before the course. Payment is due within ${PAYMENT_TERMS_DAYS} days of the invoice, or on receipt if you book less than 2 weeks before the course.`,
    ],
    onCourses: true,
  },
  {
    group: "Booking and paying",
    q: "Do we need to know who's attending when we book?",
    a: ["No. Book the number of places now and send the names later. We'll remind you a few weeks before the course."],
  },
  {
    group: "Booking and paying",
    q: "Can we send someone else instead?",
    a: ["Yes, at any time and at no extra cost. Just tell us their name and email address before the course."],
    onCourses: true,
  },
  {
    group: "Booking and paying",
    q: "What if we need to cancel?",
    a: [
      `Up to ${FREE_CANCELLATION_DAYS} days before the course there's no charge, and we refund anything you've paid. After that, or if someone doesn't attend, the full fee is due.`,
      `Instead of cancelling, you can move a place to a later date of the same course once, if you ask at least ${FREE_CANCELLATION_DAYS} days before.`,
    ],
    onCourses: true,
  },
  {
    group: "On the day",
    q: "How do staff join an online course?",
    a: [
      "Courses run live on Microsoft Teams. We email joining details before the course. Each person needs their own device with a camera, microphone and a reliable connection, and should join a few minutes early.",
    ],
  },
  {
    group: "On the day",
    q: "Do attendees get a certificate?",
    a: [
      "Yes. Everyone who attends gets a certificate of attendance by email after the course. Each certificate has its own reference, which anyone (a CQC inspector or a future employer, for example) can check on our website.",
    ],
    onCourses: true,
  },
  {
    group: "On the day",
    q: "Are your trainers insured?",
    a: [TRAINER_INSURANCE_LINE + " Each trainer also has a current DBS check and a signed agreement with us before they deliver a course."],
  },
  {
    group: "On the day",
    q: "Are the courses recorded?",
    a: ["No. Courses are live and interactive, with time for questions, so that staff can talk through situations from their own practice."],
    draft: true,
  },
  {
    group: "On the day",
    q: "Will the content suit practices in Scotland and Wales?",
    a: ["Yes. Where rules differ between the nations, such as practice finance or inspection, the course is written for the nation shown on it, and our Scotland courses are listed separately."],
    draft: true,
  },
  {
    group: "Training for your team",
    q: "Can you run a course just for our practice or PCN?",
    a: [
      "Yes. We can run any course for your team alone, online or at your premises, on a date that suits you, and adapt examples to how your practice works.",
      "Tell us roughly how many people and when, and we'll come back with a price and dates.",
    ],
  },
  {
    group: "Training for your team",
    q: "How many people can join an in-house course?",
    a: ["Up to 15 people online, so that everyone can take part. For larger teams we can run more than one session."],
    draft: true,
  },
  {
    group: "Training for your team",
    q: "Do you work with training hubs?",
    a: ["Yes. We can run courses for a training hub's practices, as open sessions or a programme across the year. Get in touch to talk it through."],
    draft: true,
  },
];

export const COURSE_PAGE_FAQS = FAQS.filter((f) => f.onCourses);
