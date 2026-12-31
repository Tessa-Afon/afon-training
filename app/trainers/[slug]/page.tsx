import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SitePage from "@/components/SitePage";
import TrainerPhoto from "@/components/TrainerPhoto";
import ForTess from "@/components/ForTess";
import { PEOPLE, findPerson } from "@/lib/people";
import { formatDate, upcomingCourses } from "@/lib/courses";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const revalidate = 3600;

export function generateStaticParams() {
  return PEOPLE.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = findPerson((await params).slug);
  return { title: p ? `${p.name}, trainer · Afon Training` : "Trainer not found" };
}

export default async function TrainerPage({ params }: Params) {
  const person = findPerson((await params).slug);
  if (!person) notFound();
  const courses = upcomingCourses().filter((c) => c.trainer === person.courseName);
  // One line per course title, with its next date.
  const seen = new Set<string>();
  const next = courses.filter((c) => (seen.has(c.title) ? false : (seen.add(c.title), true)));

  return (
    <SitePage current="about">
      <section className="page-heading">
        <div className="wrap trainer-feature">
          <TrainerPhoto person={person} />
          <div className="prose">
            <p className="eyebrow">{person.role}</p>
            <h1>{person.name}</h1>
            <p className="page-lede">{person.short}</p>
            {!person.photo && (
              <ForTess>a professional head-and-shoulders photo goes here. People book training from a person they can see.</ForTess>
            )}
          </div>
        </div>
      </section>
      <section className="band band-tight">
        <div className="wrap course-detail">
          <div className="prose course-detail-body">
            <h2>Background</h2>
            {person.bio.map((b) => <p key={b}>{b}</p>)}
            <ForTess>
              two or three more lines would help here: the kinds of practices you managed (size, area), what you&apos;re
              known for, and why you started Afon.
            </ForTess>
            <h2>Qualifications</h2>
            <ul>{person.credentials.map((c) => <li key={c}>{c}</li>)}</ul>
            {person.quote && <p className="trainer-quote">{person.quote}</p>}
          </div>
          <aside className="course-side">
            <div className="info-card">
              <h2>Courses with {person.name.split(" ")[0]}</h2>
              {next.length ? (
                <ul className="check-list">
                  {next.map((c) => (
                    <li key={c.slug}>
                      <span><Link href={`/courses/${c.slug}`}>{c.title}</Link><br />Next: {formatDate(c.date)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>New dates are coming soon.</p>
              )}
              <Link className="btn btn-primary" href="/courses">See all course dates</Link>
            </div>
          </aside>
        </div>
      </section>
    </SitePage>
  );
}
