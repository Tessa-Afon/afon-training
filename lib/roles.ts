import type { CourseArea } from "./catalogue";

// Who a course is for. The main menu and the home page link to the
// course list filtered by one of these (/course-list?for=<key>).
export type Role = { key: string; label: string; areas: CourseArea[] };

export const ROLES: Role[] = [
  {
    key: "reception",
    label: "Reception and care navigation",
    areas: ["Patient access and the front desk", "Communication, conflict and wellbeing"],
  },
  {
    key: "admin",
    label: "Administration and records",
    areas: ["Clinical administration and records", "Compliance, safety and governance"],
  },
  {
    key: "managers",
    label: "Practice managers and leaders",
    areas: [
      "Inspection and quality",
      "Leadership, management and HR",
      "Finance, contracts and PCNs",
      "Leadership qualifications",
      "Compliance, safety and governance",
    ],
  },
];

export function roleFor(key: string | undefined): Role | undefined {
  return ROLES.find((r) => r.key === key);
}
