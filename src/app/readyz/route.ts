import { connection } from "next/server";
import { ping } from "@/lib/queries";

// Readiness: can we actually serve requests (DB reachable)?
// Kubernetes stops routing traffic here while this returns 503.
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    ping();
    return Response.json({ status: "ready" }, { headers });
  } catch (err) {
    console.error("readiness check failed", err);
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
