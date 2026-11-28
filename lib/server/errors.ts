import type { Source, SourceError } from "../types";

const SOURCE_NAMES: Record<Source, string> = { tmdb: "TMDB", rawg: "RAWG" };

export class MissingKeysError extends Error {
  constructor(
    public source: Source,
    public vars: string[],
  ) {
    super(`${SOURCE_NAMES[source]} keys are missing: set ${vars.join(", ")} in .env.local`);
    this.name = "MissingKeysError";
  }
}

export class UpstreamError extends Error {
  constructor(
    public source: Source,
    public status: number,
    detail: string,
  ) {
    super(`${SOURCE_NAMES[source]} returned ${status}: ${detail}`);
    this.name = "UpstreamError";
  }
}

export function toSourceError(source: Source, e: unknown): SourceError {
  if (e instanceof MissingKeysError) {
    return { source, kind: "missing_keys", message: e.message };
  }
  const message = e instanceof Error ? e.message : String(e);
  return { source, kind: "upstream", message: `${SOURCE_NAMES[source]} request failed. ${message}` };
}

/** JSON error response for route handlers. */
export function errorResponse(source: Source, e: unknown): Response {
  const err = toSourceError(source, e);
  const status = err.kind === "missing_keys" ? 503 : e instanceof UpstreamError && e.status === 404 ? 404 : 502;
  return Response.json({ error: err }, { status });
}
