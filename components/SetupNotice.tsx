import type { KeyStatus } from "@/lib/types";

/** Shown until both API keys are configured. */
export function SetupNotice({ status }: { status: KeyStatus }) {
  if (status.tmdb && status.rawg) return null;
  const missing = [
    ...(status.tmdb ? [] : [{ name: "TMDB_TOKEN", what: "movies and TV" }]),
    ...(status.rawg ? [] : [{ name: "RAWG_API_KEY", what: "games" }]),
  ];
  return (
    <section className="rounded-2xl border-2 border-accent bg-accent-soft p-5 sm:p-6">
      <h2 className="headline text-xl">Add your API keys to start tracking</h2>
      <ul className="mt-3 space-y-1 text-muted">
        {missing.map((m) => (
          <li key={m.name}>
            <code className="font-semibold text-accent">{m.name}</code> is missing, so search and dates for {m.what}{" "}
            won&apos;t load.
          </li>
        ))}
      </ul>
      <ol className="mt-4 list-decimal pl-5 space-y-1 text-muted marker:text-accent marker:font-bold">
        <li>
          Open <code className="font-semibold text-ink">.env.local</code> in the project folder.
        </li>
        <li>Paste your keys after the equals signs and save.</li>
        <li>
          Stop the app and run <code className="font-semibold text-ink">npm run dev</code> again.
        </li>
      </ol>
    </section>
  );
}
