const STEPS = [
  { title: "Find something", text: "Type its name in the search box, or open “Coming soon” to look around." },
  { title: "Add it", text: "Press “Add to my list”." },
  { title: "Watch the days go down", text: "“My list” shows how long is left. Choose a poster to read about it, play the trailer, or remove it." },
];

/** The whole app in three steps: in Help, and on an empty list. */
export function HowItWorks() {
  return (
    <ol className="flex flex-col gap-5">
      {STEPS.map((s, i) => (
        <li key={s.title} className="flex items-start gap-4">
          <span aria-hidden className="numerals grid size-11 shrink-0 place-items-center rounded-md bg-live text-2xl text-on-live">
            {i + 1}
          </span>
          <span>
            <span className="block text-lg font-bold">{s.title}</span>
            <span className="block text-muted">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
