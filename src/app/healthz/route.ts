import { connection } from "next/server";

// Liveness: is the process up? Deliberately doesn't touch the DB, so a DB
// hiccup doesn't make Kubernetes restart the pod.
export async function GET() {
  // Without this, Cache Components would prerender this route at build time
  // and it would return a frozen 200 forever.
  await connection();
  return Response.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
