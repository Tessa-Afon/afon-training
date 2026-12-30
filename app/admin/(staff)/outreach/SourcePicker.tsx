import { CONFIRM_SOURCES } from "@/lib/outreach";

/** "Where you saw it": a choice, with a box for anything else. */
export function SourcePicker({ id }: { id?: string }) {
  return (
    <>
      <label>
        Where you saw it
        <select id={id} name="confirmed_source" defaultValue={CONFIRM_SOURCES[0]}>
          {CONFIRM_SOURCES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
          <option value="other">Somewhere else (say where)</option>
        </select>
      </label>
      <label>
        Somewhere else
        <input name="confirmed_source_other" placeholder="Only if you picked Somewhere else" />
      </label>
    </>
  );
}
