// The full Afon course list: every course we run or plan to run, whether or
// not it has dates yet. Dated courses (lib/courses.ts) are matched by
// `scheduledAs`; everything else shows "Dates to be finalised" and a
// Register your interest link.
//
// `trainers` holds suggested trainers who have NOT necessarily agreed. It is
// shown in [square brackets] on the sandbox only, never on the live site
// (see IS_LIVE in lib/site-gate.ts).
import { COURSES, type Course } from "./courses";

export type CourseArea =
  | "Patient access and the front desk"
  | "Clinical administration and records"
  | "Communication, conflict and wellbeing"
  | "Compliance, safety and governance"
  | "Inspection and quality"
  | "Leadership, management and HR"
  | "Finance, contracts and PCNs"
  | "Clinical skills and first aid"
  | "Leadership qualifications";

export const AREAS: CourseArea[] = [
  "Patient access and the front desk",
  "Clinical administration and records",
  "Communication, conflict and wellbeing",
  "Compliance, safety and governance",
  "Inspection and quality",
  "Leadership, management and HR",
  "Finance, contracts and PCNs",
  "Clinical skills and first aid",
  "Leadership qualifications",
];

export type CatalogueCourse = {
  slug: string;
  title: string;
  area: CourseArea;
  summary: string;
  length: string;
  delivery: string;
  /** Who it is for, e.g. "GP practices, dental, care". */
  sectors: string;
  /** Nations it is written for; omitted = all UK nations. */
  nations?: string;
  /** Title of the dated course in lib/courses.ts, if it has dates. */
  scheduledAs?: string;
  /** Another page that sells it (e.g. First Aid), if not dated courses. */
  pageHref?: string;
  /** Suggested trainers, sandbox only. "tbc" when nobody yet. */
  trainers: string;
};

const ONLINE = "Online via Microsoft Teams, or in-house for your team";
const IN_PERSON = "Face to face at your premises";
const HALF = "Half day (3 hours)";
const FULL = "Full day";
const TWO_HOURS = "2 hours";
const GP = "GP practices and PCNs";
const ALL = "All healthcare and care settings";

