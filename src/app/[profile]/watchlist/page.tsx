import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toggleWatched } from "@/app/actions";
import { getProfile, listTitles, type Order, watchedIds } from "@/lib/queries";

export default async function WatchlistPage({
  params,
  searchParams,
}: PageProps<"/[profile]/watchlist">) {
  const { profile: slug } = await params;
  const { order: rawOrder } = await searchParams;
  const order: Order = rawOrder === "chrono" ? "chrono" : "release";

  await io();
  const profile = getProfile(slug);
  if (!profile) notFound();

  const titles = listTitles(order);
  const watched = watchedIds(profile.id);
  const nextUp = titles.find((t) => !watched.has(t.id));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-zinc-500">
          <span className="font-semibold text-current">{watched.size}</span> /{" "}
          {titles.length} watched
          {nextUp && (
            <>
              {" "}
              · Up next: <span className="text-current">{nextUp.name}</span>
            </>
          )}
        </p>
        <div className="flex gap-2 text-sm">
          <OrderLink
            slug={slug}
            value="release"
            current={order}
            label="Release order"
          />
          <OrderLink
            slug={slug}
            value="chrono"
            current={order}
            label="Chronological"
          />
        </div>
      </div>

      <ol className="divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/15 dark:border-white/15">
        {titles.map((t, i) => {
          const isWatched = watched.has(t.id);
          return (
            <li key={t.id} className="flex items-center gap-3 px-4 py-2">
              <span className="w-6 text-right font-mono text-sm text-zinc-500">
                {i + 1}
              </span>
              <form action={toggleWatched}>
                <input type="hidden" name="profile" value={slug} />
                <input type="hidden" name="titleId" value={t.id} />
                <input
                  type="hidden"
                  name="watched"
                  value={isWatched ? "0" : "1"}
                />
                <button
                  type="submit"
                  aria-label={
                    isWatched
                      ? `Mark ${t.name} unwatched`
                      : `Mark ${t.name} watched`
                  }
                  className={`flex h-6 w-6 items-center justify-center rounded border ${
                    isWatched
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-zinc-400 hover:border-red-600"
                  }`}
                >
                  {isWatched ? "✓" : ""}
                </button>
              </form>
              <span className={isWatched ? "text-zinc-500 line-through" : ""}>
                {t.name}
              </span>
              <span className="ml-auto text-xs text-zinc-500">
                Phase {t.phase} · {t.releaseDate.slice(0, 4)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function OrderLink(props: {
  slug: string;
  value: Order;
  current: Order;
  label: string;
}) {
  const active = props.value === props.current;
  return (
    <Link
      href={`/${props.slug}/watchlist?order=${props.value}`}
      className={`rounded-md border px-2 py-1 ${
        active
          ? "border-red-600 text-red-600"
          : "border-black/10 text-zinc-500 dark:border-white/15"
      }`}
    >
      {props.label}
    </Link>
  );
}
