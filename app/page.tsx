import Link from "next/link";
import SitePage from "@/components/SitePage";
import FlowLines from "@/components/FlowLines";
import ContactPrompt from "@/components/ContactPrompt";
import FaqList from "@/components/FaqList";
import ForTess from "@/components/ForTess";
import TrainerPhoto from "@/components/TrainerPhoto";
import { formatDate, formatPrice, upcomingCourses } from "@/lib/courses";
import { COURSE_PAGE_FAQS } from "@/lib/faq";
import { PEOPLE } from "@/lib/people";
import { TESTIMONIALS, showThornfields } from "@/lib/business";
import { CONTACT_PHONE, CONTACT_PHONE_HREF } from "@/lib/site";

// Rebuild hourly so past courses drop off without a redeploy.
export const revalidate = 3600;

// Primary care first (Peter, 31 Dec 2026). Care homes, hospitals and the
// leisure sector are still served, through in-house training.
const ROLES = [
  {
    title: "Reception and care navigation",
    text: "Telephone handling, active signposting, difficult conversations and a better patient experience.",
    href: "/course-list#patient-access-and-the-front-desk",
  },
  {
    title: "Administration and records",
    text: "Medical record summarising, medical terminology and the admin that keeps a practice safe.",
    href: "/course-list#clinical-administration-and-records",
  },
  {
    title: "Practice managers and leaders",
    text: "CQC readiness, practice finance, HR and leading a team through change.",
    href: "/course-list#inspection-and-quality",
  },
  {
    title: "PCNs and training hubs",
    text: "Open places for staff across a network, or a programme run just for your practices.",
    href: "/bespoke-training",
  },
];

export default function Home() {
  const next = upcomingCourses().slice(0, 3);
  const tess = PEOPLE[0];

  return (
    <SitePage current="home">
      <section className="hero hero-dark">
        <FlowLines />
        <div className="wrap hero-grid">
          <div className="hero-copy">
          <p className="eyebrow">Training for GP practice teams</p>
          <h1>Practical training for confident primary care teams</h1>
          <p className="lede">
            Live online courses and in-house sessions for receptionists, care navigators, administrators and practice
            managers, led by a former practice manager with over 20 years in general practice.
          </p>
          <div className="actions">
            <Link className="btn btn-primary" href="/courses">See course dates</Link>
            <Link className="btn btn-light" href="/contact?about=team">Train your whole team</Link>
          </div>
          <ul className="hero-proof" aria-label="Why practices choose Afon">
            <li>Book online, pay by invoice</li>
            <li>Certificates you can check online</li>
            <li>England, Wales and Scotland</li>
            <li>Small live groups on Teams</li>
          </ul>
          </div>
          {next.length > 0 && (
            <aside className="hero-card" aria-label="Next course dates">
              <p className="hero-card-title">Next course dates</p>
              <ul>
                {next.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/courses/${c.slug}`}>
                      <span className="hero-card-date">{formatDate(c.date)}</span>
                      <strong>{c.title}</strong>
                      <span className="hero-card-meta">{formatPrice(c.pricePerPerson)} per person · live on Teams</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link className="btn btn-primary" href="/courses">All course dates</Link>
            </aside>
          )}
        </div>
      </section>

      {showThornfields() && (
        <section className="band notice-band">
          <div className="wrap">
            <div className="notice-card">
              <div>
                <h2>Thornfields Training closes on 31 March 2027</h2>
                <p>
                  Afon Training was founded by a former Thornfields associate trainer. If your practice or training hub
                  has used Thornfields, plan your team&apos;s training from April with us: the same kind of practical
                  primary care courses, online or in-house, running now and through 2027.
                </p>
              </div>
              <div className="actions">
                <Link className="btn btn-primary" href="/course-list">See every course</Link>
                <Link className="btn btn-secondary" href="/contact?about=team">Plan your training with us</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap">
          <div className="section-head">
            <h2>Courses for every role in the practice</h2>
            <p>Practical, half-day and full-day courses built around what your staff deal with every day.</p>
          </div>
          <ul className="role-grid">
            {ROLES.map((r) => (
              <li key={r.title}>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
                <Link href={r.href}>See courses</Link>
              </li>
            ))}
          </ul>
          <p className="also-line">
            We also train care home, hospital and leisure teams. <Link href="/bespoke-training">See in-house training</Link>.
          </p>
        </div>
      </section>

      <section className="band band-plain">
        <div className="wrap trainer-feature">
          <TrainerPhoto person={tess} />
          <div className="prose">
            <p className="eyebrow">Your trainer</p>
            <h2>{tess.name}</h2>
            <p>{tess.short} Tess knows what a busy practice needs from training, because she has run one.</p>
            <p><Link href={`/trainers/${tess.slug}`}>Read Tess&apos;s background and qualifications</Link></p>
            {!tess.photo && <ForTess>a photo of you goes on the left (the initials are a placeholder).</ForTess>}
            {TESTIMONIALS.length === 0 && (
              <ForTess>
                two or three short quotes from people you&apos;ve trained would go in their own section below this (with
                their role and type of organisation, e.g. &ldquo;Reception manager, GP practice, Wales&rdquo;). Real quotes
                only, with permission. The feedback form sent with each certificate will collect more.
              </ForTess>
            )}
          </div>
        </div>
      </section>

      {TESTIMONIALS.length > 0 && (
        <section className="band">
          <div className="wrap">
            <div className="section-head"><h2>What attendees say</h2></div>
            <div className="quote-grid">
              {TESTIMONIALS.slice(0, 3).map((t) => (
                <figure key={t.quote} className="quote-card">
                  <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
                  <figcaption>{t.who}{t.course && `, ${t.course}`}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap faq-split">
          <div className="section-head">
            <h2>Common questions</h2>
            <p>What practice managers usually ask before booking.</p>
            <p><Link href="/faq">See all questions</Link> or call <a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a>.</p>
          </div>
          <FaqList faqs={COURSE_PAGE_FAQS} />
        </div>
      </section>

      <ContactPrompt />
    </SitePage>
  );
}