export const CATALOGUE: CatalogueCourse[] = [
  // Patient access and the front desk
  {
    slug: "care-navigation-and-active-signposting",
    title: "Care Navigation and Active Signposting",
    area: "Patient access and the front desk",
    summary: "Help patients reach the right person or service first time, using clear scripts, local pathway knowledge and consistent signposting that frees up clinician time.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Mairead Roche, Maria Stacy",
  },
  {
    slug: "safe-telephone-triage-and-boundaries",
    title: "Safe Telephone Handling and Role Boundaries for Non-Clinical Staff",
    area: "Patient access and the front desk",
    summary: "Gather information consistently on the phone, spot the warning signs that need escalating, record calls clearly and stay safely within the non-clinical role.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },
  {
    slug: "improving-the-patient-experience",
    title: "Improving the Patient Experience",
    area: "Patient access and the front desk",
    summary: "Practical ways to make every patient interaction clearer, more respectful and more responsive.",
    length: HALF, delivery: ONLINE, sectors: "GP practices, pharmacy, optometry and care",
    scheduledAs: "Improving the Patient Experience",
    trainers: "Tess",
  },
  {
    slug: "excellent-customer-service",
    title: "Excellent Customer Service and Improving the Patient Experience",
    area: "Patient access and the front desk",
    summary: "A practical full-day course on delivering welcoming, effective service and improving the patient journey.",
    length: FULL, delivery: ONLINE, sectors: ALL,
    scheduledAs: "Excellent Customer Service and Improving the Patient Experience",
    trainers: "Tess",
  },
  {
    slug: "the-patient-journey",
    title: "The Patient Journey: Equipping Frontline Staff",
    area: "Patient access and the front desk",
    summary: "Follow a patient from first contact to follow-up and learn where good communication, local knowledge and simple access fixes make the biggest difference.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Mairead Roche",
  },
  {
    slug: "tackling-access",
    title: "Tackling Access: Reviewing and Improving Patient Access",
    area: "Patient access and the front desk",
    summary: "For managers leading access improvement: review how patients reach the practice today, use your own data and choose the changes most likely to help.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Tim Morris",
  },
  {
    slug: "social-prescribing-link-workers",
    title: "Social Prescribing: Getting Started as a Link Worker",
    area: "Patient access and the front desk",
    summary: "For new social prescribers and link workers: how the role fits into the practice and wider team, working safely, and turning the role's potential into results.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England and Wales versions",
    trainers: "Maria Stacy",
  },
  {
    slug: "motivational-interviewing",
    title: "Motivational Interviewing for Patient-Facing Staff",
    area: "Patient access and the front desk",
    summary: "Conversation techniques that help patients make and stick to healthier choices, for any team member who talks to patients about their health.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },

  // Clinical administration and records
  {
    slug: "medical-record-summarising",
    title: "Medical Record Summarising for GP Practices",
    area: "Clinical administration and records",
    summary: "Develop a structured approach to reviewing and summarising patient records, identifying relevant information and maintaining clear, consistent electronic summaries.",
    length: HALF, delivery: ONLINE, sectors: GP,
    scheduledAs: "Medical Record Summarising for GP Practices",
    trainers: "Tess",
  },
  {
    slug: "clinical-coding",
    title: "Clinical Coding for Primary Care Staff",
    area: "Clinical administration and records",
    summary: "Why coding matters, how to code accurately in SNOMED CT, and how good coding protects data quality, patient safety and practice income.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England, Scotland, Wales and Northern Ireland versions",
    trainers: "Maria Stacy",
  },
  {
    slug: "correspondence-management",
    title: "Correspondence and Document Workflow Management",
    area: "Clinical administration and records",
    summary: "Handle incoming letters and results safely so only what needs a clinician reaches one, releasing GP time without adding risk.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Mairead Roche, Maria Stacy",
  },
  {
    slug: "medical-terminology",
    title: "Medical Terminology for Non-Clinical Staff",
    area: "Clinical administration and records",
    summary: "Learn the common terms, abbreviations and language used in healthcare to support confident communication and administration.",
    length: FULL, delivery: ONLINE, sectors: GP,
    scheduledAs: "Medical Terminology for Non-Clinical Staff",
    trainers: "Tess, Maria Stacy",
  },
  {
    slug: "safe-documentation-and-ai",
    title: "Safe Documentation and Using AI Safely in Primary Care",
    area: "Clinical administration and records",
    summary: "Good record-keeping, managing information risk, and the checks a practice needs before and while it uses AI tools for admin work.",
    length: TWO_HOURS, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },
  {
    slug: "fp34d-claims",
    title: "FP34D Claims: Getting Them Right",
    area: "Clinical administration and records",
    summary: "How the FP34D process works, the common claiming errors and simple tools to make claims accurate and complete.",
    length: TWO_HOURS, delivery: ONLINE, sectors: GP,
    nations: "England",
    trainers: "tbc",
  },

  // Communication, conflict and wellbeing
  {
    slug: "handling-abusive-patients",
    title: "Handling Abusive Patients and Conflict Resolution",
    area: "Communication, conflict and wellbeing",
    summary: "Practical techniques for responding calmly, setting boundaries and managing challenging, aggressive or violent behaviour safely.",
    length: HALF, delivery: ONLINE, sectors: "GP practices, dental, pharmacy and optometry",
    scheduledAs: "Handling Abusive Patients and Conflict Resolution",
    trainers: "Tess, Gabby Prowse",
  },
  {
    slug: "conflict-resolution-for-leaders",
    title: "Conflict Resolution for Primary Care Leaders",
    area: "Communication, conflict and wellbeing",
    summary: "For managers: spot conflict early in the team, run difficult conversations with confidence and resolve disagreements before they grow.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Gabby Prowse",
  },
  {
    slug: "handling-difficult-conversations",
    title: "Handling Difficult Conversations",
    area: "Communication, conflict and wellbeing",
    summary: "For leaders who put off hard conversations: how to prepare, open and hold them so they become useful dialogue.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Gabby Prowse",
  },
  {
    slug: "compassionate-trauma-informed-communication",
    title: "Compassionate, Inclusive and Trauma-Informed Communication",
    area: "Communication, conflict and wellbeing",
    summary: "Meet different communication needs, reduce distress and keep dignity at the heart of everyday conversations with patients.",
    length: TWO_HOURS, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },
  {
    slug: "assertiveness-and-interpersonal-skills",
    title: "Assertiveness and Interpersonal Skills",
    area: "Communication, conflict and wellbeing",
    summary: "Become a more confident communicator: say what you mean, handle pushback and build better working relationships.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "improving-communication",
    title: "Improving Communication with Staff and Patients",
    area: "Communication, conflict and wellbeing",
    summary: "For leaders: find where communication breaks down in your organisation and practical ways to improve it with staff and patients.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "mental-health-awareness",
    title: "Mental Health Awareness",
    area: "Communication, conflict and wellbeing",
    summary: "Develop awareness of common mental-health needs and how to respond appropriately, sensitively and within your role.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    scheduledAs: "Mental Health Awareness",
    trainers: "Tess, Joanna Fox",
  },
  {
    slug: "grief-awareness",
    title: "Grief Awareness in the Workplace",
    area: "Communication, conflict and wellbeing",
    summary: "Recognise grief at work, whether from bereavement or other loss, and support colleagues with confidence.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "Helen McMenamin",
  },
  {
    slug: "personal-resilience",
    title: "Personal Resilience and Emotional Intelligence",
    area: "Communication, conflict and wellbeing",
    summary: "Assess your own resilience, understand emotional intelligence and learn approaches that help you and your team cope well under pressure.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Stayce Gibson",
  },
  {
    slug: "self-care-and-wellbeing",
    title: "Self Care and Wellbeing",
    area: "Communication, conflict and wellbeing",
    summary: "Simple, practical strategies and tools to look after your own wellbeing in a busy healthcare role.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "Maria Stacy",
  },
  {
    slug: "thriving-at-work",
    title: "Bringing Your Whole Self to Work",
    area: "Communication, conflict and wellbeing",
    summary: "Use your strengths, work on the areas you want to develop and feel more yourself at work.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "Stayce Gibson",
  },
  {
    slug: "workplace-professionalism",
    title: "Workplace Professionalism",
    area: "Communication, conflict and wellbeing",
    summary: "A short course on what professional behaviour looks like in a patient-centred service, for every team member.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "total-team-working",
    title: "Total Team Working",
    area: "Communication, conflict and wellbeing",
    summary: "An in-house session for a whole team to review how it works together and agree practical improvements.",
    length: HALF, delivery: IN_PERSON, sectors: ALL,
    trainers: "Gabby Prowse",
  },

  // Compliance, safety and governance
  {
    slug: "chaperone-training",
    title: "Chaperone Training",
    area: "Compliance, safety and governance",
    summary: "Develop the knowledge and confidence to understand the chaperone role, support patients during sensitive examinations and recognise when to speak up or seek help.",
    length: HALF, delivery: ONLINE, sectors: "GP practices and care",
    nations: "England version reflects NHS England chaperoning guidance; versions for Scotland, Wales and Northern Ireland",
    scheduledAs: "Chaperone Training",
    trainers: "Tess, Sarah Stapleton",
  },
  {
    slug: "information-governance",
    title: "Information Governance and Confidentiality",
    area: "Compliance, safety and governance",
    summary: "The law and good practice for handling patient information securely and confidentially, for every member of the team.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Maria Stacy",
  },
  {
    slug: "safeguarding-level-1",
    title: "Safeguarding Level 1",
    area: "Compliance, safety and governance",
    summary: "Safeguarding basics for all staff: the legal duties, the warning signs and how to report a concern.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "health-and-safety-staff",
    title: "Health and Safety for Healthcare Staff",
    area: "Compliance, safety and governance",
    summary: "Why health and safety matters and what each team member must do to keep the workplace safe.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "health-and-safety-managers",
    title: "Health and Safety for Healthcare Managers",
    area: "Compliance, safety and governance",
    summary: "The legal requirements and practical steps managers need to lead a safe workplace.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "fire-safety-awareness",
    title: "Fire Safety Awareness",
    area: "Compliance, safety and governance",
    summary: "Spot common fire hazards, prevent them and know exactly what to do if a fire breaks out.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "patient-safety",
    title: "Patient Safety in Healthcare",
    area: "Compliance, safety and governance",
    summary: "Everyone's part in keeping patients safe: recognising risk, reporting incidents and learning from them.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Joanna Fox",
  },
  {
    slug: "sepsis-awareness",
    title: "Sepsis Awareness for Non-Clinical Staff",
    area: "Compliance, safety and governance",
    summary: "Recognise the possible signs of sepsis when patients call or come in, and escalate quickly and appropriately.",
    length: "90 minutes", delivery: "Online via Microsoft Teams", sectors: GP,
    trainers: "tbc (clinician)",
  },
  {
    slug: "whistleblowing-freedom-to-speak-up",
    title: "Whistleblowing and Freedom to Speak Up",
    area: "Compliance, safety and governance",
    summary: "Why people must feel able to raise concerns, how speaking up works and how to respond well when someone does.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "managing-complaints",
    title: "Managing Complaints in Primary Care",
    area: "Compliance, safety and governance",
    summary: "How the NHS complaints procedure works, handling complaints well at every stage and using them to improve the service.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },

  // Inspection and quality
  {
    slug: "preparing-for-a-cqc-inspection",
    title: "Preparing for a CQC Inspection",
    area: "Inspection and quality",
    summary: "Understand how to prepare staff, evidence and everyday systems for a confident CQC inspection under the current assessment framework.",
    length: FULL, delivery: ONLINE, sectors: "GP practices, dental and care",
    nations: "England",
    scheduledAs: "Preparing for a CQC Inspection",
    trainers: "Tess, Tracy Green, Joanna Fox",
  },
  {
    slug: "meeting-the-cqc-standards",
    title: "Meeting the CQC Standards: Compliance as Teamwork",
    area: "Inspection and quality",
    summary: "For the whole team: how compliance comes from shared understanding and everyday good practice, not a last-minute rush.",
    length: HALF, delivery: ONLINE, sectors: "GP practices, dental and care",
    nations: "England",
    trainers: "Tracy Green",
  },
  {
    slug: "cqc-readiness-review",
    title: "CQC Readiness Review (in-house)",
    area: "Inspection and quality",
    summary: "A trainer works through your own evidence and systems against the assessment framework and leaves you a clear action list.",
    length: FULL, delivery: "In-house, online or at your premises", sectors: "GP practices, dental and care",
    nations: "England",
    trainers: "Tracy Green",
  },
  {
    slug: "preparing-for-hiw-inspection",
    title: "Improving Quality and Preparing for HIW Inspection",
    area: "Inspection and quality",
    summary: "For GP practices in Wales: how Healthcare Inspectorate Wales inspects, what inspectors look for and where practices most often fall short.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "Wales",
    trainers: "Michele Richards",
  },
  {
    slug: "continuous-improvement",
    title: "Continuous Improvement Methods",
    area: "Inspection and quality",
    summary: "Simple, proven improvement tools leaders can use to make changes stick.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Mark Donaldson",
  },

  // Leadership, management and HR
  {
    slug: "introduction-to-practice-management",
    title: "Introduction to Practice Management",
    area: "Leadership, management and HR",
    summary: "A fast-track overview of the practice manager's responsibilities for new and aspiring managers in GP and dental practices.",
    length: "Series of online sessions", delivery: ONLINE, sectors: "GP and dental practices",
    nations: "Versions for England, Scotland, Wales and Northern Ireland",
    trainers: "Heather Cook, Gerry Devine",
  },
  {
    slug: "aspiring-practice-managers",
    title: "Aspiring Practice Managers Programme",
    area: "Leadership, management and HR",
    summary: "A development programme with coaching for people preparing to step up into practice management.",
    length: "6 sessions plus coaching", delivery: "Online via Microsoft Teams", sectors: GP,
    trainers: "Tess",
  },
  {
    slug: "dental-practice-management-wales",
    title: "Introduction to Dental Practice Management (Wales)",
    area: "Leadership, management and HR",
    summary: "Get up to speed quickly as a new or aspiring dental practice manager in Wales.",
    length: FULL, delivery: ONLINE, sectors: "Dental practices",
    nations: "Wales",
    trainers: "Michele Richards",
  },
  {
    slug: "successful-business-manager",
    title: "The Successful Business Manager in Healthcare",
    area: "Leadership, management and HR",
    summary: "Bite-size essentials for new, current and aspiring business managers on building and sustaining a successful organisation.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Miranda Mellor",
  },
  {
    slug: "leadership-styles-and-change",
    title: "Leadership Styles and Change for Non-Clinical Leaders",
    area: "Leadership, management and HR",
    summary: "Your leadership style, motivating a team, psychological safety and a structured way to lead service change.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Tom Hewitt, Tim Morris",
  },
  {
    slug: "leading-people",
    title: "Leading People in Healthcare",
    area: "Leadership, management and HR",
    summary: "How managers get results through people: direction, support, feedback and trust.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Tom Hewitt",
  },
  {
    slug: "managing-change",
    title: "Managing Change in Healthcare",
    area: "Leadership, management and HR",
    summary: "Tools to plan change, bring people with you and make new ways of working last.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Mark Donaldson, Tom Hewitt",
  },
  {
    slug: "delegation-supervision-reviews",
    title: "Delegation, Supervision and Effective 1:1s",
    area: "Leadership, management and HR",
    summary: "Delegate safely, supervise supportively and hold one-to-one reviews that develop and keep good staff.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "appraisal-skills",
    title: "Fine-Tune Your Appraisal Skills",
    area: "Leadership, management and HR",
    summary: "Refresh how to prepare for and run appraisals that genuinely improve performance.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "coaching-and-mentoring",
    title: "Coaching and Mentoring for Success",
    area: "Leadership, management and HR",
    summary: "The basics of coaching and mentoring, so managers can grow their own skills and bring out the best in others.",
    length: HALF, delivery: ONLINE, sectors: "GP practices, dental and care",
    trainers: "Tess, Tracy Green",
  },
  {
    slug: "problem-solving",
    title: "Developing Your Problem-Solving Skills",
    area: "Leadership, management and HR",
    summary: "Analyse problems objectively, weigh the options and choose and carry out the best one.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "time-management",
    title: "Time Management for Healthcare Managers",
    area: "Leadership, management and HR",
    summary: "Simple tools to take control of your workload and prioritise what others need from you.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "partnership-working",
    title: "Partnership Working",
    area: "Leadership, management and HR",
    summary: "Work effectively with partner organisations, from PCN colleagues to community services, towards shared goals.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Anita Hampson",
  },
  {
    slug: "employment-responsibilities",
    title: "Employment and Contractual Responsibilities",
    area: "Leadership, management and HR",
    summary: "The law and practicalities of managing the employment relationship, for leaders and managers.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "updating-hr-skills",
    title: "Updating Your HR Skills",
    area: "Leadership, management and HR",
    summary: "Bring people managers up to date on employment law, compliance and good practice.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "recruiting-the-right-person",
    title: "Recruiting the Right Person",
    area: "Leadership, management and HR",
    summary: "The legal and practical essentials of fair, effective recruitment and selection.",
    length: HALF, delivery: ONLINE, sectors: ALL,
    trainers: "Sarah Stapleton",
  },
  {
    slug: "succession-planning",
    title: "Succession Planning",
    area: "Leadership, management and HR",
    summary: "Key principles and practical tools for planning who will fill critical roles in future.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "talent-management",
    title: "Talent Management",
    area: "Leadership, management and HR",
    summary: "Tools to get the best from every individual and from the team as a whole.",
    length: TWO_HOURS, delivery: ONLINE, sectors: ALL,
    trainers: "tbc",
  },
  {
    slug: "cultural-competency",
    title: "Cultural Competency and Working with Diverse Communities",
    area: "Leadership, management and HR",
    summary: "Communicate respectfully, adapt access for different communities and build trust with all your patients.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Joanna Fox",
  },
  {
    slug: "health-inequalities",
    title: "Health Inequalities and Inclusive Access",
    area: "Leadership, management and HR",
    summary: "Find the barriers that stop some patients getting care, make reasonable adjustments and check changes don't create new inequity.",
    length: TWO_HOURS, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },
  {
    slug: "social-determinants-of-health",
    title: "Understanding the Social Determinants of Health",
    area: "Leadership, management and HR",
    summary: "How housing, income, work and other non-medical factors shape demand and outcomes, and how a practice can respond.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "tbc",
  },

  // Finance, contracts and PCNs
  {
    slug: "introduction-to-practice-finance",
    title: "Introduction to Practice Finance (England)",
    area: "Finance, contracts and PCNs",
    summary: "An introduction to how GP practices in England are funded, the main income streams and the essentials of keeping practice finances on track.",
    length: HALF, delivery: ONLINE, sectors: "GP and dental practices",
    nations: "England",
    scheduledAs: "Introduction to Practice Finance (England)",
    trainers: "Tess, Phil Harnby, Jayne Tait",
  },
  {
    slug: "annual-finance-and-contract-update",
    title: "Annual GP Finance and Contract Update",
    area: "Finance, contracts and PCNs",
    summary: "What has changed this year in the GP contract and the income streams available to practices, and what to do about it.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England",
    trainers: "Phil Harnby",
  },
  {
    slug: "finance-for-gp-managers",
    title: "Finance Management and Operational Oversight for GP Managers",
    area: "Finance, contracts and PCNs",
    summary: "Core funding routes, claims discipline, cost control and using simple dashboards to make better financial decisions.",
    length: HALF, delivery: ONLINE, sectors: GP,
    trainers: "Phil Harnby, Jayne Tait",
  },
  {
    slug: "maximising-income",
    title: "Maximising Income, Minimising Costs",
    area: "Finance, contracts and PCNs",
    summary: "For managers involved in practice finances: where income is missed, where costs creep up and how to improve both.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England",
    trainers: "Maria Stacy, Phil Harnby",
  },
  {
    slug: "introduction-to-pcn-finances",
    title: "Introduction to PCN Finances",
    area: "Finance, contracts and PCNs",
    summary: "A practical overview of how primary care networks are funded and the financial arrangements behind them.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England",
    trainers: "Phil Harnby",
  },
  {
    slug: "partnerships-for-new-gps",
    title: "Practice Partnerships and Business Management: An Introduction for GPs",
    area: "Finance, contracts and PCNs",
    summary: "For GPs new to partnership: what business responsibility means in practice, from contracts to finance to employing staff.",
    length: HALF, delivery: ONLINE, sectors: GP,
    nations: "England",
    trainers: "Phil Harnby",
  },

  // Clinical skills and first aid
  {
    slug: "first-aid-at-work",
    title: "First Aid at Work and Emergency First Aid at Work",
    area: "Clinical skills and first aid",
    summary: "Accredited VQA first aid qualifications, from one-day emergency first aid to the full three-day course and requalification.",
    length: "1 to 3 days", delivery: "Face to face, or blended with e-learning", sectors: ALL,
    pageHref: "/first-aid",
    trainers: "Tess",
  },
  {
    slug: "basic-life-support",
    title: "Basic Life Support and AED",
    area: "Clinical skills and first aid",
    summary: "CPR, using a defibrillator and emergency response, for clinical and non-clinical teams.",
    length: "3 hours", delivery: IN_PERSON, sectors: ALL,
    pageHref: "/first-aid",
    trainers: "Tess",
  },
  {
    slug: "anaphylaxis-awareness",
    title: "Anaphylaxis Awareness",
    area: "Clinical skills and first aid",
    summary: "Recognise anaphylaxis and respond quickly and correctly.",
    length: TWO_HOURS, delivery: IN_PERSON, sectors: ALL,
    pageHref: "/first-aid",
    trainers: "Tess",
  },
  {
    slug: "care-certificate",
    title: "Care Certificate (VTQ)",
    area: "Clinical skills and first aid",
    summary: "The Care Certificate standards for new care and healthcare support workers.",
    length: "Flexible", delivery: "E-learning, or face to face if required", sectors: "Care and healthcare support workers",
    pageHref: "/first-aid",
    trainers: "Tess",
  },
  {
    slug: "phlebotomy",
    title: "Phlebotomy Skills and Competency",
    area: "Clinical skills and first aid",
    summary: "Safe venepuncture technique and evidence of competence, including paediatric updates, for staff who take blood.",
    length: FULL, delivery: IN_PERSON, sectors: GP,
    trainers: "Lisanne Meadowcroft",
  },

  // Leadership qualifications
  {
    slug: "ilm-level-2-team-member",
    title: "ILM Level 2 Award in Effective Team Member Skills",
    area: "Leadership qualifications",
    summary: "A nationally recognised qualification showing team members how their contribution drives the success of the team and organisation.",
    length: "Programme", delivery: "Online, with assessment", sectors: ALL,
    trainers: "tbc (ILM centre needed)",
  },
  {
    slug: "ilm-level-3-leadership",
    title: "ILM Level 3 Award in Leadership and Management",
    area: "Leadership qualifications",
    summary: "For new, current and aspiring leaders: proven, practical leadership and people-management skills, with a recognised qualification.",
    length: "Programme", delivery: "Online, with assessment", sectors: ALL,
    trainers: "Tess, Anita Hampson (ILM centre needed)",
  },
  {
    slug: "ilm-level-5-primary-care",
    title: "ILM Level 5 in Leadership and Management in Primary Care",
    area: "Leadership qualifications",
    summary: "For experienced primary care leaders who want to develop further and lead teams through constant change.",
    length: "Programme", delivery: "Online, with assessment", sectors: GP,
    trainers: "tbc (ILM centre needed)",
  },
];

export function findCatalogueCourse(slug: string): CatalogueCourse | undefined {
  return CATALOGUE.find((c) => c.slug === slug);
}

/** Upcoming dated sessions of a catalogue course, soonest first. */
export function datesFor(c: CatalogueCourse, upcoming: Course[]): Course[] {
  return c.scheduledAs ? upcoming.filter((u) => u.title === c.scheduledAs) : [];
}


// A course's title from a catalogue slug or a dated course slug, for the
// "Train our whole team" form. Undefined if it matches nothing.
export function findCourseTitle(slug: string): string | undefined {
  return findCatalogueCourse(slug)?.title ?? CATALOGUE.find((c) => slug.startsWith(`${c.slug}-`))?.title
    ?? COURSES.find((c) => c.slug === slug)?.title;
}
