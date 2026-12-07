import "server-only";
import { isRegion } from "../regions";
import { defaultRegion } from "./env";
import { readSettings, writeSettings } from "./storage";

/** The country movie release dates are picked for: the saved choice, else RELEASE_REGION. */
export async function currentRegion(): Promise<string> {
  const { region } = await readSettings();
  return isRegion(region) ? region : defaultRegion();
}

export async function saveRegion(region: string): Promise<void> {
  await writeSettings({ ...(await readSettings()), region });
}
