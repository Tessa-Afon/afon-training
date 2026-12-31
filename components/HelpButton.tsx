"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF } from "@/lib/site";

// "How can we help?": a small fixed button that opens the three things
// people usually want, plus the phone number and email. No chatbot.
export default function HelpButton() {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (panel.current && !panel.current.parentElement?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  return (
    <div className="help">
      {open && (
        <div className="help-panel" ref={panel} id="help-panel" role="dialog" aria-label="How can we help?">
          <h2>How can we help?</h2>
          <Link href="/courses" onClick={() => setOpen(false)}>
            Book places on a course
            <span>See dates and book online; we invoice you.</span>
          </Link>
          <Link href="/contact?about=team" onClick={() => setOpen(false)}>
            Train our whole team
            <span>A course run just for your practice, online or on site.</span>
          </Link>
          <Link href="/faq" onClick={() => setOpen(false)}>
            Common questions
            <span>Invoices, cancellations, certificates and joining.</span>
          </Link>
          <Link href="/contact" onClick={() => setOpen(false)}>
            Ask us something else
            <span>Send a message and we&apos;ll reply.</span>
          </Link>
          <p className="help-contact">
            <span>Call <a href={CONTACT_PHONE_HREF}>{CONTACT_PHONE}</a></span>
            <span>Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></span>
          </p>
        </div>
      )}
      <button type="button" className="help-toggle" aria-expanded={open} aria-controls="help-panel" onClick={() => setOpen((o) => !o)}>
        <span className="help-dot" aria-hidden="true" />
        {open ? "Close" : <><span className="help-label-long">How can we help?</span><span className="help-label-short">Help</span></>}
      </button>
    </div>
  );
}
