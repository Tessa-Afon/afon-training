// Public trainer profiles (the admin's trainers list is lib/trainers.ts).
// Only trainers who have agreed to teach for Afon go here. `photo` is a file
// in public/trainers/; until there is one, a monogram shows and the sandbox
// asks Tess for a photo.
export type TrainerProfile = {
  slug: string;
  name: string;
  /** Name as it appears on dated courses in lib/courses.ts. */
  courseName: string;
  role: string;
  photo?: string;
  short: string;
  bio: string[];
  credentials: string[];
  quote?: string;
};

export const PEOPLE: TrainerProfile[] = [
  {
    slug: "tessa-clarke",
    name: "Tessa Clarke",
    courseName: "Tessa Clarke",
    role: "Founder and lead trainer",
    short: "Over 20 years as a GP Practice Manager, and a former Thornfields associate trainer.",
    bio: [
      "Tess has over 20 years' experience as a Practice Manager, alongside experience in coaching and mentoring.",
      "Tess was previously an Associate Trainer at Thornfields, teaching on their ILM Level 3 and Aspiring Practice Manager courses.",
    ],
    credentials: [
      "TQUK Level 3 Award in Education and Training",
      "TQUK Level 3 Instructor in First Aid at Work, including BLS, AED and anaphylaxis",
      "ILM Level 3 tutor (Institute of Leadership and Management)",
      "Certified by ProTrainings",
    ],
    quote:
      "Tess believes quality training is vital to enable, motivate and empower staff to be the best they can be, and in turn to provide the best care and outcomes for patients.",
  },
];

export function findPerson(slug: string) {
  return PEOPLE.find((p) => p.slug === slug);
}

export function personFor(courseTrainer: string) {
  return PEOPLE.find((p) => p.courseName === courseTrainer);
}

export function initials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2);
}
