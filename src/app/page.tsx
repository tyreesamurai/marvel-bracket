import { io } from "next/cache";
import Link from "next/link";
import { listProfiles, listTitles, watchedIds } from "@/lib/queries";

export default async function Home() {
  await io(); // sync DB reads below must happen at request time
  const profiles = listProfiles();
  const total = listTitles().length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Who&apos;s watching?</h1>
      <ul className="grid gap-4 sm:grid-cols-3">
        {profiles.map((p) => {
          const watched = watchedIds(p.id).size;
          return (
            <li key={p.id}>
              <Link
                href={`/${p.slug}/watchlist`}
                className="block rounded-lg border border-black/10 p-5 hover:border-red-600 dark:border-white/15"
              >
                <div className="text-lg font-medium">{p.name}</div>
                <div className="mt-1 text-sm text-zinc-500">
                  {watched} / {total} watched
                </div>
                <div className="mt-3 h-2 rounded bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className="h-2 rounded bg-red-600"
                    style={{ width: `${total ? (watched / total) * 100 : 0}%` }}
                  />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
