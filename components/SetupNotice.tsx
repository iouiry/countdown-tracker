import type { KeyStatus } from "@/lib/types";

/** Shown until both API keys are configured. */
export function SetupNotice({ status }: { status: KeyStatus }) {
  if (status.tmdb && status.rawg) return null;
  const missing = [
    ...(status.tmdb ? [] : [{ name: "TMDB_TOKEN", what: "movies and TV" }]),
    ...(status.rawg ? [] : [{ name: "RAWG_API_KEY", what: "games" }]),
  ];
  return (
    <section className="relative overflow-hidden rounded-xl border border-line bg-panel p-5 sm:p-6 backdrop-blur-md">
      <div aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-pulse" />
      <h2 className="font-display font-semibold text-lg">No signal from your API keys</h2>
      <ul className="mt-3 space-y-1 text-muted">
        {missing.map((m) => (
          <li key={m.name}>
            <code className="font-display text-sm text-pulse">{m.name}</code> is missing, so search and dates for{" "}
            {m.what} won&apos;t load.
          </li>
        ))}
      </ul>
      <ol className="mt-4 list-decimal pl-5 space-y-1 text-muted marker:text-pulse marker:font-display">
        <li>
          Open <code className="font-display text-sm text-signal">.env.local</code> in the project folder.
        </li>
        <li>Paste your keys after the equals signs and save.</li>
        <li>
          Stop the app and run <code className="font-display text-sm text-signal">npm run dev</code> again.
        </li>
      </ol>
    </section>
  );
}
