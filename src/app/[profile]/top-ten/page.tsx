import { io } from "next/cache";
import { notFound } from "next/navigation";
import { addToTopTen, moveInTopTen, removeFromTopTen } from "@/app/actions";
import { getProfile, listTitles, topTenIds, watchedIds } from "@/lib/queries";

const btn =
  "rounded border border-black/10 px-2 py-0.5 text-sm hover:border-red-600 disabled:opacity-30 dark:border-white/15";

export default async function TopTenPage({
  params,
}: PageProps<"/[profile]/top-ten">) {
  const { profile: slug } = await params;
  await io();
  const profile = getProfile(slug);
  if (!profile) notFound();

  const titles = listTitles("release");
  const byId = new Map(titles.map((t) => [t.id, t]));
  const top = topTenIds(profile.id);
  const watched = watchedIds(profile.id);
  const candidates = titles.filter(
    (t) => watched.has(t.id) && !top.includes(t.id),
  );

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Top 10</h2>
        {top.length === 0 && (
          <p className="text-zinc-500">
            Nothing ranked yet. Add titles you&apos;ve watched.
          </p>
        )}
        <ol className="space-y-2">
          {top.map((id, i) => (
            <li
              key={id}
              className="flex items-center gap-3 rounded-lg border border-black/10 px-3 py-2 dark:border-white/15"
            >
              <span className="w-6 font-mono font-bold text-red-600">
                {i + 1}
              </span>
              <span className="flex-1">{byId.get(id)?.name}</span>
              <form action={moveInTopTen} className="flex gap-1">
                <input type="hidden" name="profile" value={slug} />
                <input type="hidden" name="titleId" value={id} />
                <button
                  type="submit"
                  name="direction"
                  value="up"
                  className={btn}
                  disabled={i === 0}
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  type="submit"
                  name="direction"
                  value="down"
                  className={btn}
                  disabled={i === top.length - 1}
                  aria-label="Move down"
                >
                  ↓
                </button>
              </form>
              <form action={removeFromTopTen}>
                <input type="hidden" name="profile" value={slug} />
                <input type="hidden" name="titleId" value={id} />
                <button type="submit" className={btn} aria-label="Remove">
                  ✕
                </button>
              </form>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Watched, not ranked</h2>
        {watched.size === 0 && (
          <p className="text-zinc-500">Mark some titles watched first.</p>
        )}
        <ul className="space-y-1">
          {candidates.map((t) => (
            <li
              key={t.id}
              className="flex items-center justify-between gap-3 px-1"
            >
              <span>{t.name}</span>
              <form action={addToTopTen}>
                <input type="hidden" name="profile" value={slug} />
                <input type="hidden" name="titleId" value={t.id} />
                <button
                  type="submit"
                  className={btn}
                  disabled={top.length >= 10}
                >
                  Add
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
