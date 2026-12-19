# MCU Tracker & Bracket — Initial Plan

_Created 2026-12-17. Stack at time of writing: Next.js 16.5.3 (`cacheComponents: true`), React 19, Bun, Biome, Tailwind 4._

## 1. Goal

A small Next.js app on the home Kubernetes cluster with one profile each for Tyree, Nikki and Daphne. Each profile has three tabs:

1. **Watchlist:** every MCU title in order, with a way to mark it watched.
2. **Top 10:** a ranked list you can reorder.
3. **Bracket:** a single-elimination bracket seeded from the Top 10, where you pick winners until one title is left.

There's no login for now. It needs `/healthz` and `/readyz`, and it's configured through environment variables so it works with ConfigMaps and Secrets later.

## 2. Concepts and libraries

| Need | Pick | Why |
|---|---|---|
| Framework | **Next.js App Router + Server Actions** (already installed) | Form changes go through Server Actions, so there's no separate API. Docs: `node_modules/next/dist/docs/app/guides/server-actions.md` and `forms.md` |
| Database | **SQLite + [Drizzle ORM](https://orm.drizzle.team/docs/get-started/sqlite-new)** | Three users don't need Postgres. SQLite is one file on a PersistentVolumeClaim (a disk the cluster keeps for the pod). Drizzle gives typed queries and migrations, and it parameterizes values, which blocks SQL injection. If Postgres already runs in the cluster, Drizzle supports that too with the same schema style. |
| Input validation | **[Zod](https://zod.dev)** | Every Server Action can be called directly over HTTP, so check every input on the server, not just in the form. |
| Top 10 drag-and-drop | **[dnd-kit](https://dndkit.com)** (sortable) | Accessible (keyboard drag works) and well maintained. Could start with ↑/↓ buttons and add drag later. |
| Bracket | **Write it yourself** (see below) | |
| Health probes | [Kubernetes liveness/readiness probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) | Kubernetes checks `/healthz` to decide whether to restart the pod and `/readyz` to decide whether to send it traffic. |
| Container | Next.js `output: 'standalone'` | Builds a small server to run in a Docker image. Docs: `.../api-reference/config/next-config-js/output.md` and `guides/self-hosting.md` |

### Bracket library decision

Check each package's npm page for maintenance before relying on this take:

- **`@g-loot/react-tournament-brackets`** is the well-known React one. It looks unmaintained, depends on styled-components, and may not work with React 19.
- **`brackets-manager` + `brackets-viewer`** are solid and handle seeding and byes. They're built for running real tournaments (storage adapters, many formats), which is more than this app needs, and the viewer isn't React.
- **Recommendation: write the bracket logic yourself.** A fixed single-elimination bracket is a few pure functions: build the round-1 matchups from seeds, then work out the next round from the picks. It's easy to unit test, has no dependency risk, and the look is fully under your control. Draw it with CSS Grid, one column per round.

## 3. Steps

**▶ Start here**

1. **Write the data model on paper.** Don't write code yet. Suggested tables:
   - `titles`: name, slug, type (film or series), phase, release date, release order, chronological order
   - `profiles`: slug, display name
   - `watch_progress`: profile, title, watched date
   - `top_ten`: profile, title, rank 1–10, with the database enforcing that each rank and each title appears only once per profile
   - `brackets`: profile, created date, plus a **saved copy of the seeds**
   - `bracket_picks`: bracket, match number, winning title
   - ✅ *Done when:* you can explain how a pick in round 3 traces back to two round-1 matchups.
2. **Create a seed file of MCU titles** (JSON or TS in the repo) with both release order and chronological order. Add a `type` field now, so TV shows fit in later without a schema change.
   - ✅ *Done when:* a seed script loads it into SQLite and running it twice doesn't create duplicates.
3. **Set up Drizzle:** schema, migrations, and one DB module that reads its file path from `DATABASE_URL`.
   - ✅ *Done when:* `drizzle-kit` creates the tables and you can query them.
4. **Add the health endpoints.** `/healthz` returns 200 if the process is running and doesn't touch the DB. `/readyz` runs a trivial query like `SELECT 1` and returns 503 if it fails.
   - ✅ *Done when:* `curl -i` returns 200 for both, and renaming the DB file makes `/readyz` return 503 **in a production build** (`bun run build && bun run start`).
5. **Profiles:** add a route like `/[profile]/watchlist` and validate the slug against the `profiles` table, returning a 404 for unknown ones. Create the profiles in the seed script, or from a `PROFILES` environment variable.
   - ✅ *Done when:* an unknown slug shows the not-found page.
6. **Watchlist:** list titles in order with a release/chronological toggle, a "watched" checkbox backed by a Server Action, and a progress count ("12 / 38").
   - ✅ *Done when:* progress survives a refresh and stays separate between two profiles.
7. **Top 10:** pick titles from the ones already watched, reorder them, and save.
   - ✅ *Done when:* the server rejects 11 entries, duplicates, and unknown title IDs, even when sent with `curl`.
8. **Bracket logic as pure functions with unit tests first** (`bun test`).
   - ✅ *Done when:* tests cover the seeding layout (1 plays the lowest seed, 2 plays the second-lowest, and so on), byes, and how the next round is built from picks.
9. **Bracket UI plus picks saved through a Server Action.**
   - ✅ *Done when:* you can click through to a champion, and changing an early pick clears the later picks that depended on it.
10. **Containerize:** add `output: 'standalone'`, write a multi-stage Dockerfile that runs as a non-root user, and write k8s manifests: a Deployment with 1 replica and `strategy: Recreate`, a PVC for the SQLite file, probes, and a ConfigMap and Secret passed in with `envFrom`.

### Open decision (before step 8): which titles go in the bracket, and how big is it?

There are about 37 films, so the bracket won't be a power of two.

- **(a) Only titles that profile has watched.** The bracket grows with the profile's progress. This is the suggested option.
- **(b) Everything.**

Either way, the bracket rounds up to the next power of two. The Top 10 get the byes (free passes through round 1), or use small play-in games like March Madness's First Four. Seeding titles 11 and below is still open: by release date, randomly, or by an optional star rating, which would mean adding a column to `watch_progress`.

## 4. Watch out for

- **⚠️ Health endpoints can get frozen at build time.** With `cacheComponents` on, a `GET` route handler that doesn't read any request-time data is **prerendered at build time**. `/healthz` would then always return the same saved 200, even when the app is broken. See `connection()` from `next/server` in `guides/self-hosting.md` (the "Environment Variables" section) and `guides/migrating-to-cache-components.md` ("Route Handlers (GET)"). That's why step 4 says to test in a production build.
- **ConfigMap values and `NEXT_PUBLIC_`:** anything prefixed `NEXT_PUBLIC_` is baked into the bundle at build time, so a ConfigMap can't change it later. Read config on the server, at request time.
- **SQLite on Kubernetes:** use 1 replica, `Recreate` rollouts, and ReadWriteOnce storage. Two pods writing to one SQLite file will corrupt it. Turn on WAL mode (a SQLite setting that handles concurrent reads and writes better), and back the file up.
- **Native modules in Docker:** `better-sqlite3` is compiled native code, so build it in the same base image and CPU architecture it runs on (ARM vs x86 matters on some home servers). Next runs on Node in production even though Bun is the package manager.
- **Changing the Top 10 after a bracket exists:** store the seeds on the bracket when it's created. Otherwise editing the Top 10 quietly breaks the picks already made.
- **No auth means anyone who can reach the URL can edit anything.** Keep the app on the LAN or Tailscale, or behind an auth proxy (Authelia, oauth2-proxy), until real auth exists. Check that each write affects only the profile in the URL, which makes adding auth later straightforward. Also read `guides/data-security.md`.
- **Server Actions are public endpoints:** validate every input with Zod on the server and never trust IDs sent from the client. Set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` from a Secret so restarts don't break forms that are already open (`guides/self-hosting.md`).
- **Timely:** Avengers: Doomsday is slated for release around now, so keep the seed file easy to append to.

## 5. Docs

- Next.js, from the installed version in `node_modules/next/dist/docs/app/`:
  - `guides/self-hosting.md`, `guides/server-actions.md`, `guides/forms.md`, `guides/data-security.md`, `guides/production-checklist.md`
  - `api-reference/file-conventions/route.md`, `api-reference/config/next-config-js/output.md`
- [Drizzle + SQLite](https://orm.drizzle.team/docs/get-started/sqlite-new) · [Zod](https://zod.dev) · [dnd-kit sortable](https://docs.dndkit.com/presets/sortable)
- [K8s probes](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/) · [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/) · [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/)
- [OWASP Input Validation Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)

## Next move

Sketch the step-1 tables for review, and decide on bracket option (a) or (b).
