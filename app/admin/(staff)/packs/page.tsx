import Link from "next/link";
import { redirect } from "next/navigation";
import { AREAS } from "@/lib/catalogue";
import { canEdit, requireStaff } from "@/lib/staff";
import { PACK_KINDS, PACK_STATUS, listPacks } from "@/lib/packs";
import { NOT_SET_UP } from "@/lib/trainer-hub";

export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "–");

/** Course packs: every course on the list and the state of its pack. */
export default async function PacksPage() {
  const staff = await requireStaff();
  if (!canEdit(staff)) redirect("/admin/hub");
  const rows = await listPacks();
  const approved = (rows ?? []).filter((r) => r.pack.status === "approved").length;

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Course packs</h1>
          <p className="form-note">
            One pack per course: outline, slides, trainer notes, handouts, sources and assessment, with a version and a
            review date. Trainers signed off for a course can open its pack. {rows && `${approved} of ${rows.length} approved.`}
          </p>
        </div>
      </div>
      {!rows ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : (
        AREAS.map((area) => {
          const list = rows.filter((r) => r.area === area);
          if (!list.length) return null;
          return (
            <section className="admin-section" key={area}>
              <h2>{area}</h2>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Course</th><th>Pack</th><th>Version</th><th className="num">Files</th><th>Still needs</th><th>Review due</th><th className="num">Trainers</th></tr></thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.slug}>
                        <td><Link href={`/admin/packs/${r.slug}`}>{r.title}</Link></td>
                        <td>{PACK_STATUS[r.pack.status]}</td>
                        <td>{r.pack.version}</td>
                        <td className="num">{r.files}</td>
                        <td>{r.missing.length ? r.missing.map((k) => PACK_KINDS[k].split(" ")[0].toLowerCase()).join(", ") : "–"}</td>
                        <td className={r.reviewOverdue ? "flag-warn" : undefined}>{day(r.pack.reviewDue)}{r.reviewOverdue && " (overdue)"}</td>
                        <td className="num">{r.signedOff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })
      )}
    </>
  );
}
