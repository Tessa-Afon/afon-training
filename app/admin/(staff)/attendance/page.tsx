import Link from "next/link";
import { canEdit, requireStaff } from "@/lib/staff";
import { REGISTER_DAYS, registerState, registersFor } from "@/lib/attendance";
import { NOT_SET_UP } from "@/lib/customers";
import { formatDate } from "@/lib/courses";

export const dynamic = "force-dynamic";

/** Registers: every course in the last few months, and what each is waiting for. */
export default async function RegistersPage() {
  const staff = await requireStaff();
  const list = await registersFor(staff);
  const waiting = (list ?? []).filter((r) => r.verified < r.total);

  return (
    <>
      <div className="admin-title">
        <div>
          <h1>Registers</h1>
          <p className="form-note">
            After each course the trainer marks who attended; then {canEdit(staff) ? "you check" : "Chris checks"} it
            against the Teams attendance report or the signed register. Only checked attendances get a certificate and
            count towards the trainer&apos;s share. Courses from the last {Math.round(REGISTER_DAYS / 30)} months.
          </p>
        </div>
      </div>
      {!list ? (
        <p className="admin-warning">{NOT_SET_UP}</p>
      ) : list.length === 0 ? (
        <p className="form-note">No registers yet. They appear here from the day of the course (on the sandbox, upcoming courses show too), once the course has named attendees.</p>
      ) : (
        <>
          {waiting.length === 0 && <p className="today-done">✓ Every register is checked.</p>}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr><th>Course</th><th>Date</th><th>Trainer</th><th className="num">Named</th><th className="num">Attended (checked)</th><th>Waiting for</th></tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={`${r.key}|${r.date}`}>
                    <td><Link href={`/admin/attendance/${r.param}`}>{r.title}</Link></td>
                    <td>{formatDate(r.date)}</td>
                    <td>{r.trainer}</td>
                    <td className="num">{r.total}</td>
                    <td className="num">{r.attended}</td>
                    <td className={r.verified < r.total ? "flag-warn" : undefined}>{registerState(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
