import type { CourseDetails } from "./courses";

// Course page details DRAFTED BY CLAUDE (31 Dec 2026) for the dated courses
// that have no full information from Tess yet. Shown on the sandbox with a
// "Draft: Tess to check" flag and never on the live site. When Tess has
// checked one, move it into DETAILS in lib/courses.ts (which the live site
// shows) and delete it here.
export const DRAFT_DETAILS: Record<string, CourseDetails> = {
  "Preparing for a CQC Inspection": {
    subtitle: "A practical one-day course for practice managers and their teams",
    intro: [
      "A practical day on getting the whole practice ready for a CQC inspection, and staying ready. Attendees look at what inspectors look for, the evidence that shows it, and how to help staff talk confidently about the work they do every day.",
      "The course is built around real practice examples, with time to plan the next steps for your own practice.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Practice managers and assistant practice managers.",
      "Partners and senior staff who lead on quality or governance.",
      "Anyone helping their practice prepare for an inspection.",
    ],
    covers: [
      "How CQC inspects and rates GP practices, and what has changed recently.",
      "The key questions inspectors ask, and the everyday evidence that answers them.",
      "Policies, logs and records that are commonly asked for, and keeping them current.",
      "Preparing staff for interviews and conversations on the day.",
      "Common findings in primary care inspections and how to avoid them.",
      "Building inspection readiness into normal routines, not a last-minute rush.",
    ],
    outcomes: [
      "Explain how a GP practice inspection works and what inspectors look for.",
      "Identify gaps in their practice's evidence and plan how to close them.",
      "Organise evidence so it can be found quickly on the day.",
      "Brief and support staff before an inspection.",
      "Leave with an action plan for their own practice.",
    ],
  },
  "Introduction to Practice Finance (England)": {
    subtitle: "A clear introduction to how a GP practice in England is funded",
    intro: [
      "A half-day introduction to where a GP practice's money comes from and the routines that keep the finances on track. It's written for people new to practice finance, or who want the whole picture in one place.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "New and aspiring practice managers.",
      "Assistant practice managers and finance or admin staff taking on finance tasks.",
      "Partners who want a clearer view of the practice's income.",
    ],
    covers: [
      "The GP contract in England and the main income streams.",
      "Enhanced services, QOF and PCN-related income, and how they are claimed.",
      "Payments and claims: what arrives when, and checking it is right.",
      "Budgeting, cash flow and the year-end basics.",
      "Where finance tasks commonly go wrong and simple checks to prevent it.",
    ],
    outcomes: [
      "Describe the main sources of income for a GP practice in England.",
      "Explain how key payments and claims are made and checked.",
      "Read the practice's income at a high level and spot gaps.",
      "Put simple monthly checks in place.",
    ],
  },
  "Improving the Patient Experience": {
    subtitle: "A practical half-day course for patient-facing staff",
    intro: [
      "Practical ways for reception and patient-facing staff to make every contact clearer, more respectful and more responsive, on the phone, at the desk and online.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Receptionists, care navigators and patient services staff.",
      "Team leaders who want to improve their team's patient feedback.",
    ],
    covers: [
      "What patients notice and remember about their contact with a practice.",
      "Clear, kind communication on the phone and face to face.",
      "Explaining what happens next and managing expectations.",
      "Handling complaints and frustration early.",
      "Using patient feedback to make small, lasting improvements.",
    ],
    outcomes: [
      "Recognise what shapes a patient's experience of the practice.",
      "Use clear, consistent language with patients.",
      "Respond to frustration calmly and constructively.",
      "Suggest practical improvements for their own team.",
    ],
  },
  "Handling Abusive Patients and Conflict Resolution": {
    subtitle: "Staying calm and safe when conversations become difficult",
    intro: [
      "Practical techniques for patient-facing staff to respond calmly, set clear boundaries and manage challenging behaviour safely, with time to practise using everyday examples from general practice.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Receptionists, care navigators and all patient-facing staff.",
      "Managers who support staff after difficult incidents.",
    ],
    covers: [
      "Why conversations escalate, and spotting the early signs.",
      "Calm, clear language that de-escalates.",
      "Setting boundaries and when to end a call or conversation.",
      "Staying safe, and when to get help.",
      "Recording incidents and following practice policy.",
      "Looking after yourself and colleagues afterwards.",
    ],
    outcomes: [
      "Recognise the warning signs of escalating behaviour.",
      "Use de-escalation techniques with confidence.",
      "Set and hold boundaries professionally.",
      "Follow their practice's procedures for recording and reporting.",
    ],
  },
  "Medical Terminology for Non-Clinical Staff": {
    subtitle: "Understanding the language of healthcare, for confident admin and communication",
    intro: [
      "A full-day course that takes the mystery out of medical language. Attendees learn how medical terms are built, the abbreviations they'll meet most often, and how to use them accurately in letters, records and conversations.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Receptionists, administrators, secretaries and summarisers.",
      "New starters in any non-clinical primary care role.",
    ],
    covers: [
      "How medical words are built: prefixes, roots and suffixes.",
      "Body systems and common conditions in plain English.",
      "Common abbreviations in letters and records, and the risky ones.",
      "Medicines terms that admin staff meet.",
      "Accuracy, confidentiality and knowing when to ask a clinician.",
    ],
    outcomes: [
      "Work out the meaning of unfamiliar medical terms.",
      "Recognise common abbreviations and use them correctly.",
      "Handle clinical correspondence with more confidence.",
      "Know when to check with a clinician.",
    ],
  },
  "Excellent Customer Service and Improving the Patient Experience": {
    subtitle: "A full-day course on service that patients notice",
    intro: [
      "A practical full day on delivering welcoming, effective service and improving the patient journey, from first contact to follow-up. It combines customer service skills with practical changes teams can make straight away.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Reception, care navigation and patient services teams.",
      "Team leaders and practice managers who want a consistent standard across the team.",
    ],
    covers: [
      "First impressions on the phone, at the desk and online.",
      "Listening, questioning and explaining clearly.",
      "Handling complaints and difficult conversations.",
      "Mapping the patient journey and finding the friction points.",
      "Working as a team to keep standards consistent.",
    ],
    outcomes: [
      "Deliver consistent, welcoming service in every contact.",
      "Handle complaints confidently and fairly.",
      "Identify improvements to the patient journey in their practice.",
      "Agree service standards with their team.",
    ],
  },
  "Mental Health Awareness": {
    subtitle: "Recognising and responding to mental health needs, within your role",
    intro: [
      "A half-day course that builds awareness of common mental health needs and how to respond appropriately and sensitively, for patients and colleagues, while staying within the non-clinical role.",
    ],
    includes: "Certificate of attendance included.",
    whoShouldAttend: [
      "Reception, admin and all patient-facing staff.",
      "Managers who want to support their team's wellbeing.",
    ],
    covers: [
      "Common mental health conditions and how they can present.",
      "Talking to someone who is distressed, and what not to say.",
      "Recognising risk and when to get urgent help.",
      "Signposting to the right support.",
      "Looking after your own wellbeing at work.",
    ],
    outcomes: [
      "Recognise signs that someone may be struggling.",
      "Respond with empathy and stay within their role.",
      "Know when and how to escalate concerns.",
      "Signpost patients and colleagues to appropriate support.",
    ],
  },
};
