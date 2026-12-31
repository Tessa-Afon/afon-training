import Link from "next/link";

export default function ContactPrompt() {
  return (
    <section className="band">
      <div className="wrap">
        <div className="contact-card prompt">
          <div>
            <h2>Training a whole team?</h2>
            <p>
              We can run any course just for your practice, PCN or organisation,
              online or at your premises, on a date that suits you.
            </p>
          </div>
          <Link className="btn btn-primary" href="/contact?about=team">Ask for a team price</Link>
        </div>
      </div>
    </section>
  );
}
