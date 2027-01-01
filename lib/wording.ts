import { isRegion, regionName } from "./regions";

/**
 * Plain words for the short labels the sources give us ("Next episode
 * S01E03", "Digital release (US)"). Applied when a label is shown, so titles
 * saved before this existed read the same way. A country is named only when it
 * isn't `region`, the viewer's own. Pure, tested.
 */
export function plainLabel(label: string, region?: string): string {
  return label
    .replace(/^Next episode S0*(\d+)E0*(\d+)/, "Season $1, episode $2")
    .replace(/^Series premiere/, "First episode")
    .replace(/^Season (\d+) premiere/, "Season $1 starts")
    .replace(/^Series ended/, "All episodes are out")
    .replace(/^Premiere not dated yet/, "First episode has no date yet")
    .replace(/^Next season not dated yet/, "Next season has no date yet")
    .replace(/^Digital release/, "To rent or buy at home")
    .replace(/^Release date · /, "Date from another country · ")
    .replace(/ \(([A-Z]{2})\)/, (all, code) => code === region ? "" : (isRegion(code) ? ` (${regionName(code)})` : all))
    .replace(/ · no ([A-Z]{2}) date yet$/, (_, code) => `, no date for ${regionName(code)} yet`);
}
