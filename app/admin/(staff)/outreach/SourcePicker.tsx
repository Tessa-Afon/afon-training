import { CONFIRM_SOURCES } from "@/lib/outreach";

/** "Where you saw it": a choice, with a box for anything else (shown only
 *  when "Somewhere else" is picked, in the compact form). */
export function SourcePicker({ id, compact }: { id?: string; compact?: boolean }) {
  return (
    <div className={compact ? "source-picker source-picker-compact" : "source-picker"}>
      <label>
        {compact ? "Seen on" : "Where you saw it"}
        <select id={id} name="confirmed_source" defaultValue={CONFIRM_SOURCES[0]}>
          {CONFIRM_SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          <option value="other">Somewhere else (say where)</option>
        </select>
      </label>
      <label className="source-other">
        Somewhere else
        <input name="confirmed_source_other" placeholder="Say where" />
      </label>
    </div>
  );
}
