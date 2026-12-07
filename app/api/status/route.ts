import { connection } from "next/server";
import { keyStatus } from "@/lib/server/env";
import { currentRegion } from "@/lib/server/region";

/** Which API keys are configured (never the key values themselves). */
export async function GET() {
  await connection();
  return Response.json(keyStatus(await currentRegion()));
}
