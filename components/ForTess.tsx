import { IS_LIVE } from "@/lib/site-gate";

// A marker for content Tess needs to supply or check. Shown on the sandbox
// only; the live site shows nothing in its place.
export default function ForTess({ children, inline = false }: { children: React.ReactNode; inline?: boolean }) {
  if (IS_LIVE) return null;
  const Tag = inline ? "span" : "aside";
  return (
    <Tag className={inline ? "for-tess for-tess-inline" : "for-tess"}>
      <strong>For Tess:</strong> {children}
    </Tag>
  );
}

// Wraps text that Claude drafted and Tess hasn't checked. On the sandbox it
// is shown with a "Draft" flag; on the live site it is left out.
export function Draft({ children, note }: { children: React.ReactNode; note?: string }) {
  if (IS_LIVE) return null;
  return (
    <div className="draft-block">
      <p className="draft-flag">Draft by Claude: Tess to check{note ? `. ${note}` : ""}</p>
      {children}
    </div>
  );
}
