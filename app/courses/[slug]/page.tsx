import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SitePage from "@/components/SitePage";
import { BookButton, CourseFacts, CourseStatusBadge } from "@/components/CourseCard";
import FaqList from "@/components/FaqList";
import ForTess from "@/components/ForTess";
import TrainerPhoto from "@/components/TrainerPhoto";
import { COURSES, type CourseDetails, findCourse, formatDate, upcomingCourses } from "@/lib/courses";
import { DRAFT_DETAILS } from "@/lib/course-drafts";
import { COURSE_PAGE_FAQS } from "@/lib/faq";
import { personFor } from "@/lib/people";
import { IS_LIVE } from "@/lib/site-gate";
import { availabilityFor, loadCounts } from "@/lib/availability";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

// Rendered on every visit so the places banner is always current.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return COURSES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const course = findCourse((await params).slug);
  return {
    title: course ? `${course.title}, ${formatDate(course.date)} · Afon Training` : "Course not found",
    description: course?.description,
  };
}

function Details({ d }: { d: CourseDetails }) {
  return (
    <>
      {d.intro.map((para) => <p key={para}>{para}</p>)}
      <h2>Who should attend?</h2>
      <ul>{d.whoShouldAttend.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>What the course covers</h2>
      <ul>{d.covers.map((x) => <li key={x}>{x}</li>)}</ul>
      <h2>What attendees will be able to do</h2>
      <p>By the end of the course, attendees should be able to:</p>
      <ul>{d.outcomes.map((x) => <li key={x}>{x}</li>)}</ul>
      {d.beforeAttending && (
        <>
          <h2>Before attending</h2>
          <p>{d.beforeAttending}</p>
        </>
      )}
    </>
  );
}

export default async function CoursePage({ params }: Params) {
  const course = findCourse((await params).slug);
  if (!course) notFound();

  // Tess's own details where she has written them; Claude's drafts on the
  // sandbox only, flagged for her to check.
  const draft = !course.details && !IS_LIVE ? DRAFT_DETAILS[course.title] : undefined;
  const d = course.details ?? draft;
  const trainer = personFor(course.trainer);
  const otherDates = upcomingCourses().filter((c) => c.title === course.title && c.slug !== course.slug);
  const availability = availabilityFor(course, await loadCounts());

  return (
    <SitePage current="courses">
      <section className="page-heading">
        <div className="wrap">
          <p className="eyebrow"><Link href="/courses">Course dates</Link></p>
          <h1>{course.title}</h1>
          <div className="page-lede">
            {d && <p className="page-subtitle">{d.subtitle}</p>}
            <p>{course.description}</p>
          </div>
        </div>
      </section>
      <section className="band band-tight">
        <div className="wrap course-detail">
          <div className="prose course-detail-body">
            {d ? (
              draft ? (
                <div className="draft-block">
                  <p className="draft-flag">Draft by Claude: Tess to check. The live site shows none of this until it&apos;s checked</p>
                  <Details d={d} />
                </div>
              ) : (
                <Details d={d} />
              )
            ) : (
              <>
                <h2>About this course</h2>
                <p>{course.description}</p>
                <ForTess>this course needs its full information (who it&apos;s for, what it covers, what attendees will be able to do).</ForTess>
              </>
            )}
            <h2>Common questions</h2>
            <FaqList faqs={COURSE_PAGE_FAQS} />
            <p><Link href="/faq">More questions and answers</Link></p>
          </div>

          <aside className="course-detail-aside course-side">
            <div className="course-card course-card-single">
              <CourseStatusBadge availability={availability} />
              <CourseFacts course={course} capacity={availability.capacity} />
              <BookButton course={course} availability={availability} />
              <p className="form-note">Book now, pay by invoice. Names can follow later.</p>
            </div>

            <div className="info-card">
              <h3>Included</h3>
              <ul className="check-list">
                <li>Live, interactive session with time for questions</li>
                <li>Certificate of attendance, which anyone can check online</li>
                {d?.includes?.toLowerCase().includes("workbook") && <li>Electronic workbook</li>}
                <li>Joining details by email before the course</li>
              </ul>
            </div>

            {trainer && (
              <div className="info-card">
                <h3>Your trainer</h3>
                <div className="trainer-mini">
                  <TrainerPhoto person={trainer} />
                  <p><strong>{trainer.name}</strong>{trainer.short}</p>
                </div>
                <Link href={`/trainers/${trainer.slug}`}>About {trainer.name.split(" ")[0]}</Link>
              </div>
            )}

            <div className="info-card team-card">
              <h3>Training several people?</h3>
              <p>We can run this course just for your practice or network, online or at your premises, on a date that suits you.</p>
              <Link className="btn btn-primary" href={`/contact?about=team&course=${course.slug}`}>Ask for a team price</Link>
            </div>

            {otherDates.length > 0 && (
              <div className="info-card">
                <h3>Other dates</h3>
                <ul className="check-list">
                  {otherDates.map((c) => (
                    <li key={c.slug}><Link href={`/courses/${c.slug}`}>{formatDate(c.date)}</Link></li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>
    </SitePage>
  );
}
