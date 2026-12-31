import { initials, type TrainerProfile } from "@/lib/people";

export default function TrainerPhoto({ person }: { person: TrainerProfile }) {
  return (
    <div className="trainer-photo">
      {person.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small local file
        <img src={person.photo} alt={person.name} />
      ) : (
        <span aria-hidden="true">{initials(person.name)}</span>
      )}
    </div>
  );
}
