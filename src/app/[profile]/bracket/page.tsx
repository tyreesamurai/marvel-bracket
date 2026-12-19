import { io } from "next/cache";
import { notFound } from "next/navigation";
import { pickWinner, resetBracket, startBracket } from "@/app/actions";
import {
  buildRounds,
  champion,
  type Entrant,
  type Match,
  roundName,
} from "@/lib/bracket";
import {
  getBracket,
  getProfile,
  listTitles,
  topTenIds,
  watchedIds,
} from "@/lib/queries";

const primaryBtn =
  "rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700";
const secondaryBtn =
  "rounded-md border border-black/10 px-3 py-1.5 text-sm hover:border-red-600 dark:border-white/15";

export default async function BracketPage({
  params,
}: PageProps<"/[profile]/bracket">) {
  const { profile: slug } = await params;
  await io();
  const profile = getProfile(slug);
  if (!profile) notFound();

  const bracket = getBracket(profile.id);
  const names = new Map(listTitles().map((t) => [t.id, t.name]));

  if (!bracket) {
    const watchedCount = watchedIds(profile.id).size;
    const topCount = topTenIds(profile.id).length;
    return (
      <div className="space-y-4 rounded-lg border border-black/10 p-6 dark:border-white/15">
        <h2 className="text-lg font-semibold">Ultimate favorite bracket</h2>
        <p className="text-zinc-500">
          Every title you&apos;ve watched ({watchedCount}) goes in. Your Top 10
          ({topCount}/10) are seeds 1–10 and get the byes; everything else is
          seeded by release date. Seeds are locked when you start.
        </p>
        {watchedCount >= 2 ? (
          <form action={startBracket}>
            <input type="hidden" name="profile" value={slug} />
            <button type="submit" className={primaryBtn}>
              Start bracket
            </button>
          </form>
        ) : (
          <p className="font-medium">
            Watch at least 2 titles to start a bracket.
          </p>
        )}
      </div>
    );
  }

  const rounds = buildRounds(bracket.seeds, bracket.picks);
  const winner = champion(rounds);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-zinc-500">
          {bracket.seeds.length} titles · click a title to advance it.
          {winner && (
            <>
              {" "}
              🏆 Champion:{" "}
              <span className="font-semibold text-red-600">
                {names.get(winner.titleId)}
              </span>
            </>
          )}
        </p>
        <form action={resetBracket}>
          <input type="hidden" name="profile" value={slug} />
          <button type="submit" className={secondaryBtn}>
            Delete bracket &amp; re-seed
          </button>
        </form>
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="flex min-w-max gap-6">
          {rounds.map((matches, r) => (
            <div
              key={roundName(r, rounds.length)}
              className="flex w-56 flex-col"
            >
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-zinc-500">
                {roundName(r, rounds.length)}
              </h3>
              <div className="flex flex-1 flex-col justify-around gap-2">
                {matches.map((m) => (
                  <MatchCard
                    key={`${m.round}-${m.slot}`}
                    match={m}
                    slug={slug}
                    names={names}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MatchCard({
  match,
  slug,
  names,
}: {
  match: Match;
  slug: string;
  names: Map<number, string>;
}) {
  if (match.isBye) {
    return (
      <div className="rounded border border-dashed border-black/10 px-2 py-1 text-xs text-zinc-500 dark:border-white/15">
        {match.winner &&
          `#${match.winner.seed} ${names.get(match.winner.titleId)}`}{" "}
        · bye
      </div>
    );
  }

  const canPick = match.a !== null && match.b !== null;
  return (
    <form
      action={pickWinner}
      className="overflow-hidden rounded border border-black/10 dark:border-white/15"
    >
      <input type="hidden" name="profile" value={slug} />
      <input type="hidden" name="round" value={match.round} />
      <input type="hidden" name="slot" value={match.slot} />
      <Side
        entrant={match.a}
        winner={match.winner}
        canPick={canPick}
        names={names}
      />
      <div className="border-t border-black/10 dark:border-white/15" />
      <Side
        entrant={match.b}
        winner={match.winner}
        canPick={canPick}
        names={names}
      />
    </form>
  );
}

function Side(props: {
  entrant: Entrant | null;
  winner: Entrant | null;
  canPick: boolean;
  names: Map<number, string>;
}) {
  const { entrant, winner, canPick, names } = props;
  if (!entrant) {
    return <div className="px-2 py-1.5 text-sm text-zinc-400">—</div>;
  }
  const isWinner = winner?.titleId === entrant.titleId;
  const isLoser = winner !== null && !isWinner;
  return (
    <button
      type="submit"
      name="titleId"
      value={entrant.titleId}
      disabled={!canPick}
      className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm ${
        isWinner
          ? "bg-red-600 text-white"
          : isLoser
            ? "text-zinc-400"
            : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
      }`}
    >
      <span className="w-6 shrink-0 font-mono text-xs opacity-70">
        #{entrant.seed}
      </span>
      <span className="truncate">{names.get(entrant.titleId)}</span>
    </button>
  );
}
