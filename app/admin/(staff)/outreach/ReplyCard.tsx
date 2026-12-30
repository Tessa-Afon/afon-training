import Link from "next/link";
import type { OpenReply } from "@/lib/outreach-replies";
import { handleReply } from "./actions";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** One reply the site received, with what it means. */
export default function ReplyCard({ r, back }: { r: OpenReply; back: string }) {
  const pick = [
    ["interested", "Interested", "btn-primary"],
    ["replied", "Noted, nothing more", "btn-secondary"],
    ["not_interested", "Not interested", "btn-secondary"],
    ["unsubscribed", "Unsubscribe", "btn-secondary"],
    ["ignore", "Nothing to do", "btn-secondary"],
  ] as const;
  return (
    <li className="today-reply today-anchor" id={`r-${r.id}`}>
      <div>
        <strong>{r.contact ? <Link href={`/admin/outreach/${r.contact.streamId}/contacts/${r.contact.id}`}>{r.contact.organisation || r.contact.email}</Link> : r.fromName || r.fromEmail}</strong>{" "}
        <span className="form-note">
          {r.fromName ? `${r.fromName} ` : ""}&lt;{r.fromEmail}&gt; · {day(r.receivedAt)}
          {r.contact ? ` · ${r.contact.streamName}` : " · not matched to anyone on the lists"}
        </span>
        <p className="form-note"><strong>{r.subject}</strong></p>
        <blockquote className="today-reply-text">{r.body || "(no text: open Tess's copy)"}</blockquote>
      </div>
      <div className="admin-actions">
        {pick.map(([o, label, cls]) => (
          <form key={o} action={handleReply.bind(null, r.id, o, back)}>
            <button className={`btn btn-small ${cls}`}>{label}</button>
          </form>
        ))}
      </div>
    </li>
  );
}

