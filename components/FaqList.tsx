import { IS_LIVE } from "@/lib/site-gate";
import type { Faq } from "@/lib/faq";

// Questions as open-and-close rows. Draft answers show only on the sandbox.
export default function FaqList({ faqs }: { faqs: Faq[] }) {
  const shown = faqs.filter((f) => !(IS_LIVE && f.draft));
  return (
    <div className="faq-list">
      {shown.map((f) => (
        <details key={f.q}>
          <summary>{f.q}</summary>
          <div className="faq-answer">
            {f.draft && <p className="draft-flag">Draft by Claude: Tess to check</p>}
            {f.a.map((p) => <p key={p}>{p}</p>)}
          </div>
        </details>
      ))}
    </div>
  );
}
