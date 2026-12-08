import { connection } from "next/server";
import { keyStatus } from "@/lib/server/env";
import { currentPin } from "@/lib/server/pin";
import { currentRegion } from "@/lib/server/region";

/** Which API keys are configured (never the key values themselves), plus the saved settings. */
export async function GET() {
  await connection();
  return Response.json({ ...keyStatus(await currentRegion()), pinnedKey: await currentPin() });
}
