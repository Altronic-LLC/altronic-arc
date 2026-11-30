# Claude Code instructions for this repository

This file is the working manual for Claude Code when iterating on this app.
Read it before making non-trivial changes.

## What this app is

**ARC — the Altronic Resource Center** (*"Every team. One ARC. Always forward."*)
— a company-wide platform that unifies every Altronic department's tools behind
one Microsoft sign-in. Hosted on GitHub Pages, authenticated per-user via
Microsoft Entra ID, reads/writes SharePoint via Microsoft Graph.

**Engineering is the first team aboard** and is what's built **today**: a
SharePoint "Project Task List" viewer/editor (List + Kanban), EIRs, and Test
Sheets. The project's scope is expanding to more departments — read the next
section before reasoning about structure.

(Repo: `altronic-arc`; Pages base path `/altronic-arc/`; live at
<https://altronic-llc.github.io/altronic-arc/>.)

## Project direction — company-wide platform (read this)

This app is **no longer an Engineering-only tool.** It is becoming a single
company-wide platform the whole company (200+ people) uses through **one login**
(Entra ID SSO via MSAL, `Sites.Selected` on SharePoint via Microsoft Graph).
One codebase, one app — replacing what would otherwise be separate per-department
tools. Departments: Engineering (exists today), then Purchasing, Supply Chain,
Operations, Customer Service, with more SharePoint lists added over time.

### Data model — NOT department silos

This is **not** five isolated department silos. There is heavy cross-department
collaboration — multiple departments work on the same items. Some data is shared
company-wide; some is department-specific. Therefore:

- **Do not assume one-list-per-department isolation.** Assume a mix: some
  SharePoint lists are shared across departments, some are department-scoped.
  Permission scope is decided **per-list**, not by a blanket rule.
- **Role-based field-level permissions are a core, load-bearing pattern** — not
  an Engineering-only feature. The same item may be edited by multiple
  departments, each able to edit only certain fields. The existing **EIR
  field-permission system** (`useMyEirRoles` + the `disabled`/`disabledHint`
  gating in `EirDetailView`, backed by the EIR Roles list) is the foundation to
  **generalize from**.
- **SSO/group membership drives UI navigation only** (which dashboards/tools a
  user sees) — for UX, **not** security. The bundle is static and readable by
  any authenticated user. **Real enforcement lives at the SharePoint/Graph
  permission layer, per list.** Never treat client-side gating as a security
  boundary.

### Architecture rules as departments are added

- **Each department is a lazy-loaded route bundle (code-split).** Do this when
  adding the first new department — now, not "eventually." **No cross-department
  imports** between department bundles.
- **Shared layer** (auth, Graph client, React Query config, UI kit, shared
  types) is imported *by* departments; **nothing in the shared layer imports
  back into a department.** One-way dependency only.
- **Keep the existing per-list pattern:** `api/<list>.ts` module + React Query
  hooks (`use<List>`) + views, one set per SharePoint list. New lists follow it.
  A new list view that renders a TABLE also ships with column sorting and
  filters — see "Every new table gets sorting and column filters".
- **Preserve the `USE_MOCK` boundary** so new department features can be built
  and demoed against mock data before the real SharePoint list exists.

### Default questions when adding a department or list

When asked to add a department or a list, **default to asking first**:
1. Is this list **shared** across departments or **department-scoped**?
2. **Which fields are editable by which roles?**

Don't assume isolation — confirm scope and per-field role permissions up front.

## The mock/real boundary

The single most important architectural rule:

> **Every API call goes through `src/api/tasks.ts`, which branches on
> `USE_MOCK` (from `src/api/config.ts`).**

`USE_MOCK` is `true` by default and `false` when `VITE_USE_MOCK=false` in
the environment. No other file should care which mode it's in.

When adding a new operation (e.g. updating attachments):
1. Add the function to `src/api/tasks.ts`.
2. In the function, do `if (USE_MOCK) { ...mock impl... } else { ...graph impl... }`.
3. Add a React Query hook in `src/hooks/useTasks.ts`.
4. Use the hook from components.

This pattern keeps the mock and real implementations explicit, side by side,
in one place — easy to compare, easy to keep in sync.

### Mock latency — `mockDelay()`, and why it is zero in tests

A mock branch waits before it answers, so the demo feels like a real network
(spinners show, optimistic updates are visible). **Use `mockDelay(value)` from
`src/api/mockLatency.ts` — never a private `delay()` helper.** 47 modules each
carried their own copy of 40–300ms until 2026-10-01, and the suite waited on
every one: ~430s of the 672s spent inside test files was mock latency. The
CMMS API tests (`scheduledMaintenance`, `maintenanceTasks`) took 20s+ each for
work that takes milliseconds. Making it zero under Vitest cut the local suite
from ~65s to ~45s.

Three things that go with it:

- **Zero is still a 0ms TIMER, not a bare resolved promise.** A mock call stays
  asynchronous the way a real one is. Resolving inline was tried first and
  broke 37 tests on ordering alone; the timer broke 12, all genuine.
- **A test that needs a write still IN FLIGHT calls `setMockLatency(ms)`** —
  "the mentioned person shows as a watcher while the comment is still
  posting", "Uploading…" on screen. Those tests used to pass because every
  write took 200ms, which was luck, not a contract. `src/test/setup.ts` resets
  the override after every test (pinned in `mockLatency.test.ts`).
- **A test that only passed because one query landed AFTER another needs a
  real wait.** Two were found when the delay went: `ProjectFoldersView` (the
  mock folder and its project share a title, so the name appears twice once
  Projects loads) and an edit-mode `ScheduledMaintenanceFormModal` case (the
  Equipment trigger reads "No asset" until the register loads). Wait for the
  data you're about to interact with; don't lean on load order.

`graph.ts`'s and `projectFiles.ts`'s `sleep()` are REAL throttle/retry
backoffs, not mock latency, and are deliberately untouched.

## Backlog (`BACKLOG.md`)

Queued work that hasn't been picked up yet lives in `BACKLOG.md` at the
repo root. It's an informal running list — no tickets, no points.

**When the user asks to "queue something up" or "add to the list":**
1. Open `BACKLOG.md`.
2. Add a new item under `## Next up` (or `## Later` if they say so).
3. Use a short title + a sub-paragraph of context if helpful.
4. Do NOT make a code change for the item — just record it.
5. Commit the BACKLOG.md update on its own with a message like
   `docs: queue <thing> in backlog`. No changelog entry needed for
   backlog edits — they describe future work, not shipped work.

**When the user asks to pick something up from the backlog or work on
"the next thing":**
1. Open `BACKLOG.md` and pick the top item under `## Next up`.
2. Implement it following the normal protocol (changelog entry +
   matching commit message).
3. Delete the item from `BACKLOG.md` in the SAME commit.
4. The commit message and changelog entry describe what was built; the
   `BACKLOG.md` delete is automatic cleanup.

Never leave items in both places. The changelog records what shipped;
the backlog records what hasn't.

## Changelog protocol (REQUIRED on every change)

The app shows its current version in the footer, with a "View history" modal
that lists all releases. This is driven by `src/data/changelog.ts`.

**From now on, every user-visible change must be versioned and recorded in
`src/data/changelog.ts` before it is pushed.** This includes UI text, layout,
navigation, feature visibility, and any change that affects what users see or
how they interact with the app.

**Every time you make a user-visible change, you MUST do both of these:**

### 1. Add a changelog entry

**Pricing notes say WHAT, never HOW** (Ray, 2026-10-16). The history modal is
readable by everyone signed in, so a Pricing entry never states discounts,
margins, rounding or how a price is worked out — v0.190.0 was cut from 36
bullets to 5 for exactly this. Put the detail in this file instead.

1. Open `src/data/changelog.ts`.
2. Add a new entry at the **top** of the `CHANGELOG` array (newest first).
3. Bump the version using semver-lite:
   - PATCH (0.1.0 → 0.1.1): bug fix, copy change, small UI polish
   - MINOR (0.1.x → 0.2.0): new feature (added view, new editor, etc.)
   - MAJOR (1.x.x → 2.0.0): rework, breaking data-model changes
4. Use today's date in `YYYY-MM-DD` format.
5. Write each change as a one-liner from the user's POV (not "refactored
   useTasks hook" but "tasks now reload after a network blip").
6. Group related changes in one entry. If you're only making one tiny
   fix, that's still its own entry.

### 2. Use the same content in the commit message

The Git commit message must mirror the changelog entry so the Git log
stays readable without opening the app. Format:

```
v<version>: <short summary>

- <change 1>
- <change 2>
- <change 3>
```

The short summary is a one-line description that fits in the 50-char
GitHub commit-list column. The bullet list below is the SAME bullets you
just put in `CHANGELOG`. Example:

```
v0.2.0: add person picker for task assignment

- Add user dropdown when editing a task's Assigned field
- Show current assignees as removable chips on the detail page
- Fix Kanban card text wrapping for long assignee lists
```

When you run `git commit`, use the multi-line `-m` syntax or write the
message in `git commit -F-` heredoc style so the bullets are preserved.
Do NOT collapse everything onto one line.

### 3. Bump `public/version.json` to the SAME version

This file is the deploy-detection signal. `useVersionCheck` polls
`public/version.json` and, when its `version` differs from the running
bundle's `CURRENT_VERSION`, shows the "A new version of ARC is available"
banner so users refresh to the latest build.

**It must always equal the version you just put at the top of `CHANGELOG`.**
If you bump the changelog but forget this file, every user already on the
new build sees a spurious "new version available (old number)" banner
(the two version sources have drifted). Update it in the SAME commit:

```json
{ "version": "0.35.5" }
```

There is no changelog/commit exception here — whenever you bump
`CURRENT_VERSION`, bump `public/version.json` to match.

**Skip the changelog AND short-form the commit** only for: internal-only
refactors with zero behavior change, dependency bumps without user impact,
comment edits, typo fixes in code comments. For these, a one-line commit
like `chore: tidy useTasks comments` is fine and no changelog entry needed
(and no `version.json` bump, since the version didn't change).
When in doubt, do the full protocol — it's free.

The footer reads `CURRENT_VERSION` automatically, so the two places you
change the version are the top entry of `CHANGELOG` and `public/version.json`
— and they must always match.

## Engineering standards — compliance checklist (read before any feature)

ARC had a full architecture, security and engineering-standards audit on
2026-10-16 (`docs/reviews/`). This section is the standing contract that came
out of it: the invariants the codebase is now known to satisfy, how to prove
each one in ten seconds, and the checklist a PR must pass. Every rule here is
either a bug that shipped or a weakness the audit found — the "why" is kept
short because the long form is in **Cross-cutting rules** further down.

The repository is **public** and ARC has **no backend of its own**. Those two
facts drive most of the rules below: anything in `src/` is readable by the
world, anything in a `VITE_*` variable ends up in the bundle, and the only
thing standing between a user and the data is SharePoint's own permission on
the list — never a check the client makes.

Contributors: **Ray White** (maintainer) and **Tim Webster**.

### Corporate IT architecture and security policies

ARC is built with Claude Code reading this file, which means a policy written
here is applied to every future change automatically, not remembered by
whoever happens to be working. That is how ARC is kept aligned with the
company's IT architecture and security standards as they are handed down.

**How to load a policy:** add it below as its own `####` entry with the issuing
body, the document name or link, the date, and the rule itself in plain
words — quote the binding sentence where there is one. Add the grep or check
that proves compliance when one exists, the way the invariants below do.

**Precedence:** a policy in this section outranks every other rule in this
file, every convenience, and every earlier decision recorded under "Decisions
on record". When a requested change would break one, stop and say so in the
PR or the conversation, naming the policy, instead of working around it. When
a new policy conflicts with existing code, list the conflict under "Findings
carried open" with an ID so it is tracked to closure.

_No corporate policies have been loaded yet._

### The invariants

Each rule has a grep. Run the whole set with `npm run standards` once that
script exists; until then, copy the lines.

1. **Identity comes from `resolveAccount()`, never from `accounts[0]`.**
   `auth/activeAccount.ts` is the one rule (active account, or the only cached
   one, or nobody). Reading `accounts[0]` / `getAllAccounts()[0]` is how a
   colleague's cached account got attached to someone else's writes on a
   shared PC — twice.
   `grep -rnE "accounts\[0\]|getAllAccounts\(\)\[0\]" src --include=*.ts --include=*.tsx | grep -v test | grep -vE ":\s*(//|/?\*)" | grep -v accountNumber` → exactly three lines, all `instance.setActiveAccount(accounts[0])` inside an `accounts.length === 1` guard (`AuthGate.tsx`, `AuthProvider.tsx` ×2).

2. **SharePoint permission is the boundary. UI gating is navigation.** A role
   list, a `RequireAdmin`, a hidden button or a `can*` predicate decides what
   someone *sees*; what they can *do* is decided by the list's permissions in
   SharePoint, which a modified client cannot change. So: a sensitive list gets
   unique permissions in SharePoint (the Pricing lists are the model), and
   nothing in the client is described, in code or in the manual, as "security".

3. **Nothing secret in the bundle.** `VITE_*` is public by construction. No
   API keys, flow URLs with `sig=`, PATs or client secrets — per-user tokens
   (MSAL, the GitHub PAT) stay in the user's browser. The ONE exception is the
   QZ Tray signing key, an accepted decision (see "Decisions on record").

4. **Every string in a `$filter` goes through `odataString()`.**
   `lib/odata.ts` quotes, doubles embedded `'` and percent-encodes.
   `encodeURIComponent` alone leaves `'` in place and ends the literal early.
   `grep -rnE "\\\$filter=[^\`]*eq '" src/api --include=*.ts | grep -v test` → must be empty.

5. **Every `dangerouslySetInnerHTML` goes through `sanitiseHtml()`.**
   `grep -rn -A1 dangerouslySetInnerHTML src --include=*.tsx | grep -v test | grep "__html" | grep -v sanitiseHtml` → must be empty (the `__html:` line, same line or the next, is where the call sits).

6. **List reads page.** `graphFetchAll` / `graphFetchAllScoped`, never a bare
   `graphFetch` with `$top=`: a single page silently drops everything past it.
   `grep -rnE -B2 '\$top=(999|500|200)' src/api --include=*.ts | grep "graphFetch<" | grep -v All` → must be empty. (`$top=1` existence checks are the one legitimate single-page read.)

7. **Sequence numbers: prefer the EIR pattern for a new list.** Numbers are
   computed in the browser, and `length + 1` / `max + 1` over a cached list can
   duplicate under concurrency or after deletes. **The business has accepted
   occasional duplicates for now (2026-10-17)**, so this is guidance, not a
   gate: for a NEW numbered list, use the EIR pattern (`lib/eirNumber.ts` +
   `api/eirs.ts`: fresh read at save, verify the written number, renumber on
   collision), which costs little and avoids most of them.

8. **No new names or addresses in `src/`.** Notification recipients come from
   the Admin → Notification recipients lists or a `VITE_*` variable (and that
   variable is added to `deploy.yml`'s named list). Mock people are synthetic.
   Mock customers, contacts and phone numbers are invented, not "shaped after
   the real rows". The existing hardcoded recipient defaults in `api/config.ts`
   are a carried finding (SEC-03), not a pattern to extend.

9. **Layering holds.** `lib/` imports nothing from `api/`, `hooks/`,
   `components/` or `views/` (types excepted). `api/` imports nothing from
   `hooks/`, `components/` or `views/`. A new list is `api/<list>.ts` (mock
   branch + real branch) → `hooks/use<List>.ts` → `views/`.
   `grep -rnE 'from "@/(api|hooks|components|views)/' src/lib --include=*.ts | grep -v test | grep -v "import type"` → empty, and
   `grep -rnE 'from "@/(hooks|components|views)/' src/api --include=*.ts | grep -v test | grep -v "import type"` → only `api/email.ts`'s `pushToast` import (the known exception, ARCH-05) until it is removed.

10. **The PR is green before it is reviewed.** `.github/workflows/pr.yml`
    (typecheck, full suite, changelog ↔ `version.json` agreement) must pass;
    it is meant to be a required status check on `main`. The changelog
    protocol above applies; `package.json`'s version follows the changelog.
    Check `origin/main`'s top changelog entry before numbering — two releases
    on one day collide.

11. **Supply chain.** Actions are pinned to commit SHAs with the tag in a
    trailing comment; Dependabot (`.github/dependabot.yml`) bumps both. A new
    dependency is checked for licence (nothing GPL/LGPL/AGPL unless isolated
    in its own chunk and reviewed — `qz-tray` is the one case) and for a
    release in the last 18 months; prefer a platform API (Web Crypto, `fetch`,
    `Intl`) to a package.

12. **Logs carry no PII.** A new `console.*` in `src/` names field names and
    ids, not request bodies or people. The `errorBuffer` → "Notify app
    manager" e-mail forwards console output, so a console line can end up in
    somebody's inbox. To log what a request sent, use `describeRequestBody()`
    from `api/graph.ts` — it gives the field names and never the values.
    `graphFetch` logs every failed request; pass `expectedStatuses` (e.g.
    `[404]` for "is it there?") when a status is an answer, not a fault, so
    reports don't carry it as one.

13. **Deploys only move forward.** `deploy.yml`'s first step refuses to
    publish a version lower than the one live, because Pages serves whichever
    deploy finished last and re-running an old green run used to roll the site
    back silently. An intentional rollback is a manual run with `ref` set to
    the known-good commit and `allow_rollback` ticked. A red run on a commit
    that has since been superseded is history: don't re-run it.

14. **A test never mocks the thing it guards.** The two-account AuthGate test
    passed for six weeks over a live bug because it mocked
    `useIsAuthenticated`. Assert what the user sees. Pin the clock
    (`vi.setSystemTime`) in anything that derives a year or a date. A slow
    render is fixed, not given a longer timeout.

### Per-PR checklist

Paste into the PR description and tick each line.

- [ ] Changelog entry at the top of `src/data/changelog.ts`, same version in `public/version.json` and `package.json`, same bullets in the commit message (or `chore:` / `docs:` with none, for zero-behaviour changes)
- [ ] New `VITE_*` variable → added to `deploy.yml`'s named list, documented in `.env.example`, and set in `.env.local` if one exists (see below)
- [ ] New list → `api/` with mock + real branches, `hooks/`, `views/`; sorting and column filters on any table; the file-by-file overview, About diagrams and User Manual updated
- [ ] Every `$filter` string uses `odataString()`; every list read pages; every rendered HTML goes through `sanitiseHtml()`
- [ ] No `accounts[0]`; identity through `useCurrentUser` / `resolveAccount`
- [ ] No new hardcoded people, customers or secrets in `src/`; nothing described as "security" that the client enforces
- [ ] New number column: EIR allocation pattern (duplicates are accepted, but this keeps them rare)
- [ ] Nothing in the change conflicts with a loaded corporate policy (see "Corporate IT architecture and security policies")
- [ ] New dependency: licence and maintenance checked; lazy-loaded if heavy
- [ ] Tests for the change; none mock what they assert; `npm run typecheck`, `npm test`, `npm run build` pass locally (or the PR's `Checks` run is green)
- [ ] CLAUDE.md updated if a rule was learned, a decision was made, or a file was added or removed

**A new `VITE_*` variable goes into both env files without being asked**
(Tim, 2026-10-28):

- **`.env.example`** — always, in the same commit as the variable, with a
  comment saying what it is and where its value comes from. Leave the value
  blank unless it is a documented default; this file is committed and the repo
  is public.
- **`.env.local`** — if the file exists, add the line too, beside its
  neighbours. Put the real value in when you know it (a list id the user has
  just given you); otherwise leave it blank and say so. The file is
  git-ignored, so this changes nothing in the commit. Tell the user to restart
  `npm run dev`, which reads it only at start-up.

### Decisions on record

The architecture decisions that shape ARC, their status, and what would
make us revisit them. A new entry here is itself a `docs:` PR.

| Decision | Status | Revisit when |
|---|---|---|
| **SharePoint is the database; ARC has no backend.** Graph `Sites.Selected` per site, SP REST for attachments, Power Automate for anything that must run without a user. Zero infrastructure, tenant-native permissions/versioning/backup, non-developers can edit lists and views. Cost: no transactions, no server-side rules, no secrets, no scheduled code, 5,000-item threshold, client-side numbering. | Active (2025) | A list needs a server-side rule that SharePoint permissions can't express; a list passes ~20,000 rows and needs filtering; an audit-log, retention or field-level-security requirement arrives; a scheduled job can't be expressed in Power Automate; or a loaded corporate policy requires a server. The first backend is a small serverless function for mail policy, scheduled notifications and signing — not a rewrite. See the 2026-10-16 architecture assessment (private artifact, linked from BACKLOG). |
| **`Sites.Selected`, granted per site collection.** Narrowest Graph scope; an admin grants each site once. | Active | A feature needs a site the admin won't grant, or tenant-wide search. |
| **MSAL cache in `localStorage`.** Users stay signed in across restarts. Shared PCs are handled by `resolveAccount()` + the picker, not by the cache location. | Active (2026-09-02, re-fixed 2026-10-16) | Kiosk builds could switch to `sessionStorage`; a token-theft incident would force it everywhere. |
| **QZ Tray signing key embedded in the public bundle.** Self-signed cert, trusted only on machines Cooper configures; the alternative was a signing endpoint. | **Accepted risk** (Ray, 2026-09-09) | A backend exists anyway (move signing there), or the cert is ever trusted outside kiosk machines. |
| **Notifications are sent as the shared mailbox using each user's own token** (`Mail.Send.Shared`, Send-As per user). | Active, with a known gap | Send-As should move to a security group (BACKLOG #1); an Exchange transport rule should limit the mailbox to internal recipients. A backend would replace this with a service identity. |
| **Public repository on GitHub Pages.** Lets Pages host for free on the current plan. Exposes code, staff addresses in `config.ts`, fixture data and incident notes. | **Planned change** (2026-10-17): make the repository **private** and host on **Azure Static Web Apps**, deploying from the private repo with the same required `verify` check. That removes the exposure, history included, with no code scrub; SWA can also require company sign-in before serving any file, and hosts serverless functions from the same repo for a future backend. Move checklist: SWA resource + deploy workflow, Entra redirect URIs re-registered, drop the `/altronic-arc/` base path (`vite.config.ts`, `main.tsx` basename, `deploy.yml`'s live-version URL). | Until the move lands, nothing new that is sensitive goes into the repo (rule 8). |
| **Numbers are allocated in the client.** Occasional duplicates are possible under concurrency or after deletes; the EIR pattern keeps them rare. | **Accepted by the business** (2026-10-17) | The business decides duplicates are no longer acceptable on a list; the fix then is a Counters list updated with `If-Match`, or a server-side allocator. |
| **Guests and scheduled sends go through Power Automate, not ARC.** | Active (2026-09-23) | A flow needs ARC's business rules (then it belongs in a backend ARC owns). |

### Audit cadence

`docs/reviews/README.md` has the table: every PR (`Checks`), every feature
(this checklist), weekly (Dependabot), quarterly and after any auth,
permission or numbering change (re-run `docs/reviews/REVIEW-PROMPT.md`).
Reports are private and are **not** committed — this is a public repo.

### Findings carried open from the 2026-10-16 audit

Stable IDs; cite them in commit messages when closing one.

- **SEC-03** public repo carries staff addresses, hardcoded recipients, fixture data from real rows — closed by the planned move to a private repo on Azure Static Web Apps, see the decision above
- **SEC-02** QZ key in the bundle — accepted, recorded above
- **SEC-04** shared-mailbox Send-As is per user and unaudited — group grant + transport rule (IT)
- **SEC-06** no Content-Security-Policy (`<meta>` CSP is possible on Pages; needs browser testing against QZ `wss://` and Fabric)
- **ARCH-02** mock fixtures ship in the production bundle — lazy-load them behind `USE_MOCK`
- **ARCH-03 / ARCH-04** `types/task.ts`, `App.tsx`, `config.ts`, `email.ts`, `ManualView.tsx` and eight hooks over 600 lines want splitting
- **CQ-01** no ESLint/Prettier despite `eslint-disable` comments — add, with `react-hooks` and `@typescript-eslint`, into `pr.yml`
- **DEP-01** framework majors — react-router 7, vite 8 and tailwind 4 DONE 2026-10-19 (`npm audit` clean, mermaid removed as unused); still open: vitest 5, msal 5, React 19, TypeScript 7, jsdom 30, none with an advisory
- **DEP-02** `qz-tray` LGPL-2.1 — legal confirmation that the separate chunk satisfies it
- **TEST-03** coverage is claimed at 100 % and measured nowhere — run it once, publish the number, ratchet thresholds
- **ARCH-05** `api/email.ts` imports the UI toast; moving it out means rewriting the ten tests that assert email-failure toasts through that mock
- **Process** (2026-10-17) `verify` (Checks workflow, GitHub Actions app) is a REQUIRED status check on `main`, branches must be up to date, auto-merge and delete-branch-on-merge are ON. Still open by choice: `enforce_admins` is off, so an admin merge can bypass the check while the team is two people; one required review means the author's second account or the other person approves. Revisit both when a third contributor joins

## File-by-file overview

Keep this current when adding/removing files (see "Architectural changes"
below). Tests live next to their source as `*.test.ts(x)` and are omitted here.
This list went 85 files stale once — whole departments were missing — so when
you add a file, add its line in the same commit.

```
src/
├── main.tsx                      Entry: providers + installErrorCapture()
├── App.tsx                       Top-level routes (all pages wired here)
├── vite-env.d.ts                 TypeScript types for VITE_* env vars
│
├── auth/
│   ├── msalConfig.ts             Client ID, tenant, redirect URI, scopes
│   ├── activeAccount.ts          Which cached account ARC may act as (active, or the only one, or nobody)
│   ├── AuthProvider.tsx          MSAL bootstrap + MsalProvider wrapper
│   ├── AuthGate.tsx              Blocks the app until signed in AND unambiguous; shows SignInPage on expiry / to choose
│   └── SignInPage.tsx            Sign-in screen (first sign-in AND re-auth)
│
├── api/                          All mock/real branches live here (USE_MOCK)
│   ├── config.ts                 USE_MOCK, SITES registry, every list ID, role-enforcement flags
│   ├── mockLatency.ts            mockDelay() — the ONE fake round-trip for every mock branch; zero under Vitest
│   ├── appAccess.ts              Which lists each app needs + site labels (drives the access gating)
│   ├── accessProbe.ts            One Graph $batch at sign-in: which lists can this user read?
│   ├── listItemCount.ts          SharePoint's UNTRIMMED item count — "the rows exist, you just can't see them"
│   ├── graph.ts                  graphFetch / graphFetchAll, throttle retry, ONE shared interactive sign-in
│   ├── columnChoices.ts          A Choice column's LIVE choices (+ fallback), and withCurrentChoice for pickers
│   ├── sharepoint.ts             SharePoint REST helper (list-item attachments)
│   ├── directory.ts              Tenant staff directory (Graph /users) for the pickers
│   ├── siteUsers.ts              Site user resolution — Graph UIL first, then "ensure user"
│   ├── currentUser.ts            Resolve the signed-in user's SP lookupId
│   ├── tasks.ts                  Engineering task CRUD + the Projects list (create / rename / delete)
│   ├── taskColumns.ts            Task list column metadata / choice discovery
│   ├── eirs.ts                   EIR CRUD
│   ├── eirRoles.ts               EIR role tags (engineer / supply chain) CRUD
│   ├── ecns.ts                   ECN CRUD + comments (Engineering) — admin-only delete
│   ├── ecnChecklists.ts          ECN Checklist CRUD (MFGFRM-038), one row per ECN — no delete
│   ├── ecnDistributionGroups.ts  ECN Distribution Groups (BusinessIT#57) — who each DISTRIBUTION role reaches; list + set members, no add/delete
│   ├── faits.ts                  FAIT CRUD + comments (Supply Chain) — no delete
│   ├── testSheets.ts             Test Results CRUD
│   ├── admins.ts                 Admins list CRUD
│   ├── quickLinks.ts             Quick Links CRUD (Dashboard button links, admin-managed)
│   ├── csaListings.ts            CSA Listings CRUD (Engineering certification register)
│   ├── altronicParts.ts          Altronic Part List read/create/edit/approve/delete (~14,000 part numbers) — delete blanks for reuse
│   ├── altronicComponents.ts     Altronic Component List read/create/edit/approve/delete (HCO components) — delete blanks for reuse
│   ├── partsListShared.ts        Both parts lists' Graph plumbing — the Communication fallback, Title lookup, one list's rows by prefix
│   ├── partsRoles.ts             Parts Roles list CRUD (who may edit/approve parts) — unset = read-only
│   ├── componentDescriptionOptions.ts  Component Description Options — the new-component Description/Type/SIL dropdowns (delete OK: parts hold text)
│   ├── datasheets.ts             Part + component datasheets — finds / uploads General/Datasheets/<part #>.pdf (never overwrites), archives on delete
│   ├── drawingLogs.ts            Drawing File Logs — 4 registers, one parametrised module
│   ├── buildRequests.ts          Build Requests (master) CRUD
│   ├── buildRequestItems.ts      Build Request Items (detail) CRUD
│   ├── operationsTasks.ts        Operations Task List CRUD (PMO site)
│   ├── operationsProjects.ts     Operations Projects reference list
│   ├── operationsEquipment.ts    Altronic Equipment List — reference reads (2 shapes) + create + edits (NO delete)
│   ├── maintenanceTasks.ts       CMMS work orders CRUD + comments (Operations, PMO site) — no delete
│   ├── scheduledMaintenance.ts   CMMS PM schedules CRUD (Operations, PMO site) — no delete, no comments
│   ├── maintenanceRoles.ts       Maintenance role tags (tech / admin) CRUD (PMO site) — shape-tolerant Roles column
│   ├── maintenanceReferenceLists.ts  Maintenance Departments / Locations — 2 lists, one parametrised module, no delete
│   ├── teradyneLog.ts            Teradyne Log CRUD, year-scoped (Operations, PMO site)
│   ├── teradyneRefs.ts           Teradyne Employees/Products/Remarks (one parametrised module)
│   ├── harnessProductionLog.ts   Harness Production Log CRUD, year-scoped (Operations, PMO site) — admin-gated delete
│   ├── harnessPartNumbers.ts     Harness Part Numbers — the log's part lookup; add/rename/retire, NO delete
│   ├── crimpSpecs.ts             Crimp Specs (Harness, PMO site) — per terminal + applicator + gauge; admin writes, delete only when unused
│   ├── crimpChecks.ts            Crimp Height Checks CRUD, year-scoped on the indexed CheckedAt — spec figures copied on, admin-gated delete
│   ├── crimpMachines.ts          The asset register's rows for the crimp machine pickers — its own 5-column read of the Altronic Equipment List, READ-ONLY
│   ├── harnessAlertRecipients.ts Harness Alert Recipients — who each Harness email goes to; admin-managed list, read fresh at send
│   ├── pullTestSpecs.ts          Pull Test Specs (Harness, PMO site) — minimum pull force per terminal + gauge (blank terminal = any); admin writes, delete only when unused
│   ├── pullTests.ts              Pull Tests CRUD, year-scoped on the indexed TestedAt — spec minimum copied on, admin-gated delete
│   ├── mark10Serial.ts           The Mark-10 WT3-200 pull tester over Web Serial — choose/reopen the port, read lines, send "?"; no helper program
│   ├── coatingSpecs.ts           Coating Specs (Operations, PMO site) — min / max stored in mm + the unit entered in + coated sides; admin writes, delete only when unused
│   ├── coatingChecks.ts          Conformal Coating Checks CRUD, year-scoped on the indexed MeasuredAt — spec figures copied on, admin-gated delete
│   ├── operationsAlertRecipients.ts Operations Alert Recipients — who each Operations email goes to; admin-managed list, read fresh at send
│   ├── mcns.ts                   MCNs CRUD + the workflow (fresh read, one PATCH per step) + comments (Operations, PMO site) — no delete
│   ├── mcnRoles.ts               MCN Roles (member / approver / admin) + MCN Distribution Groups (Name <email> lines)
│   ├── plantLayouts.ts           Plant Layouts — one row per VERSION, the layout as JSON; never writes a Published row or over JSON it can't read
│   ├── layoutComponents.ts       Layout Components — the Plant Map symbol library; add (key checked fresh), replace = a NEW row per version (latest checked fresh), never deleted
│   ├── plantLayoutFiles.ts       Plant Layout Files library — walls drawings in walls/ (never overwritten; deleted only when no layout uses them) and the Power BI files in published/ (replaced)
│   ├── plantMapRoles.ts          Plant Map Roles CRUD (viewer / editor / admin) — only people on it see the Plant Map
│   ├── panelOrders.ts            Panel Orders CRUD (panelTeam site)
│   ├── panelTasks.ts             Panel Tasks CRUD
│   ├── panelProjects.ts          Panel Project Reference list
│   ├── panelRoles.ts             Panel User Roles list CRUD — the OnCapacity toggle read with a fallback (a missing column must not lock the panel team out)
│   ├── panelTimeOff.ts           Panel Time Off CRUD (panelTeam site) — the panel team's "Where am I?", person + date range, or a company holiday (nobody); delete OK
│   ├── panelTaskTemplates.ts     Panel Task Templates CRUD — the standard tasks a new Panel Order raises; unset = the built-in four, read-only; delete OK
│   ├── panelSettings.ts          Panel Settings (Title/Value rows) — the Capacity amber threshold; unset = 85%, read-only
│   ├── panelBomParts.ts          BOM Builder parts + kits (panelTeam site) — whole-list reads, Super User writes; NO cost column, no delete (retire)
│   ├── panelBoms.ts              Saved BOMs — picks + lines snapshot as JSON, optional PanelOrderRef (single lookup); refuses to write over unreadable picks
│   ├── panelBomCosts.ts          BOM Builder SAP unit costs through Fabric (tbl_cogs_material_apis), `in` batches of 100, never stored
│   ├── qcTimeTracking.ts         QC Time Tracking CRUD (panelTeam site) — no delete
│   ├── qcForms.ts                EVERY QC form's test sheet CRUD, by form spec (Quality Control, PMO site) — mock store per form, no delete
│   ├── qcFormLists.ts            Each QC form's SharePoint list (site, id, env var) — the api half of the registry
│   ├── qualityFixtures.ts        Quality Fixture Log (QFLOG, PMO site) — read whole, numbered create checked against a FRESH read, DIFFED edits, NO delete (retire)
│   ├── qualityFixtureRoles.ts    Quality Fixture Roles CRUD (editor / admin) — empty = nobody edits
│   ├── visitReports.ts           Visit Reports CRUD (Sales, salesTeam site) — no delete
│   ├── customerNotes.ts          CRM Tool — Customer Notes CRUD + comments (Sales, salesOrderEntry site)
│   ├── customerContacts.ts       CRM Tool — Customer Contacts CRUD, scoped to a Customer Note
│   ├── specialPricing.ts         CRM Tool — Special Pricing CRUD, scoped to a Customer Note
│   ├── capacity.ts               CRM Tool — Capacity CRUD, scoped to a Customer Note
│   ├── suppliers.ts              SRM Tool — Suppliers List CRUD + comments + watchers (Supply Chain, PMO site)
│   ├── supplierContacts.ts       SRM Tool — Supplier Contacts CRUD + comments + watchers, scoped to a Supplier
│   ├── supplierIssues.ts         SRM Tool — Supplier Issue Tracker CRUD + comments + watchers, scoped to a Supplier
│   ├── supplierPerformance.ts    SRM Tool — SAP supplier performance from Fabric (`tbl_arc_supplier_performance`), the whole table in one paged read
│   ├── supplierColdCalls.ts      SRM Tool — Supplier Cold Call Log CRUD (PMO site), diffed edits; anyone adds, edits and deletes
│   ├── costImpactNotices.ts      Cost Impact Notices CRUD + comments (Supply Chain, salesTeam site) — no delete
│   ├── scns.ts                   SCNs — Supply Chain Notices CRUD + comments + watchers (Supply Chain, scn subsite of salesTeam) — DIFFED edits, no delete
│   ├── scnDocuments.ts           SCN Documents library (the scn subsite's default drive) — list/breadcrumb/create folder/upload/download/rename/delete (recycle bin)
│   ├── driveLibrary.ts           Shared folder-library engine (SCN Documents, Supply Chain Files, Sales Documentation) — list/breadcrumb/folder/upload/rename/delete
│   ├── supplyChainFiles.ts       Supply Chain Files — General/Supply Chain Files in the PMO library, on driveLibrary
│   ├── salesDocumentation.ts     Sales Documentation (BusinessIT#24) — Main Channel in the AltronicDocumentation subsite's library, on driveLibrary
│   ├── applicationPhotos.ts      Application Photos (BusinessIT#48) — General/A-Application Photos in the ALTRONICSALESTEAM library, on driveLibrary
│   ├── openOrdersFiles.ts        Open Orders SharePoint folder — list/upload/download
│   ├── openOrdersCustomers.ts    Open Orders managed customer list CRUD
│   ├── openOrdersRoles.ts        Open Orders role tags (report manager) CRUD
│   ├── quotes.ts                 Insourcing Quotes header CRUD + comments + watchers (PMO site) — numbered create with ONE retry, no delete
│   ├── quoteAssemblies.ts        Quote LINES CRUD — final material, labor, overhead and target GM per line (delete OK — the composition of a draft)
│   ├── quoteCustomers.ts         Quote Customers create/edit — unique CustomerCode, retired not deleted
│   ├── quoteRoles.ts             Quote Roles list CRUD (viewer / quoter / manager) — unset = nobody has access
│   ├── quoteRevisions.ts         New rev — copies header (reference, alternates, links), lines, comments, attachments; best-effort after the header
│   ├── quotePdfFiles.ts          Save a quote PDF to General/IC Quotes (PMO library) — rename on clash, never creates the folder
│   ├── quoteFolders.ts           A quote's project folder under General/IC Quotes — list / create there, and a driveLibrary rooted at each quote's folder
│   ├── pricingLookup.ts          Sales Pricing's ONE seam to SAP (Fabric warehouse) — parts, customers, discounts, comparables; mock now, real throws PricingDataNotConnectedError
│   ├── pricingRequests.ts        Pricing Requests CRUD + comments + watchers (salesTeam site) — PR-YYYY-####, final price only, DIFFED edits, no delete
│   ├── pricingHistory.ts         Pricing History — one row per request, JSON History APPENDED per pricing; refuses to write over a History it can't parse
│   ├── pricingRoles.ts           Pricing Roles list CRUD (requester / manager / admin) — unset = nobody has access
│   ├── newProductPricing.ts      New Product Pricing worksheets — NP-YYYY-####, Save (current rev) / new rev in the same PATCH as Rev, no delete
│   ├── newProductSubAssemblies.ts NP Sub-Assemblies — one row per sub-assembly PER REVISION; a new rev always writes fresh rows
│   ├── customerQuotes.ts         Customer Quotes CRUD + comments + watchers — SQ-YYYY-####-R#, New revision = new row, Lines JSON, no delete
│   ├── grayMarketRequests.ts     Gray Market Requests CRUD + comments (PMO site) — no delete
│   ├── mrb.ts                    MRB Data CRUD + comments (PMO site) — DIFFED edits, no delete
│   ├── featureRequests.ts        ARC Feature Requests CRUD + comments (Engineering site) — no admin gate, no delete
│   ├── githubIssues.ts           BusinessIT GitHub issues — list/labels/create/append-link + board (Backlog), with the person's OWN token
│   ├── whereAmI.ts               Where am I? CRUD (Engineering out-of-office calendar)
│   ├── autoWatch.ts              Shared @-mention → watcher resolution (per-site)
│   ├── commentMirror.ts          WRITES the comment mirrors — best-effort per target, never throws
│   ├── projectFiles.ts           Documents-library project folders + files
│   ├── taskLinkedFiles.ts        A task's LINKED library files (BusinessIT#62) — the LinkedFiles column read alone, fresh-read writes, a file's current name/folder by id
│   ├── attachments.ts            List-item attachments (task | eir | csaListing) via SP REST
│   ├── qzPrint.ts                QZ Tray browser-side client — silent print to a named printer, never throws
│   ├── fabric.ts                 Microsoft Fabric API for GraphQL — READ-ONLY SAP warehouse transport, silent token, no write export
│   ├── email.ts                  Mention + change-alert mail; reports sends that FAIL
│   ├── mailTips.ts               Who is OUT OF OFFICE — Graph getMailTips on MailTips.ReadBasic.Shared, silent, cached per person 15 min, never throws
│   ├── errorReport.ts            "Report issue" mail to the app manager
│   └── editFailureReport.ts      Emails the user their input when a write can't be saved
│
├── data/
│   ├── mockData.ts               Sample tasks, EIRs, projects, people
│   ├── dashboardMockData.ts      Sample dashboard metrics
│   ├── quickLinksMockData.ts     Sample Quick Links, a few per department
│   ├── csaMockData.ts            Sample CSA certification files
│   ├── altronicPartsMockData.ts  Sample parts + HCO components (legacy and mid-approval rows)
│   ├── componentDescriptionSeed.json  The old app's Description/Type options + SIL categories — seeds the list (script) and the mock
│   ├── drawingLogMockData.ts     Sample drawings + sketches (incl. sparse & full change logs)
│   ├── teradyneMockData.ts       Sample Teradyne log + reference rows
│   ├── harnessMockData.ts        Sample harness log rows (this year + last) + part numbers, one retired
│   ├── crimpMockData.ts          Sample crimp specs + checks — INVENTED terminals/applicators, one out of spec, one spec with no height
│   ├── pullTestMockData.ts       Sample pull test specs + tests — INVENTED, an any-terminal spec, one in N, one failed, one with no minimum
│   ├── coatingMockData.ts        Sample coating specs + checks — INVENTED machines, mm and inch checks, one out of spec, one retired spec
│   ├── mcnMockData.ts            Sample MCNs (one per status), team roles + distribution groups — all invented
│   ├── plantMockData.ts          Plant Map demo — three INVENTED buildings, the seeded symbols, layouts built from the two sample layouts
│   ├── plantComponentSeed.json   The 12 starter symbols — seeds the Layout Components list (script) and the mock
│   ├── plantMock/                The invented walls drawings (.svg, imported ?raw) and the clean / three-problem sample layouts
│   ├── operationsMockData.ts     Sample Operations tasks + projects
│   ├── maintenanceMockData.ts    Sample CMMS work orders, PM schedules, equipment + the two reference lists
│   ├── panelMockData.ts          Sample panel orders + panel tasks
│   ├── panelBomMockData.ts       Sample BOM parts, kits (one with non-SAP parts), costs + a saved BOM — all INVENTED
│   ├── qcCpu95MockData.ts        Sample CPU-95 (QCFRM-012) test sheets, one per Altmode shape
│   ├── qcCpu95FiringSpecs.json   Standard TEST firing specs by part number — the form, the blank sheet and the backfill script read it
│   ├── qcGet1MockData.ts         Sample GET-1 (GE ECU) log sheets — signed off, reworked, part-way, just scanned
│   ├── qcSeriesXMockData.ts      Sample QCFRM-035 (Series X) log sheets — two signed off (one board blank), part-way, just scanned
│   ├── qualityFixtureMockData.ts Sample Quality Fixture Log — INVENTED fixtures (a gap, a lettered pair, one retired) + roles
│   ├── visitReportMockData.ts    Sample visit reports
│   ├── crmMockData.ts            Sample CRM Tool data — customers, contacts, pricing, capacity
│   ├── srmMockData.ts            Sample SRM Tool data — suppliers, contacts, issues, cold call log (INVENTED)
│   ├── costImpactMockData.ts     Sample Cost Impact Notices
│   ├── scnMockData.ts            Sample SCNs — every status and category, one with all three review checklists, one Denied
│   ├── openOrdersMockData.ts     Sample open order lines + report customers
│   ├── quoteMockData.ts          Sample quotes (incl. an R1/R2 pair), assemblies, components, customers + roles
│   ├── pricingMockData.ts        Sales Pricing mock store (one reset) + the SAP/Fabric stand-in: parts across three MPGs, discounts, customers
│   ├── grayMarketMockData.ts     Sample gray market requests
│   ├── mrbMockData.ts            Sample MRB entries — live, undecided, and archive rows
│   ├── featureRequestMockData.ts Sample ARC Feature Requests, spanning all four statuses
│   ├── businessItIssueMockData.ts Sample BusinessIT issues + labels — one linked, one same-title "possible match"
│   ├── whereAmIMockData.ts       Sample out-of-office entries (dated from today)
│   ├── ecnMockData.ts            Sample ECNs (rich-text fields, a revision)
│   ├── ecnChecklistMockData.ts   Sample ECN checklists — part-way, finished, untouched
│   ├── faitMockData.ts           Sample FAITs (empty Titles, as the live list has)
│   ├── buildRequestMockData.ts   Sample build requests + items
│   ├── changelog.ts              Version history (drives footer + history modal)
│   └── loadingFacts.ts           Rotating "did you know" facts shown on every loading screen
│
├── hooks/
│   ├── useTasks.ts               Task queries + OPTIMISTIC mutations (see below)
│   ├── useEirs.ts                EIR queries + mutations (optimistic + undo)
│   ├── useEirRoles.ts            EIR roles CRUD + useMyEirRoles() (field gating)
│   ├── useEirWorkflowAccess.ts   useCanEditEirWorkflow() + the awaited write guard (Status / engineer)
│   ├── useCsaListings.ts         CSA Listings queries + admin-guarded mutations
│   ├── useAltronicParts.ts       Part List + Component List queries (long-cached), one part / one list "slices", gated writes + their emails
│   ├── usePartsRoles.ts          Parts Roles CRUD (admin-guarded) + useMyPartsAccess / resolvePartsPeople
│   ├── useComponentDescriptionOptions.ts  The description dropdowns + their gated writes (SAP admin / reviewing engineers) and reorder
│   ├── useDatasheet.ts           A part's datasheet, by part number (file lookup, not the flag) + the gated upload
│   ├── useDrawingLogs.ts         Drawing log queries + admin-guarded mutations
│   ├── useTeradyne.ts            Teradyne log + ref-list queries/mutations (+ usage counts, monthly FPY)
│   ├── useHarnessProductionLog.ts Harness log + part-number queries/mutations; delete and every part write are ARC-admin only
│   ├── useCrimpChecks.ts         Crimp checks + specs queries/mutations; the out-of-spec email + its toast; admin-only delete and spec writes
│   ├── useHarnessAlertRecipients.ts Who's notified CRUD (ARC admins) + readHarnessRecipients (fresh) + the part number request
│   ├── usePullTests.ts           Pull tests + specs queries/mutations; the failed-pull email + its toast; admin-only delete and spec writes
│   ├── useMark10Tester.ts        The pull tester for an open form — connect, reconnect to the one granted port, baud (remembered), each line parsed
│   ├── useCoatingChecks.ts       Coating checks + specs queries/mutations; the out-of-spec email + its toast; admin-only delete and spec writes
│   ├── useOperationsAlertRecipients.ts Operations Who's notified CRUD (ARC admins) + readOperationsRecipients (fresh)
│   ├── useRequireArcAdmin.ts     "Only ARC admins can…" asked INSIDE a mutationFn, awaiting the Admins list (Harness + Crimp)
│   ├── useRememberedView.tsx     List or Kanban remembered per browser (#51) — saved in the switcher, applied by a list route wrapper
│   ├── useMcns.ts                MCN queries, card edits, the workflow + its emails, comments — every write gated in its mutationFn
│   ├── useMcnRoles.ts            MCN team + distribution groups CRUD, useMyMcnAccess / useResolveMcnAccess, readMcnApprovers
│   ├── usePlantLayouts.ts        Plant layouts, the symbol library and the walls drawings (read + sanitised once) as queries; start, save, copy-to-draft (editor-gated); publish + the Power BI files
│   ├── usePlantMapRoles.ts       Plant Map Roles CRUD (manage-gated) + useMyPlantMapAccess / useResolvePlantMapAccess
│   ├── usePlantLayerVisibility.ts Which Plant Map layers are shown — per viewer, never saved; starts from each layer's default
│   ├── useOperationsTasks.ts     Operations task queries + mutations
│   ├── useMaintenanceTasks.ts    CMMS work-order queries, mutations, comments + completion guard
│   ├── useMaintenanceRoles.ts    Maintenance roles CRUD + useMyMaintenanceRoles() (CMMS gating)
│   ├── useMaintenanceReferenceLists.ts  Maintenance Departments / Locations queries + admin-guarded mutations
│   ├── useScheduledMaintenance.ts CMMS PM schedule queries + mutations (retire, not delete)
│   ├── useMaintenanceFilters.ts  URL-backed work-order filters (+ maintenanceFilterSearch)
│   ├── useEquipment.ts           Equipment register queries + create + edits, every write gated by manageAssetsGate
│   ├── usePanelOrders.ts         Panel order queries + mutations
│   ├── usePanelTasks.ts          Panel task queries + mutations
│   ├── usePanelRoles.ts          Panel User Roles CRUD (admin-guarded) + usePanelTeamAccess / useRequirePanelTeamEdit / …TemplateManager / …CapacityManager
│   ├── usePanelTimeOff.ts        Panel Time Off queries + team-gated writes; a company holiday also needs a Super User / ARC admin
│   ├── usePanelOrderTasks.ts     Raising an order's standard tasks (with the order, or the order page's button) + the ONE email to its engineer
│   ├── usePanelOrderChain.ts     Runs the chain (a finished step opens the next) and the order's hold/release over its tasks
│   ├── usePanelTaskTemplates.ts  Panel Task Templates query + manager-gated writes
│   ├── usePanelSettings.ts       Panel Settings query + the Super User-gated amber threshold write
│   ├── usePanelBom.ts            BOM Builder queries (parts, kits, saved BOMs, SAP costs) + gated writes (Super User for parts/kits, team edit for BOMs)
│   ├── useQcTimeTracking.ts      QC Time Tracking queries + mutations
│   ├── useQcForms.ts             Any QC form's test sheet queries + mutations, cached per form — no delete hook
│   ├── useQualityFixtures.ts     Quality Fixture Log query + editor-gated writes (add, edit, retire / restore) — no delete hook
│   ├── useQualityFixtureRoles.ts Quality Fixture Roles CRUD (manage-gated) + useMyQualityFixtureAccess / useResolveQualityFixtureAccess
│   ├── useVisitReports.ts        Visit Report queries + mutations
│   ├── useCustomerNotes.ts       CRM Tool — Customer Notes queries, mutations + comments
│   ├── useCustomerContacts.ts    CRM Tool — Customer Contacts queries + mutations
│   ├── useSpecialPricing.ts      CRM Tool — Special Pricing queries + mutations
│   ├── useCapacity.ts            CRM Tool — Capacity queries + mutations
│   ├── useSuppliers.ts           SRM Tool — Suppliers List queries, mutations + comments + watchers
│   ├── useSupplierContacts.ts    SRM Tool — Supplier Contacts queries, mutations + comments + watchers
│   ├── useSupplierIssues.ts      SRM Tool — Supplier Issue Tracker queries, mutations + comments + watchers
│   ├── useSupplierPerformance.ts SRM Tool — SAP's performance table keyed by BP number, one cached read for the list and every supplier page
│   ├── useSupplierColdCalls.ts   SRM Tool — Cold Call Log query + create / edit / delete (no gate)
│   ├── useCostImpactNotices.ts   Cost Impact Notices queries, mutations + comment thread + intake alert
│   ├── useScns.ts                SCN queries, mutations (diffed against the cached row), watchers + comment thread
│   ├── useScnDocuments.ts        SCN Documents folder listing + breadcrumb, create folder, one-at-a-time multi-file upload with progress
│   ├── driveLibraryHooks.ts      Shared hooks factory for every folder library (listing, breadcrumb, new folder, upload, rename, delete)
│   ├── useDrivePhoto.ts          A gallery picture as an object URL (thumbnail, else the file), cached; useNearScreen for lazy tiles
│   ├── useSupplyChainFiles.ts    Supply Chain Files — driveLibraryHooks configured for the PMO folder
│   ├── useSalesDocumentation.ts  Sales Documentation — driveLibraryHooks configured for Main Channel
│   ├── useApplicationPhotos.ts   Application Photos — driveLibraryHooks configured for General/A-Application Photos
│   ├── useOpenOrdersReports.ts   Parse an extract, generate + upload, download
│   ├── useOpenOrdersCustomers.ts Customer list + role CRUD (+ useMyOpenOrdersAccess)
│   ├── useQuotes.ts              Quote queries, numbered create, diffed edits, watchers, comment thread, New rev
│   ├── useQuoteAssemblies.ts     Line queries + gated mutations; re-stores CustomerPrice after any change
│   ├── useQuoteCustomers.ts      Quote Customers queries + manager-gated mutations
│   ├── useQuoteRoles.ts          Quote Roles CRUD + useMyQuoteAccess / useResolveQuoteAccess (awaited in every mutationFn)
│   ├── useQuotePdf.ts            Generate the customer PDF (local download) + the explicit Save to folder
│   ├── useQuoteFolder.ts         A quote's project folder — browse / subfolder / upload hooks per folder, and the edit-gated create-or-link
│   ├── useQuoteToTask.ts         A Won quote → an Engineering / Operations task: carries the discussion, links it back, emails the watchers
│   ├── usePricingRoles.ts        Pricing Roles CRUD + useMyPricingAccess / useResolvePricingAccess — the preview switch sits in front of both
│   ├── usePricingLookup.ts       SAP facts as queries — each answers `notConnected` so a screen falls back to typed entry
│   ├── usePricingRequests.ts     Pricing request queries + the workflow (submit routing, Added to SAP, In Review, Price → History first, reopen, cancel), comments, watchers
│   ├── useNewProductPricing.ts   Worksheet queries + gated writes — rows first, then the worksheet and its revision snapshot
│   ├── useCustomerQuotes.ts      Customer Quote queries, numbered create, New revision, lines, comments + watchers — every write priceGate'd
│   ├── useGrayMarketRequests.ts  Gray Market queries, mutations + comment thread
│   ├── useMrb.ts                 MRB queries, mutations + comment thread (an edit diffs against the cached row)
│   ├── useFeatureRequests.ts     ARC Feature Requests queries, mutations + comment thread — no admin gate
│   ├── useBusinessItIssues.ts    BusinessIT issue scan, create + link an existing one (Ray/Tim only; re-reads GitHub before writing)
│   ├── useGitHubToken.ts         The person's GitHub token, in THIS browser's localStorage (never the bundle)
│   ├── useWhereAmI.ts            Where am I? queries + mutations
│   ├── useAgenda.ts              My agenda over the cached task + EIR lists, and the header badge count (no new request)
│   ├── useOpenItems.ts           The records kept open (#74) — a module store in this browser's localStorage, in step across ARC tabs
│   ├── useDeleteProject.ts       Delete an Engineering project — admin only, refused while anything still points at it
│   ├── useEcns.ts                ECN queries + mutations (submitter-only notifications, admin-gated delete)
│   ├── useEcnChecklists.ts       ECN Checklist queries + mutations (no admin gate)
│   ├── useEcnDistributionGroups.ts ECN distribution groups query, ARC-admin-gated member edits, readEcnDistributionGroups (fresh, for a send)
│   ├── useFaits.ts               FAIT queries + mutations
│   ├── useVisitReportFilters.ts  URL-backed Visit Report filters (+ filterSearch)
│   ├── useBuildRequests.ts       Build Requests + Items queries/mutations
│   ├── useTestSheets.ts          Test sheet queries + mutations
│   ├── useAdmins.ts              Admins list CRUD
│   ├── useQuickLinks.ts          Quick Links queries, mutations + reorder (admin-guarded)
│   ├── useIsAdmin.ts             Is the signed-in user an admin? (+ useAdminAccess)
│   ├── useCurrentUser.ts         Signed-in user as a Person
│   ├── useDirectory.ts           Tenant directory for pickers (+ diagnostics probe)
│   ├── useTaskFiles.ts           Project-folder + list-item files for a task
│   ├── useTaskLinkedFiles.ts     A task's linked library files — read, link, unlink (never deletes), each file's current state
│   ├── useProjectFolders.ts      Project-folder browsing queries
│   ├── useAttachments.ts         List-item attachment upload/list/delete
│   ├── useFilters.ts             URL-backed task filter state + filterSearch() + TASK_SAVED_FILTER_SPEC; `savedFilters` opens on the starred one
│   ├── useEirFilters.ts          URL-backed EIR filter state + eirFilterSearch() + EIR_SAVED_FILTER_SPEC; opens on the starred saved filter
│   ├── useSavedFilters.ts        Saved filters (#12) — a module store in this browser's localStorage, per list, in step across ARC tabs
│   ├── useSessionExpiry.ts       Shared "the token died" flag AuthGate watches
│   ├── useListAccess.ts          Shared "SharePoint refused this list" store (banner + nav gating)
│   ├── useEmptyListCheck.ts      An empty list: really empty, or trimmed away from you?
│   ├── useSortableTable.ts       Sort + column-filter state for a table (wraps tableSort)
│   ├── useFitToWindow.ts         Fits a table box between its top and the fixed footer on a desktop (Parts List, BOM parts & kits) so a sticky header stays in view
│   ├── useVersionCheck.ts        Polls version.json → update banner
│   ├── useUnseenMentions.ts      Unseen-@-mention badge state
│   ├── useTheme.ts               Dark/light toggle (localStorage)
│   ├── mentionAutoWatch.ts       @-mention → watcher from onMutate: chips now, write on success (every comment thread)
│   ├── useCommentMirror.ts       fanOutComment() — resolves the links, writes the mirrors, notifies each side
│   ├── useDraft.ts               One field's draft in localStorage (comments)
│   ├── useOutOfOffice.ts         Who among a comment's recipients is out of office — plain state over api/mailTips' 15-minute per-person cache
│   ├── useFormDraft.ts           A whole form's draft — title + description together
│   └── useIsPhone.ts             Narrow-viewport media query
│
├── lib/
│   ├── cn.ts                     clsx + tailwind-merge helper
│   ├── linkedFiles.ts            Linked library files (pure) — the LinkedFiles JSON (corrupt is never overwritten), add/remove by id, folder path below Project Folders
│   ├── communicationParser.ts    Parse/serialize the Communication field
│   ├── mentions.ts               @-mention parsing, recipients, rankMentionCandidates
│   ├── mentionDetector.ts        Detecting @-mentions in stored comment HTML
│   ├── people.ts                 Merge/dedupe Person lists (by lowercased email)
│   ├── peopleLines.ts            People as plain text, one "Name <email>" per line — MCN and ECN distribution lists (shared)
│   ├── itemSearch.ts             Shared multi-keyword all-fields search for list views
│   ├── adminAccess.ts            Bootstrap admin set (admins before the list loads)
│   ├── appUrl.ts                 Absolute in-app links that keep the Pages sub-path
│   ├── descriptionChecklist.ts   Checklist parse/toggle/stamp + sub-task indent
│   ├── taskMapper.ts             Graph item → Task
│   ├── taskNumbering.ts          NumberedTitle computation (the app owns that column)
│   ├── taskGraph.ts              Parent/child task relationships + cycle checks
│   ├── projectUsage.ts           Which records still point at an Engineering project (the delete guard, pure)
│   ├── taskFilters.ts            Pure task filter predicates
│   ├── eirFilters.ts             Pure EIR filter/sort/count predicates (list + board)
│   ├── eirMapper.ts              Graph item → Eir (field-name quirks)
│   ├── eirNumber.ts              nextEirNo() — EIR_YYYY-#### auto-numbering
│   ├── eirTriage.ts              Chasing a new EIR until it has a project + an engineer
│   ├── eirStatusAlerts.ts        Response Accepted / Not Accepted work requests
│   ├── eirProjectReference.ts    Who may change an EIR's Project Reference (hard-coded)
│   ├── eirWorkflowEditors.ts     Who may change an EIR's Status / assigned engineer (hard-coded)
│   ├── eirTaskReference.ts       EIR Task Reference → the task it names; never guesses between repeated T-numbers; a task's EIR link → its EIR; linked only when both sides agree
│   ├── eirTaskBackfill.ts        The one-time promoted EIR ⇄ task backfill (pure) — pairs, link writes, comments to copy; run by scripts/eir-task-backfill.ps1
│   ├── recipientAudit.ts         Checks configured alert addresses against the directory
│   ├── listWriteErrors.ts        A refused SharePoint write, in words
│   ├── listAccess.ts             A refused Graph READ — which list/site, and the wording
│   ├── ecnFields.ts              ECN column descriptors (field_2 … field_12 decoded)
│   ├── ecnMapper.ts              Graph item → Ecn, Log# parsing/sorting
│   ├── ecnChecklistTemplate.ts   The 84 MFGFRM-038 items as DATA (generated, verbatim)
│   ├── ecnChecklistRaci.ts       The MFGFRM-038 RACI matrix as STATIC REFERENCE (never stored)
│   ├── ecnChecklist.ts           Checklist answers — parse/merge/progress (pure)
│   ├── ecnDistribution.ts        ECN distribution (pure) — the ten roles, the seven default ticks, recipients, when it sends, the email
│   ├── ecnChecklistMapper.ts     Graph item → EcnChecklist (single-lookup trap)
│   ├── faitFields.ts             FAIT column descriptors (51 columns, 19 booleans)
│   ├── faitMapper.ts             Graph item → Fait (+ bare-LookupId people)
│   ├── faitAlerts.ts             FAIT intake alert (new FAIT → the config list)
│   ├── eirPromotion.ts           EIR → Task promotion helpers
│   ├── testSheetMapper.ts        Graph item → TestSheet
│   ├── csaListingMapper.ts       Graph item → CsaListing (+ label, sort, search)
│   ├── altronicPartMapper.ts     Graph item → AltronicPart / AltronicComponent; prefix → list/book, HCO prefixes
│   ├── partSearch.ts             Parts List search rules (substring, & terms, ranges), Parts Book grouping, Global rows
│   ├── partNumberScheme.ts       What a part number's digits mean (EWI-005 Rev 5) — Parts Book + list labels (pure)
│   ├── engineeringValue.ts       Reads 4K7 / .1uF / 250mW / 1/4W / -55°C as numbers + units, for range search (pure)
│   ├── componentCsv.ts           The Component List as a CSV (Export components, Parts Book) — live rows, COMPONENT_FIELDS columns, UTF-8 BOM (pure)
│   ├── componentRatings.ts       What Rating A/B/C mean per component type (the guide's table, as DATA)
│   ├── partFields.ts             Parts List columns as DATA — form ⇄ SharePoint, required rules, next number
│   ├── partsRoles.ts             Parts Roles tags → rights, the add/edit/approve gates, the approval chain (pure)
│   ├── partsAlerts.ts            Parts List emails — new part, engineering done, what an edit changed, a suggested correction (pure)
│   ├── partLifecycle.ts          Deleting a part number and reusing it — the marker, blank/replace columns, history records (pure)
│   ├── componentDescriptions.ts  Picked component descriptions — join rule (UPPER, ' - '), what's missing, the seed (pure)
│   ├── drawingLogFields.ts       Per-register column descriptors (columns are DATA)
│   ├── drawingLogMapper.ts       Graph item → DrawingLogEntry + the 16-slot change-log codec
│   ├── buildRequestMapper.ts     Graph item → BuildRequest / BuildRequestItem
│   ├── buildRequestNumber.ts     Next BR No for a new Build Request
│   ├── buildRequestChecklist.ts  Build Request item checklist columns + progress
│   ├── buildRequestFromTask.ts   Task → Build Request: prefill, carried comments, the DERIVED reverse link
│   ├── buildRequestFromSource.ts EIR / Gray Market / FAIT → Build Request (#68/#69/#65): prefill, pre-picked task, first part, carried comments, derived links (pure)
│   ├── buildRequestTaskLink.ts   Linking a BR to a task (#58) — picker order, "Create a task for this", earlier comments to SHOW, not copy (pure)
│   ├── buildRequestProduction.ts The production hand-off rule — button state + the write guard (pure, ONE place)
│   ├── buildRequestPartProduction.ts A PART's production buttons — readiness, who presses which step, the write guard (pure)
│   ├── buildRequestAlerts.ts     Production hand-off emails — ready / part done / review / complete (pure)
│   ├── commentMirror.ts         Mirroring a comment task ⇄ BR ⇄ part, task ⇄ EIR, quote ⇄ its Eng/Ops task: the origin banner + fan-out routing (pure)
│   ├── commentReplies.ts        Threaded replies — the reply marker in the body, and grouping a thread one level deep (pure)
│   ├── guestIdentity.ts        Is this address external? One rule, shared with the Power Automate guest flow
│   ├── operationsTaskMapper.ts   Graph item → OperationsTask
│   ├── operationsTaskFilters.ts  Pure Operations task filter predicates
│   ├── operationsTaskNumbering.ts Operations task numbering — highest n + 1 per project code (NOT count + 1)
│   ├── combinedTasks.ts          Engineering + Operations tasks in one list — shared stages, filters, sort columns (pure, read-only)
│   ├── maintenanceSchedule.ts    PM scheduling maths — Fixed/Floating dates, Hourmeter run-hours, overdue
│   ├── maintenanceShared.ts      Read helpers shared by the three CMMS mappers
│   ├── maintenanceTaskMapper.ts  Graph item → MaintenanceTask (+ create payload)
│   ├── maintenanceMetrics.ts     Every CMMS dashboard number (pure) — workload, PM compliance, downtime
│   ├── maintenanceCalendar.ts    Merges real work orders + projected PM occurrences into one day map
│   ├── maintenanceFilters.ts     Pure work-order filter/sort/count predicates
│   ├── maintenanceRoles.ts       CMMS role → rights mapping + the four gates (pure)
│   ├── maintenanceReferences.ts  Department / Location lookup keys, labels, picker options, duplicate hints
│   ├── assetRegister.ts          Asset register — the gap rule, filters, sorts, diffed write payload (pure)
│   ├── scheduledMaintenanceMapper.ts  Graph item → ScheduledMaintenance (+ create payload)
│   ├── equipmentMapper.ts        Graph item → Equipment (Altronic Equipment List)
│   ├── workOrderNumber.ts        nextWorkOrderNumber() — WO-YYYY-#### numbering
│   ├── panelOrderMapper.ts       Graph item → PanelOrder
│   ├── panelProjectDashboard.ts  Panel Project Dashboard (pure) — a project's orders, its tasks (own project OR raised for its orders), merged comments, per-project summary
│   ├── panelOrderArchive.ts      Archived panel orders (moved from Panel Job Dashboard) — ?archived= scope, real created date, pickers skip them (pure)
│   ├── panelTaskMapper.ts        Graph item → PanelTask
│   ├── panelRoles.ts             Panel role → editing-rights mapping + panelTeamAccess (who opens/changes Capacity and Time Off, standard tasks, amber + holidays, BOM parts + kits) + capacityPeople (who gets a Capacity row) (pure)
│   ├── panelOrderTasks.ts        A Panel Order's standard tasks (pure) — defaults, titles, who's assigned, what's missing, the one email
│   ├── panelOrderChain.ts        A Panel Order's task chain + hold (pure) — start status, what a finished step opens, hold/release writes, the Ready email
│   ├── panelSettings.ts          Panel Settings (pure) — keys, defaults, reading Title/Value rows, the amber threshold rule
│   ├── panelBom.ts               THE BOM rules (pure) — sum per SAP #, kit × component, hand-entry lines, cluster item numbers, 28/27 paste blocks, CSV, picks JSON, picker filters
│   ├── capacity.ts               SHARED capacity engine (pure) — generic work items + time off → per-person day/week load, amber >85% / red >100%, backlog
│   ├── panelCapacity.ts          Panels' adapter: PanelTask → CapacityWorkItem (Engineering/Operations get one beside their mappers)
│   ├── panelTaskStatus.ts        Panel task statuses (Wrike's Panel Workflow) — groups, open/done, old-four → new reading (pure)
│   ├── panelTimeOff.ts           Panel Time Off on a calendar — a range on every day it covers, company holidays first, cell labels, search (pure)
│   ├── qcTimeMapper.ts           Graph item → QcTimeEntry, and back
│   ├── qcTimeSort.ts             QC Time sorting + column filters (pure) — hoursRaw is TEXT
│   ├── qcForms.ts                QC Forms registry — every form's spec, by route id; drives the landing page and /qc-forms/:formId
│   ├── qcFormEngine.ts           THE QC form engine (pure) — QcFormSpec / QcFormRecord, visibility, labels, Graph ⇄ record, status + sort
│   ├── qcFormSheet.ts            Paper-sheet draw ops + the shared blank/value helpers every form's layout uses (pure)
│   ├── qcFormPdf.ts              Any form's sheet layout → PDF (jsPDF, dynamically imported); long values continue on a last page
│   ├── qcCpu95Form.ts            QCFRM-012 (CPU-95) as a QcFormSpec — hands its rules to the engine, nothing more
│   ├── qcCpu95Fields.ts          QCFRM-012 (CPU-95) column descriptors (~150 fields) + the unit variants, firing grid and standard specs
│   ├── qcCpu95Mapper.ts          qcCpu95Altmode() (part number → 0-6) + the part number suggestions
│   ├── qcCpu95Sheet.ts           The QCFRM-012 REV 2 paper sheet as a layout model (pure) — blank, or filled with the Altmode's visible fields
│   ├── qcGet1Form.ts             GET-1 (GE Transportation Log Sheet) as a QcFormSpec, and its GE log sheet text
│   ├── qcGet1Fields.ts           GET-1 column descriptors — 15 checks, firmware revision, 12 board work orders, sign-off
│   ├── qcGeLogSheet.ts           The GE log sheet (GET-1 Rev 3 scan) as a layout model, described by DATA — the GE family's shared paper
│   ├── qcGeControllerChecks.ts   The fifteen GE controller checks — word for word the same on GET-1 and Series X, so shared
│   ├── qcSeriesXForm.ts          QCFRM-035 (Series X Controller log sheet) as a QcFormSpec, and its GE log sheet text + spacing
│   ├── qcSeriesXFields.ts        QCFRM-035 column descriptors — the shared checks, firmware revision, 11 board work orders, sign-off
│   ├── qualityFixtures.ts        QFLOG columns (field_1/field_2 decoded), QF numbers (next = highest + 1, unique incl. retired), diffed write, search, Active/Retired scope (pure)
│   ├── qualityFixtureRoles.ts    Quality Fixture Roles tags → rights + the edit / manage gates (pure)
│   ├── tableSort.ts             GENERIC table sorting + column filters (pure) — 7 lists
│   ├── visitReportMapper.ts      Graph item → VisitReport (+ RM/year options)
│   ├── customerNoteMapper.ts     Graph item → CustomerNote (CRM Tool anchor list)
│   ├── customerContactMapper.ts  Graph item → CustomerContact
│   ├── specialPricingMapper.ts   Graph item → SpecialPricingEntry
│   ├── capacityMapper.ts         Graph item → CapacityEntry
│   ├── supplierMapper.ts         Graph item → Supplier (SRM Tool anchor list)
│   ├── supplierContactMapper.ts  Graph item → SupplierContact
│   ├── supplierIssueMapper.ts    Graph item → SupplierIssue
│   ├── supplierPerformance.ts    SAP performance rows → by BP number; supplierPerformanceFor = SAP first, ARC's typed scores as the fallback (pure)
│   ├── supplierColdCalls.ts      Cold Call Log columns, Graph item ⇄ entry, diffed write, search, websiteHref (bare domain → https, nothing else linked) (pure)
│   ├── costImpactNoticeMapper.ts Graph item → CostImpactNotice, and back
│   ├── costImpactAlerts.ts       Cost Impact Notice intake alert (new notice → the config list)
│   ├── scnFields.ts              SCN column descriptors (columns are DATA) — the four internal names that LIE are decoded here
│   ├── scnMapper.ts              Graph item → Scn, and back (multi-person, multi-choice, the read-only Task List hyperlink)
│   ├── scnNumber.ts              nextScnNumber() — YYYY-NNNN, a GLOBAL 4-digit sequence since 2024 (legacy 3-digit titles ignored)
│   ├── scnProjects.ts            SCN Project Reference ⇄ Engineering's Projects — matched by title (it's a text column on another site collection)
│   ├── scnTasks.ts               SCN Task List hyperlink ⇄ an Engineering task — writes ARC's task URL, recognises it on read
│   ├── quotePricing.ts           Quote pricing (pure) — a line's material × (1 + overhead%) + labor, its ONE target GM, breaks, WEIGHTED quote GM, the Target & volume summary
│   ├── quoteMoney.ts             Quote money display — derived values 2 decimals, a typed unit cost up to 4 (pure)
│   ├── sapPartNumber.ts          SAP part # ####-####-## — format as typed, validate (pure; not the sold-to)
│   ├── quoteRoles.ts             Quote Roles tags → rights + every gate (pure) — no role = no access
│   ├── quoteNumber.ts            IQ-CODE-####-R# — global sequence, highest base + 1; revs of a base (pure)
│   ├── quoteCustomerCode.ts      Propose a 2–5 letter customer code, next candidates on a clash, similar-name check (pure)
│   ├── quotePdfModel.ts          Record → QuotePdfModel, the customer-facing shape that CANNOT carry cost or margin
│   ├── quotePdf.ts               QuotePdfModel → real-text PDF (jsPDF + AutoTable, dynamically imported)
│   ├── quoteToTask.ts            Won quote → task (pure): refusal, the created-from marker, who shares a thread (latest rev), description, Communication, emails
│   ├── quoteMapper.ts            Graph item ⇄ all five quote lists; field builders, PriceBreaks JSON, unique-value refusal
│   ├── priceCalculator.ts        The Pricing tool's quick calculator (pure) — customer price from COGS + GM or a manual price, the round-5 GM ladder, copy text
│   ├── pricingMath.ts            Sales Pricing maths (pure) — list from target GM ÷ distributor discount (whole dollar), base GM, customer price, comparables, BOM cost, breaks
│   ├── pricingRoles.ts           Pricing role → rights + every gate + previewAllows (pure) — no role = no access
│   ├── pricingHistory.ts         The two JSON History columns — parse (corrupt is never overwritten), append / keyed-by-rev (pure)
│   ├── pricingNumber.ts          PR-YYYY-#### / NP-YYYY-#### — highest that year + 1, never count + 1 (pure)
│   ├── pricingMapper.ts          Graph item ⇄ all six pricing lists; $selects, single lookups both halves, diffed request writes
│   ├── pricingAlerts.ts          Sales Pricing emails — raised (managers / admins), Added to SAP, Priced (pure)
│   ├── pricingPdf.ts             PricingPdfModel → customer quote / price confirmation PDF; the model CANNOT carry cost, margin, list or discount
│   ├── subAssemblyCsv.ts         A sub-assembly's BOM from CSV — Altronic and/or SAP #, header-matched; re-upload keeps adjustments and hand-added lines (pure)
│   ├── customerQuotes.ts         Customer Quote rules (pure) — SQ numbering, lines from worksheets / SAP / requests / free, pinned revs, totals
│   ├── worksheetExcel.ts         One New Product worksheet as an xlsx (ExcelJS injected, dynamically imported)
│   ├── featureRequestAlerts.ts   ARC Feature Request intake + status alerts (pure)
│   ├── featureRequestIssues.ts   Feature request → BusinessIT issue: who (Ray/Tim), the link marker, matching, the issue body (pure)
│   ├── grayMarketFields.ts       Gray Market column descriptors (columns are DATA)
│   ├── grayMarketMapper.ts       Graph item → GrayMarketRequest, and back
│   ├── mrbFields.ts              MRB column descriptors (field_1…field_23 decoded) + the drifted-choice guard
│   ├── mrbMapper.ts              Graph item → MrbEntry, and back; the DIFFED write, state + price rules
│   ├── mrbExport.ts              The MRB meeting export — which entries (date window, all undecided), the PDF and the xlsx (both dynamically imported)
│   ├── grayMarketNumber.ts       nextGrayMarketLogNo() — GMR_YYYY-### numbering
│   ├── grayMarketAlerts.ts      Gray Market intake alert + the testing/engineering/production change alert (pure)
│   ├── featureRequestMapper.ts  Graph item → FeatureRequest, and back (RequestedBy single-person trap)
│   ├── recipientList.ts         Parsing the env-configured recipient lists (shared)
│   ├── odata.ts                  `odataString()` — the ONE way a string goes into a `$filter`; `encodeFilter()` for a whole filter expression
│   ├── graphValues.ts            toNumberOrNull / toLookupId — reading Graph field values (shared; teradyneMapper re-exports)
│   ├── calendarGrid.ts           Shared month-grid maths for every calendar view
│   ├── whereAmI.ts               Where am I? mapper, grouping, date-range expansion
│   ├── openItems.ts              Records kept open as tabs (pure) — parse, add (refused when full), remove, move, rename, tabLabel
│   ├── savedFilters.ts           Saved filters (pure) — a named canonical query, @me for your own address, apply / match / save / rename / default
│   ├── agenda.ts                 My agenda (pure) — whose tasks/EIRs, which dates, the window, LOCAL-day grouping, the badge count
│   ├── visitReportFilters.ts     Pure Visit Report filter/group predicates (list + calendar)
│   ├── openOrders.ts             Open Orders maths — aging, rollups, repairs split, filenames
│   ├── openOrdersFields.ts       The 27 SAP extract columns as DATA (+ aliases)
│   ├── openOrdersParse.ts        Raw grid to OpenOrderLine[] + warnings (pure)
│   ├── openOrdersExcel.ts        The ONLY file that knows an upload is xlsx
│   ├── openOrdersWorkbook.ts     The master + per-customer workbook builders
│   ├── teradyneMapper.ts         Graph item → Teradyne entities; derived titles
│   ├── harnessLogMapper.ts       Graph item ⇄ harness log entry / part number; the derived Title
│   ├── harnessLegacyClean.ts     Cleaning the Access export for the load (pure; run by scripts/clean-harness-production-log.mjs, not imported by the app)
│   ├── crimpCheck.ts             Crimp height rules (pure) — limits inclusive, any reading out = out of spec, mm detection, when to email, labels
│   ├── crimpMachines.ts          Crimp machines (pure) — a press in a Harness location, picker options that keep a picked one, which specs run on a press
│   ├── crimpMapper.ts            Graph item ⇄ Crimp Spec / Crimp Check; Average, OutOfSpec and Title derived on write
│   ├── crimpAlerts.ts            The out-of-spec crimp email (pure)
│   ├── pullTest.ts               Pull test rules (pure) — a pull AT the minimum passes, judged in the spec's unit, any pull low = failed, labels
│   ├── pullTestMapper.ts         Graph item ⇄ Pull Test Spec / Pull Test; LowestPull, Failed and Title derived on write; five pull columns
│   ├── pullTestAlerts.ts         The failed pull test email (pure)
│   ├── mark10.ts                 The WT3-200's serial output as text (pure) — "124.8 lbF" lines, units, baud rates, errors in words
│   ├── coatingCheck.ts           Conformal coating rules (pure) — averages, thickness ÷ coated sides, judged in the SPEC'S unit (mm or in), limits inclusive, labels
│   ├── coatingMapper.ts          Graph item ⇄ Coating Spec / Coating Check; averages, both thicknesses, OutOfSpec and Title derived on write
│   ├── coatingAlerts.ts          The out-of-spec conformal coating email (pure)
│   ├── harnessPartRequest.ts     A harness part number request — new / retired / already listed, and its email (pure)
│   ├── mcnFields.ts              MCN columns as DATA — the 10 Requires…/Incorporate lines, $select, scope JSON, people-as-lines
│   ├── mcnMapper.ts              Graph item ⇄ Mcn; diffed update payload; refuses to write over an unreadable scope
│   ├── mcnNumber.ts              MCNyy### — highest that year + 1, never count + 1 (pure)
│   ├── mcnRoles.ts               MCN role tags → rights + the raise / approve / manage gates (pure)
│   ├── mcnWorkflow.ts            The MCN workflow — actions per status, submit rules, which card is editable when (pure)
│   ├── mcnAlerts.ts              MCN emails — submitted, approved, rejected, implemented; distribution prefill (pure)
│   ├── plantGeometry.ts          Plant Map geometry (pure, inches) — rotated boxes, the separating-axis overlap test, the placement check and its wording
│   ├── plantSvg.ts               Walls drawings + symbols — sanitiseSvg (drawn ONLY as images), the walls rules (viewBox in inches, obstacle groups)
│   ├── plantEditor.ts            The layout editor's state (pure) — one action per edit with undo / redo, snap, size limits, placing a symbol
│   ├── plantDrawingReview.ts     Reviewing an uploaded walls drawing (pure) — size / no-walls / unreadable-shape warnings, keep-outs offered as editable areas
│   ├── plantSymbolImport.ts      A new symbol from an SVG, a DXF (read here, units from $INSUNITS) or a traced picture → the library's SVG (pure)
│   ├── plantSymbolVersions.ts    Symbol versions (pure) — latest per key, what the palette shows, an item's newer version and the swap that updates it, the layouts that use a symbol
│   ├── plantLabels.ts            Label symbols (pure) — where an item's label is written inside an IsLabel symbol's TextBox, and how big
│   ├── plantAlign.ts             Alignment guides (pure) — a dragged box snaps onto a neighbour's edge or centre line, and the dotted guides to draw
│   ├── plantLayers.ts            Plant Map layers (pure) — the layout's layers, what's shown, revealing a picked item, counts, where a new copy goes
│   ├── plantPublishFiles.ts      A published layout's files for Power BI (pure) — the composite SVG (symbols inlined, ids = TagIds) and the tags CSV, and their names
│   ├── plantLayoutDoc.ts         The LayoutJson column — parse (corrupt is never overwritten), serialize (refuses past the column's limit); which layouts share a walls drawing
│   ├── plantMapRoles.ts          Plant Map role tags → rights + the edit / publish / manage gates (pure)
│   ├── teradyneFpy.ts            Teradyne's batch-total-vs-defect-row split + remark-based defect breakdown, on the shared monthlyYield engine
│   ├── monthlyYield.ts           Shared Reports engine — MonthlyFpy/CategoryBreakdown types, trailingMonths, bucketMonthlyYield, monthlyQuantityYield, categoryBreakdown
│   ├── monthTrend.ts             Reports' this-month-vs-last-month rule — rates not counts, good ≠ up, too-early threshold (pure)
│   ├── reports.ts                Reports registry — one entry per fixed KPI dashboard (FPY + Defect Breakdown per source), drives the landing page + kiosk
│   ├── spDates.ts                Shared SharePoint date-only helpers (midday-UTC rule)
│   ├── changeAlerts.ts           Change-alert email construction (pure)
│   ├── emailThread.ts            One Outlook conversation per item — the subject + conversation index every email about it carries (pure)
│   ├── emailContext.ts           A task / EIR / build request email's context — parent or linked task, description, details — drawn as three blocks (pure)
│   ├── pottingSampleAlerts.ts    The coil potting sample out-of-limit email — subject + the pieces the shared layout draws (pure)
│   ├── graphFields.ts            multiPersonField / multiLookupField / multiChoiceField
│   ├── sanitiseHtml.ts           DOMPurify wrapper for stored HTML
│   ├── linkify.ts               Bare URL → <a>; two entry points (escaped vs markup)
│   ├── richText.ts               Plain text ⇄ HTML for the EIR rich-text columns
│   ├── errorBuffer.ts            Bounded console-error capture (Report issue)
│   ├── authErrors.ts             AADSTS codes that mean "fix your account", in plain English
│   ├── emailIdentity.ts          Matching a person to a stored address (sign-in name ≠ mailbox)
│   ├── outOfOffice.ts            Out of office (pure) — who is away now from getMailTips, the reply excerpt, the headline
│   ├── erLayout.ts               About-page ER diagram geometry — department groups packed, connectors routed round cards (pure)
│   ├── cameraPhoto.ts            Photos from the phone/iPad camera — renamed "Photo YYYY-MM-DD HH-MM-SS.jpg" (an iPhone calls every shot image.jpg)
│   ├── sapMaterialNumber.ts      stripSapPadding() — SAP's zero-padded material numbers, as people write them
│   ├── sapMaterialCost.ts        SAP rows from Fabric (pure) — cost per plant, the part lookup (SapPart), the customer search terms + rows, the 10-digit SAP # key
│   ├── sapPartFill.ts            Filling a new component / part from SAP as it is typed (typed boxes kept, SAP cost as base) + pasted numbers → lines
│   └── pcbChecklist.ts           PCB-category task checklist logic
│
├── types/
│   ├── task.ts                   All domain types + constants (Task, Eir, Panel*, …)
│   ├── pricing.ts                Sales Pricing types + constants (requests, history, worksheets, sub-assemblies, SAP facts, customer quotes, roles)
│   ├── quote.ts                  Insourcing Quotes types + constants (Quote, QuoteAssembly, QuoteItem, roles, statuses)
│   ├── crimp.ts                  Crimp Height Checks types + constants (CrimpSpec, CrimpCheck, check points)
│   ├── pullTest.ts               Pull Tests types + constants (force units, spec sources, DEFAULT_PULLS_REQUIRED / MAX_PULLS)
│   ├── coating.ts                Conformal Coating Checks types + constants (units — mm first, coated sides, spec, check)
│   ├── operationsAlerts.ts       Operations Alert Recipients types + OPERATIONS_ALERTS (the Alert choices)
│   ├── harness.ts                Harness Alert Recipients types + HARNESS_ALERTS (the Alert choices)
│   ├── mcn.ts                    Manufacturing Change Notice types + constants (statuses, priorities, distribution roles, roles)
│   ├── plant.ts                  Plant Map types + constants (roles, component categories, layout statuses, the layout doc)
│   ├── qualityFixture.ts         Quality Fixture Log types + QUALITY_FIXTURE_ROLES (editor / admin)
│   ├── supplierColdCall.ts       SRM Tool — Supplier Cold Call Log types
│   └── panelBom.ts               Panel SAP BOM Builder types + PANEL_BOM_CLUSTERS (the ten clusters, which drive item numbers)
│
├── components/
│   ├── Header.tsx                Top nav (departments menu, view switcher, theme, Report issue)
│   ├── Footer.tsx                Maintainer contact + version → changelog modal
│   ├── Marquee.tsx               One line that scrolls sideways only when it doesn't fit (the footer's access notice); truncates under reduced motion
│   ├── UserMenu.tsx              Account avatar menu
│   ├── Toast.tsx                 Toast + undo container (pushToast)
│   ├── UpdateAvailableBanner.tsx "A new version of ARC is available"
│   ├── LoadingTasks.tsx          THE app-wide loading screen — verb/noun headline + a rotating "did you know" fact about ARC (data/loadingFacts.ts)
│   ├── RequireAdmin.tsx          Route guard for /admin/*
│   ├── MovedTo.tsx               Redirect for a moved route that KEEPS the query string (old /operations/harness-log links)
│   ├── DetailTopBar.tsx          Shared "you are here" bar on detail pages + the record's Keep open button (#74)
│   ├── OpenItemsBar.tsx          The strip of records kept open, inside the sticky header — tabs, drag/Ctrl+Shift+arrow to reorder; an Open menu on a phone
│   ├── SavedFiltersMenu.tsx      The Saved filters button + panel beside New Task / New EIR — apply, save current, rename, delete (Undo), star the default
│   ├── DraftRestoredNotice.tsx   "Draft restored" + Discard/Keep (shared wording)
│   ├── StatusPills.tsx           Task list status counters
│   ├── OperationsStatusPills.tsx Operations equivalent
│   ├── TaskStagePills.tsx        Shared-stage pills for the task lists' Engineering + Operations scope
│   ├── CombinedTaskList.tsx      Both task lists' scope toggle, Department filter, other-list notice, sortable capped rows
│   ├── TaskListPreviewNotice.tsx "Showing the N most recently updated tasks while the rest load" (task List + Kanban)
│   ├── QuickLinksRow.tsx         Admin-managed link buttons above a Dashboard department's cards
│   ├── FilterBar.tsx             Task Project / Assigned / Search / Created By filters
│   ├── EirFilterBar.tsx          EIR Project / Engineer / Search / Reporter filters
│   ├── EirViewTabs.tsx           EIR workflow view tabs + counts (list + board)
│   ├── SearchInput.tsx           Shared debounced search box
│   ├── SearchableSelect.tsx      MultiSelect / SingleSelect / ChoiceSelect (all searchable)
│   ├── SortableTableHeader.tsx   Shared sort + per-column filter chrome (from Panel QC)
│   ├── PhoneSortBar.tsx          A phone card list's Sort by picker + direction, over useSortableTable's state (+ "a filter is on" / Clear)
│   ├── SuggestInput.tsx          Text field that behaves like a choice field (CAD initials)
│   ├── AutoGrowTextarea.tsx      <textarea> that grows to fit content
│   ├── RichTextEditor.tsx        Bold/italic/underline/lists editor (EIR text fields)
│   ├── RichTextToggleField.tsx  Plain ⇄ rich toggle for a DESCRIPTION (checklist guard)
│   ├── RichTextWarningDialog.tsx "Rich text turns off X" — configurable copy per caller
│   ├── useFileDrop.ts            Drag-a-file-onto-a-card drop target (attachments)
│   ├── PersonMultiField.tsx      Multi-person picker (pills + add)
│   ├── useCommentOriginLink.ts   Routes a mirrored comment's jump link instead of reloading
│   ├── useOverlayDismiss.ts      Backdrop dismissal that survives a text-selection drag
│   ├── DescriptionView.tsx       Renders a Description incl. checklists + sub-tasks
│   ├── TaskRow.tsx               One task row (list view)
│   ├── KanbanCard.tsx            One Kanban card
│   ├── OperationsTaskRow.tsx     One Operations task row
│   ├── OperationsKanbanCard.tsx  One Operations Kanban card
│   ├── PanelOrderRow.tsx         One panel order row
│   ├── PanelTaskRow.tsx          One panel task row
│   ├── BuildRequestRow.tsx       One build request row
│   ├── BuildRequestTaskField.tsx A BR's Task Reference — link when empty, Change (with a confirm) when linked (#58)
│   ├── LinkedDiscussion.tsx      The linked task's / BR's EARLIER comments, read-only and collapsed (#58)
│   ├── SourceBuildRequestsCard.tsx  "Build requests" card on an EIR / GMR / FAIT — the requests raised from / linked to it, Create Build Request, Link existing, Unlink
│   ├── BuildRequestSourceLinks.tsx  A BR's "Raised from" links back to its EIR / GMR / FAIT
│   ├── BuildRequestItemCard.tsx  One part on a build request
│   ├── WorkflowDiagram.tsx       The User Manual's shared workflow diagram — numbered steps, gates, branches/loops, tracks; each department passes DATA + its own status badge
│   ├── BuildRequestWorkflowDiagram.tsx  The build request process (User Manual), on WorkflowDiagram
│   ├── FaitWorkflowDiagram.tsx   The FAIT SQE → ENG → KAM sign-off chain (User Manual), names read from the alert config
│   ├── EirWorkflowDiagram.tsx    The EIR triage → response → accept/reject loop (User Manual), names read from the alert config
│   ├── PartsApprovalWorkflowDiagram.tsx  Both Parts List approval paths (User Manual), roles not names
│   ├── EirRow.tsx                One EIR row (EIRs list)
│   ├── EirKanbanCard.tsx         One EIR card (EIRs board)
│   ├── TaskFormModal.tsx         Create/edit task
│   ├── TaskResolutionModal.tsx   "Mark complete" resolution capture
│   ├── OperationsTaskFormModal.tsx  Create/edit Operations task
│   ├── PanelOrderFormModal.tsx   Create/edit panel order
│   ├── PanelTaskFormModal.tsx    Create/edit panel task (incl. start/due dates + estimated hours)
│   ├── CapacityGrid.tsx          SHARED capacity screen body — Days/Weeks + navigation in the URL, grid, task bars, cell detail, backlog
│   ├── PanelTeamGate.tsx         "Panel team only" gate for Capacity + Time Off; PanelPreviewGate = the PANEL_PLANNING_LIVE "Coming soon" gate
│   ├── PanelTimeOffFormModal.tsx Add/edit/remove a Panel Time Off entry (defaultDate from the calendar)
│   ├── PanelBomPartFormModal.tsx Add/edit a BOM Builder part (Super User / ARC admin) — no cost field
│   ├── PanelBomKitFormModal.tsx  Add/edit a BOM Builder kit + its components; fills MFG # / description from a listed SAP #
│   ├── PanelOrderBomsCard.tsx    A Panel Order's BOMs (the link lives on the BOM) — New BOM for this order, Link a saved BOM
│   ├── MonthCalendar.tsx         SHARED month calendar + day panel — Where Am I? and Panel Time Off (grows to fit, "+N more", ?day= panel)
│   ├── QcTimeEntryFormModal.tsx  Create/edit a QC Time Tracking entry
│   ├── QcFormModal.tsx           Create/edit a test sheet for ANY QC form — spec driven; Enter-as-Tab, firing grid, Export (filled form) in edit mode
│   ├── QcFormExportButton.tsx    Shared QC Forms export button — build a PDF, download it, toast a failure
│   ├── QualityFixtureFormModal.tsx Add/edit a Quality Fixture Log fixture — next QF number filled in, clash refused before saving
│   ├── qualityFixtureAtoms.tsx   Quality Fixture Log Fixtures / Roles sub-nav (Roles only for its managers) + the Active / Retired chip
│   ├── VisitReportFormModal.tsx  Create/edit a visit report
│   ├── CustomerNoteFormModal.tsx  CRM Tool — new customer (create-only; details edit on the page)
│   ├── CustomerContactFormModal.tsx  CRM Tool — add/edit a contact, scoped to a customer
│   ├── SpecialPricingFormModal.tsx   CRM Tool — add/edit a pricing entry, scoped to a customer
│   ├── CapacityFormModal.tsx         CRM Tool — add/edit a capacity entry, scoped to a customer
│   ├── SupplierFormModal.tsx         SRM Tool — new supplier (create-only; details edit on the page)
│   ├── SupplierContactFormModal.tsx  SRM Tool — add a contact, scoped to a supplier (create-only)
│   ├── SupplierContactCard.tsx       SRM Tool — one contact, inline expandable card (comments/watchers/attachments)
│   ├── SupplierIssueFormModal.tsx    SRM Tool — log an issue, scoped to a supplier (create-only)
│   ├── SupplierIssueCard.tsx         SRM Tool — one issue, inline expandable card (comments/watchers/attachments)
│   ├── SupplierClassChip.tsx         SRM Tool — SAP's A / B / C supplier class (letter + dot, colour never on the text)
│   ├── SupplierLogo.tsx              SRM Tool — resolves and renders a supplier's Logo image column
│   ├── SupplierLogoEditor.tsx        SRM Tool — Change/Remove links over SupplierLogo (detail page only)
│   ├── SupplierColdCallFormModal.tsx SRM Tool — add / edit a Cold Call Log entry; Remove (after a confirm) in edit mode
│   ├── CostImpactNoticeFormModal.tsx Raise a cost impact notice
│   ├── ScnFormModal.tsx              Raise an SCN — Product/Description/Approval Status required, SCN# shown as "will be …"
│   ├── costImpactAtoms.tsx           Delta-cost chip (increase/decrease/no change)
│   ├── scnAtoms.tsx                  SCN Status / Category / Approval chips (Supply Chain)
│   ├── QuotesNav.tsx                 Insourcing Quotes sub-nav — Quotes / Customers / Roles (Roles only for whoever can manage it)
│   ├── QuoteFormModal.tsx            New quote — customer (+ its notes), customer reference, contact, validity, budgetary text, notes (number shown as "will be …")
│   ├── QuoteAssemblyFormModal.tsx    Add/edit a quote LINE — part numbers, material / labor / overhead (18% default), target GM, breaks, manual price
│   ├── QuoteToTaskModal.tsx          Create task from a Won quote — Engineering / Operations, title, project (sets the number)
│   ├── FromQuoteLink.tsx             "From quote: IQ-…" on a task created from a quote, read off its own thread
│   ├── QuoteLinksPanel.tsx           A quote's Linked work — Engineering / Operations task (item id) and project (title) pickers, saved on pick
│   ├── QuoteTargetSummaryCard.tsx    A quote's Target & volume card — each part on its own: price vs its target (USD or EUR), revenue at its EAU, GM % / GM $ (cost-gated), Project context
│   ├── QuoteProjectFolderCard.tsx    A quote's Project folder — create or link one in General/IC Quotes, then browse it, add subfolders, upload
│   ├── QuoteAlternatesCard.tsx       A quote's Alternates table (designator, 3 × manufacturer / part # / lead time, reason) + its editor (typed, or pasted from Excel) — printed on its own PDF page
│   ├── QuoteCustomerFormModal.tsx    New/edit a quote customer — proposed code, clash candidates, similar-name warning (manager)
│   ├── pricingAtoms.tsx              Sales Pricing status chip, sub-nav (Requests / New Products / Customer Quotes / Roles), access gate, card shells
│   ├── PricingRequestFormModal.tsx   New pricing request — Altronic # / SAP # (optional), description, customer from SAP (typed while not connected)
│   ├── PricingWorkbench.tsx          The manager's pricing panel — cost, discounts, target GM or list, result, MPG + family comparables (cost-gated)
│   ├── SapCustomerPicker.tsx         Pick a customer from SAP (sold-to, name, group); typed while SAP data isn't connected
│   ├── NewWorksheetFormModal.tsx     Start a New Product Pricing worksheet (never from a request)
│   ├── PricingTour.tsx               The Pricing bar's Tour — requesting + pricing on demo screens; email previews built by the REAL pricingAlerts builders
│   ├── PriceCalculator.tsx           The Pricing bar's Calculator + dialog: SAP cost lookup, quick customer price, round-5 GM ladder, Copy results — every pricing role, nothing saved
│   ├── pricingFields.tsx             Pricing's field grid (FieldColumn / FieldLabel) + colour panels + the status chip — own file so PriceCalculator avoids a cycle; re-exported by pricingAtoms
│   ├── RowSellingPrice.tsx           A worksheet row's OWN selling price — "Sell separately", target GM / list / customer, discount override, its own breaks (edits the DRAFT)
│   ├── SapComparisonCard.tsx         A worksheet's SAP comparison — reference SAP parts, list / cost / base GM re-read from SAP, saved straight away
│   ├── SubAssemblyCard.tsx           A worksheet sub-assembly (CSV and/or hand-added components) or standalone part (SAP or manual) — Altronic + SAP #, base vs adjusted cost, files (edits the DRAFT)
│   ├── MultiPartAdd.tsx              Paste several SAP / Altronic numbers — each looked up in SAP, added as a component or a part
│   ├── QuoteLineModal.tsx            Add a customer-quote line — worksheet (pinned rev), SAP part, priced request, or free line
│   ├── GrayMarketRequestFormModal.tsx  Raise a gray market request
│   ├── MrbFormModal.tsx          Log an MRB entry (auto-computes Price Per Issue)
│   ├── MrbExportModal.tsx        Export for the MRB meeting — date presets / From–To, PDF or Excel, a live count
│   ├── FeatureRequestFormModal.tsx  Suggest a new ARC feature — Title/Description/Department/Priority only
│   ├── FeatureRequestGitHub.tsx  GitHub connect bar + token dialog, per-row issue link / Create issue, confirm dialog
│   ├── GitHubMark.tsx            Inline GitHub mark (lucide 1.x dropped brand icons); sized like a lucide icon
│   ├── WhereAmIFormModal.tsx     Add/edit an out-of-office entry (+ date range)
│   ├── ProjectFolderFormModal.tsx  Create a project folder + tag its Project Reference
│   ├── EcnFormModal.tsx          Raise an ECN
│   ├── FaitFormModal.tsx         Raise a FAIT
│   ├── FieldEditModal.tsx        Shared "edit this card's fields" modal (Gray Market, ECN, FAIT)
│   ├── CsaAttachmentsModal.tsx   A CSA listing's certificates — readable by anyone, admin-editable
│   ├── partsAtoms.tsx            Parts List sign-off / kind chips + the shared loading/refused/failed gate
│   ├── PartFormModal.tsx         New part (fields follow the number's list, optional datasheet PDF) + NewPartButton (hidden without a role)
│   ├── ComponentDescriptionPicker.tsx  New component's SIL category / Description / Type dropdowns (Type waits on Description)
│   ├── EcnChecklistCard.tsx      The MFGFRM-038 checklist on an ECN — sections, 4-state pills, findings
│   ├── EcnDistributionCard.tsx   An ECN's Distribution card — ticked roles and who they reach, sent to/when, Send now, the tick-box editor
│   ├── EcnDistributionChecklist.tsx The ten DISTRIBUTION roles as tick boxes (New ECN + the card's editor), each saying who it reaches
│   ├── EcnRaciModal.tsx          The RACI matrix, as a reference modal
│   ├── ErDiagram.tsx             About-page Data model — zoom/pan/full screen, hover or tap a table to trace its links
│   ├── YesNoField.tsx            A boolean column as two labelled Yes / No choices
│   ├── ChoicePills.tsx          Any short choice set as pills (Yes/No, Pass/Fail, …)
│   ├── BuildRequestFormModal.tsx Create/edit build request
│   ├── BuildRequestItemFormModal.tsx  Add/edit a part
│   ├── EirFormModal.tsx          Create/edit EIR
│   ├── PromoteEirModal.tsx       Promote an EIR into a task
│   ├── TestSheetFormModal.tsx    Create/edit test sheet
│   ├── CsaListingFormModal.tsx   Create/edit a CSA listing (+ attachments when editing)
│   ├── DrawingLogDetailModal.tsx Drawing detail + change log (+ record a change)
│   ├── DrawingLogCreateModal.tsx Add a drawing to a register
│   ├── DrawingLogFields.tsx      Descriptor-driven detail grid + form inputs
│   ├── TeradyneLogFormModal.tsx  Create/edit a Teradyne log entry
│   ├── HarnessLogFormModal.tsx   Create/edit a harness log entry — part picked from the list, never typed
│   ├── CrimpCheckFormModal.tsx   Record/correct a crimp check — spec picked, readings judged live, Enter-as-Tab for the micrometer, mm refused
│   ├── CrimpSpecFormModal.tsx    Add/edit a crimp spec (ARC admins)
│   ├── PullTestFormModal.tsx     Record/correct a pull test — spec picked, the tester panel (connect, Read now), pulls judged live, Enter-as-Tab
│   ├── PullTestSpecFormModal.tsx Add/edit a pull test spec — source, terminal (blank = any for a standard), minimum + unit (ARC admins)
│   ├── CoatingCheckFormModal.tsx Record/correct a coating check — spec picked, mm/in, six readings, thickness judged live in the spec's unit, Enter-as-Tab
│   ├── CoatingSpecFormModal.tsx  Add/edit a coating spec in mm or inches, with coated sides (ARC admins)
│   ├── HarnessPartRequestDialog.tsx  Request a new or retired harness part number — portalled, emails the part-request recipients
│   ├── mcnAtoms.tsx              MCN status / priority chips, the Register / Settings nav, McnAccessGate (configured? pilot?)
│   ├── McnFields.tsx             MCN dialog shell, scope-line editor, single-person picker, distribution ticks
│   ├── McnFormModal.tsx          New MCN — saved as a Draft, number previewed; staged attachments upload after the create
│   ├── McnDialogs.tsx            MCN card editors (description, scope, items, distribution) + approve / reject-reopen / implement
│   ├── plantMapAtoms.tsx         Plant Map status chip, the Layouts / Symbols / Roles nav, PlantMapAccessGate (configured? on the roles list?)
│   ├── PlantCanvas.tsx           THE plan, viewing and editing — a viewBox window (wheel zoom, drag to pan), walls + symbols as sanitised <image>s; editing adds move / rotate / resize drags and the palette ghost
│   ├── PlantEditorPanels.tsx     The editor's symbol palette (drag or click) and the selected item's inspector (commit on Enter / blur; Layer / Group)
│   ├── PlantOutlineEditor.tsx    A symbol's collision outline on the Add / Replace form — corners clicked on the preview (snapped to the inch) or typed
│   ├── PlantLayersPanel.tsx      Show / hide a layout's layers and their groups, with counts — the viewer and the editor
│   ├── NewPlantLayoutModal.tsx   Start a layout — name, area, building; an existing building reuses its drawing, a new one uploads it, reviewed BEFORE anything is written
│   ├── NewPlantSymbolModal.tsx   Add a symbol, or replace one with its next version — SVG, DXF or a traced picture + name, category, footprint, solid / turn / resize; the preview IS what's saved
│   ├── PlantDrawingReview.tsx    New layout's review of an uploaded drawing — preview of what ARC found, warnings, confirm the size, keep-outs → editable areas
│   ├── MonthlyFpyChart.tsx       Hand-rolled SVG chart — stacked bar (passed/failed) + FPY% line, own vertical bands
│   ├── DefectBreakdownDonut.tsx  Hand-rolled SVG donut — latest month's total tested + defect-category ring
│   ├── ReportPageShell.tsx       Shared Reports page shell — header, one content card, "Updated <time>" note
│   ├── MonthTrendHeadline.tsx    This month's figure + a green/red arrow vs last month, above every Reports chart
│   ├── CommentThread.tsx         Sorted comment list + inline edit (own mention picker)
│   ├── CommentComposer.tsx       New-comment editor (+ @-mentions, + who it will email that is out of office)
│   ├── OutOfOfficeNote.tsx       The "is out of office" line above a comment box (BusinessIT#4)
│   ├── AttachmentsSection.tsx    EIR/comment attachments UI
│   ├── PendingAttachmentsCard.tsx  Files staged on a NEW form (EIR, MCN, Panel QC issue), uploaded once the item exists; renames same-name files
│   ├── PhotoGallery.tsx          Photo tiles (folders first, lazy pictures) + the preview over the page (← →, Open / Download / Rename / Delete)
│   ├── TaskAttachmentsSection.tsx  Task attachments (dual storage) + Linked from the library (From library, Unlink)
│   ├── LibraryFilePicker.tsx     Browse General/Project Folders from the task's folder, tick files to link, Upload here (BusinessIT#62)
│   ├── PcbChecklistCard.tsx      PCB checklist on a task
│   ├── NotifyAppManagerButton.tsx  "Report issue" button + modal
│   ├── ListAccessNotice.tsx        SharePoint list permission notice + retry
│   ├── ListAccessIndicator.tsx     Footer "you don't have access to X" — sentence, or icon + popup
│   ├── atoms.tsx                 Badges, chips, status colours
│   ├── operationsAtoms.tsx       Operations-specific badges/chips
│   ├── maintenanceAtoms.tsx      CMMS badges/chips + the dashed 'projected, not a record' treatment
│   ├── MaintenanceTaskRow.tsx    One work order row
│   ├── MaintenanceKanbanCard.tsx One work order card (board)
│   ├── MaintenanceFilterBar.tsx  Work order Equipment / Assigned / Category / Department filters
│   ├── MaintenanceTaskFormModal.tsx      Create/edit a work order
│   ├── AssetEditModal.tsx                Add or edit an asset's nameplate (asset === null means create; no delete)
│   ├── ScheduledMaintenanceFormModal.tsx Create/edit a PM schedule
│   ├── LogPmCompletionModal.tsx  Start / Complete / Skip a due PM (Skip requires a reason)
│   ├── panelAtoms.tsx            Panel-specific badges/chips
│   ├── visitReportAtoms.tsx      Customer-status chip (Sales)
│   ├── grayMarketAtoms.tsx       Request-status + Pass/Fail chips (Supply Chain)
│   ├── mrbAtoms.tsx              Disposition / where-caused / archive chips (Supply Chain)
│   ├── ecnAtoms.tsx              On-hold / flag / stock-disposition chips (ECNs)
│   ├── faitAtoms.tsx             Status / sign-off / first-pass chips (FAITs)
│   ├── VisitReportFilterBar.tsx  Shared filter bar for both Visit Report views
│   ├── buildRequestAtoms.tsx     Build-request-specific badges/chips
│   └── brand/{Brandmark,Wordmark}.tsx   Official Altronic marks
│
├── views/
│   ├── DashboardView.tsx         Landing dashboard (metric cards + breakdown)
│   ├── ListView.tsx              Engineering task list — `?scope=all` adds Operations tasks, read-only
│   ├── KanbanView.tsx            Engineering task board
│   ├── DetailView.tsx            Task detail (description, sidebar, comments)
│   ├── PrintTaskView.tsx         Chrome-less printable task page
│   ├── ProjectView.tsx           Single-project task rollup
│   ├── ProjectFoldersView.tsx    Nested browser over the Documents library folders
│   ├── EirsView.tsx              EIRs list — View tabs, status pills, filter bar
│   ├── EirKanbanView.tsx         EIRs board — one column per EIR status, drag to set it
│   ├── EirDetailView.tsx         EIR detail (+ role-gated fields, see below)
│   ├── CsaListingsView.tsx       CSA Listings table (Engineering, admin-gated writes)
│   ├── PartsBookView.tsx         Parts List landing — Parts Book tiles, jump box, Global Search link
│   ├── PartsListView.tsx         One three-digit list, or Global Search — search panel + sortable table
│   ├── PartDetailView.tsx        One part or component (by item id) — card edits, Approve, approval history
│   ├── PartDescriptionOptionsView.tsx  The description lists — inside the Parts List, gated to the SAP admin + reviewing engineers
│   ├── DrawingLogsView.tsx       Drawing File Logs — four tabbed registers
│   ├── PrintDrawingSheetView.tsx CAD Drawing Work Sheet (FORM #E006), letter portrait
│   ├── BuildRequestsView.tsx     Build Requests list
│   ├── BuildRequestDetailView.tsx  One request + its parts
│   ├── BuildRequestItemRedirect.tsx  Deep-link target for part-comment emails
│   ├── PrintBuildRequestItemView.tsx  One part per page, for the floor
│   ├── OperationsListView.tsx    Operations task list — `?scope=all` adds Engineering tasks, read-only
│   ├── OperationsKanbanView.tsx  Operations task board
│   ├── OperationsDetailView.tsx  Operations task detail
│   ├── MaintenanceListView.tsx   CMMS work order list
│   ├── MaintenanceBoardView.tsx  CMMS board (incl. an Awaiting Parts column)
│   ├── MaintenanceDetailView.tsx One work order — write-up, comments, attachments
│   ├── MaintenanceCalendarView.tsx  THE calendar — solid = real, dashed = projected PM
│   ├── MaintenanceDashboardView.tsx CMMS dashboard (groups by Department)
│   ├── PmLibraryView.tsx         Every PM schedule + next due + Active toggle
│   ├── AssetDetailView.tsx       One machine — history, open work, its PMs, manuals
│   ├── MaintenanceAssetsView.tsx The asset register — search/filter, gaps, inline machine hours, Add asset
│   ├── MaintenanceReferenceListsView.tsx  Departments & Locations for the CMMS — inside the module, gated by manageAssetsGate (not /admin)
│   ├── TeradyneLogView.tsx       Teradyne Log table + "Manage lists" menu
│   ├── TeradyneRefListView.tsx   Edit one Teradyne reference list (:kind)
│   ├── HarnessProductionLogView.tsx  Harness Production Log (/harness/production-log) — any year (or all), sortable, cards on a phone
│   ├── HarnessPartNumbersView.tsx    Harness Part Numbers — readable by all, ARC admins add/rename/retire
│   ├── CrimpChecksView.tsx       Crimp Height Checks (/harness/crimp-checks, /:id opens one) — year picker, out-of-spec filter, cards on a phone
│   ├── CrimpSpecsView.tsx        Crimp Specs — readable by all, ARC admins add/edit/retire, delete only when unused
│   ├── PullTestsView.tsx         Pull Tests (/harness/pull-tests, /:id opens one) — year picker, terminal + failed filters, cards on a phone
│   ├── PullTestSpecsView.tsx     Pull Test Specs — readable by all, ARC admins add/edit/retire, delete only when unused
│   ├── HarnessAlertRecipientsView.tsx  Harness → Who's notified (/harness/alert-recipients) — people per alert, picked from the directory, ARC admins edit
│   ├── CoatingChecksView.tsx     Conformal Coating Checks (/operations/coating-checks, /:id opens one) — year picker, machine + out-of-spec filters, cards on a phone
│   ├── CoatingSpecsView.tsx      Coating Specs — readable by all, ARC admins add/edit/retire, delete only when unused; cards on a phone
│   ├── OperationsAlertRecipientsView.tsx  Operations → Who's notified (/operations/alert-recipients) — people per alert, ARC admins edit
│   ├── McnsView.tsx              MCN register (/operations/mcns) — opens on open MCNs, sortable, cards on a phone
│   ├── McnDetailView.tsx         One MCN (/operations/mcns/:id) — form-order cards, the workflow button, locks after submit
│   ├── McnSettingsView.tsx       MCN Settings — the Manufacturing Team's roles and the eight distribution groups
│   ├── PlantLayoutsView.tsx      Plant Map (/operations/plant-map) — every layout version, sortable; New layout for editors
│   ├── PlantLayoutView.tsx       One layout (/operations/plant-map/:id) — the plan, the placement check, the selected item, every item sortable; Edit, Publish, Delete
│   ├── PlantLayoutEditView.tsx   The layout editor (/operations/plant-map/:id/edit, DRAFTS only) — palette, canvas, inspector, keyboard, live check, Save draft
│   ├── PlantSymbolsView.tsx      Plant Map → Symbols (/operations/plant-map/symbols) — the latest version of each symbol, by category; Add symbol and Replace for a Plant Map admin
│   ├── PlantMapRolesView.tsx     Plant Map → Roles (/operations/plant-map/roles) — viewer / editor / admin; a Plant Map admin, or an ARC admin from the Admin page, manages it
│   ├── ReportsView.tsx           Reports landing page — one card per registered dashboard, no Kiosk link (machine navigates to /reports/kiosk directly)
│   ├── TeradyneFpyReportView.tsx Teradyne Board Test & FPY, trailing 3 months
│   ├── TeradyneDefectBreakdownReportView.tsx  Teradyne Defect Breakdown — latest month's donut, grouped by remark
│   ├── DigitalQcFpyReportView.tsx  Digital QC Board Test & FPY — merged across 18 product-family lists
│   ├── DigitalQcDefectBreakdownReportView.tsx  Digital QC Defect Breakdown — latest month's donut, 14 fixed categories
│   ├── IgnitionQcFpyReportView.tsx Ignition QC Board Test & FPY — merged across 36 product-family lists
│   ├── IgnitionQcDefectBreakdownReportView.tsx  Ignition QC Defect Breakdown — latest month's donut, 14 fixed categories
│   ├── KioskReportsView.tsx      /reports/kiosk — cycles all 6 reports every 60s (FPY→donut per source), chrome-less
│   ├── PanelOrdersView.tsx       Panel Orders list
│   ├── PanelOrderDetailView.tsx  Panel order detail — READ-ONLY until a section's Edit (FieldEditModal); Project Reference links to its dashboard
│   ├── PanelProjectsView.tsx     Panel Project Dashboard (/panels/projects) — every project with order / open-work counts and last activity, sortable
│   ├── PanelProjectDashboardView.tsx  One project (/panels/projects/:id) — its orders, tasks, BOMs and every comment, read-only, linking down
│   ├── PanelTasksView.tsx        Panel Tasks list
│   ├── PanelTaskDetailView.tsx   Panel task detail
│   ├── PanelCapacityView.tsx     Panel Engineering Capacity (/panels/capacity) — Panels' gate, header and data around the shared CapacityGrid
│   ├── PanelTimeOffView.tsx      Panel Time Off (/panels/time-off) — month calendar + day panel (shared MonthCalendar); ?view=list / phone = sortable list
│   ├── PanelTaskTemplatesView.tsx Panel Orders → Standard tasks (/panels/task-templates) — the tasks a new order raises; panel managers edit
│   ├── PanelBomBuilderView.tsx   Panel SAP BOM Builder (/panels/bom-builder, /:id) — clusters, parts + kits, the live SAP BOM, copy blocks, CSV, save; unsaved picks kept in the browser
│   ├── PanelBomsView.tsx         Saved BOMs (/panels/boms) — sortable, filterable
│   ├── PanelBomPartsView.tsx     BOM parts & kits (/panels/bom-parts, ?tab=kits) — sortable tables; Super User / ARC admin edit
│   ├── QcTimeTrackingView.tsx    QC Time Tracking list (Panels)
│   ├── QcFormsView.tsx           QC Forms landing dashboard — search + a button per controlled form
│   ├── QcFormView.tsx            /qc-forms/:formId — any QC form's sheet list (status lights, sortable, cards on a phone, blank export)
│   ├── QualityFixturesView.tsx   Quality Fixture Log (/quality/fixtures) — Active / Retired / All, search, sortable; cards on a phone
│   ├── QualityFixtureDetailView.tsx One fixture (/quality/fixtures/:id) — fields, attachments (read-only for non-editors), Edit, Retire / Put back
│   ├── QualityFixtureRolesView.tsx Quality Fixture Log → Roles (/quality/fixtures/roles) — a Fixture Log admin or an ARC admin manages it
│   ├── VisitReportsView.tsx      Visit Reports list (Sales)
│   ├── CustomerNotesView.tsx     CRM Tool — Customer Notes list, search + Group filter (Sales)
│   ├── CustomerNoteDetailView.tsx  CRM Tool — one customer + Contacts/Special Pricing/Capacity
│   ├── SuppliersView.tsx         SRM Tool — Suppliers List, search + Status/Core Competency filters (Supply Chain)
│   ├── SupplierDetailView.tsx    SRM Tool — one supplier + inline Contacts/Issues cards
│   ├── SupplierContactRedirect.tsx  Deep-link target for contact-comment emails
│   ├── SupplierIssueRedirect.tsx    Deep-link target for issue-comment emails
│   ├── SupplierColdCallsView.tsx    SRM Tool — Cold Call Log (/supply-chain/cold-call-log): suppliers we don't buy from yet; sortable, cards on a phone
│   ├── CostImpactNoticesView.tsx    Cost Impact Notices list, search + Time of Impact filter (Supply Chain)
│   ├── CostImpactNoticeDetailView.tsx  One notice — Part/Cost & Impact/Where Used/Notes cards, comments, attachments
│   ├── ScnsView.tsx              SCNs list — search, status pills, Category/Year filters, sortable headers; cards on a phone (Supply Chain)
│   ├── ScnDetailView.tsx         One SCN — Notice/Parts/Review/Outcome cards, the three review checklists, sidebar people, comments, attachments
│   ├── ScnDocumentsView.tsx      SCN Documents library browser (?folder=) — breadcrumb, new folder, upload, Edit in Office, download, rename, delete; sortable, cards on a phone
│   ├── DriveLibraryView.tsx      THE folder-library screen — SCN Documents, Supply Chain Files and Sales Documentation are thin configs of it; `gallery` = photo tiles + preview (Application Photos)
│   ├── SupplyChainFilesView.tsx  Supply Chain Files (/supply-chain/files)
│   ├── SalesDocumentationView.tsx Sales Documentation (/sales/documentation) — Main Channel, AltronicDocumentation subsite
│   ├── ApplicationPhotosView.tsx Application Photos (/sales/application-photos) — the photo storehouse, with Take photo on a phone or iPad
│   ├── OpenOrdersView.tsx        Open Orders Report Tool — upload, generate, download
│   ├── OpenOrdersCustomersView.tsx  The managed customer list (+ import from an extract)
│   ├── AdminOpenOrdersRolesView.tsx Admin -> Open Orders Roles
│   ├── QuotesView.tsx            Insourcing Quotes list — current rev per base, earlier revs expandable; sortable (role-gated)
│   ├── QuoteDetailView.tsx       One quote — worksheet (lines → components, cost hidden from viewers), revs, PDF, comments
│   ├── QuoteCustomersView.tsx    Quote Customers — codes, retire; manager-only writes
│   ├── QuoteRolesView.tsx        Quote Roles — viewer / quoter / manager; a quote manager OR an ARC admin manages it
│   ├── PricingRequestsView.tsx   Sales Pricing — every request, opens on open ones; status pills, sortable; cards on a phone
│   ├── PricingRequestDetailView.tsx  One request — final price, comments, attachments, customer PDF; the PricingWorkbench for managers
│   ├── NewProductPricingView.tsx Sales Pricing → New Product Pricing worksheets list (managers / admins)
│   ├── NewProductPricingDetailView.tsx  One worksheet — edits a DRAFT; Save / Save as new revision, read-only earlier revs, Compare to SAP, Excel
│   ├── CustomerQuotesView.tsx    Sales Pricing → Customer Quotes — latest rev per base, earlier revs on request (managers / admins)
│   ├── CustomerQuoteDetailView.tsx  One customer quote — lines (Draft only), Update to R#, New revision, PDF, comments, watchers, attachments
│   ├── PricingRolesView.tsx      Sales Pricing → Roles — requester / manager / admin; a pricing admin OR an ARC admin manages it
│   ├── GrayMarketRequestsView.tsx      Gray Market Requests list (Supply Chain)
│   ├── MrbView.tsx               MRB register — Needs disposition / Decided / Archive / All
│   ├── MrbDetailView.tsx         One MRB entry — Part / Nonconformance / Cost cards, attachments, comments
│   ├── WhereAmIView.tsx          Where am I? — the shared MonthCalendar (rows grow, +N more, day panel via ?day=) on desktop, agenda on a phone
│   ├── AgendaView.tsx            /agenda — your tasks + EIRs overdue or coming due; window + Watching in the URL and remembered
│   ├── EcnsView.tsx              ECNs list (search covers the descriptions)
│   ├── FaitsView.tsx             FAITs list (Supply Chain)
│   ├── FaitDetailView.tsx        One FAIT — five workflow cards, sign-offs, comments
│   ├── EcnDetailView.tsx         One ECN — workflow cards, attachments, comments
│   ├── EcnDistributionGroupsView.tsx  ECN distribution groups (/engineering/ecns/distribution) — readable by all, ARC admins pick people
│   ├── GrayMarketRequestDetailView.tsx Gray Market request — workflow cards, comments, attachments
│   ├── FeatureRequestsView.tsx   ARC Feature Requests list — status pills, Department filter, search, open-first
│   ├── FeatureRequestDetailView.tsx  One feature request — sidebar (Status/Priority/Department/Target Version), comments, watchers
│   ├── VisitReportsCalendarView.tsx  Visit Reports month calendar (desktop only)
│   ├── VisitReportDetailView.tsx Visit report detail + attachments
│   ├── TestSheetsView.tsx        Test sheets list
│   ├── TestSheetDetailView.tsx   Test sheet detail
│   ├── AdminProjectsView.tsx     Admin → Project References
│   ├── AdminOperationsProjectsView.tsx  Admin → Operations Projects
│   ├── AdminPanelProjectsView.tsx  Admin → Panel Projects
│   ├── AdminPanelRolesView.tsx   Admin → Panel User Roles
│   ├── AdminHomeView.tsx         Admin (/admin) — a button per admin screen, grouped by department, with search; ADMIN_GROUPS is the list (a test checks every route exists)
│   ├── AdminAdminsView.tsx       Admin → Admins
│   ├── AdminEirRolesView.tsx     Admin → EIR Roles
│   ├── AdminPartsRolesView.tsx   Admin → Parts Roles (editor / HCO editor / reviewing engineer / SAP admin)
│   ├── AdminMaintenanceRolesView.tsx  Admin → Maintenance Roles (tech / admin, CMMS)
│   ├── AdminQuickLinksView.tsx   Admin → Quick Links (Dashboard button links, per-department reorder)
│   ├── AdminNotificationRecipientsView.tsx  Admin → Notification recipients
│   ├── AboutView.tsx             In-app architecture + ER diagram DATA (tables, groups, connections)
│   ├── ManualView.tsx            In-app user manual
│   ├── DevQzPrintTestView.tsx    Dev-only QZ Tray connection/print test harness — never renders in production
│   ├── DevEmailGroupingTestView.tsx  Dev-only: sends test emails to yourself to check Outlook conversation grouping — never renders in production
│   └── DevFabricTestView.tsx     Dev-only Fabric GraphQL harness (CORS probe, token claims, run a query) — never renders in production
│
└── styles/
    └── globals.css               Tailwind + CSS variable theme tokens + @page (letter)
```

### EIR list views (workflow tabs)

Both EIR views have a **View** tab bar (`EirViewTabs`) at the top, driven by a
`view` URL param. The bucket predicate is `matchesEirView(eir, view)` in
`src/lib/eirFilters.ts` (unit-tested):

- **All** — no extra filter.
- **New** — no project reference AND no engineer assigned (fresh, needs triage).
- **Needs Assigned** — has a project reference but still no engineer assigned.
- **At Risk Parts** — `riskPart === "Active"` (mirrors the SharePoint "At Risk View"); grouped by RiskPart Level (Unassigned, then Level 1/2/3), each group collapsible.
- **LTB** — `ltbDate != null` (any EIR with a last-time-buy date set); sorted soonest-first. The LTB date also shows as a chip on EIR cards (`EirRow`).

Views compose with the status pills and the filter bar; all three axes live in
the URL so a view is shareable. To add another view: extend the `EirView` union
+ `matchesEirView` predicate in `lib/eirFilters.ts`, add an entry to the `tabs`
array in `EirViewTabs.tsx`, and document it here and in the EIRs section of
`ManualView.tsx`.

**At Risk Parts IGNORES the status pill** (Ray, 2026-08-25). It is a REGISTER of
every part flagged `riskPart === "Active"`, whatever its EIR's status, mirroring
SharePoint's At Risk View — so narrowing it by status hid closed EIRs on at-risk
parts, which is exactly what that screen exists to list. Every other tab is a
work queue, where the pill is right.

The rule is `eirViewIgnoresStatus(view)` + `effectiveEirStatusFilter(view,
statusFilter)` in `lib/eirFilters.ts`, deliberately NOT a `view === "at-risk"`
ternary in the view: `EirsView` has no test file, so a ternary would ship
uncovered, and the PILL RENDERING has to agree with the row filtering or the
pills lie about what is on screen.

Three details that go with it:

- **The pills stay visible but inert** on that view, with a `title` explaining
  why. They're still a useful breakdown of what's on screen, and a highlighted
  "Closed" pill above Under Review rows would be worse than no pill at all.
- **`aria-disabled`, NOT `disabled`.** Chrome and Edge suppress the native
  tooltip on a disabled form control, so the one explanation of why the pills
  don't respond would never appear — and `disabled` drops them out of the tab
  order, hiding the counts from a keyboard or screen reader.
- **`?status=` IS cleared** when entering the view (`setView` deletes the key).
  Leaving it parked was the first attempt, on the theory that the selection
  stayed visible in the pills. It doesn't: those pills deliberately render as
  inactive there, so the filter was invisible and then silently re-narrowed the
  list the moment another tab was picked. Clearing it is the only version with
  no hidden state — caught in review, 2026-08-25.
- **The counts are computed pre-pill** (`countByStatus` / `openCount` read
  `filteredByView`), so on this view they already read as "every active at-risk
  part, broken down by status". Don't "tidy" them onto the filtered set.

The board never applied the status pill at all — its columns ARE the statuses —
so it needed no change.

### EIRs: one filtered set, two views (list + board)

`EirsView` (`/eirs`) and `EirKanbanView` (`/eirs/kanban`) are two views of ONE
filtered set, exactly like List/Kanban for tasks. Everything they share lives
outside both of them, because two copies of a filter is how a fix reaches only
one view (see the @-mention pickers below):

- **`lib/eirFilters.ts`** — pure predicates: `applyEirFilters` (bar),
  `matchesEirView` (tab), `applyEirStatusFilter` (pill), `sortEirsForView`,
  `countEirsByStatus`, `collectEirPeople`. No React, no URL.
- **`hooks/useEirFilters.ts`** — the URL state (`q`, `project`, `reporter`,
  `engineer`, `view`, `status`) plus `eirFilterSearch()` for the switcher.
- **`EirFilterBar` / `EirViewTabs`** — the shared chrome above each view.

Two things that are deliberate:

- **`eirFilterSearch` carries everything EXCEPT `status`.** The task helper
  (`filterSearch`) only knows the task keys and would silently drop
  reporter/engineer/view — don't point the EIR switcher at it. `status` stays
  behind because on the board the columns ARE the statuses, so carrying
  `status=Closed` across leaves four empty columns, which reads as broken.
- **A drop writes Status through `useUpdateEirFields`** — no dedicated API
  function, since that mutation is already optimistic with rollback, toast,
  Undo and the watcher/engineer/reporter status-change email. Status belongs
  to the EIR workflow editors (see "Only four people may change an EIR's
  Status or engineer"), so anybody else's drop is refused by
  `planEirStatusDrop` with a toast, and the card stays put.

## Data model

The source of truth for field names and shapes is `src/types/task.ts`. The
SharePoint internal column names (which is what Graph returns under
`item.fields`) are:

| Domain field | SharePoint internal name | Notes |
|---|---|---|
| `id` | (from `item.id`, not fields) | Numeric string in Graph, parsed to int |
| `title` | `Title` | |
| `numberedTitle` | `NumberedTitle` | Writable text column, but the app owns it: format `T{n}-{projectRef}-{title}` where n = count of tasks already under the chosen project + 1. Form computes it; `createTask` writes it. A project move RENUMBERS it and a title edit keeps the prefix — see "Changing a task's project renumbers it". |
| `description` | `Description` | HTML or plain text |
| `status` | `Status` | One of `STATUSES` |
| `priority` | `Priority` | One of `PRIORITIES`, nullable |
| `category` | `Category` | One of `CATEGORIES`, nullable |
| `labels` | `Labels` | **Single-value `choice`, NOT multi** — the wire value is a bare string (`"documentation"`). Verified against the live list 2026-08-14. Writing an array 400s; `";#"`-joining 400s too (not an allowed choice). The domain keeps `Label[]` for rendering but holds at most one. Read/write ONLY through `fromLabelsField`/`toLabelsField` in `src/lib/labels.ts`. |
| `dueDate` | `DueDate` | ISO 8601 string |
| `assigned` | `Assigned` | Person-or-group (single or multi), shape varies |
| `watchers` | `Watchers` | Multi-person |
| `parentProject` | `Parent_x0020_Project_x0020_ReferLookupId` | Lookup, see below |
| `comments` | `Communication` | Pipe-delimited records, parsed in `communicationParser.ts` |
| `hasAttachments` | `Attachments` | Boolean |

### Allowed values (from PowerShell discovery)

- **Status:** `BACKLOG`, `SELECTED FOR DEVELOPMENT`, `In Progress`, `On Hold`, `Blocked`, `Complete`
- **Priority:** `Low`, `Medium`, `High`
- **Category:** Software, Hardware, UI, Drawing, Documentation, Field Trial, Build Request, Product Certification, Label Change, PCB
- **Labels:** bug, documentation, duplicate, enhancement, good first issue, help wanted, invalid, question, wontfix

These are mirrored as TypeScript const arrays in `src/types/task.ts`. Update
both places if the SharePoint choices change.

## The Communication field

A single string field on each task containing the entire comment thread.
Format (one record per comment, concatenated with no extra delimiter):

```
MM/DD/YYYY HH:MM:SS AM/PM|||Author Name|||author.email@domain|||<html>
```

- `parseCommunication()` splits it into `Comment[]` (newest first).
- `appendComment()` adds a new record to the end and returns the new full string.

When the user posts a comment, we fetch the current Communication value,
append, and PATCH it back as a single field update.

## Person fields

Person-or-group fields (`Assigned`, `Watchers`) come back in different shapes
depending on whether the column is single- or multi-person:

```ts
// Single
{ LookupId: 46, LookupValue: "Sarah Shaffer", Email: "..." }

// Multi
[ { LookupId: 46, ... }, { LookupId: 87, ... } ]
```

`parsePersonField()` in `taskMapper.ts` normalises to `Person[]` either way.

For writing: SharePoint person fields go in via `LookupId` only.

- **Single-person:** `{ "TesterLookupId": 46 }` — just the integer.
- **Multi-person:** `{ "AssignedLookupId@odata.type": "Collection(Edm.Int32)", "AssignedLookupId": [46, 87] }` — the **two-key** shape Graph v1.0 demands. The plain array (without the `@odata.type` annotation) and the older `{ results: [...] }` envelope both return a useless 400 invalidRequest.

**Always go through the helper.** `src/lib/graphFields.ts` exports `multiPersonField(fieldName, people)` and `multiLookupField(fieldName, ids)` — they emit the correct two-key shape every time. Don't hand-build the payload elsewhere; you will forget the annotation and lose hours debugging the same 400.

This is not hypothetical. `setRelatedProjects` hand-built `{ ProjectReference: [ids] }` — bare array, un-suffixed name — so **a task's related projects never saved in real mode**, from whenever it was written until 2026-08-20, when two people hit it within an hour. It survived because the MOCK branch read that same hand-built shape, so every test and every demo passed. `tasks.relatedProjects.test.ts` now asserts the request shape with `USE_MOCK` forced off, which is the only way this class of bug is visible from a test.

## Hyperlink columns: never in the create POST, only a follow-up PATCH

> **SUPERSEDED for `EIRReference`, 2026-10-27: Graph cannot write a Hyperlink
> column AT ALL — not at create, not in a later PATCH.** `{ Url, Description }`
> and the `"url, description"` string both 400 `invalidRequest` on an existing
> task, and none of the 3,147 tasks held an ARC-written link: every promotion's
> follow-up write below had failed and warned. `createTask` no longer sends it
> in real mode, and the task finds its EIR from the EIR's Task Reference
> (`linkedEirForTask`; see "A promoted EIR and its task share ONE
> conversation"). SharePoint REST `ValidateUpdateListItem` CAN write it — the
> Azure CLI's token is refused by SharePoint, so that needs an app registration
> PnP can use. The history below is kept for the Communication half, which
> still applies.

`EIRReference` on the Task list (a Hyperlink column, written as
`{ Url, Description }`) is written correctly but at the WRONG TIME if it
travels in the same POST that creates the item — Graph does not support
setting a Hyperlink/Picture column's value at item-creation, and answers with
a bare `400 invalidRequest` naming no field. Confirmed live 2026-08-26,
promoting EIR_2026-0245 to a task: the whole create failed, so the task was
never created at all — not a partial write, the entire request rejected.

`createTask()` in `src/api/tasks.ts` now POSTs the item without `EIRReference`
(and without `Communication`, which happened to travel in the same failing
request and is moved out for the same reason rather than re-guessed at
separately), then issues a follow-up `PATCH` for both. This is the same
"another list's write is unsupported at create time" family as the Person
fields' `LookupId` shape above — this repo had never actually promoted an EIR
in real mode before, only against the mock store, which is why it went
undiscovered since the feature shipped in v0.36.0 (Jul 2026).

**The follow-up is best-effort, and it says so.** `createTask` throws a
`TaskFollowUpWriteError` (carrying the already-created `task`) rather than
silently swallowing the PATCH failure — the task is real at that point, so a
caller like `usePromoteEirToTask` catches it, still completes the promotion
(EIR stamp, notification, cache seed, navigation), and surfaces a toast naming
what didn't save (the EIR link and/or the carried-over discussion) instead of
the old console.error-only behaviour nobody watching the app would ever see.
Pinned by `tasks.eirReferenceWrite.test.ts` (the two-call shape, real mode)
and `useEirs.promote.test.tsx` (the warning path).

**The two follow-up fields are SEPARATE PATCHes, and the discussion goes
FIRST.** They travelled in ONE PATCH until 2026-09-24, so a refused
`EIRReference` discarded the carried-over EIR comments as collateral — the
task landed with an empty thread, and the only signal was a toast the user
navigates straight past, because `PromoteEirModal` navigates to the new task
the instant the mutation resolves (reported by Ray as "the EIR comments did
not transfer").

**`EIRReference` is the fragile half by a wide margin, so it must never share
a write with anything that matters.** It is a Hyperlink column, it already
400s at create time (above), and Graph cannot even report its type —
`"unknown"` in `scripts/project-task-list-schema.json`, the same
unrecoverable-type signature as the Supplier `Logo` column. The comments are
the half nobody can reconstruct from memory, so they are written first and
alone: a failed link now costs only the link.

Three things that go with it:

- **Each failed field is COLLECTED, not thrown on immediately**, so one
  refusal never skips the other write.
- **`TaskFollowUpWriteError` carries the task as it ACTUALLY stands** —
  whichever write last succeeded, else a re-read. Handing back the pre-write
  object on a partial failure would make `usePromoteEirToTask`'s cache seed
  render an EMPTY thread for comments that genuinely are in SharePoint, which
  is the original bug wearing a different hat.
- **The warning names the RECOVERY for whichever half was lost** — "copy the
  discussion across from EIR_2026-0042", not a bare "by hand", since the
  comments are still sitting on the EIR.

**No test asserted the comments ever arrived.** Every case in
`useEirs.promote.test.tsx` checked ids, warning wording and attachment calls,
so a promotion that carried nothing passed a green suite. It now asserts each
EIR comment's body, its "carried over from EIR" tag and its ORIGINAL author —
against a fixture that actually has a discussion, since one with none passes
whether the carry-over works or not.

**Promoting an EIR also copies its attachments onto the new task** —
`copyAttachments()` in `src/api/attachments.ts`, added alongside this fix.
EIR files and task files live in two separate SP REST attachment stores (see
"Attachments" below), so nothing links them automatically; this downloads
each of the EIR's files and re-uploads them to the task. Best-effort per file
— one failed copy doesn't lose the rest, and a total or partial failure warns
rather than silently going missing, the same as the EIRReference/Communication
follow-up.

**And the promoted task must be seeded into the tasks-list cache
immediately, not just invalidated.** `useTask()` derives its data from the
same `["tasks", "list"]` React Query cache `useTasks()` populates, and
`PromoteEirModal` navigates to `/task/:id` the instant the mutation resolves.
An `invalidateQueries` call alone only schedules a background refetch, so that
navigation landed on a still-stale list without the brand-new task —
DetailView flashed "Task not found" until the refetch eventually caught up.
`useCreateTask` already carried the fix for ordinary task creation (see its
onSuccess comment); `usePromoteEirToTask` went through `createTask` directly
rather than that hook and needed the identical `setQueryData` seeding.

**Promoting copies EVERY EIR Project Reference onto the task's Related
Projects** (Ray, 2026-10-08). The parent project is ONE pick (the EIR's first
project by default), and EIR_2026-0270 — projects 321, 343 and 369 — became
task 3344 with only 321: the other two were simply dropped, since nothing
wrote the task's `ProjectReference` (Related Projects) column. Now
`usePromoteEirToTask` calls `setRelatedProjects` with every EIR project after
the create (merged with anything already there, de-duplicated, the parent
included — "whatever project reference appears in the EIR"). It is its own
write and best-effort, like the EIRReference/Communication follow-ups: the task
already exists, so a refusal adds a warning naming the projects to add by
hand. `PromoteEirModal` lists them as "Related projects" so it's visible
before Create. Pinned in `useEirs.promote.test.tsx`, verified by removing the
call.

**Promoting also requires a parent project, same as New Task, for the same
reason `computeNumberedTitle` needs one** (`T{n}-{project code}-{title}`, see
`src/lib/taskNumbering.ts`): with no project, the code falls back to `"0000"`,
which is indistinguishable from a real project that happens to be numbered
0000. `TaskFormModal` already required a project on create; `PromoteEirModal`
didn't, and a promotion without one produced exactly that — reported
2026-08-26 as `EIR_2026-0069` promoting to `T3-0000-…`. Fixed by disabling
**Create task** (and validating in `handleConfirm`, belt-and-suspenders) until
a project is chosen, mirroring `TaskFormModal`'s `required={mode === "create"}`
treatment of the same field exactly.

### An EIR's Task Reference: task numbers repeat across projects

ARC's promotion writes the new task's FULL numbered title into the EIR's
free-text `TaskReference` (`T188-321--CM4 BOM changes …`), and the EIR's
Linked Task card shows the task that resolves to — through
`lib/eirTaskReference.ts`, nowhere else.

**`T{n}` is only unique WITHIN a project.** The number restarts in every
project (see `taskNumbering.ts`), and live there were three T188s (0001, 321
and 328). The card used to keep only the `T188` prefix and show the FIRST
task starting `T188-`, so EIR_2026-0270, promoted correctly into task 3344,
showed task 2142 — and five other promoted EIRs showed the wrong task the
same way (reported 2026-10-08). Brandon then pasted `…/altronic-arc/task/3344`
to fix it by hand, and THAT read as no link at all, because only Power Apps
`ItemID=` links were understood. The rules now:

- **A link** (Power Apps `ItemID=` or an ARC `/task/{id}` URL) names the id.
- **A full numbered title matches EXACTLY**, case- and space-insensitive, and
  never falls back to its `T{n}` prefix.
- **A short `T{n}` or `T{n}-{project}` links only when exactly ONE task
  carries it.** Several is ambiguous: the card links nothing and lists the
  candidates; picking one saves that task's full numbered title.
- Guessing is the bug. Don't reintroduce "first match wins" for tidiness.

No SharePoint data needed changing: every affected EIR already stored the
right full title.

### A promoted EIR and its task share ONE conversation (2026-10-27)

Ray: "if somebody comments on an EIR, it should go to the task and if
somebody comments on the task, it should go to the EIR similar to the build
request." It rides the build-request mirror (see "One conversation across a
task, its build request, and its parts") — `eir` is a fourth origin/target
kind in `lib/commentMirror.ts`, and `useAddEirComment` calls `fanOutComment`
like the task and BR hooks do.

- **The pair is resolved from BOTH sides and must AGREE**
  (`linkedEirForTask` / `linkedTaskForEir` in `lib/eirTaskReference.ts`).
  The task's EIR link names the EIR, and that EIR's Task Reference names this
  task or is blank — and vice versa. Live, two "Test" tasks (1630, 1663) both
  link to EIR_2025-0191; only 1663 is its task, so 1630 mirrors nowhere.
  Copying a comment onto the wrong record is worse than not copying it.
- **Direct links only.** A BR comment reaches the task, never the EIR behind
  it (`mirrorTargetsFor` pins it). Chaining copies comments onto records the
  author never looked at.
- **A task with NO `EIRReference` finds its EIR from the EIR's Task
  Reference** — the task page's "From EIR" button, the completion prompt that
  closes the EIR, and the mirror all use it. Seven promoted tasks had no link
  (ARC's own promotions, whose link write always failed).
- **A task's `EIRReference` has TWO live shapes**, and `eirForTask` reads
  both: ARC's `…/eir/{id}` (label = EIR number) and the old Power App's
  SharePoint form link, `…/Lists/EIREngineering…/DispForm.aspx?ID=768`, as
  url AND label. The task page's "From EIR" button only knew the first, so
  every pre-ARC promotion opened SharePoint in a new tab. Some form links name
  an EIR id that is GONE — the EIRs were re-created (EIR_2024-0396 is item
  1492, not 396) — so the EIR number in the task's old title
  (`T40-0003-EIR_2024-0396 | …`) is the fallback, when exactly one EIR has it.
  **A title alone never pairs**: "ECN for EIR_2025-0286" is related work.

#### The one-time backfill — `scripts/eir-task-backfill.ps1`

Three steps, so nothing is written unseen: `-Export` (read both lists into a
folder OUTSIDE the repo) → `node scripts/plan-eir-task-backfill.mjs <dir>`
(bundles `lib/eirTaskBackfill.ts` with **Rolldown** — Vite 8 dropped esbuild —
and writes `plan.json`, `report.md`, `pairs.csv`, `unlinked.csv`,
`conflicts.csv`, `suggestions.csv`) → `-Check` (re-reads every touched record,
writes nothing) → `-Apply`. Fill `TaskId` on `unlinked.csv` and pass it back
with `--links` to link the ones it couldn't. Rules worth keeping:

- **Pair evidence order**: your `--links` list, the EIR's Task Reference, the
  task's EIR link. Contradictions go to `conflicts.csv`, never linked.
- **Write only what's missing, and only on the EIR.** A working Power Apps
  `ItemID=` Task Reference is left alone; an EIR with none gets the task's
  numbered title — or an ARC task URL if that title is shared. **The task's
  EIR link is never written** (Graph can't write a Hyperlink column; see the
  superseded note under "Hyperlink columns"). The first `-Apply` tried, and
  all 34 were refused while the comments landed.
- **Comments are APPENDED, never rewritten**, each side getting the other
  side's OWN comments under the live mirror's banner, original author and
  time kept. Copies are never copied (mirrors, ARC's promotion note, its
  "carried over from EIR" comments). "Already there" is `commentKey`: same
  author, same words — NOT time, since a copy is stamped when copied. So a
  re-run plans nothing.
- **A comment write is refused if the thread changed since the export**
  (SHA-256 of the exported value vs a fresh read) — re-export and re-plan.
  Every write is read back. No email is sent.

Live, 2026-10-27: 35 EIRs looked promoted; 34 paired (31 already pointed at
each other in old formats). APPLIED that day: 349 comments copied (145 EIR →
task, 204 task → EIR) and EIR_2026-0103's Task Reference filled in; a re-export
re-planned to zero writes. Task 1630 (a second "Test" task claiming
EIR_2025-0191) and the twelve suggestions were left alone on Ray's say-so. EIR_2026-0257's "Task
Reference" is a sentence typed into the wrong field — unlinked. Twelve tasks
name an EIR in their title without a link (ECNs, build requests "for" an EIR)
and are only SUGGESTED.

**`scripts/clean-harness-production-log.mjs` still imports `esbuild`**, which
left with Vite 8, so it no longer runs; swap it to Rolldown the way the
backfill planner does before its next use. `EirDetailView.linkedTask.test.tsx` restores the sample
EIR's reference in an `afterEach` — the mock EIR store is module state with
no reset helper, so a test that saves a reference otherwise leaks it.

## Parent project resolution

The `Parent_x0020_Project_x0020_ReferLookupId` field is a SharePoint lookup
into the "Projects" list, which IS identified:
`6280c711-14f6-4546-b730-8781b9d3c960` (env `VITE_SP_PROJECTS_LIST_ID`, with
that value as the built-in default). Project titles resolve today.

**A project can be DELETED, by an ARC admin, once nothing points at it**
(BusinessIT#41 — removing duplicate project references). `deleteProject` in
`api/tasks.ts` does the DELETE; `useDeleteProject` (`hooks/useDeleteProject.ts`)
is the only caller and asks two things inside its `mutationFn`: the Admins
list (awaited, the harness pattern), and `projectUsage` (`lib/projectUsage.ts`)
over tasks (parent + related), EIRs, ECNs, test sheets, build requests, build
request parts, FAITs and project folders — any use REFUSES, naming the
counts, so the admin re-points those records to the surviving project first.
A dangling lookup would render as a project nobody can identify. Two rules:

- **A list that can't be read refuses the delete.** "Couldn't look" must
  never read as "nothing uses it".
- **SCNs and CPU-95 are not checked**: both store the project TITLE as text
  on another site collection (SCN's Project Reference; CPU-95's Project
  Reference on the PMO list, since 2026-10-21), so nothing dangles.

The lists are re-read at most 30s old; the remaining race (somebody linking a
record in the seconds before the DELETE) is stated, not closed.

Kept because the discovery recipe below is the one to reuse for the NEXT lookup
column on a list nobody has mapped yet:

```powershell
$siteId = "coopermachineryservices.sharepoint.com,ddb5fc80-ea51-4d56-b008-ce6a82af49b0,aa6b9467-3f57-4213-bbd4-60b94403421a"
$listId = "42fb8c19-5f33-4fdd-9ef7-df6f21433588"

$cols = Invoke-MgGraphRequest -Method GET `
  -Uri "https://graph.microsoft.com/v1.0/sites/$siteId/lists/$listId/columns"

$cols.value | Where-Object { $_.ContainsKey('lookup') } | ForEach-Object {
    "=== $($_['displayName']) ==="
    "  Target list ID: $($_['lookup']['listId'])"
    "  Column shown:   $($_['lookup']['columnName'])"
}
```

Paste the target list ID into `.env.local` as `VITE_SP_PROJECTS_LIST_ID`.
Once set, `listProjects()` in `tasks.ts` will resolve project names; without
it, project lookups show as empty strings.

## SharePoint identifiers

Already confirmed (don't change without re-verifying):

- **Tenant ID:** `bde86e02-c641-4952-97f2-99ea6d9b8e29`
- **Site ID:** `coopermachineryservices.sharepoint.com,ddb5fc80-ea51-4d56-b008-ce6a82af49b0,aa6b9467-3f57-4213-bbd4-60b94403421a`
- **Site URL:** <https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering>

### Multi-site registry (`SITES` in `src/api/config.ts`)

ARC is going multi-site — one SharePoint site per team. `Sites.Selected` is
granted **per site collection** (write, by an admin, via
`POST /sites/{siteId}/permissions`); a **subsite shares its parent collection's
grant**. New cross-site `api/<list>.ts` modules reference `SITES.<name>` (env-
overridable via `VITE_SP_*_SITE_ID`, else the documented default) instead of the
single `SP_SITE_ID`.

| `SITES` key | Team / ARC dept | Graph site ID |
|---|---|---|
| `engineering` | Altronic_Engineering | `…,ddb5fc80-ea51-4d56-b008-ce6a82af49b0,aa6b9467-3f57-4213-bbd4-60b94403421a` |
| `panelTeam` | ALTRONICPANELTEAM → Panels | `…,fdf31131-2076-4618-923b-a1856e6b0f2a,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb` |
| `salesTeam` | ALTRONICSALESTEAM → Customer Service / Sales (Visit Reports, Sales Pricing) | `…,dd86bf69-a010-481a-9920-78b079c5ec1e,aa6b9467-3f57-4213-bbd4-60b94403421a` |
| `salesOrderEntry` | ALTRONICSALESTEAM/OrderEntry (**subsite** of salesTeam — same collection, shares its grant) | `…,dd86bf69-a010-481a-9920-78b079c5ec1e,583688a6-3238-4f79-aed5-8e2d8ce38c41` |
| `scn` | ALTRONICSALESTEAM/SCN → Supply Chain (SCNs) (**subsite** of salesTeam — same collection, shares its grant, like salesOrderEntry) | `…,dd86bf69-a010-481a-9920-78b079c5ec1e,ca3d027d-afcb-44e9-9d1b-f5cf4b025e80` |
| `salesDocumentation` | ALTRONICSALESTEAM/AltronicDocumentation → Sales (Sales Documentation, its Documents library's Main Channel folder) (**subsite** of salesTeam — shares its grant) | `…,dd86bf69-a010-481a-9920-78b079c5ec1e,0a686f85-1497-4ed7-8c6c-3114ba3c2a65` |
| `pmo` | Altronic_PMO | `…,915a6183-2b71-4dfd-a8b9-181126dfbe78,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb` |

(`…` = `coopermachineryservices.sharepoint.com`.) All granted **read + write**.
- **Task List ID:** `42fb8c19-5f33-4fdd-9ef7-df6f21433588`
- **Task List name:** Project Task List
- **Projects List ID:** `6280c711-14f6-4546-b730-8781b9d3c960` (env: `VITE_SP_PROJECTS_LIST_ID`)
- **Test Results List ID:** `52173cd3-74ca-4d30-95c4-7a6b2d765edc` (env: `VITE_SP_TEST_RESULTS_LIST_ID`) — drives the Test Sheets view and the "Create Test Sheet" button on tasks. Both Project Reference and Task Reference columns point back to the lists above, so creating from a task is just two `LookupId` writes.
- **EIRs List ID:** `8d00a762-288c-4678-afc4-cba2f24ac965` (env: `VITE_SP_EIRS_LIST_ID`) — Engineering Information Request list. Has its own Status / Resolution / Request Type workflows + a Communication field for comments. Project Reference is a lookup to the same Projects list; Task Reference is free-text. See `src/lib/eirMapper.ts` for the field-name quirks (`MFGP_x002f_N`, `Current_x0020_Price`, truncated `Requested_x0020_Completion_x0020`, the `Priority` choice column vs `Priority0` numeric column). **EIR No** (`EIRNo`)
is generated on create as `EIR_YYYY-####` — the next sequence for the current
year (highest existing + 1) via `src/lib/eirNumber.ts` — and SharePoint's
calculated **EIR Log No.** derives from it, so we only write `EIRNo`.

  **`createEir` numbers it, never the form** (BusinessIT#27, 2026-10-13).
  EIR_2026-0263 and EIR_2026-0271 were each issued twice, both times to an EIR
  whose form had been open 65 and 7 minutes — `nextEirNo` ran over the form's
  cached list, and with `refetchOnWindowFocus: false` nothing refreshes it
  while a form sits open. Now `createEir` reads every EIR No fresh
  (`listEirNumbers`) just before the POST, then re-reads after it: if an
  OLDER item (lower id) holds the same number, the new EIR is PATCHed to the
  next free one (`settleEirNumber`, up to 3 tries). Both racers apply the same
  rule, so exactly one moves. **The column can't be made unique** — SharePoint
  refuses while the two historic duplicates exist, and they are deliberately
  left as they are. A check that fails after the EIR exists throws
  `EirNumberUnconfirmedError` carrying the EIR; `useCreateEir` treats that as
  a create with a warning toast. Pinned in `api/eirs.numbering.test.ts` (real
  mode), verified by disabling the check and by flipping the older-wins rule.
  **Initial vs current stock and cost** (BusinessIT#23, 2026-11-19). The
  original `CurrentStock` / `Current_x0020_Price` columns hold the figures
  from when the EIR was raised and are SHOWN as **Initial Stock / Initial
  Cost** (display names renamed in SharePoint; internal names and the
  `currentStock` / `currentPrice` domain keys unchanged). Two text columns,
  `LatestStock` / `LatestCost` (shown **Current Stock / Current Cost**,
  domain `latestStock` / `latestCost`), are kept up to date, editable on the
  EIR page by the **Supply Chain** role only. `scripts/update-eir-fait-columns.ps1`
  makes both changes. `listEirs` asks for the new columns and, on a 400 only,
  retries without them and remembers (`eirLatestColumnsAvailable`, the MRB
  Watchers arrangement); a write to them is then refused naming the script.
  Pinned in real mode in `api/eirs.latestColumns.test.ts`.
- **EIR Roles List ID:** `e85aeb77-9dbf-4962-ade2-08cb977a5b79` (env: `VITE_SP_EIR_ROLES_LIST_ID`) — admin-managed list on the Engineering site (Title = email, plus `DisplayName`, `Note`, and `Roles` text columns). `Roles` holds a lowercase CSV of role tags (`engineer`, `supply chain`). Gates which EIR fields a user may edit (see "EIR field permissions" below). Managed at `/admin/eir-roles`.

  **The list EXISTS** — confirmed live 2026-08-24. This entry said "not yet created" for months and was wrong; the id above is the one the site returned. There is deliberately **no default in `config.ts`**: adding one turns EIR field gating ON at the next deploy, and every engineer not on the list would lose fields they can edit today. Set the env var only once the list is populated — that decision is Ray's, not a tidy-up.
- **Shared mailbox** (env: `VITE_SHARED_MAILBOX`) — email address that @-mention notifications send FROM. See setup below.
- **App manager email** (env: `VITE_APP_MANAGER_EMAIL`) — recipients of "Report issue" reports sent from the life-buoy button in the header. A recipient LIST in the alert lists' format (`"Ray White <ray.white@…>, tim.webster@…"`, parsed by `parseRecipientList`), audited on Admin → Notification recipients. Falls back to `ray.white@altronic-llc.com` if unset, so the button works on day one. Sent FROM the same shared mailbox, with the reporter CC'd; an empty list refuses to send. See `src/api/errorReport.ts`.

  **Every env default in `config.ts` uses `||`, never `??`.** `deploy.yml` passes each `VITE_*` var it names whether or not the repo variable exists, so an unset one arrives as `""` — and `??` keeps it. From v0.112.6 (2026-08-24, which added this var to `deploy.yml`) until v0.201.1, Report issue mailed a blank address (Graph: "Recipient 'App Manager' is not resolved"), and `VITE_HIDDEN_PEOPLE`, `VITE_SP_SCN_SITE_URL` and `VITE_SP_SALES_DOCUMENTATION_SITE_URL` lost their defaults the same way. Pinned by `api/config.envFallback.test.ts`.

### Drawing File Logs (Engineering)

Four registers behind one tabbed screen at `/drawing-logs`, all on
`SITES.engineering`. IDs discovered live 2026-07-29.

| Log | env / id | Shape |
|---|---|---|
| CAD Drawings | `d1f818e9-a547-4277-a233-a9a790b79762` (1,000+ rows) | drawing + change log |
| CCC Drawings | `0ac690f8-1374-4df1-8057-35eb4220e54b` (105 rows) | drawing + change log |
| CEC Drawings | `5d2d478a-ae19-47a9-8836-453001b756dc` (263 rows) | drawing + change log |
| Engineering Sketches | `dc9c015c-5284-43b4-ab90-40d73d515896` (1,000+ rows) | sketch, **no change log** |

**The four registers share almost NO columns.** This looked like one shape with
variations and isn't:

| | CCC / CEC | CAD | Sketches |
|---|---|---|---|
| identifier | `Title` | `Title` **plus** separate `CADNumber` | `Title` |
| description | `DESCR` | `DrawingTitle` | — |
| part | `PARTNO` | — | — |
| size | `DWG_SIZE` | `SIZE` | `DWG_SIZE` |
| revision | `REV_NO` | `NewRevision` | — |
| dates | `DATE_ST`, `DATE_REV` | `DateCompleted`, `DrawingDATE`, `LogBookDate` | `DATE_ST`, `DATE_REV` |
| own fields | — | `NewDrawing`, `Software` | `SK_Num`, `V_CODE`, `VENTURA` |
| legacy id | `CCC_ID` / `CEC_ID` | `PrimKey` | `SK_ID` |
| change log | 16 slots | 16 slots | **none** |

So **the columns are DATA, not code**: each register declares its fields once in
`src/lib/drawingLogFields.ts`, and the mapper, write payload, `$select`, table,
detail panel and edit form are all driven from that. `DrawingLogEntry.values` is a
keyed map rather than fixed properties for the same reason. A fifth register
should be a descriptor and nothing else.

That structure exists because the first version mapped CAD with CCC's names and
every CAD field rendered blank — the failure mode of guessing that two
similar-looking lists match.

Note `CADNumber` is NOT a duplicate of `Title`: e.g. Title `"501 505"` vs
CADNumber `"501505"`. Both are shown.

**Sorting, and the Sketch No. auto-number** (Tim, 2026-11-04). Every
register's table sorts through the shared `useSortableTable`, with columns
built from the descriptors (`drawingLogSortColumns` in `DrawingLogsView`):
numbers and dates sort as values, and the value filter is offered only on
short text columns that aren't the row's identifier — a menu of 2,000 sketch
numbers or titles helps nobody. The table is a child keyed by register, so a
tab switch resets sort, filters and the row cap. Two descriptor flags:

- **`defaultSort`** — the column a register opens on. Only Sketches sets it
  (Sketch No., descending). Without it `initialKey` is `""`, an unknown key,
  so the rows keep the API's most-recent-date order until a header is clicked.
- **`autoNumberKey`** — the Add form fills that number field with
  `nextDrawingNumber` (highest + 1, never count + 1), once the register has
  loaded and only until the person types in it. It stays editable, and a
  number already in use is WARNED about (`entriesWithNumber`), never refused —
  the register has never been unique. Computed from the cached list, so two
  people adding at once can pick the same number (rule 7's accepted risk).

**`By`, `EnteredBy` and `Software` are CAD-ONLY text columns that behave like
choice fields.** Declared `suggest: true`, which makes the form offer the values
already stored in that register (`suggestionsFor()` → `distinctValues()`, ordered
by frequency) while still accepting a new one — so a value entered today becomes a
suggestion tomorrow, with no list to maintain and no SharePoint Choice column to
keep in step. `SuggestInput` is the control. These three exist on CAD only;
declaring them elsewhere would put them in another register's `$select` and 400
the tab.

**`NewDrawing` is `readOnly`** — dropped from the new-drawing and edit forms
(Ray, 2026-07-30) while still showing on the detail panel, since existing rows
carry values.

**The CAD clean-up — BusinessIT#32 (Ray/John, 2026-10-07).** John, who keeps the
CAD register, asked for four things, all done in the DESCRIPTORS so no screen
special-cases CAD:

- **Labels, not columns.** `DateCompleted` reads **"Drawing Completed"** and
  `DrawingDATE` reads **"Sheet Date"**, on screen and on the work sheet (which
  reads its labels from the descriptors via `cadLabel`, so the two can't drift).
  The SharePoint columns are NOT renamed.
- **Sheet Date defaults to today on the ADD form only** — a `defaultToday: true`
  descriptor flag, applied by `emptyDraft` (`components/DrawingLogFields.tsx`).
  An edit starts from `draftFromEntry`, so a stored date is never replaced by
  today's. Still editable. The create form doesn't use `useFormDraft`, so there
  is no restored-draft case to arbitrate.
- **`LogBookDate` is `readOnly`**, the `NewDrawing` treatment: out of the add/edit
  forms and the write payload (`writableFields`), still selected, mapped and
  shown on the detail panel, so historical values stay visible.
- **Every date in the register reaches back to 1950** —
  `DRAWING_LOG_EARLIEST_YEAR`, passed as `earliestYear` to every `DateField` in
  the drawing register (the add/edit form fields and both change-log pickers in
  `DrawingLogDetailModal`). The default 30-year window is why the change-log
  year list "started at '96", and this register documents drawings far older
  than that. It is PER-REGISTER, not a new global default: everywhere else in
  ARC a date is recent, and a 75-year dropdown there is a scroll rather than a
  choice — the very thing the dropdown was added to end.

The add/edit form's date fields were a bare `<input type="date">` until this
change — the pattern "Dates: always DateField" bans. They are `DateField`s now,
wrapped in a `<div>` rather than a `<label>` (a label around a calendar panel
full of buttons would re-click the trigger).

**Change-log entries are editable in place** (`updateDrawingChange` →
`buildChangeUpdateFields`). Unlike appending, that writes ONLY the slot's three
columns — correcting a 1994 typo must not make 1994 the drawing's latest
revision. Clearing all three empties the slot and frees it for reuse, which is
the only way to undo a mistaken change on a fixed sixteen-slot log.

**The Drawing Work Sheet is a physical form, reproduced** —
`views/PrintDrawingSheetView.tsx` at `/drawing-logs/:kind/:id/print`, from Ray's
marked-up FORM #E006 REV. 7 (2026-07-30). Two rules come from that markup and
should survive future edits:

- **It prints what the register is used for.** The form Hoerbiger generates omits
  the `By` / `EnteredBy` initials and change slots 9–16 — both annotated "in DB
  but doesn't print". So the sheet renders all 16 slots (padded, not filtered:
  it's a fixed grid of ruled lines) and the CAD fields, read-only ones included
  — with two deliberate exceptions from BusinessIT#32 (Ray/John, 2026-10-07):
  - **The Log Book Date is NOT printed.** It is read-only now, and its row is a
    blank spacer (`BlankRow`) of the same height, so nothing below it moves on
    the reproduced form. Don't "tidy" the spacer away.
  - **The history tables have no slot-number column.** It confused people
    because the slot doesn't match the revision. Rows are still padded to all
    16 slots — only the number column went. **Date Changed is a fixed 0.85in**
    and **ECN # takes the remaining width**, the other way round from before,
    since a date is short and ECN numbers run long.
  - **The history spaces the same with 0 revisions or 16** (Ray, 2026-10-07).
    Three things hold it, all in `HistoryColumn` / `HistoryCell`, and all
    pinned in `PrintDrawingSheetView.test.tsx` for 0, 2, 7 and 16 revisions:
    `table-fixed` (columns no longer resize to whatever text a short log
    holds), a fixed row height (`h-[0.24in]`), and an empty cell that holds a
    NON-BREAKING space written as `" "`. Empty cells used to hold a plain
    space, which the browser collapses, so a short log printed as a squashed
    stack of border lines. Long text is clipped (`whitespace-nowrap`), never
    wrapped, since a wrap makes one row taller than the rest. Assert class
    tokens with `.split(" ")`, not a regex: a `\b` typed through a script came
    out as a literal backspace byte, which made a `not.toMatch` assertion
    impossible to fail.
- **Half of it is deliberately blank.** Prototype / Preliminary / Production, the
  checked-approved / entered-in-system / to-mylar dates, and the whole Print
  Distribution block have no SharePoint columns behind them and are filled in by
  hand. Printing them as empty ruled lines IS the feature — don't "clean up" the
  unbound fields.

`@page` in `globals.css` states `size: letter portrait` rather than relying on
the browser default, because a machine defaulted to A4 rescales the form.
**CAD only**: the labels are CAD's and the other registers have no
`By`/`EnteredBy`/`Software`, so pointing it at one would print blank rows.

A log with no configured id doesn't appear as a tab at all
(`availableDrawingLogs()`). All four are configured now, but that tolerance is
what let the screen ship useful while CAD's id was still unknown.

**Discovery gotcha worth remembering:** `/sites/{id}/lists` is PAGED. The
Engineering site has more lists than one `$top=200` page, and an unpaged call
silently returned a subset — which made CAD look missing when it was there all
along. `discover-list.ps1` now follows `@odata.nextLink`, and matches a list by
display name, URL name, OR the webUrl's trailing segment (SharePoint fixes a
list's URL at creation and keeps it through later renames, so the three drift
apart).

**The change log is 16 FIXED SLOTS across 48 columns**: `CH_DAT01…16`,
`CH_ECN01…16`, `CH_REV01…16`. That spreadsheet habit is contained entirely in
`src/lib/drawingLogMapper.ts` — everything above sees a `changes` array. Three
things it handles that will bite anyone who bypasses it:

- **Slots are sparse.** Real rows have gaps (01 and 03 used, 02 empty), so
  `nextFreeChangeSlot()` fills the FIRST gap rather than `highest + 1` — on a
  list with only sixteen slots, skipping one wastes it.
- **A slot counts as used if ANY of its three columns has a value.** A change
  with an ECN but no date is still a change.
- **There is no seventeenth slot.** `appendDrawingChange` re-reads the row before
  writing (so two people recording minutes apart don't target the same slot) and
  THROWS when full rather than overwriting the oldest entry. The UI disables the
  button and explains.

Recording a change also advances the row's own `REV_NO` / `DATE_REV`, because
otherwise the table disagrees with the change log beneath it.

**Two shapes, one type.** Sketches has no `PARTNO` / `DESCR` / `REV_NO` / `CH_*`
columns and carries `SK_Num` / `V_CODE` / `VENTURA` instead. `hasChangeLog` and
`hasSketchFields` on the `DRAWING_LOGS` spec drive which columns are selected,
written and displayed — writing a column a list hasn't got is a 400.

**Writes are admin-only**, in the view and in every mutation
(`useDrawingLogs.guard.test.tsx`). Reading and searching are open; search
deliberately covers the change log's ECNs, since "which drawing did ECN-0031
change?" is otherwise unanswerable.

### CSA Listings (Engineering)

`758defd2-693c-4324-9e0b-dd2a12c341fa` (env: `VITE_SP_CSA_LISTINGS_LIST_ID`) on
`SITES.engineering`. Schema discovered live 2026-07-29.

| Domain field | Column | Notes |
|---|---|---|
| `fileNumber` | `Title` | **The list repurposes Title as the CSA File Number** — there is no "title" anywhere in the domain type. |
| `product` | `Product` | text |
| `alsoCover` | `AlsoCover` | multi-line |
| `partNoIncluded` | `PartNoIncluded` | multi-line |
| `history` | `History` | multi-line |
| `dateCertified` | `DateCertified` | date-only; use `src/lib/spDates.ts` (midday-UTC rule) |
| `csaId` | `CSA_ID` | legacy id from the original data — **read-only, never written** |
| `hasAttachments` | `Attachments` | attachments are enabled on the list; kind `csaListing` in `api/attachments.ts` |

**Adding / editing / deleting is admin-only**, enforced in TWO places: the view
hides the controls (`useAdminAccess()`), and each mutation in
`useCsaListings.ts` re-checks `useIsAdmin()` and throws before touching the API —
the same defence-in-depth as `useAdmins` / `useEirRoles`, so a future screen or
bulk action can't write without the check. Pinned by
`useCsaListings.guard.test.tsx`. Reading and searching are open to any signed-in
user, and the real boundary remains SharePoint's per-list permissions. Search deliberately covers the
multi-line fields — a part number people are chasing lives in `PartNoIncluded`,
not in the file number, and the table can only show its first line.

**READING a certificate is open to everyone; only WRITING is admin-gated.**
The register's paperclip column was a static ICON — it told you a certificate
existed and gave you no way to open it — and the files were only reachable
inside the admin-only Edit modal. So for a non-admin the attachment was
visible and unreachable (Ray, 2026-09-16: "clicking attachment in CSA listings
does not work, users need to be able to access them"). The paperclip is a
BUTTON now, opening `CsaAttachmentsModal` for anyone signed in.

`AttachmentsSection` gained a **`readOnly`** prop for this: it shows the files
and keeps downloads working while hiding the Add file button, the delete
button, and the paste/drag targets. **Gating the whole card would have hidden
the file**, which is the opposite of what was asked — looking a certificate up
is what this register is for. Admins get the same modal without `readOnly`, so
the register is now also a place to manage the files rather than only the Edit
form.

`readOnly` is the pattern for any list where reading an attachment is open and
changing it isn't. Don't reach for it where the whole card should be hidden —
an empty read-only card still says "No attachments", which is information.

**There is NO expiry column** on this list, and no expiry feature. A
`certificationExpiry.ts` (buckets, urgency sort, counts, tested) sat unwired here
from 2026-07-29 and was **deleted on 2026-07-30** at Ray's request rather than
kept waiting for a decision — dead code that looks load-bearing is worse than no
code. If expiry comes back, it needs the decision first: a new Expiry Date column
in SharePoint, or a rule deriving it from `DateCertified`. Recover the old
implementation from git history rather than rewriting it (`git log --
src/lib/certificationExpiry.ts`).

### Altronic Parts List (Engineering)

Two lists on `SITES.engineering`, replacing the **Altronic Component List**
Power App, which read **175 legacy per-prefix lists** (the "101" … "915" lists,
"610/615", and the HCO lists "Surface Mount Parts" / "Through Hole Parts" /
"SIL Parts"). Created and loaded 2026-09-28 (Tim).

| List | env / id | Rows |
|---|---|---|
| Altronic Part List | `VITE_SP_ALTRONIC_PART_LIST_ID` — `b054a89a-1428-4a1f-82c5-461c41ae7b0e` | 13,998 |
| Altronic Component List | `VITE_SP_ALTRONIC_COMPONENT_LIST_ID` — `c48dc016-1f49-4595-809c-9239fb2baeb3` | 3,946 |

Both carry documented defaults in `config.ts`, and both are in `deploy.yml`.
They gate nothing, so a default can't lock anybody out.

**The workflow to match is Thomas Terhune's 2023 user guide** for the old app,
and Tim is "not married to the layout". The landing page is the old app's
home screen: the 100–900 Parts Book tiles, a box for a list number, and Global
Search. The list screen keeps the old search panel down the left.

**`Title` is the Altronic Part #, on both lists.** A part number's first three
digits are its **parts list** (the legacy list it came from), and its first
digit is its **Parts Book**. That is a rule about the NUMBER, not a stored
column (`partPrefix` / `partBook` in `lib/altronicPartMapper.ts`).

**Which list a part is on is decided by its prefix**:
- `601/611` are Through Hole, `701/711/712` Surface Mount, and `722/723` Controlled Parts.
  These seven go to the Component List; everything else goes to the Part List.
- `COMPONENT_PREFIX_CATEGORY` is the one copy in the app, and it must agree
  with `$CategoryByPrefix` in the load script. A mismatch looks for a part on
  the wrong list.
- `722044` sat in the old numeric "722" list and was moved to the Component
  List as SIL during the load.
- **722 is "Controlled Parts", stored as "SIL"** (Tim, 2026-11-23): every
  722 part is controlled, only some are SIL. ARC shows Controlled Parts; the
  Category column and its 122 rows still hold "SIL", so `categoryFromColumn`
  reads SIL as Controlled Parts and `categoryColumnValue` writes SIL back
  (`CATEGORY_STORED_AS` in `lib/altronicPartMapper.ts`). Migrating the column
  means deleting that entry AND the load script's `"722" = "SIL"` together.
- **723 is 722's linked list** (Tim, 2026-11-23), added before 722 filled
  (live that day: 122 numbers, highest 722633, 2 deleted; Next free never
  goes back into the 511 unused numbers below 633). From a full 722 New part
  takes the next free 723 number, as 701 → 711; a search on either covers
  both; 723 stores Category "SIL" too, and adding to it needs Parts editor
  (`isControlledPrefix`, not `prefix === "722"`). 723 was empty on both lists.
  **A further list must be added to `COMPONENT_PREFIX_CATEGORY` (and
  `$CategoryByPrefix`) BEFORE its first part** — until then ARC reads it as a
  plain Part List list. 724 and 729 already hold Part List parts.

#### How the lists were built — the scripts, not an export

- `scripts/create-altronic-parts-lists.ps1` creates both lists with
  **readable internal names**. It indexes Title, LegacySource, SignOffStatus
  and Category, and renames Title to "Altronic Part #".
- `scripts/load-altronic-parts-lists.ps1` reads all 175 lists **live from
  Graph**. It only reports unless you pass `-Apply`. It matches rows on
  `LegacySource` (`"<old list>#<old item id>"`), never on part number, and it
  never deletes.
- **The export-built "Master Part List" / "Component List" are abandoned.**
  Their columns were all `field_N`, and the export merge lost Purchased on
  about 13,900 rows and moved about 3,200 dates by a day. Don't build on them.
- **`scripts/data/through-hole-mfg-decisions.csv`** holds Tim's per-row
  decisions for 86 Through Hole rows where two part numbers disagreed. He
  checked each against the SAP export.
  - The decisions are `UseOldMfgName`, `KeepMfgNumber`, `UseValue` (with
    `OverrideMfgNumber` / `OverrideMfgName`), `AlternateSources` (the second
    number goes into Notes), `NeedsReview` and `Unconfirmed`.
  - A decision is refused as **stale** if the legacy row changed after it was
    made.
  - **9 rows still carry NeedsReview/Unconfirmed**, to be settled in ARC.
- **The old Power App is still live**, so new parts keep landing in the old
  lists until cutover. Top them up with `-Apply -OnlyCreate`. Once people edit
  in ARC, **never run a plain `-Apply`**: it would overwrite their edits with
  legacy values.
- **Throttling:** the first load had 14,803 of 17,943 rows throttled in round
  1, because the batch loop kept sending after a 429. It now pauses at the
  throttled batch.

#### What the ARC side does — reading

`api/altronicParts.ts` + `api/altronicComponents.ts` (one delete each, which
BLANKS the row for reuse and never removes it — see "Part numbers are
deleted, then reused" below), `hooks/useAltronicParts.ts`, and three lazy
views:

| Route | View |
|---|---|
| `/engineering/parts` | `PartsBookView` — Parts Book tiles (`?book=N`), jump box, Global Search link |
| `/engineering/parts/list/:prefix` | `PartsListView` — one list; the HCO prefixes read the Component List |
| `/engineering/parts/search` | `PartsListView` — Global Search across both lists |
| `/engineering/parts/:kind/:id` | `PartDetailView` — `kind` is `part` or `component`; anything else is "not found" |

**It is LIVE** (Tim, 2026-10-05): a Dashboard card and a Departments menu
entry like any other Engineering app. It shipped hidden behind a
`PARTS_LIST_LIVE` switch (`VITE_PARTS_LIST_LIVE`) while testers used the URL
and the approvers weren't yet on Parts Roles. That switch, and the
`PARTS_LIST_CHANGES` array that held v0.168.0's notes back until go-live, were
removed in v0.169.10. **A Parts List change now gets an ordinary changelog
entry.** Three older entries (v0.168.1, v0.169.2, v0.169.8) read "More work on
the Parts List" because their real bullets were folded into v0.168.0.

Seven things that are load-bearing:

- **The Part List is fetched WHOLE for the screens that need every row** —
  the Parts Book, Global Search and the New Part form. That's about 15
  `$top=999` pages, with no `$filter` or `$orderby`. Past 5,000 items
  SharePoint refuses a filter or sort on an unindexed column. A plain paged
  read works at any size, and a substring search on a description is
  impossible server-side anyway.
  - The queries hold the data for a long time (`staleTime` 10 min, `gcTime`
    30 min), so stepping from the Parts Book into a list and back doesn't
    re-download 14,000 rows.
  - The Dashboard card deliberately carries **no count**, so the Dashboard
    doesn't download the list to print a number.
- **A part's page and a single list's screen read only what they show**
  (Tim, 2026-10-26). These are the "slices" in `hooks/useAltronicParts.ts`.
  Measured live that day: the whole Part List took 11.2 s and 14.3 MB; one
  part by id took 0.3 s; list 309 took 0.4 s (254 rows, one request).
  - **A part's page** (`useAltronicPart` / `useAltronicComponent`) reads its
    one row (`findAltronicPart`, `readItem`; a 404 is null).
  - **A list screen** (`useAltronicPartsInLists` /
    `useAltronicComponentsInLists`) reads `startswith(fields/Title,'309')`,
    filtered on the INDEXED Title. SharePoint allows that past 5,000 rows and
    needs no Prefer header. A component list reads every list in its
    CATEGORY (one request each, de-duped), so a search from 711 still finds
    a 701 part. Rows are re-checked with `partPrefix`, since startswith reads
    the raw Title.
  - **Neither starts the whole download.** Each observes the whole-list key
    with `enabled: false`: if that list is cached it shows at once, but it is
    never fetched from here.
  - **A cached copy and a fresh read are reconciled by `modifiedAt`** — the
    newer one wins (`newer`). A fresh read saying "gone" wins outright.
  - **The slices live under their OWN key** (`PARTS_SLICE_KEY`), never
    `ALTRONIC_PARTS_KEY`. Next free, the new-list check and the Parts Book
    counts read that key, and a partial list there gives them wrong answers
    (the task-list lesson).
  - **`upsert` lands a written row in every cache that holds it**: the whole
    list, the row's single read, and any list slice. A new part joins only
    the slices whose lists include its prefix. `useDatasheet` uses it too.
  - **An edit diffs against `cachedRow`** (the list's copy or the single
    read, whichever is newer). An edit made before the whole list loaded
    must still email the SAP admins what changed. Diffing against the list
    alone sent nothing.
  - **An empty single list asks one more question.** A list with no parts
    and a list SharePoint security-trimmed both come back empty. So when the
    slice is empty and no whole list is cached, `listHasRows` asks for one
    row of the whole list (`$select=id&$top=1`). Only a whole list with
    nothing in it gets "No parts to show" and the permissions wording.
  - **The Communication 400 fallback covers every read** —
    `withCommunicationFallback` in `api/partsListShared.ts` wraps the whole
    read, the prefix read and `readItem`. A part's page may be the first
    read of a session.
  - Pinned in `api/altronicParts.slices.real.test.ts` (request shapes, real
    mode) and `hooks/useAltronicParts.slices.test.tsx`. Each guard was
    verified by breaking it.
- **New part fills in Next free only once BOTH lists have loaded**
  (`listsLoaded` in `PartFormModal`). The Component List usually arrives
  seconds before the Part List. Working from it alone made a Part List list
  look empty, so 604001 was offered on a full list. Until then the number
  stays blank, a status line says why, and Next free refuses with a reason.
  Pinned in `PartFormModal.listsLoading.test.tsx`.
- **The nine book tiles render BEFORE either list loads.** Only the counts
  and a book's lists wait. A blank page for the few seconds the Part List
  takes reads as broken.
- **The tiles are labelled from EWI-005 Rev 5** (Tim, 2026-10-09) —
  `lib/partNumberScheme.ts`, the one copy of §3.9's "ABC" tables. A book is
  named by its product code (A); a Part List list by its assembly level (B)
  and device type (C), with the EWI's full wording in the tooltip and on the
  list page's subtitle. Three rules:
  - **The HCO lists keep Through Hole / Surface Mount / SIL** —
    `listMeaning` returns null for them.
  - **An unused device type (C = 5, 7, 8) is never shown as "Unused"** on a
    tile; legacy lists like 915 hold real parts, so the tile shows the level
    alone and the tooltip says the type isn't assigned.
  - **The 800 book is "Special Products"** (Tim, 2026-10-09) — Altronic's
    name, since EWI-005 lists 8 as unused. Its tooltips say it isn't the
    EWI's wording (`partsBookTooltip` / `partsBookFullLabel`).
  - **Rev 5 gives B = 0 and B = 3 the same wording.** Transcribed as written;
    don't change one without the document changing.
  The labels say what a number means UNDER THE GUIDELINE; legacy numbers
  predate it, and the manual says so.
- **The search rules are the old app's, kept on purpose** (`lib/partSearch.ts`):
  - Case-insensitive substring match, AND across fields.
  - `&` means several terms in one field, and **the spaces around `&` are part
    of the term**. The guide says outright that "hello & world" does not match
    "helloworld".
  - A query with no `&` is trimmed.
  - **On the value fields (`range: true`) a term starting with a digit
    matches only where a number STARTS** (Tim, 2026-10-05): `1uF` finds 1uF,
    not .1uF / .01uF / 11uF, and `50V` doesn't find 250V. `.1uF` still finds
    `0.1uF` (a lone leading zero). The identifier fields stay plain
    substring, so `1018` still finds 701018 — don't widen the rule to them.
    `fieldQueryMatches`'s `numeric` flag; Search everything is unchanged.
  - **`*` is a wildcard** (Tim, 2026-10-05). A term holding one is a glob
    over the WHOLE value (trimmed, case-insensitive): `15k*` starts with,
    `*50` ends with, `*50*` anywhere, `1*w` both ends. It is ARC's, not the
    old app's.
    - The stars override the number-start rule above, so `*50*` finds 250V.
      Plain `50` still doesn't.
    - Every other character is literal (`escapeRegExp`), so `1.5*` doesn't
      match 105K.
    - In Search everything a wildcard word must match ONE field's value
      (`rowMatchesAllTokens`). Gluing a glob onto the joined row text would
      only ever test the first field.
    - `parsePartsQuery` sends anything with a `*` to Global Search, so the
      jump box never looks up `701*` as a part number.
  - **Spaces around a dash don't count** (Tim, 2026-10-05): most rows read
    "CAPACITOR - CERAMIC", some "CAPACITOR-CERAMIC". `normalizeDashes`
    collapses `\s*-\s*` (en/em dashes too) on BOTH the query and the value,
    in the field boxes, wildcards and Search everything. Unlike `&`, where
    the spaces ARE part of the term. Search everything normalises each value
    BEFORE joining (`searchEverythingText`), or a leading-dash value like
    "-55" would glue onto the field before it.
  - "Search everything" (`q`) is token-based across every search field, on
    top of the per-field boxes.
  - Every search is in the URL (`q`, `f.<field>`).
  - Pinned by tests, one of them verified by trimming the `&` terms and
    watching it fail.
  - **A search on a component list covers its whole CATEGORY** (Tim,
    2026-10-02): from 701, 711 or 712 it searches all three, from 601 or 611
    both; 722 is alone. The old app held each category as ONE list ("Surface
    Mount Parts", "Through Hole Parts"), so that's what a search there found.
    `componentSearchPrefixes` is the rule; `PartsTable`'s `searchRows` is the
    wider pool, used only while ANY box holds something (`widened`) — browsing
    with no search still shows just the list. Counts, the empty states and the
    range panel's "no number here" count all read that pool, and the count
    line says "in lists 701, 711 and 712". Verified by disabling `widened` and
    watching five tests fail.
- **The jump box never dead-ends** (`parsePartsQuery`):
  - one digit opens a book;
  - three digits open a list;
  - a whole part number opens the part on whichever list has it;
  - a part number it can't find becomes a part-number search;
  - anything else becomes a Global Search.
- **Global Search is one table over both lists** (`toGlobalRows`).
  - Manufacturer and Mfg # share a column: they are the same facts under
    different names on the two lists.
  - Item ids repeat across the lists, so rows key on `key` (component ids
    offset by 10,000,000), never `id`.
- **Export components** (BusinessIT#53, Ray, 2026-10-22) — a button on the
  Parts Book that downloads the Component List as a CSV (`lib/componentCsv.ts`),
  built from the list already loaded for the tiles, so it costs no request.
  Live rows only, by part number; the columns ARE `COMPONENT_FIELDS` plus
  number, category, sign-off and dates, so a new field is exported with no
  change. UTF-8 BOM first (or Excel garbles ±, µ, Ω), RFC 4180 quoting, CRLF.
  Open to everyone who can read the list.
- **A detail page is keyed by ITEM ID, not part number.** The legacy data had
  duplicated part numbers, and a page by number can only ever show one of two.
- **A whole list returning ZERO rows says so, and names item-level
  permissions.** It never says "no parts in list 309": thousands of rows
  coming back empty is how SharePoint security-trims. A list screen, which
  reads only its own list, asks `listHasRows` before deciding which it is.
  - The three branches (refused / failed / empty) live in `PartsDataGate`
    (`components/partsAtoms.tsx`), which all three screens share.

**On a phone** (Tim, 2026-09-29):
- **A list is CARDS, not the table** (`PartCards` in `PartsListView`). They
  are rendered INSTEAD of the table via `useIsPhone`, deliberately not the
  MRB/CPU-95 CSS pair: these screens put 150 rows in the DOM and a search
  re-renders them on every keystroke, so doubling it is the freeze "Big lists
  cap what's RENDERED" warns about. A side effect: jsdom's width is desktop,
  so a phone test sets `window.innerWidth` to 375 before rendering.
- **No headers, so sorting is a Sort by picker plus an A–Z button** over the
  same `useSortableTable` state. A column filter set on a wider screen can't
  be seen on a phone, so the cards say one is active and offer Clear.
- **An open Parts Book hides the other eight** (`hidden sm:block` on the
  tiles) with an **All Parts Books** button back.
- **Every list screen's breadcrumb goes back to its BOOK**
  (`/engineering/parts?book=7`), so the next list in the book is one tap away.

**Rating A/B/C mean different things per component type.**
`lib/componentRatings.ts` is the guide's table as data, plus an **IC** row
(Voltage / Current / Pin count) taken from the old app's form. Battery's C
reads "Type (Li3 lithium)", as the old app has it; the guide's PDF text said
"i3". The type is read off the START of the description ("CAPACITOR -
CERAMIC"), the longest match wins, and an `OBSOLETE -` or `SIL CAT n -`
prefix is ignored. An unknown type keeps the generic names rather than
guessing.
- **A Resistor's B and C are the REVERSE of the guide** (BusinessIT#18,
  2026-10-05): B = Power, C = Working voltage. The guide says the opposite,
  but 872 of the 1,016 live resistors hold power in B and voltage in C
  ("681R / 250mW / 200V"), so labelling by the guide put "Working voltage:
  250mW" on most of them. 40 were entered the guide's way round — 37 of them
  recently, following the old labels — and were swapped on 2026-10-05 with
  Brandon's agreement by `scripts/swap-resistor-rating-bc.ps1` (which only
  touches a row still holding its as-found values, and has `-Undo`). **Check the live data before trusting the guide on any other row**:
  the guide describes intent, the data is what's on the page.
- The list table says "Rating A/B/C", because one list mixes types —
  **until every matching row agrees** on what a column means (Tim,
  2026-10-05). Searched down to resistors, the headers read "Resistance (A)",
  "Power (B)", "Working voltage (C)". `sharedRatingLabels` decides it PER
  COLUMN from rows holding a value there (a blank contradicts nothing), and
  any unknown type keeps the column generic. It reads `table.rows` — every
  match after column filters, NOT the 150 rendered — so row 151 can't
  contradict a header. The letter stays in the name so it still lines up
  with the search panel's "Rating A" box and `f.ratingA` in the URL; those
  boxes deliberately keep their generic names.
- The detail page shows "Rating A" beside its meaning.
- **The New Part form uses the meaning AS the label** ("Resistance", not
  "Rating A"), and it changes as the Description is picked, like the old
  app's form (Tim, 2026-09-29). The accessible name follows the visible
  label (`Control`'s `label`), so a screen reader doesn't announce "Rating
  A" under a box that says Resistance. The columns are still RatingA/B/C.
- Capacitor, Transistor and Transformer have no row of their own, so they
  read Rating A/B/C until a Type names one the guide covers (Capacitor →
  Ceramic gives Capacitance / Working voltage / Temp coef). That matches the
  old app until the Type is picked, then says more than it did.

**Sign-off is blank on every LOADED row**, on purpose: those rows predate
approval tracking. Tables show nothing for a blank; the detail page shows
"Not tracked" and says why. A blank is never dragged into the approval chain
(`nextSignOff(null)` is null), so a loaded part has no Approve button.

#### What the ARC side does — writing, and who may

Tim's decisions, 2026-09-28:
- **Everyone signed in can READ both lists; only Engineering can edit.**
- **Who counts as Engineering is an admin-managed list — Parts Roles.** It is
  managed at `/admin/parts-roles`, so people can be added or changed without
  a code change. That includes HCO editing, which the 2023 guide hard-wired
  to three named people.
- **The Reviewing Engineers are Glenn Terry and Brandon Mirto; the Reviewing
  Admin is Sheila Horn.** They hold those tags on the list. The names live
  nowhere in code.
- **Sheila (the SAP admin) can edit every field**, not just SAP # and
  sign-off.
- **An edit does NOT send a part back for approval**, but the SAP admins are
  emailed what changed.

**Parts Roles** — `VITE_SP_PARTS_ROLES_LIST_ID`, default
`f783e1e3-f81f-4b18-99c3-c69ac96228f6`. Nearly the EIR Roles shape: Title =
email, plus **`PersonName`** (displayed "Name"), Roles (a lowercase CSV) and
Note. It was created 2026-09-28 by the same `create-altronic-parts-lists.ps1`,
which also added the `Communication` column to both parts lists.
- **The name column is `PersonName`, not `DisplayName`.** Graph silently
  drops a field called DisplayName; see "A field called `DisplayName` is
  silently dropped". The list still carries an empty DisplayName column from
  its first creation, and nothing reads or writes it.
- **Unlike EIR Roles it HAS a default**, because pointing at the list admits
  only the people on it. Nobody gains an edit they shouldn't have.
- **Graph reported "Append Changes to Existing Text" as ON** for both new
  `Communication` columns. A Graph PATCH to turn it off was accepted and
  changed nothing (the FAIT 89 pattern). Tim turned it off in List settings,
  after which Graph read `false`.
- **VERIFIED BEHAVIOURALLY on 2026-09-28** (Tim). A reused component was
  taken through both approval steps. The history held exactly three records,
  each once: reuse, engineering review, SAP. The append setting is genuinely
  off on the Component List. **Re-do the check if either Communication column
  is ever recreated**: Graph's answer alone proves nothing here.

| Tag | Grants | Implies |
|---|---|---|
| `editor` (shown "Add") | ADD Part List parts on existing lists and HCO components except 722; **no editing** — Suggest a correction instead | — |
| `hco editor` (shown "Parts editor (incl. HCO)") | + EDIT existing parts on both lists; add to 722 | editor |
| `reviewing engineer` | + approve a component's Engineering Review step | hco editor |
| `sap admin` | + approve the Pending SAP step; start a new list; edit every field on both lists | every EDIT right |

**Adding and editing are separate rights** (Tim, with Brandon and Glenn,
2026-09-29). Until then `editor` could also edit Part List parts. Now:
- **`addParts` and `editParts` are separate in `PartsRights`.** `addPartGate`
  asks the first, `editPartGate` the second, and both lists' edits need
  `hco editor` or above.
- **The stored tag is still `hco editor`**, so saved rows keep their rights.
  Only the LABEL changed, because it now edits the Part List too.
- **An editor gets Suggest a correction on the part page**
  (`suggestCorrectionGate`: can add, can't edit THIS part). It emails the
  reviewing engineers AND the SAP admins (`buildCorrectionRequestEmails`).
  - It is awaited and throws when it reaches nobody, like the new-list request.
  - It writes nothing to the part. Whoever acts on it edits the part, and
    the SAP admins hear about that edit as usual.
  - It is hidden from readers and from anyone who can simply edit.
- **The edit refusal points an editor at that button**, not at an admin.
- **The Add role CAN add a missing datasheet** from the part page
  (`addDatasheetGate`: edit the part, OR add to its list — 722 stays with
  parts editors). An upload never replaces a file, so this changes nothing
  anybody relied on, and it's how the Add role retries a failed upload.

**It is HCO, not HOC** (Tim, 2026-09-28). The first build spelled it HOC
throughout, and the tag was stored as `hoc editor`. `parsePartsRoles` still
reads that old spelling as `hco editor` (`LEGACY_TAGS`), so a row saved
before the rename keeps its rights. The next save from the admin screen
writes the new name.

`lib/partsRoles.ts` is the ONE place those rules live. `addPartGate`,
`editPartGate` and `approveGate` are asked by every button AND inside every
`mutationFn` (via `useResolvePartsAccess`, which awaits the list rather than
trusting a render), so a greyed control and the write behind it can't
disagree. **Approval rights don't imply each other**: an SAP admin can't do
the engineering review, because that step isn't hers. Pinned by
`hooks/useAltronicParts.writes.test.tsx`, which drives the hooks with no
screen at all; each gate there was checked by deleting it and watching the
test fail.

**UNSET MEANS READ-ONLY — deliberately the opposite of EIR Roles.** EIR Roles
falls OPEN so nobody loses an edit they already had. Nobody could edit parts
in ARC before this list existed, so falling closed takes nothing away, while
falling open would hand the whole company the write side of a 14,000-part
register. **ARC admins are NOT auto-granted anything** — they manage the
list, and add themselves if they need to edit. Mock mode always counts as
configured, and there the demo user holds every tag.

**The approval chain**, and who is emailed at each step:

| Event | Status becomes | Emailed |
|---|---|---|
| New COMPONENT | Pending Engineering Review | the reviewing engineers — every field under its label, ratings by meaning |
| Engineering review approved | Pending SAP | the SAP admins — the new-PART email, plus the reviewer's comments |
| New PART (Part List) | Pending SAP | the SAP admins — every field, and the three SAP answers |
| SAP step approved | Approved | whoever ADDED the part, told which answer was given |
| Any EDIT | unchanged | the SAP admins, with what changed |
| Correction suggested | unchanged | the reviewing engineers and the SAP admins |

**Both emails to the SAP admin are ONE builder** (Tim, 2026-09-29):
`buildNewPartForSapEmails`.
- After an HCO engineering review, it is called with `requester` (whoever
  ADDED the component, not the reviewer) and `review: { comment }`.
- The subject, Requested by line, every-field Details and the three answers
  therefore match a Part List part exactly. The reviewer's comments go above
  the details, and "None" is shown when there are none.
- The lines come from `partEmailDetails` / `componentEmailDetails` in
  `lib/partsAlerts.ts`.
- **A component's ratings are labelled by what they mean**:
  - "Resistance (Rating A)", with the column kept so it can be found on the
    page;
  - "Rating C (not used)" for a rating the entry rules skip;
  - plain "Rating A" for an unknown type.
- Before this, the reviewer's email sent "1K / 0.25W" under one "Ratings"
  line, with nothing saying which value was which.

**The SAP step has three answers** (Tim, 2026-09-29), the old Power
Automate approval email's three buttons: **Added to SAP**, **Does not need
to be added to SAP**, and **Will be added to SAP but requires more
information** (`SAP_RESPONSES` in `lib/partsRoles.ts`). **Every one
approves the part.** They differ only in what the history records and
what the engineer who added it is told (`buildSapResponseEmails`). The
new-PART email copies that Power Automate email: the subject is
`New Part to Add to SAP | <number> | <description>`, and it lists every
field, blanks included, in the old order (`buildNewPartForSapEmails`).

Four things that go with it:
- **An email button is a LINK, never a one-click approval.** ARC has no
  server to receive a click, and Safe Links and other mail scanners follow
  links on their own. So `?sap=<answer>` OPENS the Approve dialog with that
  answer picked, and the SAP admin confirms. The param is consumed once, so
  a refresh doesn't reopen the dialog. A link to a part that has moved on
  says so; a link opened by somebody who can't approve opens nothing.
  `ChangeEmail.actions` is the general mechanism, rendered by
  `renderEmailShell`.
- **"More information" needs a note.** The engineer can't act on it
  otherwise, so the note is required, in the dialog AND in the mutationFn,
  and it goes in their email.
- **The engineer is `createdBy`** (or the reuse record's author). The actor
  is dropped STRICTLY: the SAP admin adding a part herself isn't told her
  own answer. A loaded part has no ARC author, but it has no SAP step
  either, so it never comes up.
- **The answer is ignored at the engineering step.** Only `Pending SAP`
  records or emails one.

Five things that are load-bearing:

- **Recipients are read from Parts Roles at SEND time** (`resolvePartsPeople`),
  so a change on the admin screen reaches the very next email with no deploy.
- **Two actor rules.** The queue emails (review, add to SAP) use
  `withoutActorUnlessEmpty`, so Sheila adding a part herself still gets her
  "add to SAP" reminder. The EDIT notice drops the actor STRICTLY: an SAP
  admin's own edit tells nobody. Both rules are tested, and the strict one was
  verified by loosening it.
- **An approval is ONE PATCH of `SignOffStatus` + `Communication`**, made
  after ONE fresh read. The read refuses a row that has moved on
  (`StaleApprovalError`), so a step is never approved twice by two people a
  minute apart. The history record is `approvalRecordHtml` — the step plus
  the approver's escaped comment — and the record carries its own author and
  time.
- **A missing `Communication` column must not blank the Parts List.** The
  script that adds it runs separately from any deploy, and selecting a column
  a list hasn't got 400s the WHOLE read. So `api/partsListShared.ts` retries
  once without it on a 400 (never on a throttle) and remembers per list. An
  approval while the column is missing is refused, naming the script. This is
  the MRB Watchers arrangement.
- **A write never invalidates the whole list.** The hooks `upsert` the row
  SharePoint hands back into the cache; invalidating would re-download 14,000
  rows to show one change. The approve hook DOES invalidate on error, because
  a refused approval usually means the row moved on.

**The columns are data** (`lib/partFields.ts`). One table per list drives:
- the New Part form, the Edit cards and the write payload;
- the "what changed" email;
- the required-field rules, from the 2023 guide:
  - **Part List:** everything except Mfg Part #, Manufacturer, Date Drawing
    and Drawing Size. Notes, SAP # and Item Value are optional too: SAP # is
    the SAP admin's to fill in after the part exists, and Item Value is a
    legacy column.
  - **Components:** everything except Notes, and except a rating the entry
    rules mark unused for that type ("none" in the table, e.g. an electrolytic
    capacitor's Rating C).

`FieldEditModal` can't enforce a required field, so the part page refuses the
save with a toast if one is blanked.

**The part NUMBER is not an editable field.** It decides which list a part is
on and is what drawings, BOMs and SAP point at, so a wrong number is raised
again as a new part. **New part** (`PartFormModal`) has three modes:
- **From a list:** the list number is fixed, the next free number is filled in
  (`nextPartNumber`: one past the highest plain six-digit number, `001` for an
  empty list), and a full Part List list says so rather than rolling over.
- **The linked HCO lists DO roll over** (Tim, 2026-10-09):
  - **The chain is 701 → 711 → 712 and 601 → 611; 722 stands alone.**
    `linkedListChain` takes `componentSearchPrefixes` from the opened list
    onward. Only LATER lists count, never earlier ones.
  - **Next free overflows** (`nextLinkedPartNumber`): on a full 701 and 711
    it hands out the next free 712 number. The form then says which lists
    were full (`overflowedPast`, a `role="status"` note).
  - **`partNumberProblem` accepts any list in the chain** — a 712 number on
    the 701 form, but not a 701 on the 711 form.
  - **On the Parts Book**, `suggestedFrom` remembers the list Next free
    worked from, so the note survives the number becoming 712.
  - **When the whole chain is full**, `LinkedListsFullRequest` offers to
    email the SAP admins (`useRequestNextLinkedList` /
    `buildLinkedListsFullEmails`). It is awaited and throws when it reaches
    nobody, like the new-list request.
  - **The email names no list number**, because which one comes next is the
    SAP admin's decision. It does say ARC must add the new number:
    **`COMPONENT_PREFIX_CATEGORY` (and the load script's
    `$CategoryByPrefix`) is the only thing that makes a list a linked
    component list.** Until it's added there, a new 713 is a plain Part List
    list.
- **From the Parts Book:** any number, which is how a new three-digit list
  gets its first part — **by the SAP admin only** (Tim, 2026-09-29; see
  below).
- **The fields follow the number typed.** A 601/611/701/711/712/722 number is
  a component, and its Category is written from the prefix, never typed.

**Only the SAP admin starts a new list** (Tim, 2026-09-29). The 400 book has
only 410 today, so an engineer who types 411001 gets an error. The error
comes with an **Ask the SAP admin for list 411** button, which emails the SAP
admins what was typed (`buildNewListRequestEmails`, linking to that Parts
Book). The SAP admin adds the part and it becomes the list's first.
- **"New" means no number with that prefix exists, deleted ones included**
  (`opensNewList` in `lib/partFields.ts`). A list emptied by deletes still
  exists, and its numbers are reused. The HCO lists always exist, so a
  component never opens one.
- **`addPartGate`'s `opensNewList` flag is asked in the form AND in
  `useCreateAltronicPart`'s mutationFn.** The mutationFn reads the Part List
  through `ensureQueryData`, which is normally already cached. A list opened
  in the last ten minutes can therefore still read as new and refuse, which
  is the safe direction. Verified by removing the flag from the mutationFn
  and watching its test fail.
- **The form doesn't decide until the Part List has loaded.** Otherwise every
  list would look new for the first few seconds.
- **`NewPartButton` still shows on an empty list screen** for an editor.
  Opening it explains the rule and offers the request, rather than hiding
  the button without saying why.
- **The request is AWAITED and throws when it reaches nobody**, unlike the
  other parts emails, which are sent in the background. The button's only job
  is the send, so "Sent to …" must be true. `notifyChangeEmails` gained
  `link`, so an email can point at a page other than an item's.

Uniqueness is checked against the loaded lists and AGAIN by the API against
SharePoint, on the indexed Title (`titleExists`), because the cache can be ten
minutes old and two people can pick the same next number. Date Assigned
defaults to today. The draft survives navigating away (`useFormDraft`, create
only).

**The New part button is HIDDEN from anyone without a role**, unlike most
gated controls in ARC, which grey out. The Parts List is read by the whole
company, and a permanently disabled button on every list for every reader is
noise. The part page's Record card says who can edit, which is where somebody
wanting that answer looks.

**An approver sees what's waiting.** The Parts Book shows "Waiting for you: N…"
for whoever holds an approval right. It links to a plain Global Search on the
new Sign-off field (`?f.signOffStatus=Pending`), which anyone can also type.

**The real boundary is still SharePoint list permissions** — Read for
everyone, Edit for Engineering, set by a site owner on the two lists. ARC's
gating only decides which buttons show.

#### Datasheets — found by FILE, not by the flag

A part's datasheet is a PDF in the Engineering site's Documents
library: `General/Datasheets/<Altronic Part #>.pdf` (Tim, 2026-09-28). The
old app linked to it whenever the component's `HasDataSheet` flag was set.
ARC instead **looks for the file** (`api/datasheets.ts`, one small drive
request when a component's page opens), because the flag is wrong both ways:

| Checked live 2026-09-28 (3,946 components, 1,776 files) | |
|---|---|
| flagged, and the PDF is there | 1,366 |
| flagged, but NO PDF — a link to nothing | 18 |
| NOT flagged, but a PDF IS there — hidden by the flag | 380 |

The page shows **Open datasheet** whenever the file exists, and says so when
the flag and the folder disagree. The flag stays editable in the Manufacturer
card, so a mismatch can be fixed where it's reported.

Four details:
- **The path lookup is case-insensitive** in SharePoint. Four files are
  stored in a different case from their part number.
- **A 404 means "no datasheet"; anything else propagates.** The page then
  says it couldn't check, and names the library for a 403. "We couldn't look"
  must never read as "there is none".
- **The link is the file's `webUrl`, as a plain new-tab link** — SharePoint's
  own PDF viewer. A top-level navigation carries the SharePoint sign-in; a
  fetch from this origin would need a token and hit CORS (the Supplier Logo
  lesson).
- **Part List parts get the same lookup** (Tim, 2026-09-28: "we should have
  the option for a datasheet in the Part List parts"), on the Purchasing
  card. That list has no `HasDataSheet` column, so the folder is the whole
  answer there and no mismatch note can appear — `DatasheetField`'s
  `flagged` is `undefined` for a part, and only `false` (not "absent")
  triggers the "flag says No" note. Same folder, same `<part #>.pdf` name.

**Uploading** (Tim, 2026-09-28) — a PDF on the New Part form (**OPTIONAL on
every part** — Tim removed the requirement entirely on 2026-10-22. It was
required from 2026-10-09 except on a drawing number; `isDrawingNumber` in
`lib/partNumberScheme.ts` was that exception and now has no caller), and
an **Upload datasheet** button on a part's page when it has none (the way
back from a failed upload, and the only way the ~14,000 Part List parts get
one — none had a PDF when this shipped). `uploadDatasheet` writes
`<part #>.pdf` into the same folder, so the lookup needs no second record.
Seven things that are load-bearing:

- **An UPLOAD never overwrites.** `conflictBehavior: fail` on both the simple PUT
  and the upload session; a 409 becomes `DatasheetExistsError`, which says
  the existing file was kept. Replacing a datasheet is a deliberate act (the
  next bullet), not a side effect of adding a part. `uploadToDriveTarget` in
  `api/projectFiles.ts` was lifted out of the project-folder upload for this
  — that one still uses `rename` — so the >4 MB session path is shared.
  Pinned in `datasheets.real.test.ts`, verified by switching it to `rename`.
- **Replacing is the SAP admin's alone** (Tim, 2026-11-24) —
  `replaceDatasheetGate`, asked by the **Replace datasheet** button beside
  Open datasheet (hidden from everyone else) AND in `useUploadDatasheet`'s
  mutationFn (`via: "replace"`; verified by swapping the gate). It is
  `replaceDatasheet`, the same PUT with `conflictBehavior: replace`, so the
  file keeps its id and link and the old PDF stays in SharePoint's version
  history (versioning is always on for an SPO document library) — that is the
  undo. Moving the old file aside first was turned down: two writes, and a
  failed upload between them leaves the part with no datasheet. The PDF is
  read when it's picked (the confirm can sit open), then a confirm names the
  file. No email. A component's Has Data Sheet is set Yes after, as on upload.
- **PDF only, checked BEFORE the part is created** (`datasheetFileProblem`).
  The lookup only asks for `.pdf`, so anything else would upload and never be
  found; checking first means a wrong pick leaves no part behind with no file.
  Verified by deleting the pre-create check and watching the form test fail.
- **The part is created FIRST, the file second.** The name needs the final
  number, and a file uploaded first would be orphaned if the create were
  refused (a number taken minutes ago). So an upload that fails after the
  create TOASTS and still opens the part — it is real — naming Upload
  datasheet as the retry.
- **`HasDataSheet` is set AFTER the file lands, never in the create.** A Yes
  over a failed upload is the 18-part "link to nothing" problem again. It left
  the New Part form for the same reason (`onCreate: false`). It stays editable
  on the Manufacturer card. The flag write is best-effort — the page finds the
  file either way — and is reported, not thrown.
- **The gate depends on WHERE**: `via: "new"` asks `addPartGate`, `via:
  "edit"` asks `addDatasheetGate` — whoever can edit the part OR add to its
  list, since an upload only ever adds a missing file. Both asked inside the
  `mutationFn` (`useDatasheet.gate.test.tsx`).
- **No email.** The SAP admins hear about edits to the part's fields; a
  datasheet is a file beside it.
- **The file is not in the form draft** — a `File` can't be stored.
- **The PDF is READ when it's picked** (`readDatasheetFile`, 2026-11-23). A
  browser `File` is only a handle on the file on disk: renamed, moved or saved
  again after the pick, reading it fails (`NotReadableError`) before any
  request is sent. The upload runs only after the create, so Femi Olugbon's
  datasheets failed there every time and went up from the part's page a
  minute later. Live data showed it: everyone else's PDF landed one second
  after the part, Femi's 20 and 62 seconds after. The picker now holds an
  in-memory copy, and an unreadable pick is said on the form before any part
  exists. A failed upload is also `console.warn`ed (`[Datasheet] …`) so Report
  issue carries the reason: the toast is gone once read, and a failure that
  never reached Graph leaves no other line. Pinned in
  `PartFormModal.test.tsx`, whose datasheets mock reads the bytes the way the
  real upload does (verified by returning the original file instead).
- **"No datasheet" is not logged as an error.** `findDatasheet` and
  `archiveDatasheet`'s lookups pass `expectedStatuses: [404]` to `graphFetch`,
  which then throws as usual but doesn't `console.error` it. That 404 was the
  only line in the report above, and it pointed at the wrong thing. Use
  `expectedStatuses` for any lookup whose 404 is an answer.

#### Part numbers are deleted, then reused

Tim, 2026-09-28: **the SAP admin can delete a part number, and a deleted
number is handed out again.** Next free offers the **lowest** deleted number
in the list before one past the highest. So a delete never removes the
SharePoint row. `lib/partLifecycle.ts` holds the rules; the writes are
`deleteAltronicPart` / `deleteAltronicComponent` and the reuse branch of each
create.

**The marker is Sign-off = `Deleted`, not the description** (Tim's pick, of
the two). Only ARC's delete sets it, so nobody hides a real part by typing
"deleted" into a description. People already did something like that by
hand: "OPEN REUSE", "reuse", "AVAILABLE - DO NOT USE" on 5 components, and
"503064 through 503095 are available" on 5 Part List rows. Those were
deliberately LEFT ALONE; Sheila can delete them through ARC if they should be
reused. The description is ALSO set to `DELETED`, so the row reads right in
SharePoint's own views.

`Deleted` is a real choice on both lists' SignOffStatus column, which is
`allowTextEntry: false`, so a value it doesn't declare is refused on every
write. `create-altronic-parts-lists.ps1` adds the missing choice to an
existing list and reads it back.

Nine things that are load-bearing:

- **Delete BLANKS every descriptor column** (`blankColumns`): text `""`,
  date/choice `null`, boolean `false`. Nothing of the old part lingers.
- **Delete KEEPS `LegacySource` and Category.** The load script matches on
  LegacySource, and without it a top-up would bring the legacy row straight
  back. Category stays because the number still belongs to the same list.
- **Reuse overwrites THAT SAME ROW; there is never a second row.**
  `numberState` asks SharePoint (the indexed Title filter, `rowsForTitle`)
  who holds the number:
  - a LIVE row means taken;
  - otherwise the lowest-id DELETED row is reused.

  So a part number is on a list once, and a deleted number typed by hand is a
  reuse, not "already taken".
- **Reuse writes EVERY column** (`replacementColumns`), not a diff. A blank
  the delete missed can't survive either; Tim asked for both halves.
- **Reuse clears LegacySource and restarts the history** with a
  `data-part-event="reused"` record. The mapper reads that record as the new
  part's **submitter and date** (`origin` in `altronicPartMapper.ts`),
  because the ROW was created, often years ago, for the part the number used
  to be.
- **The ordinary hooks hand back LIVE parts only** — one `select` on
  `useAltronicParts` / `useAltronicComponents`. That is how every list,
  Global Search, the Parts Book counts and the approval queue leave deleted
  numbers out without each screen remembering to.
  - `useAllAltronicParts` / `useAllAltronicComponents` read the same cache
    with the deleted rows in.
  - Two places use them: the detail page, where an old link to a deleted
    number says "deleted by X on date" rather than showing blanks, and the
    New Part form, for Next free.
- **Deleting moves the datasheet first** (`archiveDatasheet`) into
  `Datasheets/Deleted/<pn> deleted <date>.pdf`. If it stayed, the reused
  number would show the old part's PDF, and an upload for the new part would
  be refused as a duplicate.
  - It happens BEFORE the row is blanked. A datasheet that can't be moved
    stops the delete.
  - It is kept, not deleted: it is a record of the part that was.
- **A part with list-item attachments is refused.** Attachments aren't a
  column that can be blanked, and a reused row would carry them. They're
  removed in SharePoint first.
- **The load script never re-creates a number the target holds, and never
  writes over a deleted row.** Both land in `skipped.csv`. A reused row has no
  LegacySource, so matching on LegacySource alone would have created the old
  legacy part beside the new one.

The delete itself:
- **SAP admin only** (`deletePartGate`). It is asked by the button and inside
  the mutation, and verified by removing the mutation's check.
- **The button is hidden from everybody else.**
- **The dialog needs a reason AND the number typed back**, because reusing a
  number changes what it means to every drawing, BOM and SAP record that
  points at it.
- **No email is sent.** The SAP admin IS the person who'd be told.

**Undoing a delete (or a reuse) is SharePoint's version history, not ARC.**
Restore the row's version from before the delete: List → item → Version
history → Restore, or Graph `POST …/items/{id}/versions/{v}/restoreVersion`.
Every field comes back, LegacySource and the old history included, so the
top-up sees the row as loaded again. It was done for 712469 on 2026-09-28,
after Tim's live test, putting it back to its loaded "OPEN REUSE" state (v1.0)
for Sheila to delete after go-live. Deleting AGAIN is not an undo: it leaves
a blanked Deleted row.

**One race remains, and it's stated rather than hidden.** A reuse re-reads
the row and refuses one that is no longer deleted. But two people reusing the
same number in the same second both pass that read, and the later write wins.
If-Match on the PATCH would close it; it wasn't used because it's unverified
against Graph's listItem fields endpoint.

#### A new component's description is PICKED, not typed

The old Power App never let anyone type a component description (found by
Tim while demoing to Brandon, 2026-09-28). It had a **Description** dropdown
and a **Type** dropdown limited to that description's types, and saved the
two joined. ARC's New part form does the same for components
(`ComponentDescriptionPicker`, rules in `lib/componentDescriptions.ts`).

Tim's decisions, 2026-09-28/29:
- **The options are on a SharePoint list**, Component Description Options
  (`VITE_SP_COMPONENT_DESCRIPTION_OPTIONS_LIST_ID`), so they can be added or
  removed without a code change.
- **The SAP admin and the reviewing engineers manage them**
  (`manageDescriptionOptionsGate`), inside the Parts List at
  `/engineering/parts/descriptions` — not under `/admin`, because they aren't
  necessarily ARC admins. The Parts Book's **Descriptions** button is hidden
  from everybody else, like New part.
- **The 722/723 lists get a CONTROL category first** (called "SIL category"
  until 2026-11-23) — SIL CAT 1 / SIL CAT 2 to begin with, on the same list
  (`Kind = SIL Category`, the stored name) so more can be added. Nearly all
  122 existing 722 parts are written that way. **Other** is built in
  (`CONTROL_CATEGORY_OTHER`, offered only while the list has a control
  category): a controlled part that isn't SIL, saved as
  `CONTROLLED - CAPACITOR - CERAMIC` (`CONTROLLED_PREFIX`; Tim, 2026-11-23).
  `componentRatings.ts` skips that prefix like SIL CAT n. Other can't be
  added to the list as an option.
- **Editing keeps the free text box.** About half of the 3,946 existing
  descriptions aren't a Description/Type pair; an edit must not force them
  into one.
- **No OBSOLETE prefix** in the dropdowns, for now.

| Column | Holds |
|---|---|
| `Title` (shown "Option") | the Description ("Capacitor") or SIL category ("SIL CAT 1") |
| `Kind` | Choice: `Description` / `SIL Category` |
| `Types` | a Description's types, ONE PER LINE; blank for a SIL category |
| `SortOrder` | the order offered, within its kind |

Seven things that are load-bearing:

- **The saved text is UPPER CASE, joined with `" - "`** —
  `SIL CAT 1 - CAPACITOR - CERAMIC`. That's how 1,868 of the 1,908 existing
  rows matching a pair are written, and it's the shape `componentRatings.ts`
  reads the type from. That file now skips a `SIL CAT n` prefix the way it
  skips `OBSOLETE`, or every 722 part would get the generic rating names.
- **A part stores the TEXT, never a pointer to an option.** So the list HAS a
  delete, unlike ARC's other reference lists: removing or renaming an option
  changes no part, it just stops being offered.
- **Types are lines on the description's row, not rows of their own.** A type
  means nothing without its description, and a second list would make every
  rename a two-list write.
- **A trailing dash is dropped from a name** (`cleanOptionName`). Tim wrote
  the SIL options as "SIL CAT 1 -"; the separator is added on save, so that
  typed dash would otherwise save as `SIL CAT 1 - - …`.
- **The SIL pick is required on 722 only while the list offers one** — an
  emptied SIL list must not make every 722 part impossible to add.
- **Unset, empty or unreadable list = the plain text box**, with a note when
  it failed. A form that can't describe a component is worse than one that
  can't enforce the format. The list was created and seeded 2026-09-29
  (`2a5c1ee1-558c-41ad-983a-96c97a29221b`, the default in `config.ts`).
- **The picks travel in the draft under their own keys**
  (`descSilCategory` / `descName` / `descType`), and `reconcilePicks` drops
  any a restored draft holds that the list no longer offers.

**Seeding.** `create-altronic-parts-lists.ps1` creates the list and seeds it
from `src/data/componentDescriptionSeed.json` (the old app's 13 descriptions
and their types, plus the two SIL categories) — **only while it is EMPTY**.
After that the list is the source of truth, and a re-run must never put back
an option somebody removed. The mock store seeds from the same file.

#### Range search — the old app's "R" button

On Rating A/B/C, Tolerance, Temp Min and Temp Max (`range: true` on the
`SearchField`), on the component lists and in Global Search, where the old
app had it. R turns the box into From/To; the URL carries
`from.<field>` / `to.<field>`, and a range in the URL always shows its boxes,
so a shared link can't narrow the list invisibly.

**Values are read as ENGINEERING NOTATION** (`lib/engineeringValue.ts`),
where the old app read `4M1` as 4 (its guide says so). Built against the live
Component List's 3,946 rows, not guessed. Seven things that are load-bearing:

- **The value must START the text** (after an optional `label:` / `label =`
  and a `±`). "SEE 701473" and "X7R" are not numbers; reading them as 701,473
  or 7 would put junk in every range.
- **A prefix letter counts only before a unit, or at the end of the word.**
  `100 ppm` is not pico-pm; `1 POS` is not a prefix. The PREFIX is
  case-sensitive (m milli, M mega); the UNIT isn't (`1 uf`, `3 ma` are real).
- **RKM codes**: `4K7`, `100R0`, `2u2`, `5V1`, and `R04` / `R330` with the R
  first. R/K/M codes carry Ω.
- **A stored range overlaps**: "4.5V TO 5.5V" is found by a 5 V–5 V search.
- **Units must agree only when BOTH sides name one.** A 5V–12V search skips
  "10mA" and "8 PINS"; a unitless "1K" to "10K" still finds "4K7". Counted
  words (PINS, TURNS) are units, singularised, so they don't leak into a
  volts search.
- **A value with no number never matches**, and the panel says how many parts
  on that field can't be found by range — blanks not counted (every Part List
  row in Global Search is blank).
- **The panel says how it read what was typed** ("Reads as 1k to 5k"), and
  names a box it couldn't read rather than silently ignoring it.

How much of the live data it reads (2026-09-28), with what's left almost all
genuinely not numbers (N/A, SEE DATA SHEET, X7R/COG, colours, switch types):
Rating A 94%, Rating B 90%, Rating C 72%, Tolerance 59% (1,293 are "N/A"),
Temp Min / Max 94%. Pinned in `engineeringValue.test.ts` with spellings taken
from that data; the unit rule and the screen wiring were each verified by
breaking them and watching tests fail.

Not built yet:
- **Rejecting** a part at a review step. The old app only had Approve; an
  engineer corrects the part and approves it.

### FAITs (First Article Inspection Tests)

`d655b5d6-ee28-45c4-85ab-128198569508` (env: `VITE_SP_FAIT_LIST_ID`) on
**`SITES.engineering`** — a **Supply Chain** feature whose list lives on the
Engineering site, not PMO. Worth writing down because PMO is where we looked
first and spent a while: 23 lists there, none of them it. Schema captured
2026-08-20 in `scripts/fait-schema.json`.

51 editable columns — **19 booleans**, 18 text, 6 choices, 3 lookups, 3 person,
2 dates — so the columns are DATA (`src/lib/faitFields.ts`), grouped into the
five cards the detail page renders: Part → Request → Inspection → Results →
Sign-off.

Four things about this list:

- **`Title` is empty on every row.** People identify a FAIT by SAP Part Number
  + Description, which is what the list view leads with and what `faitLabel`
  falls back through. The column is still read and written in case someone
  starts using it.
- **The three lookups are unused so far** — Project Reference, EIR Reference
  and Test Document Reference all exist and are blank on the 36 rows that
  predate ARC. The project filter will look empty until people fill them in;
  that's the data, not a bug.
- **`Communication` and `Watchers` were added for ARC** on 2026-08-20 via
  `scripts/add-fait-columns.ps1`. `Project Reference` and attachments already
  existed.
- **Two date-only columns** (`FailedFirstPassDate`, `WaivedDate`) go through
  the usual `parseSpDateOnly` midday pivot.

**Append Changes is the gotcha.** Graph reports
`appendChangesToExistingText: true` on the Communication column however it's
created, and a PATCH setting it false is accepted without error and changes
nothing. If that flag is genuinely on, the comment thread corrupts — ARC
rewrites the whole value each post, and append mode concatenates instead. It
could not be settled from the API, so **verify behaviourally**: post two
comments on a FAIT and confirm the second replaces rather than doubling the
thread. The list settings UI is the authority.

**No delete** — a FAIT records an inspection that happened; a superseded one is
closed. `faits.test.ts` asserts the module exports nothing matching
/delete|remove/.

**Every create emails an INTAKE list** (Ray, 2026-08-26) —
`FAIT_NEW_ALERTS` (env `VITE_FAIT_NEW_ALERTS`), defaulting to Jerrod Waldron,
Alexandra Russell and Katie Fleming. Nothing watches the SharePoint list, so a
raised FAIT used to sit until somebody opened ARC and noticed it — the exact
gap the Gray Market intake alert (below) closed first; this is the same
pattern (`src/lib/faitAlerts.ts` mirrors `grayMarketAlerts.ts`, sharing the
`AlertDetail` type now homed in `changeAlerts.ts`). Only the Part-section
fields worth naming (SAP Part Number, Description, Supplier, Drawing Number)
go in the email, since Inspection/Results/Sign-off aren't filled in yet. Same
three rules as Gray Market's: it's an intake queue, not the Watchers column;
it's not a per-user preference; and the actor is left off their own alert
unless that would leave nobody (`withoutActorUnlessEmpty`).

**Status changes fire the generic field-change alert, same as EIR's.** The
one `if ("Status" in fields)` block in `useUpdateFaitFields`'s `onSuccess`
covers every status write regardless of which card triggered it, and emails
watchers plus the FAIT's own people (initiator, assigned engineer, KAM) —
`fireFieldChangeAlert` already no-ops when `from === to`, so no extra guard is
needed for a same-value resave.

**Closing a FAIT ALSO alerts the intake list, not just watchers/assignees**
(Ray, 2026-08-27: "set alerts for the original group when one is closed as
well as any one assigned"). `fireFaitClosedAlert` emails the SAME
`FAIT_NEW_ALERTS` list the new-FAIT alert uses, the moment Status transitions
TO `"Closed"` — a SEPARATE mechanism from the generic status alert above,
because being on the intake list doesn't make someone a watcher (see the
intake-alert note above): without this, whoever was told to pick a FAIT up
had no way to hear that it was ever finished. Guarded the same way as EIR's
status alerts — `to !== from` is OUR guard (`"Status" in fields` is
PRESENCE, not change), so re-saving an already-Closed FAIT doesn't
re-announce it. `lib/faitAlerts.ts`'s `buildFaitClosedEmails` is pure and
tested the same way as the new-FAIT builder; `useFaits.statusAlerts`-style
guard tests live in `hooks/useFaits.test.tsx`, using the one MOCK_FAITS
fixture that starts already Closed so the guard actually has something to
catch (a fixture starting elsewhere passes whether the guard exists or not —
the same trap EIR's status-alert tests were built to avoid).

**None of the three person columns worked at all until 2026-08-27, and the
reason is the READ, not the write** (Ray: "we cannot figure out how to assign
an engineer... Initiator blank... cannot change status" — reported as four
separate bugs, and they were two).

**Graph hands a SINGLE-VALUE person column back as a bare `<Name>LookupId`,
even when the friendly name is in the `$select`.** The docs imply the
friendly name expands to `{ LookupId, LookupValue, Email }`; on this list it
does not. `FAIT_SELECT` asked for `AssignedEngineer` / `Initiator` / `KAM`
only, and `parseSinglePerson` only understands the expanded object — so all
three read as `null` on every row regardless of what SharePoint held. An
assignment therefore *saved and then vanished*, which is indistinguishable
from one that never saved.

The fix is the two-step the panel team's Engineer Assigned column already
needed (see `listPanelSiteUsers`, and the note on `SP_PANELTEAM_SITE_URL` in
config.ts, which says this outright): select **both** halves of the column,
map a bare id to a nameless `Person` (`personOrLookup` in `faitMapper.ts`),
then fill the names in from the site's User Information List
(`attachFaitPeople` + `listSiteUserDirectory`). One directory read per list
load, in parallel with the items, best-effort.

**An unresolvable id renders as `User #46`, never as "Not set".** A person
column that IS set must not look empty, or the next person to open the FAIT
overwrites somebody's assignment without knowing it was there.

**The second bug: a lookupId that couldn't be resolved was written as
`null`.** `ensurePersonLookupId` (SP REST `ensureuser`) returns nobody when
the classic SharePoint scope isn't granted — which is best-effort in this
tenant — and `ensuredPerson?.lookupId ?? null` turned that into a PATCH that
CLEARED the column it was asked to set. SharePoint accepts it, so there was
no error anywhere.

Two changes, both in `api/faits.ts`:

- **Resolution is Graph-FIRST** — `resolveSiteUserLookupId` in
  `api/siteUsers.ts` checks the User Information List (no extra scope) and
  only falls back to `ensureuser` for somebody genuinely new to the site.
  Prefer these (`resolveSiteUserLookupId` / `resolvePeopleLookupIds` /
  `resolvePersonLookupId`) over the `ensure*` pair in any NEW person write.
- **A write that was asked for and can't be made is REFUSED** —
  `requireResolved`, the same call `setPanelOrderEngineer` already makes.
  Clearing (`person === null`) is still allowed: it's deliberate, and it's how
  a FAIT says it needs no KAM sign-off.

**`getFait` used to swallow EVERY read failure into `null`**, which
`updateFaitFields` then reported as "FAIT n disappeared after update" — so a
throttled or refused read *after a successful PATCH* rolled the change off
the screen with a message naming the wrong cause. Now only a 404 is `null`;
anything else propagates, and a failure re-reading after the PATCH is its own
`FaitReadBackError`, which the hook reports **without rolling back** (the
write landed). `FaitInitiatorNotSetError` is the same idea on create: the FAIT
is real, so the create completes and warns about the one column that didn't.

**Status wasn't broken — it had no control.** The sidebar showed a read-only
chip and the only picker was inside a "Details" `FieldEditModal` behind an
unlabelled pencil, so there was no visible way to move a FAIT along its own
workflow. It's a live `ChoiceSelect` in the sidebar now, with Project beside
it, matching Gray Market and EIR; the Details modal is gone. The sidebar is
grouped **Workflow** (status, sign-off chips, project) / **People**
(initiator, engineer, KAM, watchers) — `SidebarGroup` — because eleven
undivided controls is why the status picker had nowhere obvious to live.

**The two date columns edited as free TEXT** through `FieldEditModal`, hinted
"YYYY-MM-DD", and `columnValue` writes `null` for anything `new Date()`
can't read — so a date typed in another order silently cleared the column.
`FieldEditModal` has a real `date` kind now, backed by the same `DateField`
every other date in ARC uses (see "Dates: always DateField"). Any descriptor
table with a `date` kind should map straight to it rather than degrading to
text.

**`PersonPicker` keeps the assigned person in its own option list** even when
they aren't among the candidates. The candidates are the tenant directory
plus whoever is on a loaded FAIT, and a person column can hold somebody in
neither — a leaver, or an account whose mailbox differs from the address the
directory lists (Steve Pirko). Without the stand-in the picker falls back to
"Not set" and an assignment that IS set reads as empty. Same reasoning as the
Teradyne clock-number stand-in.

**Every one of these was invisible from mock mode**, which is why
`faits.test.ts` passed throughout. `faits.people.test.ts` forces
`USE_MOCK: false` and asserts the request shapes; each of its cases was
verified by reintroducing the bug and watching it fail. A new person column
anywhere gets a real-mode test or it isn't covered.

**Assigned Engineer and KAM were WRITE-ONLY-NEVER — Status quo through
2026-08-26** (Ray, 2026-08-27: "we cannot figure out how to assign an
engineer... how to hide/remove the KAM signoff when it is not required").
Both columns were set to `null` on every create and never touched again —
there was no picker anywhere in the app, sidebar included; the detail page
only ever *displayed* whoever Graph happened to return, which was always
nobody. `updateFaitAssignedEngineer` / `updateFaitKam` (`api/faits.ts`) and
their hooks (`useUpdateFaitAssignedEngineer` / `useUpdateFaitKam`) fix that —
`FaitDetailView`'s sidebar now has a `SingleSelect` for each, saving
immediately on pick, the same shape as Supplier's Assigned Buyer. Picking
someone ALSO adds them as a watcher in the same PATCH (mirroring EIR's
`setEirAssignedEngineers`) — they're actively responsible for a real sign-off,
not just someone told about the FAIT once. Clearing either back to "Not set"
does NOT remove them from Watchers — the house rule everywhere in ARC.

**"Hide the KAM sign-off when not required" is answered by `kamNeeded()`,
not a new SharePoint column.** A KAM sign-off isn't always needed, and until
there was a way to assign a KAM at all, every FAIT's KAM row sat there
permanently blank looking like an unmet requirement. Rather than inventing a
"KAM Required" flag SharePoint doesn't have, `kamNeeded(fait)` in
`FaitDetailView.tsx` treats "no KAM assigned AND no KAM sign-off data already
on the record" as "not needed": the KAM chip in the Sign-offs sidebar row and
the three KAM fields in the Sign-off card (and its Edit modal) all hide in
that case, and picking a KAM person immediately un-hides them. The "AND no
existing data" half is load-bearing, not decorative — checking only whether a
KAM is assigned would have hidden a real, pre-existing `kamSignOff:
"Approved"` on any of the FAITs closed before this feature existed (nobody
could have assigned a KAM person to them even after the fact, since the
picker didn't exist yet), which would read as data loss rather than a hidden
"not required" state. `visibleFaitFields()` is the one function both the
read-only card and its `FieldEditModal` call, so the two can't disagree about
which KAM fields are showing.

**`kamNeeded()` now lives in `src/lib/faitSignOff.ts`, not the view** (2026-08-31)
— the sign-off alert chain has to ask the same question, and a rule enforced
only in a view is a rule that isn't enforced. Its logic is unchanged;
`FaitDetailView` imports it.

**No OEM Impact means no KAM sign-off, full stop** (Ray, 2026-09-03: "If
there is no OEM impact, hide the CAM [KAM] sign-off field") — checked FIRST
in `kamNeeded()`, ahead of the "KAM assigned or has existing data" check
above. A KAM only ever signs off on a part that reaches an OEM customer.
`OEMImpact` is a real SharePoint **boolean** column (unlike the sign-off
columns, which are text/choice) — stored `"Yes"` or `""` for No, no third
"unanswered" state — so blank genuinely means No, and `hasOemImpact(fait)`
(exported alongside `kamNeeded`, for the sidebar hint to explain WHY the KAM
fields are hidden) is the one place that reads it. Unlike the "AND no
existing data" carve-out above, this is an UNCONDITIONAL override: a FAIT
with real, pre-existing `kamSignOff` data still hides it if OEM Impact is
No — the sign-off literally doesn't apply to a part with no OEM impact, so
there's no "don't erase real data" case to protect the way there is for "no
KAM assigned yet". This also feeds `faitFullySignedOff()` (the Notify
Initiator close gate, below) and `faitSignOffOutcome`'s `kamOwed`, so a FAIT
with no OEM impact can close on SQE + Engineering alone and never parks at
"This is with KAM" waiting on a signature nobody owes.

**KAM's sidebar position has moved twice.** Ray, 2026-09-03: "Move the CAM
[KAM] Person field forward" — put it ahead of Assigned Engineer. Ray,
2026-09-04: moved it back underneath. People group order is now Initiator →
Assigned Engineer → KAM → Watchers.

**The KAM sidebar PICKER hides too, not just the sign-off requirement note**
— a follow-up fix the same day, caught by Ray from a screenshot: the first
pass only hid the KAM fields on the Sign-off card and swapped in the "no OEM
Impact" hint text, but the person picker itself kept rendering, so a FAIT
with no OEM impact still showed an empty, pickable KAM field doing nothing.
The gate is `hasOemImpact(fait) || fait.kam !== null`, deliberately NOT bare
`kamNeeded(fait)`: with no OEM impact, `kamNeeded` is unconditionally false
even when a KAM is already assigned (the sign-off genuinely doesn't apply),
but the SIDEBAR PICKER still has to show that assignment — an assigned
person must never become invisible in the UI just because OEM Impact was
unchecked afterward, same "don't hide real data" rule the Sign-off card's
own KAM fields already follow for pre-existing sign-off data. Fixture 7 (no
OEM impact, no KAM) and fixture 6 (no OEM impact, KAM ALREADY assigned) are
the two shapes `FaitDetailView.test.tsx` pins this with — deliberately two
different fixtures, since one fixture can't prove both halves of an OR.

**"Notify Initiator" CLOSES the FAIT — once every sign-off it owes is
Approved.** Ray first asked (2026-09-03, same day) whether checking this
Sign-off card box closes the FAIT and changes its status; the answer at that
point was no — it only fired `fireFaitNotifyInitiatorAlert` as a bare "an
update is available" nudge. Ray then asked for the box to actually do that:
*"The Notify Initiator button should change the status to Closed and inform
users of its function... assuming all sign offs are done."*

- **`faitFullySignedOff(fait)`** (`lib/faitSignOff.ts`) is the gate — SQE
  Approved, Engineering Approved, and KAM Approved only if `kamNeeded(fait)`
  says one is owed. It restates the same rule `faitSignOffOutcome` already
  applies one step at a time, as a single point-in-time check for a caller
  that isn't mid-write.
- **An incomplete FAIT REFUSES the write**, in `useUpdateFaitFields`'s
  `mutationFn` — `FaitNotFullySignedOffError`, thrown before any request goes
  out, so the box visibly doesn't save rather than silently closing something
  that isn't actually finished. The generic `onError` handler already rolls
  the optimistic patch back and toasts `err.message`, so no extra plumbing was
  needed for the refusal to surface.
- **Whether this write closes the FAIT is decided in `onMutate`**, against
  the row AS THIS SAVE LEAVES IT — `patch(prevFait)`, the pre-write row with
  this write's own values applied (same timing rule as `pendingSignOff` for
  the ordinary sign-off chain — `onMutate` has already run by the time
  `mutationFn` fires), and carried forward through a second WeakMap,
  `pendingNotifyClose`, keyed on the mutation's `vars` object. It read the
  bare pre-write row until BusinessIT#75 (2026-11-19), so an engineer
  approving and ticking Notify Initiator in ONE save of the Sign-off card was
  refused as "not fully signed off". When such a save closes the FAIT, the
  KAM is NOT asked for a signature (closing means the KAM's is already in).
  Pinned in `useFaits.notifySameSave.test.tsx`.
- **The close travels in the SAME PATCH** as the Notify Initiator checkbox
  itself — `{ NotifyInitiator: true, Status: "Closed" }` in one write, the
  same "the auto-advance can't disagree with what caused it" rule the
  ordinary sign-off chain already follows.
- **The email content changed to match**: `buildFaitNotifyInitiatorEmails`
  now says "confirmed all sign-offs are complete... it's now closed", not
  "an update is available" — since a refused write means this can now only
  ever fire on a genuine close.
- **Still fire-once, and still never reopens an already-Closed FAIT** — the
  same `to !== from` / presence-vs-change discipline as everywhere else in
  this file. Re-saving the Sign-off card with the box already checked sends
  nothing, so a FAIT that's already Closed can't be "re-closed" (and
  re-emailed) by an unrelated resave.
- Both the read-only card (`FieldRow` in `FaitDetailView.tsx`) and the Edit
  modal say this in words next to the control, via `EditableFieldSpec.hint`
  on the `notifyInitiator` descriptor in `faitFields.ts`.

**The initiator can never be removed from Watchers — enforced twice.** The
Watchers picker in `FaitDetailView` refuses the toggle with a toast
explaining why (UI layer); `useSetFaitWatchers` also re-folds the initiator
back in via `autoWatchers(people, initiator)` regardless of what the caller
sends (write layer), so a bug or a future caller bypassing the picker can't
drop them either. Confirmed by a regression test on each layer, each
verified by deliberately breaking the guard and watching it fail.

**Comment attachments are real uploads, not ephemeral blobs.** FAIT's
`CommentComposer` / `CommentThread` now receive `uploadFile`, wired to
`useUploadAttachment("fait", faitId)` with a small adapter converting its
`{ fileName, downloadUrl }` return to the composer's `{ name, webUrl }`
contract — the same list-item attachment store every other attachment in ARC
uses, so a screenshot dropped into a FAIT comment survives a refresh.

**FAIT 89's Communication field was wiped by "Append Changes to Existing
Text" being ON** (see the FAIT list-level note above), then recovered from
SharePoint version history — merged across ALL 21 stored versions, not the
single richest one. The field had been wiped and restarted several separate
times during testing, each episode holding genuinely different people's
comments (Michael Colaneri, Beth Rober ×2, then Ray/Alexandra's thread) that
never coexisted in one version — picking any single version, however rich,
loses whichever episode isn't in it. `scripts/restore-fait-89-communication.ps1`
is the one-time, hard-coded recovery: it re-fetches every version, splits
each into comment records with the same pattern `communicationParser.ts`
uses, dedupes by (timestamp, email, body) across all of them, sorts
oldest-first, and reads the field back after writing to confirm it landed
exactly (catching a still-on append setting immediately rather than trusting
the write). **If this happens again on any list**: always check for multiple
separate wipe/restart episodes across version history before recovering —
never assume the newest or richest single version contains everything.

#### The sign-off chain — SQE → Engineering → KAM

The three sign-offs could be filled in any order and nobody was told when it
was their turn (Ray, 2026-08-28). The rules are pure in
`src/lib/faitSignOff.ts` (`faitSignOffOutcome`), the wording is pure in
`src/lib/faitAlerts.ts`, the sending is in `api/email.ts`, and the wiring hangs
off **`useUpdateFaitFields`** — the one hook that can write the sign-off
columns, so the card Edit modal is covered by one call site.

| Trigger | Emailed | Status becomes |
|---|---|---|
| Engineer or KAM **assigned** | that person — *"no action is required yet"* | — |
| Status → **This is with SQE** | `FAIT_SQE_REVIEWERS` | (hand-set) |
| `SQESignOff` → **Approved** | the assigned engineer | `This is with ENG` |
| `SQESignOff` → **Failed** | the **initiator** | unchanged |
| `EngSignOff` → **Approved**, `kamNeeded` | the KAM | `This is with KAM` |
| `EngSignOff` → **Approved**, no KAM owed | nobody | unchanged (ready to close) |
| Status → **Closed** | watchers (generic note) + the intake list, de-duped | — |

Nine things that are load-bearing:

- **`FAIT_SQE_REVIEWERS` is its OWN env var** (`VITE_FAIT_SQE_REVIEWERS`,
  default Jerrod Waldron). There is deliberately no SQE person column — SQE is
  whoever manages these after they're raised, and `SQEINITIALS` is a text
  record of who signed, not an assignment. It is NOT a reuse of
  `FAIT_NEW_ALERTS`: the two overlap today, and re-pointing the intake queue
  must not silently re-point who is asked to sign — exactly why
  `EIR_RESPONSE_ACCEPTED_ALERTS` is separate from
  `EIR_TRIAGE_PROJECT_REVIEWERS`. It has its `LISTS` entry in
  `AdminNotificationRecipientsView` and its line in `deploy.yml`, both of which
  a new recipient list needs in the same commit.
- **`to !== from` is the guard**, in `changedTo`. `"SQESignOff" in fields` is
  PRESENCE, not change: the Sign-off card re-sends whatever it holds, so
  re-saving an already-approved FAIT must not re-ask the engineer. Every
  "stays quiet" test starts from a fixture ALREADY at the target value — one
  starting elsewhere passes whether the guard exists or not.
- **The outcome is computed in `onMutate`, not `mutationFn`**, because
  `onMutate` has already applied the optimistic patch by the time `mutationFn`
  runs — reading the cache there makes every transition look unchanged. It is
  handed forward through a **`WeakMap` keyed on the variables object** React
  Query passes to both, rather than a shared ref two writes could clobber or a
  mutation of the caller's object.
- **The auto-advanced Status travels in the SAME PATCH** as the sign-off that
  caused it. Two writes could half-fail and leave the status disagreeing with
  the sign-off.
- **An explicit `Status` in the same write WINS**, and **a Closed FAIT is never
  reopened** by editing its sign-offs (correcting an initials typo on a FAIT
  that finished last month must not drag it back into somebody's queue).
- **`kamNeeded` gates step 3.** Without it every FAIT with no KAM parks at
  "This is with KAM" waiting on a signature nobody owes.
- **The heads-up is explicitly NOT a request** — the wording says "no action is
  required yet". An action-required email that needs no action is how people
  learn to ignore the ones that do. It fires on a genuine change of person, so
  re-picking the same person is silent and clearing sends nothing; the actor is
  excluded STRICTLY (assigning yourself is not news).
- **The generic status note is never suppressed** — it is what tells the
  INITIATOR their FAIT moved, and it now fires on the auto-advance too, not
  only on a hand-set status. The specific alerts go only to whoever must act,
  so some people get two emails: one saying what happened, one saying what to
  do.
- **Closing de-dupes rather than sending twice.** Everyone WATCHING is already
  told by the generic note, so `fireFaitClosedAlert` takes `alreadyNotified`
  (watchers + initiator/engineer/KAM) and drops them from the intake list —
  the de-dupe runs BEFORE `withoutActorUnlessEmpty`, so that fallback can't
  resurrect somebody the generic note already covered.

**`SQESignOff` → `Failed` is an ASSUMPTION awaiting confirmation** (2026-08-31).
The flow as specified only covers Approved. Taken to mean the FAIT goes back,
not forward: no status advance, no engineer alert, and the initiator is told.
It is deliberately in two obvious places — one branch of `faitSignOffOutcome`
and `buildFaitSqeFailedEmails` — so changing it is cheap. There is **no
fallback queue** on it: the SQE reviewers are the people who record a Failed
sign-off, so bouncing it back to them says nothing they don't know.

**"Pending EIR Review & Response"** is a FAIT status (BusinessIT#73, Jerrod
Waldron, 2026-11-19) for a FAIT waiting on an EIR. It's a plain status — no
alert of its own, and the sign-off chain can still auto-advance a FAIT out of
it. The Status column is a strict choice, so it was added in SharePoint by
`scripts/update-eir-fait-columns.ps1`; a new status needs both that and
`FAIT_STATUSES`. `FaitStatusChip` shows any `Pending…` status as waiting work.

**`EngSignOff` and `KAMSignOff` offer only `Approved`** — there is no rejection
value on either column, so there is no reject path at those two stages and none
was invented. If Engineering needs to send a FAIT back, the SharePoint column
needs a value for it first.

### ECNs (Engineering Change Notices)

`f6917bf4-bdd1-4ff9-ba71-0a17b22b1ecc` (env: `VITE_SP_ECNS_LIST_ID`) on
`SITES.engineering`. **1,813 rows.** Schema captured 2026-08-19 in
`scripts/ecn-new-schema.json`.

**Every workflow column is called `field_N`.** The list came out of a
migration and the internal names carry no information whatsoever:

| Internal name | Actually is |
|---|---|
| `field_2` | Log# |
| `field_3` | On Hold |
| `field_4` | Final Assembly Part Numbers |
| `field_5` | Detailed Description (rich text) |
| `field_6` | Serial Numbers (rich text) |
| `field_7` | In House Stock |
| `field_8` | Field Returns Impacted (**boolean**) |
| `field_9` | Drawings Complete? (**boolean**) |
| `field_10` | Engineering Comments (rich text) |
| `field_12` | Sign-off status |

Plus **`ProjectReference`** — a genuine, readable name, because it was added
later (Ray, 2026-08-19) rather than arriving with the import. It's a **single**
lookup into the Projects list (`6280c711-…`), the same target Tasks and EIRs
use.

`src/lib/ecnFields.ts` is the ONLY place that translation exists, and the
mapper, write payload, `$select`, detail cards and create form all run off it.
**`field_1` and `field_11` don't exist** — dropped somewhere in the import.
Don't infer a column from the gap; selecting one that isn't there 400s the
whole read.

Five things that shape the feature:

- **No Watchers column, and no requester column.** So ECN comments notify the
  **submitter plus anyone @-mentioned, and nobody else** (Ray, 2026-08-19) —
  the one comment thread in ARC that doesn't follow the watcher rules. The
  rule is `ecnCommentRecipients` in `lib/mentions.ts`, deliberately NOT
  `commentNotifyRecipients`, and there is no watch button because there is
  nowhere to store a watch. A mention emails once; it doesn't subscribe.
- **The project is a SINGLE lookup.** Graph returns it as
  `ProjectReferenceLookupId` with no title attached, so the title is joined
  client-side against the loaded Projects list — exactly how a task's parent
  project works. Writing it is a **bare integer** (`projectPatch`), and `null`
  clears it; `multiLookupField`'s `Collection(Edm.Int32)` shape is for
  multi-value lookups and 400s here. It drives the ECN list's Project filter
  and the dashboard card's project scoping.
- **`submittedBy` is Graph's item-level `createdBy`**, which is why the read
  passes `$select=id,createdBy,…` alongside `$expand=fields(...)`. For the
  1,809 rows that arrived with the 2026-08-12 migration that's the migration
  account (Ray), not the engineer who raised the original notice. Fixing that
  properly needs a person column on the list.
- **The Log# is typed, never generated** (Ray, 2026-08-19). It reads `YY####`
  (`260059`) with an `R#` suffix on a revision (`260059R1`) — and a revision
  keeps the number of the notice it revises, so a generated "next number"
  would be wrong exactly when it mattered. The create form shows the latest
  number and refuses a duplicate; that's the whole enforcement.
- **Two columns are real booleans.** They're carried in `values` as `"Yes"` /
  `""` so the record stays one shape, and turned back into `true`/`false` on
  write. A create always sends both, because leaving the column null makes
  SharePoint's own views read it as blank rather than No.
- **The long fields hold SharePoint rich text** (`<div class="ExternalClass…">`
  with `&#58;` / `&#160;` entities), so they render sanitised and write through
  `toStoredRichText` — the same arrangement as the EIR long fields and Gray
  Market's `WhereUsed`.

**Delete exists now, and is ADMIN-ONLY** (Ray, 2026-09-28) — this list had
none, on the "a controlled record is revised, not removed" rule, until a row
that should never have existed (a duplicate, a test entry) had no way out
short of SharePoint. A superseded notice is STILL revised with an `R` suffix;
the confirm dialog says so.

- **The gate is in `useDeleteEcn`'s `mutationFn`**, not only on the button, so
  no future screen reaches `deleteEcn` ungated — the Teradyne Log / QC Time
  arrangement. `useEcns.delete.test.tsx` was verified by removing the gate and
  watching it fail.
- **The button is HIDDEN from non-admins**, not disabled — same as Teradyne's
  bin (`EcnDetailView.deleteGate.test.tsx`).
- **Its ECN Checklist row is deliberately left behind.** That list has no
  delete by design, and an orphan appears on no ECN's page — harmless, and
  recoverable if the ECN was deleted by mistake.
- **A refusal goes through `describeListWriteFailure`**: deleting an item needs
  more SharePoint permission than editing one, so an admin in ARC can still be
  refused by SharePoint.

`ecns.test.ts` used to assert NO delete; it now asserts EXACTLY ONE
(`deleteEcn`). That inversion is deliberate.

1,813 rows is under the 5,000-item threshold, so the list is fetched whole and
filtered in the browser — which is what makes searching the Detailed
Description for a part number possible at all. `EcnsView` renders 150 rows with
a "show all"; the filters and the count always run over everything.

Attachments are enabled on the list (kind `ecn` in `api/attachments.ts`).

**"Waiting for serial numbers" is a filter, not a column** (BusinessIT#61,
David Bulkley; Tim, 2026-11-04). The rules are in `lib/ecnMapper.ts`, and
the ECN list's Serial numbers filter (`?serials=Waiting` / `Recorded`) reads
them. Waiting (`isEcnWaitingForSerialNumbers`) is EITHER:

- **The field says "Please provide serial numbers"** (`ecnAsksForSerialNumbers`,
  Tim, 2026-11-05: "any and all"). That wording anywhere in `field_6`, any
  case, "number" or "numbers" — on ANY ECN, whatever its stock disposition,
  and even with an answer written after it. Other wordings ("Please include…",
  "enter serial numbers") don't count on their own.

Or BOTH of these:

- **The stock disposition needs them** (`ecnStockNeedsSerialNumbers`): In
  House Stock (`field_7`) is set, and not "Do NOT modify". Blank or Do NOT
  modify means no serial numbers are ever logged. Tim added this half after
  the first cut listed 1,409 of 1,829 ECNs; with it, live, 65 (2020–2026).
- **None are recorded** (`isEcnSerialNumbersMissing`): `field_6` is blank, OR
  it is ONE line asking for them ("Please provide serial numbers", "enter
  serial numbers") with no answer after the request (`Response`, an `s/n`,
  `see ECN`). Live, 90 rows held such a request; counting blanks alone
  misses them.

Recorded (`isEcnSerialNumbersRecorded`) = serial numbers on file AND not
Waiting, so the two never list the same ECN — an answered "Please provide
serial numbers" is Waiting. An ECN that needs none and has none is in
neither — only Any shows it. **There is no "closed" ECN**: the list has no status
column, and Sign-off status (`field_12`) was blank on all 1,829 rows. Tim
parked hiding closed ECNs until that is decided, so don't build it on
`field_12` or on Log# age unasked.

### ECN distribution (BusinessIT#57)

Ray: "mirror MCN distribution list structure". Tim's decisions, 2026-11-05.
Pieces: `lib/ecnDistribution.ts` (pure — the rules), `api/ecnDistributionGroups.ts`,
`hooks/useEcnDistributionGroups.ts`, the send in `hooks/useEcns.ts`
(`distributeEcn`, `useSendEcnDistribution`), `EcnDistributionCard`,
`EcnDistributionChecklist`, `EcnDistributionGroupsView`
(`/engineering/ecns/distribution`), and `scripts/create-ecn-distribution.ps1`.

- **The roles are the paper ECN form's ten** (`ECN_DISTRIBUTION_ROLES`):
  CAD Department, VP Operations Eng., Quality Manager, Logistics Manager,
  Production Director, Sales, Op. Program Manager, Purchasing Manager, SHE
  Coordinator, Panel Plant. Not the MCN's eight. They must equal the
  `Distribution` column's choices — change both together.
- **A new ECN starts with the form's seven X's** (`ECN_DEFAULT_DISTRIBUTION`,
  VP Operations Eng. through Purchasing Manager), editable on the form.
- **It SENDS the first time Sign-off status (`field_12`) is filled in** —
  blank → anything (`shouldDistributeEcn`). Not on create, not on a later
  edit. The pre-patch row is captured in `useUpdateEcnFields`' `onMutate`
  (after the optimistic patch the sign-off already reads as set), and
  `updated` — SharePoint's row after the PATCH — must have no
  `distributedAt`. Recipients are the ticked roles' members, de-duped by
  address, minus the signer STRICTLY (the MCN approved-email rule).
- **Who it went to is RECORDED**, in `DistributedTo` (plain text, one
  "Name <email>" per line — `lib/peopleLines.ts`, moved out of
  `mcnFields.ts` into the shared layer for this; `mcnFields` re-exports
  it) and `DistributedAt`. Only the addresses the send reports as sent.
- **Send now** (`canSendDistributionNow`: signed off, not sent) is the
  recovery — nobody was set up, the send failed, or the ECN was signed off
  before this. It re-reads the ECN first and refuses one already sent.
- **Three columns on the ECN list**: `Distribution` (MULTI-choice,
  checkboxes — annotated `Collection(Edm.String)` at the write site in
  `api/ecns.ts`), `DistributedTo`, `DistributedAt`. The script adds them;
  until then **a read asks for them and, on a 400 only, retries without and
  remembers** (`withDistributionFallback`, the MRB Watchers shape), so the
  1,800-row register never goes blank. A create then leaves the ticks off,
  and a write naming those columns is refused with the script's name.
- **ECN Distribution Groups is its OWN list** on the Engineering site
  (`VITE_SP_ECN_DISTRIBUTION_GROUPS_LIST_ID`, **no default** — unset, the
  card says so and nothing is emailed). Not MCN's: re-pointing one must never
  re-point the other. Matched to an ECN's ticks by role NAME (no FK), read
  FRESH at send time. **ARC admins** pick people from the directory
  (`useRequireArcAdmin` in the mutationFn); anyone can view. ARC never adds
  or deletes a group; the script seeds the ten only into an EMPTY list.
- **The form's RCVD (received) column is NOT tracked** (Tim). Comments are
  unchanged: still submitter + mentions only.
- **A NEW ECN also tells its ticked roles it exists** (Ray, 2026-11-30) —
  `announceNewEcn` from `useCreateEcn`'s onSuccess, `buildNewEcnNoticeEmails`
  for the wording: information only, a link to review it, the raiser left off
  strictly. It records NOTHING (`DistributedTo` / `DistributedAt` belong to
  the sign-off send, which still goes as before), and is quiet when the groups
  aren't set up or nothing is ticked. Best-effort, never throws.

### ECN Checklist — the Cross-Functional ECN Checklist (Form# MFGFRM-038)

`VITE_SP_ECN_CHECKLISTS_LIST_ID` on `SITES.engineering`, created by
`scripts/create-ecn-checklist-list.ps1`. **ONE ROW PER ECN**, tied to the ECNs
list by a single `EcnRef` lookup. Renders at the BOTTOM of `EcnDetailView`
(Ray, 2026-09-15). **No default id** — an unset id shows a "not configured"
notice, the Quick Links shape; nobody could edit a checklist before this
shipped, so there is nothing to lock anyone out of.

**The source is a real controlled form** — `MFGFRM-038_Rev 0.xlsx`. Its four
per-item columns split cleanly, and that split is the whole design:

| Column | Varies per ECN? | Where it lives |
|---|---|---|
| A "On ECN" (43 of 84) | no | `ecnChecklistTemplate.ts` |
| B "Review Steps" (the text) | no | `ecnChecklistTemplate.ts` |
| D "Requires a review w/depts" (26 of 84) | no | `ecnChecklistTemplate.ts` |
| C **"Findings/Comments"** | YES | the checklist row |
| E **"Complete"** | YES | the checklist row |

So **the template is CODE, not data** — 84 items across 10 sections,
transcribed verbatim from the workbook rather than retyped. Storing A/B/D in
SharePoint would be 84 copies of the same constants on every one of 1,800+
ECNs.

**`key` is the contract.** A stored answer references `s3-new-chemicals`, NOT
row 25, which is what lets a Rev 1 of the form add, reword or reorder items
without orphaning answers already given. A stored key the template no longer
declares renders under "No longer on the form" rather than vanishing
(`retiredAnswers`). **Never reuse or reassign a key.**

**Why the answers are ONE JSON column** (`Answers`), decided with Ray on
2026-09-15 after walking the alternatives:

- 84 rows per ECN × 1,800+ ECNs is **150,000+ list items** — far past
  SharePoint's 5,000-item threshold, which this repo has already paid for once
  on the Teradyne log at 16,000 — plus 84 writes to create one checklist.
- 84 pairs of real columns is 168 columns on one list, and each form revision
  becomes a SharePoint migration rather than a code change.

The cost is stated rather than hidden: **individual answers are NOT queryable
from SharePoint's own views.** That is what `ItemsTotal` / `ItemsComplete` /
`ItemsNa` / `ItemsFlagged` / `Status` are for — real columns, recomputed on
every write from the blob they summarise, so a native view can answer "which
checklists are outstanding". **If per-item cross-ECN reporting is ever needed
IN SharePoint, this is the decision to revisit.**

**The blob is a KEYED MAP, not a log.** Writing an item REPLACES its one slot;
nothing appends, and the blob does not grow with edits. (Contrast
`Communication`, which genuinely appends — the two are easy to conflate.)

**MERGING IS LOAD-BEARING.** Every write rewrites the whole cell, so two people
in one checklist would otherwise last-writer-wins over all 84 answers.
`saveChecklistAnswers` **re-reads the row and merges** — `mergeAnswers` applies
only the changed keys — rather than writing the caller's whole picture. The
remaining lossy case, two people editing the SAME item's findings in the same
second, is what SharePoint gives you for any single field anywhere. Pinned in
`ecnChecklists.lookup.test.ts`, verified by reintroducing the bug and watching
it fail.

**A blob it could not PARSE is never overwritten.** `parseAnswersResult`
reports `corrupt` and the write refuses, saying so. Replacing data we failed to
read is the one outcome worse than an error message.

**FOUR states, not a bare tick** (Ray, 2026-09-15) — Complete / N/A / Flagged /
Not started. The paper form has one `Complete` column where blank silently
covers both "doesn't apply" and "haven't got to it"; a reader resolves that
from the Findings text beside it, and a progress number cannot. Most ECNs never
touch chemicals, CSA files or panel inventory, so **without N/A a finished
checklist reads as 51 of 84 for ever** and the number stops meaning anything.
N/A and Flagged both count as SETTLED. Four options is past `ChoicePills`'
`MAX_PILL_OPTIONS` of 3, so the control is its own rather than a bent version
of that one — but still pills, since this is the primary interaction 84 times
over and a dropdown per row would be brutal.

**Auto-save, no Save button** — a tick writes immediately; findings text writes
on blur or after a ~1.5s pause, held in local state meanwhile so the network
never stutters the cursor.

**Created AUTOMATICALLY on ECN create** (Ray, 2026-09-15), best-effort in
`useCreateEcn`'s `onSuccess` — the ECN is already real and in the cache by
then, so a failed checklist write TOASTS rather than making a successful create
look failed (the same rule as the EIR→Task promotion's follow-up writes). The
**"Create checklist"** button on the ECN's own page is both the recovery and
the only way the **1,800+ ECNs predating this feature** ever get one.
`createEcnChecklist` refuses to write a second checklist for an ECN that
already has one — two would mean whichever loads first wins, silently.

**`EcnRef` is a SINGLE lookup**, the trap documented four times over in this
file (FAIT's person columns, Supplier `BPReference`, the CMMS lists, Feature
Requests' `RequestedBy`): Graph returns a bare `EcnRefLookupId`, as a STRING,
even with the friendly name in the `$select` — so both halves are selected and
a write is a **bare integer**. Getting this wrong maps every checklist to
`ecnId: 0`, and it then appears on no ECN's page at all — exactly what happened
to 566 Supplier Contacts. `CompletedBy` is a single PERSON with the same shape,
and a sign-off that cannot be resolved is **refused**, never written as `null`.

**No admin gate anywhere** — any signed-in user can create a checklist, answer
items and sign one off, matching how ECN comments and edits already work. Real
enforcement stays SharePoint's list permissions.

**No delete**, in the UI or the module — a checklist records a review that was
done, the same call as the ECNs list it hangs off. `ecnChecklists.test.ts`
asserts the module exports nothing matching /delete|remove/.

#### The RACI matrix is STATIC REFERENCE, not stored data

`lib/ecnChecklistRaci.ts` + `components/EcnRaciModal.tsx`. Ray, 2026-09-15:
*"The raci matrix needs to be a created diagram that can be called by pressing
a link at the top... that way it is separate than the data being stored in a
sharepoint list."* 32 roles across 9 departments, identical on every ECN, so it
lives in code and never touches the checklist row.

Four things it gets right, each for a reason:

- **Only the 18 items that carry marks are rendered.** Sections 4–10 have none
  on Rev 0; 66 empty rows reads as a rendering fault rather than as missing
  source data, so the count is stated in words instead.
- **32 columns scroll inside their OWN container**, item text frozen in the
  first column — the house rule that the page body never scrolls sideways.
- **A per-item RACI link** opens the matrix AT that step. "Who do I consult for
  this line" is the question someone actually has while filling it out, and
  hunting for it in a 32-column grid is worse than not having it.
- **`A/R` and `C/I` are explained** (`RACI_COMBINED_NOTE`). The form uses both,
  and its own legend covers only the four single letters.

**`Stragic Buyer` is MISSPELLED in the controlled form** (for "Strategic") and
is transcribed verbatim — the same call as the `QualityPeformance` column typo
on the Suppliers List. A controlled document is quoted, not edited; fix the
workbook first if it should change here.

**`scrollIntoView` is feature-detected** — it is absent in jsdom and on some
older browsers, and scrolling to a row must never be the reason the whole modal
fails to render. Found by test, 2026-09-15.

### "Where am I?" (Engineering out-of-office calendar)

`9483c2c9-8af4-42cb-9e15-a170c8cac225` (env: `VITE_SP_WHERE_AM_I_LIST_ID`) on
`SITES.engineering`. Schema captured 2026-08-19 in
`scripts/where-am-i-schema.json`. Two columns that matter:

| Domain field | Column | Notes |
|---|---|---|
| `title` | `Title` | free text carrying BOTH the person and the reason ("Sarah - half day vacation") — there is no person column |
| `date` | `Date` | date-only, **required** |

Four things to keep in mind:

- **No end date.** A week away is one row per day. The add form expands a
  `Through` date into one entry per day (`datesInRange`, capped at
  `MAX_RANGE_DAYS` = 60 so a mistyped year can't write thousands of rows), but
  the data model is one row per day and the UI says so rather than pretending
  otherwise.
- **Its dates are stored at 06:00Z** — local midnight in US Central, this
  site's regional setting. Gray Market stores 23:00Z and Visit Reports 22:00Z;
  the SAME `parseSpDateOnly` midday pivot reads all three correctly, which is
  the reason that rule isn't a per-list offset.
- **It HAS a delete**, unlike Visit Reports and Gray Market Requests. Those
  record something that happened; this records an intention, and intentions get
  cancelled. Anyone signed in can add, edit and remove — including other
  people's entries (Ray, 2026-08-19).
- **~1,000 rows** since late 2023, two small columns, so it's fetched whole and
  both views slice it in the browser.

**One route, two renderings** (`views/WhereAmIView.tsx`). Desktop gets the
month grid; a phone gets an **upcoming agenda** grouped by day — Today /
Tomorrow / "Thu, Aug 21" — because seven columns are unreadable at that width.
This is NOT the Visit Reports calendar's arrangement, which redirects a phone
to its list view: here there is no other view to redirect to, so the phone gets
a rendering of its own that answers the question people open it to ask.

The month-grid maths (`calendarDays`, month keys, labels) lives in
**`src/lib/calendarGrid.ts`**, shared with the Visit Reports calendar — pulled
out when this second calendar arrived, before there was a copy to drift.

**The grid grows to fit; the day panel holds the rest** (Tim, 2026-10-13).
A cell used to cap its entries at `max-h-[6rem]`, and the entries — flex
children with `truncate`, so a min-height of 0 — SHRANK to slivers rather
than scrolling. Now there is no height cap: a week row grows to its busiest
day, up to `MAX_VISIBLE_PER_DAY` (6), then "+N more". **`shrink-0` on the
entries is load-bearing.** jsdom can't see layout, so that half was checked
in a real browser, not a test.

Clicking a day's DATE STRIP opens a day panel on the right (every entry in
full, previous / next day, Add to this day); clicking the rest of the cell
still ADDS, as it always did. Clicking the OPEN day's date again closes
the panel (a toggle: stable name, `aria-pressed`); another day's date moves
it, and "+N more" only ever opens. The day is `?day=yyyy-mm-dd` (`parseDayKey` /
`shiftDay` in `calendarGrid.ts`), stepping into another month moves the grid
with it, and a phone ignores it. Escape closes the panel only when no form is
open over it — one thing at a time (pinned, and verified by removing the
guard).

### My Agenda (`/agenda`) — what's coming due, across tasks and EIRs

BusinessIT#13 (Thomas Terhune asked for due-date reminder EMAILS; Tim chose to
build this first, 2026-10-13). ARC has no scheduler, so an email needs a Power
Automate flow; the agenda needs nothing new, and a later email can link to it.
`lib/agenda.ts` (pure), `hooks/useAgenda.ts`, `views/AgendaView.tsx`, and a
**My Agenda** button with a badge in BOTH header clusters.

Seven things that are load-bearing:

- **Days are LOCAL, not UTC.** Task DueDate and EIR Requested Completion are
  read as instants and shown with local getters everywhere else, so the agenda
  keys days with `toIsoDate`. `lib/calendarGrid.ts` is UTC because ITS lists
  are midday-UTC date-only values — borrowing it puts a late-evening due date
  on the wrong day. `agenda.test.ts` pins `TZ` to New York for this, and was
  verified by switching to a UTC key.
- **Whose:** a task's Assigned, an EIR's assigned engineers, matched with
  `matchesAnyEmail` against `useCurrentUserEmails()` (never `account.username`
  alone). Watchers only with the toggle, marked "Watching".
- **Which dates:** task Due Date; EIR Requested Completion. **Not the EIR's LTB
  date** — that's a supply-chain deadline, not the engineer's.
- **An EIR leaves the agenda at Closed, EIR Not Accepted OR Response
  Accepted** (`EIR_STATUSES_OFF_AGENDA`) — wider than `isOpenEir`, because the
  last two have nothing left for the engineer. Response Not Accepted stays.
- **Overdue never ages off.** The window bounds the FUTURE only.
- **The badge costs no request**: `useMentionScanner` (App.tsx) already holds
  the task and EIR queries on every page. It is `null` (hidden) until BOTH have
  loaded, hidden at 0, and counts overdue + today, ASSIGNED only. A test that
  observes those query keys with its own queryFn (Header.refresh.test.tsx)
  must stub `useAgenda`, or the badge's observer's queryFn runs instead.
- **A failed list is SAID**, per list, never an empty agenda —
  `ListAccessNotice` for a 403, a named "Couldn't load" otherwise.

`?days=` (7/14/30/90, default 14) and `?watching=1` are in the URL and
remembered in localStorage (`arc-agenda-prefs`, try/catch); the URL wins. The
page lives in the SHARED layer, not Engineering, so Operations tasks and CMMS
work orders can join it later without a cross-department import.

### Gray Market Requests (Supply Chain, PMO site)

`bf5e3786-d2c1-4e8d-8bd1-c8d5bab9c85b` (env: `VITE_SP_GRAY_MARKET_LIST_ID`) on
**`SITES.pmo`** — not a Supply Chain site. That's where the list has always
lived, and the PMO grant already covers it. Schema captured 2026-08-19 in
`scripts/gray-market-request-schema.json`.

**A Supply Chain feature** (Ray, 2026-08-19). Engineering's part of the
workflow — the testing and sign-off fields — lives on the same record, and it
briefly appeared in the Engineering nav group and dashboard too; that was
removed. One department, one place in the nav.

**The columns are DATA** (`src/lib/grayMarketFields.ts`). Thirty-odd editable
columns spanning four teams' parts of one workflow: declaring them once drives
the mapper, the write payload, the `$select`, the five detail cards and the
form. A column added in SharePoint is one descriptor line here.

**Four internal names do NOT say what they mean**, which is the main reason
that table exists:

| Internal name | Actually is |
|---|---|
| `QANotes` | labelled **"Inspection Flag"** (Yes / Pending) — not a notes field |
| `QtyofPartsforW_x002e_O_x002e_` | labelled **"Qty of Parts for BR"** |
| `InCircuitPCBW_x002e_O_x002e__x00` | **truncated** internal name, "In Circuit PCB W.O. #" |
| `FinalAssemblyW_x002e_O_x002e__x0` | **truncated** too |
| `Parts_x0020_Location` | a **person** column, despite the name |
| `Title` | the **SAP P/N** — the form called it the Altronic assembly number until Katie Fleming corrected it (2026-10-28) |

Also:

- **`LogNo_x002e_Raw` carries `GMR_YYYY-###`**, generated by
  `nextGrayMarketLogNo()`; SharePoint's calculated **Log No.** derives from it,
  so only the raw column is ever written — the EIR No arrangement exactly.
- **Dates are stored at 23:00Z** (local midnight in the site's regional
  timezone — the same tenant quirk as Visit Reports' 22:00Z rows, an hour apart
  because those samples were summer). `parseSpDateOnly` handles it.
- **`WhereUsed` holds SharePoint rich text** (`<div class="ExternalClass…">`),
  so it renders sanitised and writes through `toStoredRichText`.
- **`Communication` and `Watchers` already existed on the list**, which is why
  the standard comment thread wired up with no SharePoint changes.

**`Requestor` and `Parts_x0020_Location` are SINGLE-value person columns, and
both read as nobody until 2026-09-16.** The `$select` asked for the friendly
names ALONE, and Graph hands a single-value person column back as a bare
`<Name>LookupId` regardless — so `parseSinglePerson` (which only understands
the expanded object) returned `null` on every row, and the detail page showed
"Requestor: Not set" on a request that genuinely had one (reported on
GMR_2026-207). The fix is the same three-step this file documents for FAIT,
Supplier `BPReference`, the CMMS lists and Feature Requests' `RequestedBy`:
select BOTH halves, read either shape (`personOrLookup` in
`grayMarketMapper.ts`), then fill the names in from the PMO site's User
Information List (`attachGrayMarketPeople`, one read per load, in parallel
with the items and **best-effort** — a throttled directory read must degrade
to `User #n`, not lose the whole list). An unresolvable id renders as
`User #46`, never as "Not set". Pinned in
`grayMarketRequests.requestor.test.ts` with `USE_MOCK: false`, verified by
reintroducing the bug and watching seven cases fail.

**A test had already PREDICTED this bug, and asserting it broke the deploy.**
`grayMarketRequests.people.test.ts` (written 2026-09-02, chasing the
wrong-requestor report) contained a case literally named *"reads Requestor as
unset when Graph returns only the bare RequestorLookupId, not a wrong
person"*, asserting `toBeNull()`, with a comment calling it *"a real gap (the
request shows NO requestor even though one was set)"*. Fixing the gap two
weeks later made that assertion fail and `npm test` gates the deploy, so the
fix shipped and the deploy went red.

Two things worth taking from that:

- **A test that pins CURRENT-BUT-WRONG behaviour is a landmine.** It is
  sometimes the right call — it stops a regression sliding further — but it
  must be written so the next person knows it is describing a bug, not a
  contract. Name it for the gap, not the behaviour, and say in the assertion
  what the fixed version should look like.
- **Grep for the symptom before fixing it.** The header of that file had
  already done the diagnosis this fix repeated from scratch; reading it first
  would have found both the cause and the test that would break.

**Note this is a DIFFERENT bug from the wrong-person-as-watcher one fixed the
same day** (see "A lookupId is valid on ONE site"). That was a WRITE resolving
against the wrong site; this is a READ not asking for the id at all. Both
surfaced on Gray Market Requests within hours of each other, which is a
coincidence of where people were looking, not one root cause.

**No delete**, in the UI or the API module — a request records a part that was
bought. `grayMarketRequests.test.ts` asserts the module exports nothing
matching /delete|remove/.

**Every create emails an INTAKE list** (Ray, 2026-08-23) —
`GRAY_MARKET_NEW_REQUEST_ALERTS` (env `VITE_GRAY_MARKET_NEW_REQUEST_ALERTS`),
defaulting to Katie Fleming, Alexandra Russell and Glenn Terry. Nothing watches
the SharePoint list, so a raised request used to sit until somebody opened ARC
and noticed it.

Three things this is deliberately NOT:

- **It is not the watcher mechanism.** The recipients are config, not the
  request's Watchers column, so they are told about the create and nothing
  else; later comments and changes still follow the normal watcher rules. The
  email says to press Watch for the rest of the thread. Adding them as watchers
  instead would subscribe three people to every request in the company.
- **It is not a per-user preference.** There is no opt-out short of changing the
  setting — it's an intake queue. Three named people didn't justify a
  SharePoint list and the admin screen that comes with it, the same call as the
  EIR triage lists.
- **It is not sent to the person who raised it** — unless that would leave
  nobody, the `withoutActorUnlessEmpty` rule shared with EIR triage.

`buildNewGrayMarketRequestEmails` (`lib/grayMarketAlerts.ts`) is pure and
returns `ChangeEmail[]`, so the wording is tested without touching Graph;
`fireNewGrayMarketRequestAlert` in `api/email.ts` sends it. **Blank details are
dropped from the email** — a new request is mostly empty by design, since
purchasing, engineering and inspection fill their own stages in later, and a
grid of dashes reads as a fault.

**A change to Testing Required, or to anything on the Engineering or
Production cards, emails `GRAY_MARKET_CHANGE_ALERTS` + the request's
watchers** (Katie Fleming via BusinessIT#20, 2026-10-06: "at minimum, Alex
needs notified"; Ray added the watchers). `grayMarketAlertChanges` +
`buildGrayMarketFieldChangeEmails` in `lib/grayMarketAlerts.ts`, wired in
`useUpdateGrayMarketFields`. Four things that are load-bearing:

- **It compares ROWS, not the PATCH** — the row as it stood BEFORE the
  optimistic patch (captured in `onMutate`; by `onSuccess` the cache already
  shows the new value) against the row SharePoint hands back. So a card
  re-saved unchanged sends nothing, whatever the caller sent. The hook test
  was verified by breaking the before-capture and watching it fail.
- **The watched set is DATA**: `ALERT_SECTIONS` reads `section` off
  `GRAY_MARKET_FIELDS`, so a field added to either card is covered with no
  edit here. Testing Required (`ProductionTest`) sits outside the cards and
  is listed by hand.
- **Two actor rules**: the configured list drops the actor only if somebody
  is left (`withoutActorUnlessEmpty`); watchers drop the actor strictly.
  De-duped by lower-cased email across both.
- **Its OWN env var**, `VITE_GRAY_MARKET_CHANGE_ALERTS` (default Alexandra
  Russell), not the intake list — re-pointing one must not re-point the
  other. In `deploy.yml` and `AdminNotificationRecipientsView`'s `LISTS`.

**`PartManufacturer` ("Part Manufacturer") is REQUIRED on create only**
(BusinessIT#8, Katie Fleming; column added by Ray, 2026-10-13). A plain
single-line text column, NOT marked required in SharePoint — every request
raised before it existed is blank, and the card editor (`FieldEditModal`)
can't enforce a required field anyway. So the rule is the descriptor flag
`requiredOnCreate`, read by `missingRequiredOnCreate` in the New Request form
only. Its SharePoint display name carries a trailing space; the label in
`grayMarketFields.ts` doesn't. It is in the intake email's details.

**`Testing Required` lives on the ENGINEERING card** (BusinessIT#26,
2026-10-10), not in the sidebar. It is Engineering's call. It isn't a
`GRAY_MARKET_FIELDS` descriptor (its own column, `ProductionTest`, and its own
`testingRequired` property, read by the list filter and the change alert), so
the detail view adds it by hand — first row of the card, first field of the
card's Edit modal — and `saveFields` writes it in the SAME PATCH as the
card's other fields. Don't make it a descriptor without moving those readers.
It stays on the New Request form, still optional.

**`Testing Required` is NOT required on create** (Ray, 2026-08-23) — whether
testing is needed is decided later in the workflow. The pills carry a "Not set"
option, and `buildGrayMarketCreateFields` OMITS `ProductionTest` when it's
blank rather than sending `""`, like every other blank column on a create. If
the SharePoint column is still marked Required in list settings, the create
will be refused there regardless of what ARC sends — that setting is the place
to look if new requests start failing.

### MRB — Material Review Board (Supply Chain, PMO site)

`1ca33f70-c98f-4481-b518-4b15fc8fbfff` (env: `VITE_SP_MRB_LIST_ID`), list name
**"MRB Data"**, on **`SITES.pmo`** — a Supply Chain feature on the PMO site,
the same arrangement as Gray Market Requests. Nonconforming material: the
part, the quantity, why it was rejected, where it was caused, and what was
decided to do with it. Schema and a full 2,960-row profile captured live
2026-09-21 — `scripts/mrb-data-schema.json`.

**Every workflow column is called `field_N`**, the same migration artefact as
the ECNs list, and `src/lib/mrbFields.ts` is the only place that translation
exists:

| Internal name | Actually is | | Internal name | Actually is |
|---|---|---|---|---|
| `field_1` | MRB Date | | `field_13` | Source Year |
| `field_2` | Old Part Number → shown as **Altronic Part Number** | | `field_14` | Vendor Part Number (Legacy) |
| `field_3` | Quantity | | `field_15` | Where Detected (Legacy) |
| `field_4` | Description | | `field_16` | SAP Action (Legacy) |
| `field_5` | Reason | | `field_17` | Status (Legacy) |
| `field_6` | Where Caused (choice) | | `field_18` | Action Owner (Legacy) |
| `field_7` | Disposition (choice) | | `field_19` | PO Number (Legacy) |
| `field_8` | Vendor Name | | `field_20` | Where Caused (Original Text) |
| `field_9` | Price Per Unit (currency) | | `field_21` | Disposition (Original Text) |
| `field_10` | Price Per Issue (currency) | | `field_22` | Data Quality Notes |
| `field_11` | Comments (**a notes field**) | | `field_23` | Source Workbook Row |
| `field_12` | **Data Format** | | | |

Unlike ECN's, there are no gaps — 1 through 23 all exist.

Seven things that shape this feature:

- **2,863 of the 2,960 rows are NOT work.** `field_12` ("Data Format") is
  `Legacy` on them and `Current` on the other 97 (Tim, 2026-09-21: the legacy
  rows are "just data retention from older excel files and not active
  items"). It is a **clean** discriminator — 0 of the 97 Current rows carry a
  value in any `(Legacy)` column — so `MrbView` makes it a TAB rather than a
  filter people have to know to apply, and the register opens on
  **Needs disposition**: live entries whose Disposition is blank or "To be
  Determined". 37 of the 97 were in that state at discovery, and that queue is
  the entire reason the screen exists. Archive rows stay fully searchable,
  which is the point of keeping them, and are chipped as archive wherever they
  appear so one reached by search isn't mistaken for something to action.

- **THE TRAP: two choice columns hold a value they do not declare.** 726 rows
  hold `Where Caused = "Unclassified (Legacy)"` and 8 hold the same in
  `Disposition` — **with a space** — while the columns declare
  `"Unclassified(Legacy)"` **without one**, and `allowTextEntry` is **False**
  on both. So the stored value is not among its own column's choices, and
  re-sending it makes SharePoint **reject the entire PATCH**. Two defences,
  and both are needed:
  - **`buildMrbFields` DIFFS against the row the edit started from** and sends
    only what changed, so the refused column never travels. This is the Visit
    Reports mechanism for the identical reason. `updateMrbEntry` therefore
    *requires* the previous row, and `useUpdateMrbEntry` reads it out of the
    cache and refuses the write rather than sending everything blind.
    Pinned in `api/mrb.diffedWrite.test.ts` with `USE_MOCK: false` — verified
    by removing the diff and watching five cases fail.
  - **`mrbChoiceOptions` keeps the stored value in the picker.** A picker
    built from the declared choices alone shows such a row as blank and
    silently reassigns it on save. Same rule as `rmNameOptions` on Visit
    Reports.

- **`Title` is the SAP Number, and `LinkTitle` is a READ-ONLY column whose
  display name is "SAP Number".** Write `Title`; writing `LinkTitle` is the
  403 that broke every Panel QC create. `MRB_SELECT` deliberately doesn't even
  ask for it.

- **`field_2` is labelled "Altronic Part Number", not its column's own "Old
  Part Number"** (Tim, 2026-09-21), and sits beside the SAP Number in the
  list. Exactly the call the Teradyne Log made for a column literally named
  `OldSAPNumber`: the user-facing name changed, the SharePoint column
  deliberately did NOT, because existing views and anything reporting off
  the list point at it. The domain key stays `oldPartNumber` to match.

  **Every label comes from `MRB_FIELDS`, never a string typed into a view.**
  The list column, the detail card rows (`label(key)` in `MrbDetailView`),
  the create form and the edit modal all read the same entry, so a rename
  can't leave two screens calling one field different things — which is
  precisely what a half-applied version of this rename would have done.

- **`Price Per Issue` = `Price Per Unit` × `Quantity` on every one of the 97
  live rows** — and on only 1,792 of 2,162 archive rows. All 370 exceptions
  are archive (partial credits, rounding, a few with quantity 0). So the rule
  is the *live process*, not a truth about the data: the form fills the figure
  in and lets you type over it, the detail page **flags** a stored mismatch,
  and nothing is ever recalculated over a stored value. Rewriting history to
  satisfy a rule it predates is not a fix.

- **Dates come back at 04:00Z / 05:00Z** — local midnight in US Eastern,
  daylight and standard — with three outlier rows at 22:00Z / 23:00Z. The
  shared `parseSpDateOnly` midday pivot reads all four correctly, which is
  precisely why that rule isn't a per-list offset. The three outliers shift
  forward a day under the pivot; at three rows out of 2,960 that is not worth
  a special case, but it is worth knowing before anybody "fixes" a date.

- **The comment column is `Communications` — PLURAL.** Every other list in
  ARC calls it `Communication`. Tim added it by hand on 2026-09-21 and named
  it that way; `MRB_COMMUNICATIONS_COLUMN` in `mrbFields.ts` carries the exact
  spelling, and writing the singular writes to a column that isn't there.
  Its shape was checked at creation and is correct — `allowMultipleLines`
  true (a single-line column would cap the thread at 255 characters),
  `textType` plain, and crucially **`appendChangesToExistingText` FALSE**,
  the setting that wiped FAIT 89's whole history.

  **VERIFIED BEHAVIOURALLY on 2026-09-21** (Tim): two comments posted on one
  entry, and the second replaced the stored value rather than doubling the
  thread. That check was not optional — Graph has reported this flag as
  `true` on FAIT however the column was created, and a PATCH setting it
  false was accepted without changing anything, so the API's answer alone
  proves nothing here. Re-do it if the column is ever recreated.

  **Don't confuse it with `field_11`**, which is *labelled* "Comments" and is
  a plain notes box — carried as `notes` in the domain specifically to keep
  the two apart, the same collision Cost Impact Notices has. `field_11` also
  holds migration junk (`[Legacy WHERE CAUSED: PRODUCTION]`) on archive rows.

  **So the thread's heading on this page is "Discussion", not "Comments"** —
  the one page in ARC where it isn't called Comments. `field_11` renders as
  a field labelled Comments on the Nonconformance card directly above, and
  two things called Comments on one page, one of which emails people and one
  of which doesn't, is a trap. A test query tripped over the same ambiguity
  before a user could. Don't "make it consistent" with the other detail
  pages without renaming the field first, which would mean renaming the
  SharePoint column.

- **The `Watchers` column may not exist yet, and the read copes.**
  `scripts/add-mrb-watchers-column.ps1` creates it, and that runs separately
  from any deploy — while **selecting a column a list hasn't got 400s the
  WHOLE read**, which would leave the entire register blank in between. So
  `listMrbEntries` asks for Watchers, retries once without it on failure, and
  remembers the answer for the rest of the page session (the
  `serverFilterUnavailable` shape from the Teradyne log). `mrbWatchersAvailable()`
  is what the detail page asks before offering the picker, and a watcher
  WRITE while unavailable is refused with the script's name in the message
  rather than a raw 400.

  Two things that are deliberate in that fallback: it only concludes the
  column is missing once the **slim read succeeds** (both failing means
  something else is wrong, not that watchers are gone), and a failure when
  the flag is already known propagates instead of retrying — a throttle or an
  outage must not silently read as "nobody is watching anything".

- **No assignee, so comments notify watchers and mentions only.**
  `commentNotifyRecipients` gets an empty `assignees` rather than standing
  something else in: an MRB entry is owned by the board, not one person.
  Auto-watch-on-mention resolves against the **PMO** site
  (`resolvePmoSiteUserLookupId`) — a lookupId is per site collection.

- **No admin gate and no roles** — any signed-in user can add an entry and
  record a disposition (Tim, 2026-09-21), matching Visit Reports and QC Time
  Tracking. SharePoint's list permissions remain the real boundary.

- **Panel department is a real boolean column, `PanelDepartment`**
  (BusinessIT#71, Tim, 2026-11-11) — marks an entry as coming from the panel
  department, for sorting and filtering in reporting. Added by
  `scripts/add-mrb-panel-column.ps1`, which writes and reads back Yes and No
  on a throwaway row. **It must run BEFORE the deploy that ships it**: it is
  an ordinary `MRB_FIELDS` descriptor, so it is in the `$select`, and
  selecting a column the list hasn't got 400s the whole read. (It is NOT in
  the Watchers fallback — folding it in would read a missing Panel column as
  a missing Watchers column.) Rules:
  - **Blank is No.** Every row from before the column reads false; there is
    no third "not answered" state, so the pills are `YesNoField` without
    `allowUnset`, and New Entry starts at No.
  - **A create always SENDS it**, `false` included (`buildMrbCreateFields`
    drops only `""` / `null`), so SharePoint's views read No, not blank. An
    edit sends it only when it changed (the diff).
  - **It shows as Yes / No everywhere**: the Nonconformance card, the
    register's Panel column (sort + value filter), the phone card, and both
    export formats. `?panel=yes|no` is the URL filter; anything else is
    ignored rather than matching nothing.
  Pinned in real mode in `api/mrb.panelDepartment.test.ts`.

**No delete**, in the UI or the module — an MRB entry records material that
was rejected and what was decided, and most of the list is retained history.
`mrb.test.ts` asserts the module exports nothing matching /delete|remove/.

**The meeting export** (`lib/mrbExport.ts` + `components/MrbExportModal.tsx`,
2026-10-20) — an **Export** button on the register, pressed before the MRB
meeting: a date window (presets or From/To, default last 30 days) as a
landscape PDF to print or an xlsx. Five rules, each pinned in
`mrbExport.test.ts`:

- **Two sections, Needs disposition then Decided**, oldest first, undated
  last, each with a cost total.
- **Every undecided live entry goes in by default, WHATEVER its date** — the
  backlog is what the meeting is for; a window-only pack would let an old
  undecided entry sit for ever. A checkbox keeps it to the window.
- **Decided entries go in only inside the window**, bounds inclusive — and
  not at all under **Needs disposition only** (`needsOnly`, Tim,
  2026-11-11), which leaves the Decided section out of the PDF entirely.
- **Archive rows never go in**, and the export ignores the tab and filters on
  screen — it reads the whole register.
- **Dates compare as `yyyy-mm-dd` keys** (`toDateInputValue`, UTC — MRB dates
  are midday UTC); the presets are LOCAL days ending today.

On the PDF the undecided rows leave Disposition blank, so the decision can be
written in; `rowPageBreak: "avoid"` keeps a row on one page.
The workbook has a Status column, real dates and numbers, a frozen header and
an autofilter.

**Each section is a Main plant table then a Panels table** (`splitByPlant`,
by the Panel department flag), and the PDF has NO Panel column; the workbook
has a **Plant** column ("Main plant" / "Panels") to filter on instead, rows
in the same order. An empty table is one line ("Panels (0) None."), never a
header over nothing.

**The PDF is laid out for the fewest pages that stay readable** (Tim,
2026-11-11) — `pdfColumns` / `pdfColumnWidths`:
- **Only the Reason wraps.** Every other column is MEASURED (`getTextWidth`
  at the table's own font, over every entry in the export, so all tables
  line up) and sized to its longest value up to a `cap`; Reason gets the
  rest. A value past its cap wraps, never truncates. If the others leave
  Reason under `MIN_REASON_WIDTH` (150pt), Description then Vendor give way.
  A header may wrap between words, never inside one; the column before Cost
  fits the foot's bold "Total".
- **No minimum row height**, so a row is exactly as tall as its Reason.
  (Write-in rows were 30pt, then 24pt; Tim chose short rows over them.)
- **Dates are mm/dd/yy** (`mrbShortDate`, UTC). The Altronic Part Number has
  its own column headed **"Old Material"** — the PDF only; screens keep the
  `MRB_FIELDS` label.
- **Needs disposition only drops the Disposition column** as well as the
  Decided section; with both sections, Disposition is a fixed 64pt.
- 28pt margins, a two-line page header, 7.5pt text.
A 34-backlog / 42-decided pack went from 5 pages to 4, and 2 with Needs only.
Check a change by rendering the PDF and LOOKING at it (PyMuPDF into the
scratchpad) — a test can't see a wrap.

**The register fits without scrolling sideways** (Tim, 2026-11-11):
`COLUMN_CLASS` in `MrbView`, shared by header and cell. Description takes the
width the others leave (`w-full` header, `max-w-0` cell) and truncates;
Vendor and Where Caused truncate at a fixed width; below `xl` Altronic Part
Number and Where Caused are hidden (they stay on the card, the entry and the
export). Checked by eye at 1100, 1280 and 1500px.

**On a phone the list is CARDS, not the table** — `MrbView` renders two
siblings over the same `shown` rows, a `sm:hidden` card list and a
`hidden sm:block` table, split at 640px. Nine columns don't fit a phone even
truncated. The `QcFormView` / `QcTimeTrackingView` shape, including the card
being a real `<button>` (nothing competes for the tap target here).
**jsdom has no breakpoints, so both render at once in a test** and every
entry's text appears twice — scope to the table or use `getAllBy*`.

**The search/filter panel is collapsed by default ON A PHONE ONLY.** The
toggle is `sm:hidden` and the panel `sm:grid`, so desktop is unchanged and
there is one piece of state rather than two behaviours. **An active filter
forces it open** and badges the count — a list narrowed by a filter nobody
can see is the invisible-filter trap the EIR status pills already paid for,
and worse here because the filter can arrive in a shared URL. Don't
"simplify" `filtersOpen` back to the bare `useState`.

2,960 rows is under the 5,000-item threshold, so the list is fetched whole and
filtered in the browser — which is what makes searching the Reason text for a
failure mode possible at all. It grows ~250 rows a year, so there is roughly
eight years of headroom before that needs revisiting; `MrbView` renders 150
rows with a "show all", and the filters, counts and cost total always run over
everything.

**`field_13` (Source Year) contains junk** — one row each of 2027, 2204 and
5025, obvious typos in the source workbook. It is read and shown but never
used to filter or group; the year filter derives from the MRB date.

**The dashboard card shares `superior-blue` with FAITs on purpose.** The
Supply Chain section's four existing cards already use all four brand tones,
so a fifth must repeat one, and these two are the pair worth pairing: both
are quality dispositions on inspected material. Repeating Cost Impact's red
would instead blunt "red means a cost change". Its count is **deliberately
not scoped by Mine/Company** — there is no person column to scope by — so the
`unit` reads "need a disposition", describing the register rather than the
reader.

### SRM Tool (Supply Chain, Altronic_PMO site)

Three lists on **`SITES.pmo`** — Suppliers List, Supplier Contact List and
Supplier Issue Tracker. Discovered live 2026-08-26; IDs in `src/api/config.ts`.
It replaces three "coming soon" dashboard/nav placeholders (Supplier List,
Supplier Contacts, Supplier Issue Tracking) with one tool, the same pattern
the CRM Tool used for Customers/Contacts/Special Pricing/Capacity.

| List | env / id | Shape |
|---|---|---|
| Suppliers List | `VITE_SP_SUPPLIERS_LIST_ID` — `7e4dc4a4-40bf-4abd-a939-1c5d313526d0` (531 rows) | the anchor |
| Supplier Contact List | `VITE_SP_SUPPLIER_CONTACTS_LIST_ID` — `efdb064b-be61-442e-9bae-f052569c3701` (566 rows) | `BPReference` lookup, single |
| Supplier Issue Tracker | `VITE_SP_SUPPLIER_ISSUES_LIST_ID` — `8b22d37a-a520-46a1-8935-8537c46e4b54` (1 row) | `BPReference` lookup, single |

**Suppliers List is the anchor; the other two have no top-level screen of
their own** (Ray, 2026-08-26: "Supplier list is the main source and
everything is tied to it"). Unlike the CRM Tool's Contacts/Pricing/Capacity —
which are simple quick-edit-modal CRUD — Supplier Contacts and Supplier Issue
Tracker each got **full Communication + Watchers threads** on this feature
(Ray: "add communication and watchers and attachments for all"), so a quick
modal has nowhere to put a comment thread. They render as **expandable inline
cards** on `SupplierDetailView` instead — `SupplierContactCard` /
`SupplierIssueCard` — the exact pattern Build Request Items use
(`BuildRequestItemCard`): collapsed is a summary row, expanded is every field
inline-editable plus its own watchers, attachments and comment thread.
`SupplierContactRedirect` / `SupplierIssueRedirect` mirror
`BuildRequestItemRedirect` — a contact/issue comment-notification email links
to `/supply-chain/supplier-contact/:id` or `/supply-chain/supplier-issue/:id`,
which looks the row up and forwards to
`/supply-chain/supplier/:supplierId?contact=:id` (or `?issue=:id`) so the
right card auto-expands and scrolls into view.

Six things about this list's columns:

- **A naming trap on Suppliers List**: the column labelled "Logistical
  Performance" is internally `QualityPeformance` — missing the second R, a
  typo baked in at creation — and the one labelled "Quality Performance" is
  `QualityPerformance`, correctly spelled. `toSupplier` reads both by their
  REAL internal names; getting this backwards silently writes the wrong
  number to the wrong sidebar line. Verified against live sample rows,
  2026-08-26.
- **`CoreCompetency` is a MULTI choice** (~59 real options, checkboxes
  display); `Status` is a single choice (Active / Phase Out / Archive /
  Indirect) — same single-vs-multi trap as the CRM Tool's Group/CustomerType.
- **`PrimarySupplyFocus` is STILL UNCONFIGURED, but it IS now mapped** (Ray,
  2026-09-09). Graph reports its choice list as the single placeholder value
  `["Choice"]`, with free-text entry allowed, and all 531 rows are blank —
  re-confirmed live on 2026-09-09, so this is not stale information. It was
  deliberately unmapped until Ray asked for it; it is now read and written as
  a plain **`string`**, NOT clamped to `SUPPLIER_PRIMARY_SUPPLY_FOCUSES`, so
  whatever real values Supply Chain configures later appear with no code
  change. The edit control is `suggest`, not `choice`, for the same reason: a
  picker would offer one meaningless option. **Swap it to `choice` +
  `SUPPLIER_PRIMARY_SUPPLY_FOCUSES` the day the column is configured**, and
  update that const and the SharePoint column together.
- **`PanelsOnly` ("Panels Only") is a real BOOLEAN**, added to the list by Ray
  before 2026-09-09 (it is absent from the 2026-08-26 snapshot). Blank
  genuinely means No — there is no third "unanswered" state — so it renders
  through `YesNoField` with the `noValue: "empty"` convention, and a create
  ALWAYS sends it, false included, or SharePoint's own views read the column
  as blank rather than No. Settable on the New Supplier form (it is known
  when a supplier is set up) and editable from the Details card after.
- **The four performance NUMBER columns are now the FALLBACK** — SAP's
  figures win wherever SAP scores the supplier (see "Supplier performance
  comes from SAP" below). They are still editable, through an "Edit scores"
  button that shows ONLY when the figures on screen are ARC's (Ray,
  2026-09-09, for the editing) — `SupplierPerformanceRate`,
  `QualityPerformance`, `QualityPeformance` and `AllDeliveries`. Two things
  about that panel: it renders **even when every
  score is null**, because gating it on `supplierPerformanceRate !== null`
  (as it did) left a supplier with no scores yet no way to enter the first
  one; and a null reads **"Not recorded"** rather than being hidden or shown
  as `0` — a score nobody has measured is not a score of zero, which is also
  why `inputToNumber` maps a cleared box to `null` and deliberately does NOT
  use `Number(v) || null` (that turns a genuine 0 into null).
  `FieldEditModal` gained a **`number`** field kind for these; it still
  carries values as strings like every other kind there, so the CALLER
  converts on save.
- **`Logo` is a modern SharePoint "Image" column** — it stores no binary of
  its own. The value is a JSON blob
  (`{"fileName":"Reserved_ImageAttachment_...","originalImageName":"..."}`)
  naming a reserved (hidden) attachment on the SAME item. Its Graph column
  type is unrecoverable from the `/columns` endpoint (no `hyperlinkOrPicture`
  block, no type key at all comes back), so `parseSupplierLogo`
  (`lib/supplierMapper.ts`) reads the item payload's own shape rather than
  any documented column contract. Rendering it (`SupplierLogo.tsx`) means
  matching that `fileName` against the item's real attachment list —
  `useAttachments("supplier", id)`, the SAME query `AttachmentsSection`
  already uses, so a supplier with a logo costs no extra LIST request beyond
  the one its Attachments card already makes. The reserved attachment DOES
  surface via SP REST the same way a normal attachment does — that part of
  the mechanism is confirmed live. Falls back to a plain icon tile whenever
  there's nothing to show: no `Logo` value, the attachments haven't loaded,
  or no attachment matches the filename.
  **`isReservedImageAttachment()`** (`api/attachments.ts`) filters this file
  out of every generic `AttachmentsSection` list — it isn't a user
  attachment, and deleting it through that generic UI would break the Logo
  column's reference. `SupplierLogo.tsx` is the one place that deliberately
  looks for it.
  **Two layered bugs before this actually worked**, both confirmed live
  2026-08-26 and both worth remembering for ANY future feature that embeds a
  SharePoint file inline rather than linking to it:
  1. **A bare `<img src={file.downloadUrl}>` does NOT work** — that
     `downloadUrl` is the plain absolute `ServerRelativeUrl` file link.
     An `<img>` fetch carries no Authorization header, and SharePoint's
     session isn't a browser cookie MSAL maintains either, so the request
     401s and renders a broken-image icon (Ray: "supplier logos aren't
     showing", every row showing one). The "Download" links elsewhere in
     `AttachmentsSection` get away with the same plain `<a href>` because a
     top-level navigation CAN follow an interactive login redirect; a
     passive image embed can't.
  2. **Routing that SAME file link through `spFetch` (bearer token
     attached) fixes the auth 401 and hits a SECOND wall**: the raw file
     link is served by SharePoint's file handler, not the `_api/` REST
     surface, and doesn't return CORS headers for a cross-origin `fetch()`
     from the GitHub Pages origin — so the browser still refuses to hand
     the response body back. This failed SILENTLY into the same fallback
     icon as bug #1, which is why it looked identical to "still not fixed"
     from the outside (Ray: "I know a bunch have actual images loaded but
     none are visible") even though the auth layer now genuinely worked.
  The actual fix: `fetchAttachmentBlob` (`api/attachments.ts`) takes
  `(parent, itemId, fileName)`, NOT a URL, and builds
  `AttachmentFiles/getByFileName(...)/$value` — an `_api/` OData endpoint,
  the SAME REST surface `listAttachments` / `uploadAttachment` /
  `deleteAttachment` already use successfully, so it carries whatever CORS
  configuration already makes THOSE work. `useAttachmentBlobUrl`
  (`hooks/useAttachments.ts`) wraps it in a query and hands `SupplierLogo`
  an object URL. **The lesson: prefer an `_api/` endpoint over a raw
  SharePoint file link for anything read programmatically (fetch, not
  browser navigation) — the file link works for links people click, and
  silently doesn't for code that reads the response.**
  **Shown in both places**: a small icon in the Suppliers list row, and a
  larger one in the Supplier detail header — only suppliers whose `Logo`
  field is actually set trigger the attachment fetch, so the 531-row list
  doesn't fire 531 requests on load.
  **Editable from the detail page** (Ray, 2026-08-27: "i also need to be
  able to update their logo files from arc") — `SupplierLogoEditor.tsx`
  wraps the plain `SupplierLogo` display with Change/Remove text links
  underneath it, kept as its own component so the LIST view (up to 150
  `SupplierLogo`s rendered at once) never pulls in the mutation hooks or a
  file input. `updateSupplierLogo(current, file)` / `clearSupplierLogo(current)`
  (`api/suppliers.ts`) write the OTHER direction of the same shape
  `parseSupplierLogo` reads: upload the file as an ordinary list-item
  attachment — the same `uploadAttachment` every other attachment in ARC
  already uses — under a `Reserved_ImageAttachment_` name (so it's excluded
  from the generic Attachments card, same as `isReservedImageAttachment`
  already assumes), then PATCH `Logo` to
  `{"fileName": <uploaded name>, "originalImageName": <file.name>}`. The old
  backing attachment (if any) is deleted best-effort AFTER the new one is
  live and the field repointed — never before, so a failed upload never
  leaves `Logo` pointing at a file that's gone.
  **Unverified against SharePoint's own native rendering of the column** —
  there's no documented write contract for a modern Image column, and this
  shape is inferred from what the column already held rather than a
  documented API (same caveat as the read side, above). It doesn't need
  that verification to be useful, though: ARC only ever reads this value
  back through `parseSupplierLogo` / `SupplierLogo.tsx`, which is exactly
  this shape, so ARC's own display works whether or not SharePoint's list
  UI also renders the update as a thumbnail. Worth confirming live before
  calling the write side fully done.
  A 5MB client-side size cap and an image-mimetype check
  (`SupplierLogoEditor.tsx`) reject an obviously-wrong pick before it burns
  an upload round trip — a mis-picked PDF or a multi-megapixel phone photo,
  not a hard SharePoint limit.
  `useUpdateSupplierLogo` / `useClearSupplierLogo` (`hooks/useSuppliers.ts`)
  invalidate BOTH the suppliers list query and the item's `useAttachments`
  cache (exported as `attachmentsKey` from `hooks/useAttachments.ts`
  specifically so a caller outside that file can do this) — the Logo tile
  and the Attachments card read from two different queries backed by the
  same underlying attachment store, and would otherwise disagree about
  what's on the item until something else happened to refetch one of them.
- **`Title`, `FirstName` and `LastName` are blank on every Supplier Contact
  row seen live** (566 rows) — every contact so far is identified by email
  alone. `supplierContactLabel` falls back through name → email → a numbered
  placeholder, the same shape as `faitLabel`.
- **`Status` and `Severity` on Supplier Issue Tracker are UNCONFIGURED
  placeholder choices** — Graph reports their choice lists as `["Choice 1",
  "Choice 2", "Choice 3"]`, literally, and the one live row uses "Choice 1".
  `SUPPLIER_ISSUE_STATUSES` / `SUPPLIER_ISSUE_SEVERITIES` in `types/task.ts`
  mirror whatever the list currently holds. **Update both the SharePoint
  column and these consts together** the day Supply Chain sets real values —
  until then the picker in `SupplierIssueCard` / `SupplierIssueFormModal`
  can only offer what SharePoint offers.

**`BPReference` needs BOTH halves in the `$select` — this is why contacts
"weren't showing up"** (Ray, 2026-09-09). Supplier Contacts and Supplier
Issues each hang off Suppliers List through `BPReference`, a **single**
lookup, and Graph returns a single-value lookup as a bare
`BPReferenceLookupId` rather than the expanded friendly-name object. Both
reads asked for `BPReference` ALONE, so the id never arrived, every row
mapped to `supplierId: null`, and `SupplierDetailView`'s
`contacts.filter(c => c.supplierId === supplier.id)` matched **nothing** — on
566 real contacts. The rows and their lookups were fine the whole time (live
samples carry 353, 496, 476); the read simply never requested the column the
mapper reads.

This is the SAME trap already documented under "A single-person column needs
BOTH halves selected" — it is not person-specific, it applies to every
single-value lookup — and `Suppliers List` itself had the latent version of
it on `AssignedBuyer` and `PointofContact`, both fixed in the same pass.
Graph also hands the id back as a **string** (`"353"`), which is why the
mappers go through `toInt`.

**That pass fixed only the `$select` for `AssignedBuyer`, not the mapper —
so Assigned Buyer still "didn't save" until 2026-11-03.** `toSupplier` read
`parseSinglePersonField(f.AssignedBuyer)` alone, so a buyer that saved read
back as nobody. The write was also broken: `ensurePersonLookupId(...)
?.lookupId ?? null` cleared the column whenever `ensureuser` couldn't answer.
The fix is the full three-step for a single-person column: a local
`personOrLookup` in `supplierMapper.ts` that reads either shape;
`attachSupplierPeople` naming the buyer from the PMO User Information List
(best-effort, `User #n` otherwise); and `resolveAssignedBuyer` in
`api/suppliers.ts` (Graph-first `resolvePersonLookupId`, REFUSES rather than
writing `null`). A newly assigned buyer is also folded into Watchers in the
SAME PATCH (watchers re-read first; clearing the buyer removes nobody), the
house assign-path rule. `getSupplier` now returns null only on a 404. Pinned in
`api/suppliers.assignedBuyer.test.ts` (real mode), each half checked by
removing it and watching the test fail.

**None of it is visible from mock mode**, which is why `supplierContacts.test.ts`
passed throughout. `api/srm.bpReference.test.ts` forces `USE_MOCK: false` and
asserts the request shape; each case was verified by reintroducing the bug and
watching it fail. A new lookup column on any list gets a real-mode `$select`
test or it isn't covered.

**The supplier on a new contact is PICKABLE** (Ray, 2026-09-09) —
`SupplierContactFormModal` still receives the supplier it was opened from and
prefills it (the detail page is the only entry point today, so the common case
costs no extra clicks), but it is a `SingleSelect` over every supplier rather
than a fixed prop. Re-pointing a contact previously meant editing the row in
SharePoint. It is **required**: a contact with no `BPReference` belongs to no
supplier and appears on no screen, since every one of them scopes by that
lookup — so the form refuses the save and says so.

**Supplier Contact List didn't have Communication or Watchers** — added for
ARC on 2026-08-26 via `scripts/add-supplier-contact-columns.ps1` (mirrors
`add-fait-columns.ps1`). Suppliers List and Supplier Issue Tracker already
had both. **Same append-changes gotcha as FAIT**: Graph reports
`appendChangesToExistingText: true` on the newly-created Communication
column even though the request explicitly asked for `false`, and a PATCH
correcting it afterward is accepted without error and changes nothing. Not
yet verified behaviourally (post two comments, confirm the second replaces
rather than doubles) — do that before trusting a real-mode comment thread on
this list.

**Contact Category** (BusinessIT#80, Katie Fleming, 2026-11-24) —
`ContactCategory`, a single strict choice (Quality / Accounting / Customer
Service), added by the same `add-supplier-contact-columns.ps1` (which also
tops up the choices on an existing column and write/read-back checks a
throwaway contact). A drop-down beside Status on the contact card and the
Add contact form, a chip on the collapsed row. Four rules:
- **Live choices** (`listSupplierContactCategoryChoices`, fallback
  `SUPPLIER_CONTACT_CATEGORIES`), and `category` is a plain `string`, so a
  category added in SharePoint shows with no deploy; `withCurrentChoice`
  keeps a held value in the card's picker.
- **The column came after the list**: every read asks for it and, on a 400
  only, retries without and remembers (`readWithCategory`, the MRB Watchers
  arrangement); a write naming it is then refused, naming the script. Run
  the script BEFORE the deploy anyway.
- **A create leaves it out when blank**; `null` clears it on an edit.
- Pinned in `api/supplierContacts.category.real.test.ts` (fallback verified
  by breaking it).

**Comments follow the full house rules** — `commentNotifyRecipients` (not
ECN's narrower mention-only rule), `autoWatchFromMentions` against
`resolvePmoSiteUserLookupId` (PMO site, same resolver Gray Market Requests
uses), and `autoWatchers()` on create so the creator (and a supplier's
Assigned Buyer) starts out watching. All three entities use this — Suppliers,
Supplier Contacts and Supplier Issues alike — unlike the CRM Tool, where
Customer Notes deliberately uses the narrower ECN-style rule because that
list has no Watchers column and no per-entity assignee.

**Delete is per-entity, not uniform**: Supplier Contacts have one (a contact
who left is removed, an address-book entry) via `useDeleteSupplierContact`;
Suppliers and Supplier Issues do NOT — a supplier is the anchor other rows
point at (deleting one would orphan them; Archive/Phase Out its Status
instead), and an issue is a record that something happened, closed by
resolving it rather than removing it, the same call as Gray Market Requests
and FAITs. `suppliers.test.ts` and `supplierIssues.test.ts` assert their
modules export nothing matching /delete|remove/.

**The Dashboard's `Suppliers` card carries no count at all** (Ray,
2026-08-27) — it went from "not scoped by Mine/Company" to a plain
description card, matching the CRM Tool's `Customers` card (see that note
below) and Open Orders Report / Visit Reports: a register you open to look
something up doesn't need a headline number, and `AssignedBuyer` being a
genuine assignee-style field here didn't change that call. `DashboardView`
no longer even queries `useSuppliers` for this card — don't re-add the
query just to feed a count nobody asked to see back.

**"Supplier Onboarding" is a plain external link to Medius** (Ray,
2026-08-27) — `MEDIUS_SUPPLIER_DIRECTORY_URL` in `SuppliersView.tsx`, next to
New Supplier. Medius (`app.medius.com/cooperservices/...`) is Cooper's
separate SaaS tool for onboarding a new supplier onto SAP; this is nothing
more than a link that opens it in a new tab — **there is no data connection
between the two today**. A Power Automate flow — built and owned OUTSIDE
ARC, since ARC has no backend to host one — is the planned path to sync a
newly-onboarded Medius supplier into Suppliers List automatically, landing
it in front of ARC's SRM Tool the moment it's created rather than needing
someone to key it in twice. That flow doesn't exist yet; when it does,
nothing on ARC's side needs to change, since ARC only ever reads whatever is
in the list. Medius exposes a public REST API with an OpenAPI/Swagger spec
(`api.medius.com/api/swagger/stable`) suited to Power Automate's Custom
Connector feature, but there's no certified or independent-publisher Medius
connector in Microsoft's Power Platform connector list — whoever builds this
imports the spec directly. See the chat history around 2026-08-27 for the
fuller checklist (API access on Cooper's Medius contract, credential type,
push vs. poll, rate limits, sandbox, IP allowlisting) — none of that is
ARC's concern, but it's worth keeping the answer in one place rather than
re-deriving it.

**The Suppliers list header is icon+title in one row, buttons in another —
not five siblings of one `flex-wrap` row** (Ray, 2026-08-27, screenshot on
iOS: the description paragraph rendered one word per line in a near-zero-
width column). Adding the Medius link gave the header row a `flex-1` text
block competing with TWO button-width flex items under `flex-wrap`; the
wrap-point calculation ran across every child at once, so the buttons'
combined width left the text block's share of its line too narrow before it
dropped alone to the next line. Grouping the icon+title+description into
their own inner `<div>` (full-width on mobile, `flex flex-col` container)
and the two buttons into a second inner `<div>` means each row only ever
sizes against its own content — a new button next to New Supplier should go
in that second `<div>`, not back onto one shared row with the title block.

#### Supplier performance comes from SAP — Fabric first, ARC's scores as the fallback

Tim, 2026-10-22. The four scores and SAP's A / B / C class come from the
Fabric warehouse table **`tbl_arc_supplier_performance`**, on the GraphQL
API as **`tbl_arc_supplier_performances`**. It was created misspelt
(`…_perfomance`) and Tim renamed it on 2026-10-22; the old name no longer
answers (both checked with a live query). `SAP_SUPPLIER_PERFORMANCE_TABLE` in
`api/supplierPerformance.ts` is the one place it is spelled. Columns:
`BP_NUMBER` (text), `VENDOR_NAME`, `SUPPLIER_GROUP` (Production /
Packaging), `PERIOD_YEAR`, `SUPPLIER_PCT`, `QUALITY_PCT`, `LOGISTICAL_PCT`,
`ALL_DELIVERIES`, `CLASSIFICATION` (A / B / C). Pieces:
`lib/supplierPerformance.ts` (pure), `api/supplierPerformance.ts`,
`hooks/useSupplierPerformance.ts`, `components/SupplierClassChip.tsx`.

What the live data looked like (2026-10-22): **321 rows, one per BP number,
all PERIOD_YEAR 2026**; 306 of the 531 suppliers matched on BP number (304 of
the 526 Active), 17 SAP vendors have no supplier in ARC, 3 rows have no
LOGISTICAL_PCT. Where both existed, the typed SharePoint scores were older
than SAP's and disagreed with them.

Seven things that are load-bearing:

- **The whole table is read ONCE** (paged by `endCursor`, 1,000 a page), cached
  30 minutes, and matched in the browser. One request serves the list and
  every supplier page. A cursor that never ends throws rather than handing
  back a partial table, which would quietly put ARC's figures on suppliers
  SAP does score.
- **`supplierPerformanceFor` is the ONE rule**: SAP's row when the BP number
  matches, else the four SharePoint columns. The list and the detail page
  both call it, so they can't disagree.
- **Matched on BP number, SAP's zero padding ignored** (`supplierBpKey`, both
  sides). A blank BP number matches nothing.
- **Several years per supplier → the latest PERIOD_YEAR wins.** The table
  holds one year today; it is per year by design.
- **A missing figure is `null` ("Not recorded"), never 0** — 0 would read as
  the worst score.
- **Nothing is shown as THE answer while SAP is being asked** — the sidebar
  says "Checking SAP…" and the list cell "…". Showing ARC's older figures
  first and then swapping them is the flicker this avoids.
- **Edit scores shows only when the figures on screen are ARC's** (SAP has
  no row, or SAP couldn't be read). SAP's figures are read-only in ARC. A
  failure says why once (`describeSupplierPerformanceFailure`); on the list
  that line replaces the per-row `*` that otherwise marks ARC's scores.

**Who can read it is Fabric's call**, not ARC's: Tim set up a purchasing role
on the GraphQL API item (2026-10-22). Somebody without it gets a 403 and
ARC's own scores, with a sentence saying so. There is no ARC roles list for
this, deliberately — the figures aren't sensitive, and two places deciding
access is how they drift.

**Real mode only.** `SUPPLIER_PERFORMANCE_LIVE = !USE_MOCK`; the demo reads
`MOCK_SAP_SUPPLIER_PERFORMANCE` (invented figures; suppliers 25 and 29 have
a row, 30 deliberately hasn't, to show the fallback). `VITE_FABRIC_IN_DEMO`
is the Pricing Calculator's switch and does not reach this. Pinned in
`api/supplierPerformance.real.test.ts` (the table name, paging) and the two
`*.performance.test.tsx` view tests, verified by disabling the SAP-first rule.

#### Core Competency comes from what SAP says we buy — a one-time backfill

Tim, 2026-11-24: 528 of 531 suppliers had no Core Competency. **The choices
ARE SAP material-group texts** (T023T `WGBEZ60`; "Magnetics - Transformers,
Ferrite, Choke, Inductor, etc" was split into four), and every PO line has a
material group, so `scripts/backfill-supplier-core-competency.ps1` fills it:

- **`-PlanTo <dir>`** reads `sap.EKKO` → `sap.EKPO` → `sap.T023T` in the
  mirrored S/4 database (`db-s4-altronic-prod-roundhouse`, Fabric SQL
  endpoint, an `az` token on the connection; deleted lines out) and writes
  `core-competency-proposal.csv`. A group counts at ≥ 10% of the supplier's
  PO spend, top 3. Groups whose text isn't a choice go through the script's
  `$GroupToChoices` table; the rest are named in `unmappedTop`, never
  guessed. The folder must be OUTSIDE the repo (supplier spend).
- **`-Csv <reviewed.csv> [-Apply]`** applies the `proposed` column as a
  reviewer left it. It writes ONLY a supplier still blank on a fresh read,
  refuses a row whose id is now another BP or that names any value the live
  column doesn't declare (the whole row, never half), sends the
  `Collection(Edm.String)` annotation, reads every write back, and writes a
  results CSV. `-Limit n` to try a few first.

- **`-UpdateChoices [-Apply]`** fixes the column FIRST (the apply refuses a
  value the column doesn't declare): adds Packaging, Raw Material, Freight,
  Machinery & Equipment and Services, and replaces "Casting / Steel Chemical
  Connectors" — three choices glued into one — with "Casting / Steel".
  Keeps every other choice, sorts A–Z, keeps checkBoxes, reads it back, and
  refuses to retire a choice any supplier still holds.

Supply Chain's decisions (2026-11-24): a ONE-TIME fill after they scrub the
CSV (a live feed from Medius/SAP is a possible phase 2); add the five
choices; 10% / top 3 is a fair start; the magnetics rows are reviewed by
hand (SAP has one group for what the column splits four ways — the plan
fills only "Magnetics - Transformers"). A `USE ONLY IF…` parent group is
mapped only where the parent alone says what we buy (raw material, freight,
service, machinery); **PRODUCT, **AUXILIARY MATERIAL and the rest stay
unmapped. With the five: 457 proposed, 71 still unmatched (Electro magnets,
Valves, Keypads, Ignition coil, coating, the vague parents).

**ARC reads the column's LIVE choices and keeps whatever a row holds**
(`listSupplierCoreCompetencyChoices`, `coreCompetencyOptions`). The mapper
used to CLAMP to `SUPPLIER_CORE_COMPETENCIES`, so a choice added in
SharePoint vanished from ARC and the next edit — a whole-array write —
erased it. That const is only the fallback now; a new choice needs no
deploy.

**The website shows under the supplier's name** (Tim, 2026-11-24): a link
opening in a new tab (`websiteHref` / `websiteLabel` in
`lib/supplierColdCalls.ts`), plain text for a value that isn't an address
(four live rows read "PERMANENTLY CLOSED"), and Add website — opening
Details — when blank.

#### The Cold Call Log — suppliers we don't do business with yet

BusinessIT#79 (Katie Fleming, via Feature Request #52; Tim's decisions,
2026-11-24). `SupplierColdCallsView` at `/supply-chain/cold-call-log`, reached
from its own Dashboard card (Supply Chain, cooper-green beside Suppliers — Tim:
"I don't want them to have to go into suppliers first"), a **Cold Call Log**
button on the Suppliers list, and the Departments menu. One list on `SITES.pmo`, **Supplier Cold Call Log**
(`VITE_SP_SUPPLIER_COLD_CALLS_LIST_ID`, **no default** — unset, the screen
says it isn't set up), created by `scripts/create-supplier-cold-call-list.ps1`
(idempotent, `-WhatIf`, write/read-back check including a second Notes write
to catch Append Changes). Columns: `Title` (shown Company, required),
`Website`, `Commodity`, `ContactName`, `ContactEmail`, `ContactPhone`, `Notes`
(multi-line plain). Five rules:

- **Commodity is free text** (Tim), not the Suppliers List's Core Competency
  choices.
- **The contact is plain text**, never a person column — a person at another
  company isn't in this tenant's directory.
- **Anyone signed in adds, edits and DELETES** (Tim: "anyone edits"). It's an
  address book of companies we might call, the Supplier Contacts arrangement,
  not a record of something that happened. A 404 on delete counts as done.
- **It links to nothing.** An entry has no BP number, so no lookup to the
  Suppliers List; a company that becomes a supplier is onboarded through
  Medius as usual. "Convert to supplier" wasn't asked for.
- **Edits are diffed** against the cached row (an unchanged save sends
  nothing), and `websiteHref` links only http(s) — a bare `acme.com` gets
  `https://`, anything else (`javascript:`, text with spaces) stays text.

Pinned in `lib/supplierColdCalls.test.ts`, `api/supplierColdCalls.real.test.ts`
(request shapes, real mode) and `views/SupplierColdCallsView.test.tsx` (the
row wiring verified by mapping the unsorted list and watching it fail).

### Cost Impact Notices (Supply Chain, ALTRONICSALESTEAM site)

`6b75ab59-8da8-49b6-a8b1-6abbb8f988f8` (env `VITE_SP_COST_IMPACT_NOTICES_LIST_ID`)
on **`SITES.salesTeam`** — a **Supply Chain** feature living on a Sales-site
list, the same arrangement as Gray Market Requests on PMO: that's where the
list has always been ("Cost Impact Portal"), and the Sales Team grant already
covers it. 31 rows at discovery. Schema discovered live 2026-08-27 —
`scripts/cost-impact-portal-schema.json`.

Supply Chain raises one of these to tell Sales/Engineering/Purchasing that a
purchased part's cost has changed — the old price, the new price, the delta,
and how soon the change bites (Ray, 2026-08-27: "This portal is used by the
supply chain team to notify everyone involved in sales and costing that a
specific purchase part is experiencing a cost increase").

Five things about this list's columns:

- **`OriginalCost` / `NewCost` are TEXT columns, not Currency** — decimal
  strings like `"604.50"`, kept as strings on the way in and out rather than
  parsed to a number and reformatted, which would risk disagreeing with
  whatever SharePoint actually stored. `formatCost()` in
  `CostImpactNoticeDetailView.tsx` renders them as currency for display only.
- **`Delta Cost` IS a genuine SharePoint calculated column**
  (`=[New Cost]-[Original Cost]`), read-only, despite its two inputs being
  text columns — SharePoint still does the subtraction. `toDelta()` in
  `costImpactNoticeMapper.ts` parses whatever Graph returns; `null` means it
  hasn't computed yet (a brand-new item) rather than zero. The detail view
  mirrors the same subtraction client-side after an edit so the sidebar
  doesn't show a stale figure until the next refetch lands.
- **`WhereUsed` holds SharePoint rich text** — the same `<div
  class="ExternalClass…">` wrapper as EIR's and Gray Market's field of the
  same name — so it renders sanitised and writes through `toStoredRichText`.
- **`Comments` is a free-text notes column, not the comment thread.** ARC
  calls it `notes` in the domain (`CostImpactNotice.notes`) specifically to
  keep it apart from `comments` (the `Communication` thread) — the same
  column name collision every list with both a notes field and a
  Communication field would otherwise create.
- **`Year_x0020_Issued` is calculated** (`=CONCATENATE(YEAR(Created))`),
  read-only, shown but never written — the same treatment as ECN's and Gray
  Market's own calculated columns.

**No Watchers column, so the comment thread follows the ECN rule, not the
house rule** — `costImpactNoticeCommentRecipients` in `lib/mentions.ts`
notifies the submitter (Graph's item-level `createdBy`, since the list has
no requester column of its own) plus anyone @-mentioned, and nobody else. No
auto-watch on a mention either. The detail page states this rule out loud
above the composer, the same as `EcnDetailView`.

**Every create ALSO emails a fixed intake list** — `COST_IMPACT_NOTICE_ALERTS`
(env `VITE_COST_IMPACT_NOTICE_ALERTS`), defaulting to Keith Brooks, Ray White,
David Bell, Matthew Traina, Mark Balent and Katie Fleming (Ray, 2026-08-27).
This is a SEPARATE mechanism from the comment thread above: nothing watches
the list itself, so a raised notice used to have no way to reach the people
who need to act on a cost change the moment it's raised — the same intake
pattern as Gray Market Requests and FAITs. `lib/costImpactAlerts.ts` builds
the emails (pure, testable); `fireNewCostImpactNoticeAlert` in `api/email.ts`
sends them, wired in `useCreateCostImpactNotice`'s `onSuccess`. The email
carries the cost figures the alert exists for (Supplier, SAP Number, Original
Cost, New Cost, Delta, Time of Impact) — blanks dropped, same rule as Gray
Market's intake alert.

**No delete** — a notice is a record that a cost changed and who was told
about it; a superseded one is a new notice, not a correction to the old one,
the same call as ECNs. `costImpactNotices.test.ts` asserts the module exports
nothing matching /delete|remove/.

**`TimeofImpact` is required and has 3 choices, so it's pills, never a
dropdown** — Immediate / Near Future (<6 mo) / Future (6+ mo) — per the
cross-cutting "a short choice list is pills" rule. Being required, the New
Notice form's pills omit `allowUnset` (nothing is selected until picked,
validation catches the empty) — but `FieldEditModal`'s shared choice-pills
renderer always offers "Not set" for a `choice` field, so editing this one
after creation CAN blank it and the write is refused by SharePoint. That gap
is accepted for now rather than teaching the shared modal a per-field
required flag for one column.

`autoWatchFromMentions` in **`src/api/autoWatch.ts`** is shared by all six
comment threads. It used to be a private copy in five department hooks.

The copies looked identical and were not: each resolved a cold-start mention
against **its own site** — `resolveCurrentUserLookupId` (Engineering),
`resolvePmoSiteUserLookupId` (PMO), `resolvePanelSiteUserLookupId` (Panels). A
site user lookupId is per site collection, so sharing them naively would have
written a wrong (or non-existent) user into the person columns on Operations,
Panels and Gray Market. `resolveLookupId` is therefore a **required
parameter** — a new caller has to say which site it means.

### SCNs — Supply Chain Notices (Supply Chain, ALTRONICSALESTEAM/SCN subsite)

`1d7401c5-1751-430c-a0ab-38991f07120a` (env `VITE_SP_SCNS_LIST_ID`, with that
value as the documented default — it gates nothing) on **`SITES.scn`**, a NEW
registry entry: the **SCN subsite of ALTRONICSALESTEAM**
(`https://coopermachineryservices.sharepoint.com/sites/ALTRONICSALESTEAM/SCN`,
env `VITE_SP_SCN_SITE_ID` / `VITE_SP_SCN_SITE_URL`). It is a **subsite of
`salesTeam`** — same site collection `dd86bf69-…`, so it **shares salesTeam's
`Sites.Selected` grant** exactly as `salesOrderEntry` does, and `scn →
salesTeam` is in `SITE_PARENTS` so a refused salesTeam locks it too. A
**Supply Chain** feature on a Sales-site list (Ray, 2026-10-07: "This should
be under SUPPLY Chain for now"), the same arrangement as Gray Market Requests
on PMO and Cost Impact Notices on salesTeam. Discovered live 2026-10-07 —
`scripts/scn-dashboard-schema.json` is the snapshot (`discover-list.ps1`
gained an `scn` site for it). **That snapshot is GITIGNORED**
(`scripts/*-schema.json`), so the `scnFields` / `scnMapper` tests INLINE the
live column list and a sample row rather than importing it — an import passes
locally and fails the deploy, the `buildRequestItems.multiChoice.test.ts`
lesson. Re-run the script if the columns change.

**The display name and the URL name have drifted.** The list is called **SCN
Dashboard** and its URL segment is `Progress tracker list`. Match it by id,
never by URL name — `discover-list.ps1` matches on display name, URL name OR
the webUrl's trailing segment for exactly this reason.

An SCN records a product or part being **obsoleted** (`OBS`), **phased out**,
raised as an **EECR**, or plainly notified: what it is, which part numbers it
covers, the reviews done against the master list / price list / where-used /
sales history, and the outcome (final disposition, LTS / LTB dates).

**The columns are DATA** (`src/lib/scnFields.ts`), the Gray Market shape — one
descriptor table drives the mapper, `$select`, write payload, the four detail
cards (Notice → Parts → Review → Outcome), the create form and `FieldEditModal`.
The main reason that table exists: **four internal names say the wrong thing**.

| Internal name | Actually is |
|---|---|
| `Progress` | **Product** — the product name, set on all 142 rows; nothing to do with progress |
| `Priority` | **Category** — a choice of `OBS` / `PHASE OUT` / `EECR` / `Notification`; nothing to do with priority |
| `PartsEffected` | **Old Number** — the superseded part number(s), often several, one per line |
| `EOLExpires` | **LTS Expires** — the last-time-SUPPORT date, paired with `LTBExpires` |

Also: `Title` is the **SCN#** (app-generated, never typed — below);
`CustomerRef_x0023_` is "Customer Ref#"; `Sign_x002d_off_x0020_status` is
"Sign-off status"; `Task_x0020_List` is "Task List". **Every label comes from
`SCN_FIELDS`**, never a string typed into a view, so the list, the cards, the
form and the edit modal can't call one column two things.

Nine things that shape this feature:

- **Three MULTI-choice columns, all `displayAs: checkBoxes`** — `ProjectStatus`
  (Immediate Phase Complete / Analysis Phase Complete / Inventory Mgmt Phase
  Complete / Final Obsolescence Complete), `PreliminaryReviews` (Master List /
  Price List / Where Used Reviewed, Service Team Review Completed) and
  `SecondaryReview` (Service / Master List / Price List / Sales History Review
  Completed). Graph reports all three as `type: "choice"`, SINGULAR, and the
  live rows carry ARRAYS — the Build Request Items trap exactly. They are
  written through `annotateMultiChoiceFields` with the `Collection(Edm.String)`
  annotation and cleared with an annotated `[]`, never `null`; a bare array is
  a bare `400 invalidRequest` naming no field (see "A MultiChoice column needs
  the annotation"). They RENDER as **checklists of four boxes** — these are
  progress checklists, like the Build Request item checklists, not Yes/No
  questions, so they are deliberately not `ChoicePills`. Pinned in real mode
  (`USE_MOCK: false`) on all three columns, since none of this is visible from
  the mock branch.
- **Three MULTI-person columns** — `AssignedTo` (45 set, 3 with more than one
  person), `Owner` (135 set, 2 with more than one) and `Watchers`. All three
  go through `multiPersonField` (the two-key `Collection(Edm.Int32)` shape),
  and the people are resolved **against the salesTeam COLLECTION ROOT, not
  `SITES.scn`** — `resolvePeopleLookupIds(SITES.salesTeam, SP_SCN_SITE_URL,
  people)`. A lookupId is per site collection and the hidden User Information
  List lives on the collection's root web; a subsite has none of its own to
  read. So the Graph-first half asks the root's directory and the `ensureuser`
  fallback hits the SCN subsite's own REST root (the `customerNotes.ts` shape,
  which reads no directory at all). `useCurrentUser()` resolves against
  Engineering (see "A lookupId is valid on ONE site"), so every incoming id is
  re-resolved by email. **Not verified live yet** — one real-mode write and a
  read-back is the check. Because all three columns are MULTI-value, Graph
  expands them in full on read and `parsePersonField` handles it — there is NO
  `User #n` attach step here, unlike the single-person lists. Comments follow
  the FULL house rules — `commentNotifyRecipients` with assignees =
  AssignedTo ∪ Owner, `autoWatchFromMentions` against
  `resolveScnSiteUserLookupId`, and `autoWatchers()` on create so the creator,
  assignees and owners start out watching.
- **`Communication` and `Watchers` EXIST but were EMPTY on every one of the
  142 rows.** Graph reports `appendChangesToExistingText: false` on
  Communication, which is the right answer — but Graph said the same of FAIT's
  column while the setting was genuinely ON (and wiped FAIT 89's thread), and a
  PATCH correcting it is accepted without changing anything. So **verify
  BEHAVIOURALLY before trusting a real-mode thread**: post two comments on one
  SCN and confirm the second REPLACES the stored value rather than doubling it.
  Not yet done at the time of writing.
- **Dates are stored at 22:00Z / 23:00Z** — local midnight in the site's
  regional timezone, summer and winter, the same tenant quirk as Visit Reports
  and Gray Market. `EOLExpires` (LTS Expires), `LTBExpires` and
  `FixtureReview` are date-only; the shared `parseSpDateOnly` midday pivot
  reads them and `toSpDateOnly` writes them, through `DateField` only. Only
  two rows held an LTS date at discovery and none held the other two.
- **`Task_x0020_List` is a HYPERLINK column, and it is the SCN's ENGINEERING
  TASK** (Ray, 2026-10-07: "task should be a choice from SCN based on
  engineering tasks"). A lookup is impossible — the Project Task List is in
  another site collection — so the right panel's **Engineering task** picker
  offers every Engineering task and `setScnTask` writes the hyperlink itself:
  `{ Url: <the task's ARC URL>, Description: <its numbered title> }`
  (`lib/scnTasks.ts`). That reads correctly in SharePoint's own views, and
  `linkedScnTaskId` recognises ARC's own links to route them in-app. Three
  rules: it is **its OWN PATCH**, never folded into another write — a Hyperlink
  column is the fragile kind, and a refusal must cost only the link (the
  EIRReference lesson); it is **never in the create POST** (Hyperlink columns
  400 at creation), so the New SCN form doesn't offer it; and **the 38 legacy
  Planner links are left alone** until somebody picks a task for that SCN —
  they still show, as an external "Planner:" link under the picker.
- **`ApprovalStatus` is REQUIRED on create** (`Approved` / `Denied` — 139 /
  3). SharePoint refuses a blank, so the New SCN form's pills carry NO "Not
  set" option and validation catches the empty — the Cost Impact `TimeofImpact`
  arrangement. Two options → pills, per the ≤3 rule. `Priority` (Category) has
  four options, so it is a `ChoiceSelect`, not pills.
- **`Sign-off status` is FREE TEXT holding NAMES** — "David Bell", "Keith
  Brooks/David Bell", "Pending". It is kept as a plain text field. **Do not
  invent a choice list for it**: there is no column behind one, and the values
  are whoever signed, as typed.
- **`ProjectReference` is a plain TEXT column, filled from ENGINEERING's
  Project References** (Ray, 2026-10-07). It can't be a lookup — the Projects
  list (`6280c711-…`) is on Altronic_Engineering, another site collection — so
  ARC offers the Projects list as a choice and stores the project's TITLE
  (`lib/scnProjects.ts`, the `project: true` descriptor flag). The match back
  to a project is by title, case-insensitive; a project renamed after it was
  picked stops matching, still shows as text, and stays in the picker marked
  "(not an Engineering project)" so a save can't silently clear it. No FK on
  the About diagram, since nothing in SharePoint enforces it. Picked on the New
  SCN form and in the right panel (saves on pick).
- **Project Reference and the Engineering task live in the RIGHT PANEL, not
  on the Outcome card** (Ray, 2026-10-07) — both are `section: "Sidebar"`, so
  no card or card editor renders them.
  `Notes` is a running dated log people type into (118 rows) and stays a plain
  textarea; `Description` is set on every row and holds no HTML.
- **`YEAR` is a text column ARC writes on create**, derived from the SCN#, and
  it drives the list's Year filter. `createdBy` / `createdDateTime` come from
  Graph's item level and show as "Raised by".

**Numbering — `nextScnNumber()` in `lib/scnNumber.ts`.** The live titles
tell the whole story: `2020-001 … 2020-022`, `2021-001 … 2021-007`, `2022-001 …
2022-016`, `2023-001 … 2023-012` — a THREE-digit sequence that restarted each
year — then from 2024 a **GLOBAL running sequence padded to FOUR**: `2024-0064
… 2024-0094`, `2025-0095 … 2025-0127`, `2026-0128 … 2026-0148`. The rule for a
new number is `${currentYear}-${pad4(max 4-digit sequence seen across ALL
titles + 1)}`: only titles matching `^\d{4}-(\d{4})$` feed the max, so the
legacy 3-digit per-year numbers are IGNORED rather than mis-read as a sequence
that would make the next number `2026-0023`. With no 4-digit title at all it
starts at `0001`. Pure and tested, the `nextEirNo` / `nextGrayMarketLogNo`
shape — including their caveat that two people creating in the same second
can land on the same number. The create form shows the number it will get as
read-only text; Title is never in a PATCH.

**Edits are DIFFED against the row the edit started from** —
`useUpdateScnFields` takes `{ id, patch }` only; it captures the pre-patch row
in `onMutate` (a WeakMap keyed on the variables object, falling back to
`getScn(id)` when the row isn't cached) and `updateScnFields(id, changes,
previous)` sends only the columns that changed, the Visit Reports / MRB
mechanism. Nothing changed → nothing sent, `previous` returned. Two of the 142 rows carry a blank
Category and `Priority` is `allowTextEntry: false`, so re-sending everything
blind is how a save on an unrelated card gets refused for a column nobody
touched.

**The list opens on OPEN SCNs, not All** — 128 of the 142 live rows are
CLOSED, so opening on everything buries the work. An absent `status=` means
Open (not CLOSED / Cancelled; a blank status counts as open), `?status=All` and
each single status are pills, and the counts on the pills are over the set
filtered by the OTHER axes. `isOpenScn` / `SCN_CLOSED_STATUSES` in
`components/scnAtoms.tsx` is the ONE definition of "open", shared by the chip,
the Open pill and the Dashboard card's count, so they can't disagree. The
Dashboard card is `cooper-green`, shared with Suppliers: the Supply Chain
section's five cards already use all four tones, and green pairs SCNs with the
SRM tool — who supplies us, and what they tell us is going obsolete. The card
shows a COUNT (it is a work queue), not a description — `TypeCard` renders one
or the other.

**No delete**, in the UI or the module — an SCN is a controlled notice of what
was decided about a part, the same call as Gray Market, FAIT and Cost Impact.
One that no longer applies has its `SCNStatus` set to `Cancelled` (3 rows are).
`scns.test.ts` asserts the module exports nothing matching /delete|remove/.

**No role gating** (Ray didn't specify per-field roles) — any signed-in user
can raise, edit, comment and watch. SharePoint's list permissions remain the
real boundary. No intake alert either; nobody asked for one. The generic
`fireFieldChangeAlert` on an `SCNStatus` change reaches watchers plus
AssignedTo ∪ Owner, with `to !== from` as the guard.

**The data at discovery**: 142 rows, fetched WHOLE and filtered in the browser
(far under the 5,000-item threshold — it grows ~20 a year). SCN Status: 128
CLOSED, 3 WIP, 5 Customer Phase Out, 2 LTB in process, 1 On Hold, 3 Cancelled;
a new SCN defaults to `WIP`. Category: 134 OBS, 6 PHASE OUT, 2 blank. 71 rows
have attachments (kind `scn` in `api/attachments.ts`). The list renders 150
rows with "Show all"; filters, pill counts and the Year filter always run over
everything. On a phone it is cards (`sm:hidden` + `hidden sm:block`, the MRB
shape — jsdom renders both, so tests use `getAllBy*`).

**The older "SCN LOG" list is deliberately OUT OF SCOPE.** Its snapshot
(`scripts/scn-log-schema.json`) was taken alongside; it is a legacy log, 40 of
its 98 titles overlap the Dashboard, and wiring it would put two registers of
the same notices in front of people. Don't wire it without a decision.

#### SCN Documents library

Ray, 2026-10-07: from SCNs, "access the documents folder… create subfolders,
see subfolders, edit files, add files directly in ARC". `ScnDocumentsView` at
`/supply-chain/scns/documents`, linked by a **Documents** button on both the
SCNs list header and an SCN's detail page. Pieces: `api/scnDocuments.ts`,
`hooks/useScnDocuments.ts`, `views/ScnDocumentsView.tsx`.

- **The library is the DEFAULT drive of `SITES.scn`** ("Documents", live
  2026-10-07 — root holds ARCHIVE, EECR, General, Inventory Review Reports, LTB
  Analysis, SCN, Single Use Reports and four loose files; the mock mirrors it).
  Every URL is `/sites/{SITES.scn}/drive/…`, the shape `lib/listAccess.ts`
  reads as a DRIVE refusal, and the screen has its OWN `APPS` entry
  (`needsDrive: true`, no lists) so a refused library locks it — and only it;
  the SCN list is unaffected. Without that entry `appForPath` resolves the
  route to SCNs.
- **The folder is `?folder=<driveItemId>`** (absent = root), so Back, a refresh
  and a shared link land in the right place. The breadcrumb reads the folder
  ONCE for its `parentReference.path` (ancestor NAMES), then resolves each
  ancestor's id by path in parallel — cheaper than walking up one dependent
  request at a time.
- **Edit = the file's `webUrl` in a new tab.** For Office files
  (docx/xlsx/pptx/doc/xls/ppt) that is Word / Excel / PowerPoint for the web,
  which edits the file IN PLACE in SharePoint — nothing to upload back. The
  button says "Edit in Office" for those and "Open" for anything else.
- **Download goes through the item's pre-authenticated
  `@microsoft.graph.downloadUrl`** (the Open Orders arrangement), never the
  webUrl — a background fetch of a SharePoint page carries no sign-in on a
  phone. Not Graph's `/content` through `graphFetch` either: that helper reads
  the body as text and would corrupt a binary.
- **Conflict rules — nothing is ever overwritten.** A new folder POSTs with
  `conflictBehavior: fail`, and a 409 becomes "A folder called X already exists
  here."; names are checked client-side first (`scnFolderNameProblem`:
  `" * : < > ? / \ |`, leading/trailing space or full stop). An upload goes
  through the shared `uploadToDriveTarget` (chunked above 4 MB, 250 MB cap)
  with `rename`, so a second "SCN FLOW.pdf" lands as "SCN FLOW 1.pdf".
- **Several files upload ONE AT A TIME** with per-file progress; one failure
  doesn't stop the rest, and each failure is toasted through
  `describeListWriteFailure`.
- **Rename and delete — any signed-in user, no admin gate** (Ray,
  2026-10-07: "Go ahead and allow delete and rename"). SharePoint's own library
  permissions are the boundary, as for upload and new folder; a refusal goes
  through `describeListWriteFailure` with `permission: "editing"` (rename) or
  `"deleting"` (delete). Both buttons sit on every row, table AND phone card.
  `scnDocuments.test.ts` used to assert NO delete/rename export; it now asserts
  EXACTLY `deleteScnDocument` + `renameScnDocument` — inverted deliberately.
  - **Delete = `DELETE /drive/items/{id}`, which MOVES the item to the SCN
    site's recycle bin** — a folder together with its contents — restorable
    for 93 days. There is no permanent delete in ARC. **A 404 resolves** (it's
    already gone, which is what was asked for); anything else throws.
  - **The confirm names the item. A folder that still holds items says how
    many (`childCount`) and needs its name typed back**, exact and
    case-sensitive (the Parts List delete pattern); a file or an EMPTY folder
    is a plain confirm. Not optimistic: the row stays until SharePoint answers,
    and a refusal refetches.
  - **Rename = `PATCH /drive/items/{id}` with `{ name,
    "@microsoft.graph.conflictBehavior": "fail" }`** (fail is also Graph's
    PATCH default). A 409 becomes "A file or folder called X already exists
    here." — never a silent replace or "X 1". A name case-sensitively EQUAL to
    the current one sends nothing; a case-only change IS sent. Names are
    checked first by `scnItemNameProblem(name, "file" | "folder")`
    (`scnFolderNameProblem` remains as the folder wrapper).
  - **A FILE's rename pre-selects only the STEM**, so typing keeps
    `.docx`; changing or dropping the extension shows a warning ("Changing the
    extension can stop the file opening") but is allowed. Escape closes the
    dialog and stops there (the house rule).
  - **A rename keeps the drive-item id**, so ARC's `?folder=` links survive it;
    a SharePoint link pasted into an SCN comment by PATH does not. Both writes
    invalidate EVERY `scn-documents` listing and `scn-documents-path`
    breadcrumb, since a renamed folder is a crumb in every breadcrumb below it.
- **Caveat:** a 403 on a WRITE (creating a folder, say, by somebody with
  read-only access) flows through the global MutationCache learner like every
  other refused write, and marks the drive denied for the session — "Check
  again" clears it.

### Application Photos (Customer Service / Sales, ALTRONICSALESTEAM site)

BusinessIT#48 (Ray, 2026-10-19): "Add this folder structure and capability in
ARC for this location, including subfolders, deletion, changes, and
attachment removal. It will serve as a storehouse for pictures", then "users
can also upload or take photos directly in that tool if they are on their
phone or iPad". `ApplicationPhotosView` at `/sales/application-photos`, under
Customer Service / Sales (menu + a `cooper-green` Dashboard card — all four
tones were taken, and green pairs it with Sales Documentation, the other
Sales folder). Pieces: `api/applicationPhotos.ts`,
`hooks/useApplicationPhotos.ts`, `lib/cameraPhoto.ts`.

- **The folder is `General/A-Application Photos` in the DEFAULT drive of
  `SITES.salesTeam`** — read off Ray's screenshot (Documents › General ›
  A-Application Photos). It is the shared `driveLibrary` engine rooted at
  that folder, the Supply Chain Files arrangement exactly: subfolders,
  upload (chunked above 4 MB, `rename` on a clash — never overwrite),
  download, rename and delete (recycle bin, 93 days), no admin gate. Its own
  `APPS` entry (`needsDrive`, `drivePath`) locks just this screen when the
  library or folder is refused. **ARC never creates the folder**, and it was
  not checked live at build time — a missing or renamed folder shows the
  "couldn't load" notice naming the path.
- **Take photo is DriveLibraryView's opt-in `takePhoto` prop**, a second
  hidden input with `accept="image/*"` and `capture="environment"` (the rear
  camera). It shows only on a TOUCH screen (`hasTouchCamera`, `(pointer:
  coarse)`): on a desktop `capture` is ignored and the button would just be a
  second Upload. The other three libraries don't pass the prop and are
  unchanged. Upload files still offers the photo library on iOS.
- **A camera photo is RENAMED to when it was taken** (`renameCameraPhotos`):
  `Photo 2026-10-19 14-52-03.jpg`, local time, no colons (SharePoint refuses
  them), ` (2)` for a second from one capture. An iPhone hands every camera
  shot over as `image.jpg`, so without this the folder fills with image.jpg,
  image 1.jpg … The bytes and type are untouched.
- **It opens as a photo GALLERY** (Ray, 2026-11-24: "a photo gallery a user
  can preview before clicking to open the image") — DriveLibraryView's
  opt-in `gallery` prop (`components/PhotoGallery.tsx`,
  `hooks/useDrivePhoto.ts`). Folder tiles first, then a picture tile per
  file; a click opens a PREVIEW over the page (larger picture, ← → through
  the folder's files, Open / Download / Rename / Delete; Rename and Delete
  close the preview and open their dialog). `?view=list` is the table, and
  folder links carry it. A tile asks for its picture only once it comes near
  the screen (`useNearScreen`; with no IntersectionObserver everything counts
  as visible, but the test setup's stub never fires, so tile pictures don't
  load in tests — the preview's does).
- **Where a picture comes from** (`photo()` in `api/driveLibrary.ts`):
  - **SharePoint's thumbnail first**: `items/{id}/thumbnails?$select=medium|large`
    gives a `*.svc.ms/transform/thumbnail?…` link. Checked live 2026-11-24:
    it is **401 with no token** (so a plain `<img src>` can't work), answers
    CORS `*` with `authorization` allowed, and the Graph `/content` endpoint
    only 302s to it. So `fetchSharePointThumbnail` (`api/sharepoint.ts`)
    fetches it with a SILENT SharePoint-resource token.
  - **It is UNPROVEN which token that service accepts** — it refused the
    Azure CLI's Graph and SharePoint tokens, and the CLI's tokens are refused
    by SharePoint anyway (even the pre-signed download link 401'd for them,
    though that link works in ARC). So:
  - **Any failure falls back to the whole file** via `download()` (the
    Download button's pre-authenticated link, proven), and the refusal is
    remembered for the session (`thumbnailsRefused`) so a folder doesn't ask
    once per tile. A browser that can't show the file (HEIC on Chrome) shows
    the broken-picture icon; Open still works.
  - **Check in the live app which path it takes** (DevTools → Network: a
    `svc.ms/transform/thumbnail` 200, or `download.aspx` per tile). If it's
    always the fallback, the thumbnail token is the thing to fix.
  - Pictures are cached per item + size + modified time; object URLs are
    revoked on unmount. The demo draws invented SVG landscapes.
- Pinned in `applicationPhotos.photo.real.test.ts` (thumbnail, fallback, the
  remembered refusal — verified by removing it), `applicationPhotos.real.test.ts` (`USE_MOCK: false`),
  `ApplicationPhotosView.test.tsx` (the camera button only on a touch
  screen, and the rename — verified by removing it) and `cameraPhoto.test.ts`.

### Insourcing Quotes (Customer Service / Sales, PMO site)

BusinessIT #37. A tool that takes the FINAL cost of each part being quoted —
material, labor, overhead — and turns it into a selling price, and where
Sales, Engineering, Supply Chain and Operations discuss the quote and get
buy-in, beside the customer's data package; it outputs a customer PDF.
**Customers never use it; they only receive the PDF.** Routes:
`/sales/quotes`, `/sales/quotes/:id`, `/sales/quotes/customers`,
`/sales/quotes/roles`, lazy-loaded, with `QuotesNav` across all four.
`docs/INSOURCING-QUOTING-DESIGN.md` is the design, and its section 13 (the
build contract) wins wherever it differs from the sections above it — EXCEPT
where this section says the 2026-10-29 rework changed it (no components,
final cost per line). The pricing maths is ported from Ray's
AltronicQuoteTool (AQT).

Four lists on **`SITES.pmo`**, created by `scripts/create-quote-lists.ps1`
(readable internal names, idempotent, `-WhatIf`), off the site navigation:

| List | env | Shape |
|---|---|---|
| Quotes | `VITE_SP_QUOTES_LIST_ID` | the header; attachments ON (the customer's data package, supplier quotes) |
| Quote Assemblies | `VITE_SP_QUOTE_ASSEMBLIES_LIST_ID` | quote LINES; `QuoteRef` single lookup; `Cost` (material), `LaborCost`, `MaterialOverheadPct`, `TargetGM`, `TargetPrice`, `EstimatedEAU`; attachments OFF |
| Quote Customers | `VITE_SP_QUOTE_CUSTOMERS_LIST_ID` | `CustomerCode` unique; `Note` = the customer notes |
| Quote Roles | `VITE_SP_QUOTE_ROLES_LIST_ID` | Title = email, `PersonName`, `Roles`, `Note` |

**None of the four has a default in `config.ts`**, and `QUOTES_CONFIGURED`
needs all four. Unlike EIR Roles, a default here is not a lockout risk — an
unset Quote Roles list means NOBODY has access — but the lists must exist and
the roles list be populated before anyone is admitted, so turning the feature
on is a deliberate act. All four are in `deploy.yml`'s named list and
`vite-env.d.ts`.

#### The 2026-10-29 rework — final cost per line, no components

The first review (2026-10-27) asked for CSV component import, alternates per
component and more. Ray's call afterwards: **no CSV import, and no component
breakdown** — "this tool would take the final cost of a part for material,
labor and overhead then generate a selling price. This tool would give the
ability to comment and discuss and get buy-in from other departments."

- **A line carries `Cost` (MATERIAL — the column predates labor and keeps its
  name so existing rows read), `LaborCost` and `MaterialOverheadPct`
  (overhead as a % of MATERIAL).** Unit cost = material × (1 + overhead/100) +
  labor; **labor carries no overhead**. Blank material, labor or overhead
  count as 0; a total that isn't > 0 is "no cost entered".
- **A new line starts at 18% overhead** (`DEFAULT_QUOTE_OVERHEAD_PCT`) — a
  FORM default only. A stored blank still reads as 0; an edit shows what is
  stored.
- **The Quote Items list and the Final assembly / Part split are gone from
  ARC.** `api/quoteItems.ts`, `useQuoteItems`, `QuoteItemFormModal`, the
  `quoteItem` attachment parent and `VITE_SP_QUOTE_ITEMS_LIST_ID` were
  deleted. The list and Quote Assemblies' `LineType` column stay in
  SharePoint, unread; the script reports them as retired and never deletes.
  A line priced from components before the rework reads as "no cost entered"
  until its material and labor are typed in — only the dummy Motor Tech data
  was affected.
- **No alternates feature** — there are no component rows to hang one on.
  Alternates are a header-level table instead (below).
- **Per-line threads were NOT added.** Discussion is the quote's, and supplier
  quotes go in the quote's attachments.

**Customer notes** — Quote Customers' `Note` column, relabelled "Customer
notes", shows on every quote for that customer (the Quote card) and under the
picker on New quote (`CustomerNotes` in `QuoteFormModal`). Internal, never
printed. Displayed live, never copied into the quote, so editing a
customer's notes reaches every quote at once.

**Customer reference / description** — `CustomerReference` (text) on Quotes,
on the header form, printed under PREPARED FOR on the PDF, and a sortable
column (no value filter — free text) in the quotes list, which the search
covers too.

**Customer type** (Ray, 2026-10-30) — `CustomerType`, a strict choice
(`QUOTE_CUSTOMER_TYPES`: Cooper / Arcline / External) on Quotes; pills with
Not set on the header form, shown on the Quote card, and a Type column in
the quotes list with a Customer type filter (`?type=Cooper`, `?type=none`
for quotes with none set). `toCustomerType` reads
anything else as null; null clears. Internal, never printed. Change the
const and the script's choice list together — SharePoint refuses a value the
column doesn't declare.

**Target & volume** (`QuoteTargetSummaryCard`, Ray, 2026-10-30) — each LINE
carries the customer's `TargetPrice` (currency) and `EstimatedEAU` (number,
whole ≥ 1 — `parseEau` reads anything else as null), both optional, entered
on the line form. Per line, not per quote: a quote is several parts, each
with its own target and volume.

**The card shows EACH PART ON ITS OWN, never totals** (Ray, 2026-11-24): one
block per line with a target or an EAU set, led by the customer's part number
(else ours), with its target, our price, vs target, EAU, annual revenue and —
for `canSeeCost` — GM % and GM $. A line with neither is left out and counted
in a note. The quote-level totals `quoteTargetSummary` still computes are not
shown on the card; the quotes list's **Annual Revenue** column (it replaced
"Total" the same day, when Created and Expires also left the list) is
`quoteTargetSummary(lines).annualRevenue`. Don't put totals back on the card.

**A target can be given in EUROS** (Ray, 2026-11-24) — `TargetPriceEur` and
`EurUsdRate` (both Number) on Quote Assemblies, optional. The form has ONE
target box and a USD / EUR choice ("target can be either USD OR EUR"); in
EUR the rate box appears and the dollars are shown (`eurToUsd`: € × rate, to
the cent). The rate defaults to `DEFAULT_EUR_USD_RATE` (1.12, the 2026
average) on a new line; a line with a euro target opens in EUR with its own
rate, so changing the default never re-prices an old line. All three are
stored; everything else reads `TargetPrice`. A USD target = both euro
columns null (switching a EUR line to USD clears them).

**Each quote has a PROJECT FOLDER** (Ray, 2026-11-24) — a folder directly
under `General/IC Quotes` in the PMO Documents library (where the PDFs are
saved too), in a card above Attachments. Pieces: `api/quoteFolders.ts`,
`hooks/useQuoteFolder.ts`, `components/QuoteProjectFolderCard.tsx`. Rules:
- **The quote stores the folder's NAME** in `ProjectFolder` (text on Quotes),
  not an id, so the link reads in SharePoint too. A new rev copies it, and
  `quoteFolderFor` also finds it on another rev of the same base, so a rev
  made before the folder existed still shows it. A folder renamed or moved in
  SharePoint 404s; the card says so and offers "Link a different folder".
- **Two `driveLibrary` configs, no new Graph code**: one rooted at IC Quotes
  (list folders to link; create one, `conflictBehavior: fail`), and one
  rooted AT each quote's folder (`quoteFolderLibrary(name)`, cached per
  name; its hooks from `quoteFolderHooks(name)`, cached too). The card's
  breadcrumb therefore never goes above the quote's folder. Navigation is
  card state, not the URL.
- **Creating or linking needs the quote EDIT right**, asked inside
  `useSetUpQuoteFolder`'s mutationFn BEFORE the folder is created (verified
  by removing it). A folder created but not linked says so, so nobody makes
  a second. Subfolders and uploads are open to every quote role, like
  attachments; rename and delete are left to SharePoint.
- **`ProjectFolder` came after the list was live**, so `listQuotes` /
  `getQuote` select it and, on a 400 only, retry without and remember
  (`quoteFolderColumnAvailable`); a write naming it is then refused naming
  `create-quote-lists.ps1`, and a create leaves it out. Pinned in
  `quotes.projectFolder.real.test.ts`.

**Quote page styling** (Ray, 2026-11-24): field labels are `text-accent`
(red; section headings stay grey), and sections are tinted by MEANING —
`SECTION_TONE` in QuoteDetailView: green = what we sell at (Quote total,
each line's quoted-quantity panel), blue = the customer's targets (Target &
volume, with its part blocks on plain surface), yellow = Alternates. Tints
only, never coloured text; checked by eye in both themes.
The two columns came after the list was live, so `listQuoteAssemblies` /
`readAssembly` select them and, **on a 400 only**, retry without and remember
(`quoteAssemblyEurColumnsAvailable`); a write naming them is then refused,
naming `create-quote-lists.ps1`. Pinned in `quoteAssemblies.eur.real.test.ts`.

`quoteTargetSummary` (lib/quotePricing.ts) is the maths:
- **Our price is the unit price at the line's QUOTED quantity** (the
  Subtotal's tier), not the base price.
- Annual revenue = that price × EAU; annual cost = unit cost × EAU; GM $ =
  the difference; GM % is weighted over the totals, never averaged.
- A total includes only the lines that HAVE the figure, and the card says how
  many have no EAU, so a partial total never reads as the whole quote. A line
  with a price but no cost counts in revenue, never in GM.
- The quote-level "vs target" compares only lines with a price, a target AND
  an EAU, weighted by volume. Positive = ABOVE their target; the chip says
  "above" / "below" in words, colour only as a tint.
- GM % and GM $ are cost — `canSeeCost` only. Price vs target and revenue
  are sell-side and show to viewers.

The card also holds **Project context** — `ProjectContext` (plain multi-line
note) on Quotes, edited through the card's Edit button (`FieldEditModal`).
NOT behind the Sent guard: it is internal collaboration, like the links.
None of the card is printed, and `QuotePdfModel` has no field for any of it.
A new rev copies all four.

**Linked work** (`QuoteLinksPanel`, the right panel) — `EngineeringTaskId` /
`OperationsTaskId` are **NUMBER columns** holding the task's item id, and
`EngineeringProjectRef` / `OperationsProjectRef` hold a project TITLE. The old
`EngineeringTaskLink` / `OperationsTaskLink` Hyperlink columns are left unread
— Graph can't write a Hyperlink column at all (see "Hyperlink columns"), so
`setQuoteLinks` was deleted. Each pick saves at once through
`useUpdateQuoteFields` (diffed, `editQuoteGate`), and is NOT behind the Sent
guard — a link is collaboration. A stored value the lists no longer offer
stays in its picker, marked (`withStoredValue`). A linked task gets an Open
link. Links never print.

**Alternates** (`QuoteAlternatesCard`, Ray, 2026-10-29) — `Alternates` JSON
on Quotes. Each row has a free-text `designator` (the part, "5a" — the first
column of the working sheet, added 2026-10-30) and EXACTLY three options (`QUOTE_ALTERNATE_SOURCES`,
`padSources`), each `{ manufacturer, partNumber, leadTime }`, plus a free-text
`reason` for choosing the alternate. Deliberately no part # / description
column — Ray asked for only those. Typed, or pasted from Excel
(`parsePastedAlternates`: tab-separated, [Designator |] Mfr 1 | Mfr part # 1
| Lead time 1 | … | Lead time 3 | Reason, extra columns joined into the
reason, rows ADDED below). A first line with two or more header-looking cells
(Designator, MFR, Lead Time…) is the header: skipped, and its first cell says
whether a designator leads (not a manufacturer → yes). With no header, 11+
cells means a designator, 10 or fewer means none. The whole table prints on a page of its own after the quote; a
portrait page can't fit eleven columns, so the PDF shows Designator |
Alternate 1 | Alternate 2 | Alternate 3 | Reason (the screen says Option 1–3), each option cell stacking manufacturer, part # and "Lead
time: …" (`alternateSourceCell`). No rows, no page. Behind the Sent guard (it
prints). **A value ARC can't parse is `alternatesCorrupt`**: shown as an
error, not editable, and `updateQuoteFields` REFUSES a write over it
(`AlternatesUnreadableError`); a new rev starts with an empty table and a
warning. The ECN checklist rule. The column was briefly `LeadTimes` (Part # |
Description | Lead time | Reason) on the branch and never reached
SharePoint.

**These columns must exist before v0.209.0 deploys** — `CustomerReference`,
`CustomerType`, `ProjectContext`, `Alternates`, `EngineeringTaskId`,
`OperationsTaskId`, `OperationsProjectRef` (Quotes), `LaborCost`,
`TargetPrice` and `EstimatedEAU` (Quote Assemblies) are `$select`ed, and selecting a
missing column 400s the WHOLE read. Re-run `create-quote-lists.ps1` against
the live lists first; it only adds what's missing.

**SAP part numbers are `####-####-##`** (10 digits, 4-4-2, e.g.
1003-0114-40) on lines — `lib/sapPartNumber.ts` is the ONE
place: `formatSapPartNumber` dashes as you type (digits only, max 10),
`sapPartNumberProblem` allows blank or exactly 10 digits. The forms format and
validate and store the DASHED form; **the mapper reads whatever is stored**
(no reformat on read or write), so a legacy value displays as saved. NOT the
customer's SAP sold-to (`CustomerNumber`), which stays free text.

**Roles** — `lib/quoteRoles.ts` is the ONE place the rules live, asked by
every control AND inside every `mutationFn` through `useResolveQuoteAccess`
(the roles list awaited via `ensureQueryData`, never a render-time flag — the
Parts Roles / CMMS pattern). Each tag implies the ones below it.

| | `viewer` | `quoter` | `manager` |
|---|---|---|---|
| See quotes and sell / break prices; comment, attach, watch | yes | yes | yes |
| See and edit material, labor, overhead, a line's target GM, margin | — | yes | yes |
| Create and edit quotes, lines, alternates, links, revs; generate the PDF | — | yes | yes |
| Set Won / Lost / Expired | — | — | yes |
| Create and edit customers; manage the roles list | — | — | yes |

- **The Dashboard card AND the Departments menu entry sit under SUPPLY
  CHAIN for now** (Ray, 2026-10-09; card in ajax-yellow). The routes stay
  `/sales/quotes`, so links already sent in comment emails keep working.
- **No role = no access** — the Dashboard card and menu entry stay hidden. The
  opposite of EIR Roles' fall-open: nobody quoted in ARC before this, so falling
  closed takes nothing away, while falling open shows the company cost and
  margin.
- **ARC admins get NO quote access**, only the right to manage the roles list —
  so a list nobody holds `manager` on is never locked from the inside, but being
  an ARC admin is not a reason to see commercial cost.
- **Hiding cost and margin from a viewer is UI-ONLY.** Graph still returns
  those columns and the bundle is public, so a viewer with dev tools can read
  them. A separate restricted cost list was considered and **deliberately not
  built**; SharePoint list permissions are the real boundary. Don't describe
  the viewer role as securing cost — the Manual says this plainly too.

**Statuses come from the LIVE column** (Ray, 2026-11-24, when Draft was
removed and Waiting on labor / Waiting on customer / Waiting on material
quotes / Revisiting COGS / Engineering Task in process were added in
SharePoint). `listQuoteStatusChoices` → `useQuoteStatusChoices` reads the
`Status` choices; `QUOTE_STATUSES` is only the fallback (and the demo's).
Four rules:
- **`QuoteStatus` is a `string`, read AS STORED** — an old "Draft" (one live
  quote had it) is kept and shown, offered in its own picker
  (`withCurrentChoice`) and as a list pill, never re-read as something else.
- **A new quote and a new rev start with NO status** (`""`, left out of the
  create POST): the column has no default and isn't required. The list has a
  "No status" pill (`?status=none`) while any quote has none; a `""` write
  clears the column (`null`).
- **Outcomes are still `QUOTE_OUTCOME_STATUSES`** (Won / Lost / Expired —
  manager only); every other status is a working one any quoter sets. The
  Dashboard's open count is "latest rev with no outcome".
- **The Sent-edit guard and the save-PDF prompt still key on the literal
  `"Sent"`** — renaming that choice in SharePoint breaks both.

**Pricing — `lib/quotePricing.ts`, pure, the single source of truth.** GM is
`(price − cost) / price`.

- **A line's `unitCost`** = material × (1 + overhead/100) + labor
  (`lineCostBreakdown`, which also hands the worksheet the overhead in
  dollars). Overhead is a real cost, so GM is measured on loaded cost.
- **`computedPrice` = `roundCents(unitCost ÷ (1 − targetGM/100))`** — the
  margin applied ONCE, to the line's total, rounded ONCE, there. Null (with a
  named problem — "No target GM set for this line.", "No cost entered — enter
  the material and/or labor cost.", …) when the cost is unknown or the GM is
  missing or not `0 < GM < 100`. Worked example, pinned: material $520 + 18%
  ($93.60) + labor $85 = $698.60 at 40% → **$1,164.33**.
- **`roundCents` trims the cents figure to 12 significant digits before
  rounding**, so `57.195 ÷ 0.6` (floats as 95.32499…) rounds to 95.33. A bare
  `Number.EPSILON` nudge was too small above ~1.
- **`ManualPrice` overrides** the computed price (and may stand with no target
  GM, in which case the missing-GM problem is not raised); GM is recomputed
  from it, and the worksheet marks it so it is never mistaken for the computed
  one. A target GM edit re-syncs `CustomerPrice` exactly like a manual price.
- **The quote's GM is WEIGHTED over the totals, never averaged across lines**:
  `(Σ price − Σ unitCost) ÷ Σ price`.
- **Quantity breaks (up to three) are on the LINE**, stored as JSON in
  `PriceBreaks`. Each tier is `roundCents(price × (1 − discount))` with cost
  held fixed, so GM falls at volume; the base tier is `1 – (firstBreak − 1)`.
- **`CustomerPrice` is STORED** so SharePoint's own views and exports can show
  it, and re-stored by the hooks after any line change —
  `quotePricing` recomputes it every time; never trust the stored value over it.
- **Every line has a QUOTED QUANTITY** (`QuotedQty`, Ray, 2026-10-09: "defaults
  to ONE piece and is never blank") — a whole number ≥ 1; the mapper reads a
  missing/invalid value as 1 and a create always sends it. `tierForQty` picks
  the tier whose min ≤ qty ≤ max; **Subtotal** (`lineTotal`) =
  `roundCents(tier unit price × qty)`, with cost/profit/GM at that qty. The
  quote's **Total** (`quoteTotal`) = Σ Subtotals — null only while a line
  can't be priced, which `priceQuote().problems` names. The worksheet shows
  Qty / Unit price / Subtotal on every line to EVERYONE (sell figures) and the
  Total card; QuotesView's Total column is `quoteTotal`. `totalPrice` (one of
  each at base) still exists but nothing shows it.
- **Display — `lib/quoteMoney.ts`**: every DERIVED money value (overhead,
  total cost, line cost, price, profit, tiers, totals) shows exactly 2
  decimals; a TYPED material or labor cost shows up to 4 only when sub-cent
  precision was entered
  (`formatUnitCost`). Display only — the maths keeps full precision. A
  walkthrough once showed "$18.795"; that's what this rule is for.
- **The AQT "user price" layer is DEFERRED** (channel discount, round-up to a
  dollar, which price the customer sees): no columns for it. It can be added
  later without disturbing anything, because it applies once, on the line.

**Numbering — `IQ-<CUSTOMERCODE>-<####>-R<rev>`** (`lib/quoteNumber.ts`), e.g.
`IQ-COO-0042-R1`. The sequence is **GLOBAL** (one counter, not per customer),
so two customers can never collide, and **next = highest base + 1, never
count + 1** (the Operations task numbering lesson). `Title` carries **Enforce
Unique Values**: two simultaneous creates → the second is refused, ARC
refetches, renumbers and retries **ONCE**, and any other error surfaces
unchanged. `QuoteBase` and `Rev` are separate columns so revs sort together.

**`isUniqueValueRejection` (`lib/quoteMapper.ts`) is UNCONFIRMED against a
live refusal.** It matches SharePoint's documented wording ("duplicate
values…", `nameAlreadyExists`) and deliberately NOT a bare 409, which is also
`resourceModified`. If a real duplicate surfaces as a raw error instead of a
retry, that function is the place to look.

**Customer codes** (`lib/quoteCustomerCode.ts`) — 2–5 characters, proposed
from the first significant word of the name (punctuation, "The", "Inc"
ignored), **frozen at creation**: renaming a customer never changes its code
or any quote number. On a clash the form shows it and offers candidates
(`COP`, `COO2`) for the manager to choose — **never a silently appended
digit**, because a clash often means a duplicate customer, which is also why
names are compared case- and punctuation-insensitively. `CustomerCode` has
Enforce Unique Values; the in-app check only gives the friendly message first.
**Only a manager creates or edits customers**, and a customer is **retired**
(`Active`), never deleted — quotes point at it. `CustomerNumber` is TEXT so
SAP leading zeros survive. The edit form says **Status: Active / Retired**,
not a bare Yes/No under "Active" — on 2026-11-24 a new customer was retired
by mistake in the same edit that typed "TBD" as its number, then looked
missing everywhere. The customer list shows EVERY customer, retired ones
marked (no "Show retired" toggle — a hidden row can't be switched back). Only
New quote's picker leaves retired ones out, and it NAMES them, with a link to
the customer list.

**Revisions.** Two actions: **New rev** (`api/quoteRevisions.ts`) copies the
header (customer reference, alternates and links included, all in the create
POST) and every line forward as NEW rows, carries the
comments (original author and timestamp, oldest-first, tagged "carried over
from R1" — the EIR promotion rule) and copies attachments with
`copyAttachments`; the old rev is never touched, so each rev keeps exactly
what was sent. Only the header is fatal; everything after it is best-effort
and COLLECTED into warnings naming what didn't come across — making a real R2
look failed is how somebody creates R3 to "retry". **Update in place** edits
the current rev; on a **Sent** rev it first asks "This rev was sent to the
customer. Update R1 anyway, or create R2?" — both allowed, the choice just
made deliberate. **The latest rev is DERIVED** (highest `Rev` for a
`QuoteBase`), never stored, so there is no "Superseded" status to drift.

**The PDF** (`lib/quotePdfModel.ts` → `lib/quotePdf.ts`):

- **Real, selectable text drawn with jsPDF + AutoTable**, not AQT's
  html2canvas screenshot; built-in Helvetica, the Altronic PNG mark;
  **dynamically imported**, so it is not in the main bundle.
- **Built ONLY from `QuotePdfModel`**, a customer-facing type with no cost,
  material, labor, overhead, margin or discount fields. One mapper builds it and the printer
  accepts only the model, so a future edit cannot print cost — the field
  doesn't exist where the printer can reach it.
- **Leak tests** generate a PDF from distinctive cost and margin values,
  extract its text and fail on any of them or the words "cost", "margin",
  "markup". That works only because the text is real.
- **`BudgetaryText`, `QuoteNotes`, `CustomerReference` and the Alternates
  rows are the only customer-visible free text**, typed on purpose, so the
  leak test cannot judge them — the form says
  beside each that it prints. Budgetary text is seeded from AQT's default
  wording when Budgetary is ticked and the field is empty, and never
  overwritten once edited. Comments and attachments never print.
- **The tier labels' en dash ("1 – 9") is WinAnsi 0x96**, which Helvetica's
  built-in encoding has, so it prints correctly — don't "fix" it to a hyphen.
- Breaks print without AQT's "−x% off base" badge (redundant, and invites
  negotiating the percentage).
- **"Prepared by" = whoever GENERATES the PDF** — `useGenerateQuotePdf` reads
  `useCurrentUser()`'s display name and MAILBOX (never `account.username`)
  through a ref, and the model carries them field by field (`preparedBy`, null
  when both blank). It sits beside "Prepared for".
- **The lines are ONE "QUOTED ITEMS" table** — PART # | DESCRIPTION | PRICE
  (every tier, range label in a fixed sub-column) | QTY | SUBTOTAL — with the
  header repeated on every page and a right-aligned Total after it. The Part
  and Price cells are drawn by hand (several fonts in one cell).
- **The CUSTOMER's part number leads** (Ray, 2026-11-24: insourced parts are
  never given an Altronic number): bold Courier is `customerPartNumber`, with
  "Altronic …" and "SAP …" in small print beneath when set. A line with no
  customer number leads with the Altronic number. Screens are unchanged.
- **The Altronic part number (`Title`) is OPTIONAL** (Ray, 2026-11-24). A
  line needs the customer's part number OR an Altronic one (form rule), and
  `quoteLinePartNumber` (customer first, else ours) is how a line is named
  everywhere — card heading, aria-label, delete confirm, PDF problems,
  revision warnings. The create POST leaves `Title` out when blank. Title is
  still marked REQUIRED on the SharePoint list; Graph doesn't enforce that,
  but SharePoint's own edit form does until it's switched off there.
- **Column widths are tuned against wrapping** (`COL_*` in lib/quotePdf.ts):
  QTY is 10% so a five-digit quantity stays on one line (6% wrapped it), and
  SUBTOTAL is 15% for an eight-figure amount; both came out of Part # and
  Description. Pinned by a test asserting `12500` and `$12,346,750.00` are
  single text runs — verified by restoring 6% and watching it fail. Check a
  width change by rendering the PDF and looking (the QC Forms recipe).

**Saving is EXPLICIT.** Generate downloads locally and saves nothing; **Save
to folder** (`api/quotePdfFiles.ts`) writes to `General/IC Quotes` in the PMO
default Documents library (path from Ray, verified read-only by
`scripts/verify-quote-pdf-folder.ps1`; the share link he sent is not used,
since a token can be regenerated). It goes through `uploadToDriveTarget` with
`conflictBehavior: rename` — **never overwrite** — and **ARC never creates the
folder**: it resolves it by path first and a 404 is an error naming the path,
because a PUT by full path would silently create it in the wrong place.

Six more things that are load-bearing:

- **Single lookups (`CustomerRef`, `QuoteRef`) are bare
  integers on write with both halves `$select`ed** — invisible from mock mode,
  so each is pinned by a `USE_MOCK: false` request-shape test.
- **Delete is per-list**: lines CAN be deleted by a
  quoter/manager (they are a draft's composition, and a rev preserves what was
  sent); **quotes cannot** — a withdrawn quote is Lost or Expired; customers
  are retired; roles rows can be deleted.
- **Comments follow the full house rules** on the quote
  (`commentNotifyRecipients`, auto-watch on create and on mention against the
  PMO resolver, `useCommentFileUpload`). There is deliberately **no thread on
  a line** — line-level discussion goes on the quote.
- **The `Communication` column must be verified BEHAVIOURALLY** after the
  script runs: post two comments and confirm the second replaces rather than
  doubles the thread. Graph's `appendChangesToExistingText` answer proves
  nothing (FAIT 89).
- **Worksheet layout**: the quote's own Attachments sit in the MAIN column
  directly above the Discussion, after the Alternates card; Linked work and
  Saved PDFs are in the sidebar.
- **The roles list is managed at `/sales/quotes/roles`**, inside the module,
  by a quote manager or an ARC admin — not under `/admin`.
- **Still open**: manager approval before Sent (not built); SAP lookup of the
  customer and part (Ray: not this round — the Pricing tool's Fabric lookups
  are the place to start); an automated monthly component CSV for the Claude
  project (the Parts Book's Export components button is the manual one).

#### A won quote becomes an Engineering or Operations task

Ray, 2026-10-30: the EIR → Task promotion, for quotes. A **Create task**
button on a **Won** quote (quoter or manager — `editQuoteGate`, asked again
in the mutationFn against a FRESH read of the quote) opens
`QuoteToTaskModal`: Engineering or Operations, title, parent project
(required: it sets the number; defaulted from the quote's Linked work
project, matched by title). Pieces: `lib/quoteToTask.ts` (pure),
`hooks/useQuoteToTask.ts`, `components/QuoteToTaskModal.tsx`,
`components/FromQuoteLink.tsx`.

- **What carries**: the quote's discussion (original author and time,
  oldest-first, tagged "carried over from quote …"), its watchers plus the
  creator, its attachments (`copyAttachments`), and a plain-text description
  (quote, customer, reference, project context, lines). An Operations task is
  numbered from a FRESH list and retried once on a refused create (the form's
  rule); its Communication is a separate PATCH after the create.
- **What the quote records**: `EngineeringTaskId` / `OperationsTaskId` and
  the project title in `EngineeringProjectRef` / `OperationsProjectRef` —
  the existing Linked work columns, no new ones — plus a note in its own
  discussion naming the task number, and an email to its watchers threaded
  into the quote's conversation. One task per department per quote.
- **Only the task create is fatal.** Everything after it is collected into
  one warning toast, the promotion's rule. A failed link-back says to pick the
  task under Linked work, because without it nothing is shared.
- **Only a task CREATED from the quote shares its conversation** (Ray: "only
  button links"). A task picked by hand under Linked work is a reference. The
  pair is proven from BOTH sides: the task's thread holds the header ARC
  wrote at creation — an origin banner carrying `data-created-from-quote`,
  `data-quote-base` and `data-quote-number` (`quoteOriginOfTask`) — and the
  quote's link column names the task. No column anywhere stores the marker;
  don't "simplify" it into the link alone, or every hand link starts
  copying comments.
- **Task → quote goes to the LATEST revision of the base** (Ray), and only
  while that rev still names the task (`linkedQuoteForTask`). A new revision
  copies the links forward, so R1 and R2 can both name it.
- **The mirror** is the task ⇄ build request one (`fanOutComment`), with
  `quote` and `operationsTask` as new kinds — Operations task comments fan
  out for the first time. Direct links only: a quote comment reaches its
  tasks, never their build request or EIR. A task page doesn't load quotes,
  so a task comment reads the Quotes list — ONLY when its thread carries the
  marker, and a refused read mirrors nothing.
- **From quote** on both task pages is read off the same marker, so it costs
  no request; it opens the revision the task was created from.

Pinned in `lib/quoteToTask.test.ts`, `hooks/useQuoteToTask.test.tsx` (mock
mode, end to end, both mirror directions and the hand-linked case — the gate
and the marker rule each verified by removing them) and
`views/QuoteDetailView.toTask.test.tsx`.

### Sales Pricing (Customer Service / Sales, ALTRONICSALESTEAM site)

BusinessIT#47 (Ray, 2026-10-13). A **Sales-only** tool for pricing parts: a
requester asks for a price on an Altronic part, a pricing manager works it out
from cost and margin, and the final price goes back to the requester. It also
prices **new products** not yet in SAP (from their sub-assemblies) and builds
**customer quotes** with a customer-facing PDF. Routes, all lazy-loaded and
sharing the `PricingNav` sub-nav (`components/pricingAtoms.tsx`):

| Route | View |
|---|---|
| `/sales/pricing` | `PricingRequestsView` — every request; opens on the open ones |
| `/sales/pricing/request/:id` | `PricingRequestDetailView` — the request; `PricingWorkbench` for managers |
| `/sales/pricing/new-products` | `NewProductPricingView` — worksheets (managers / admins) |
| `/sales/pricing/new-product/:id` | `NewProductPricingDetailView` — one worksheet |
| `/sales/pricing/quotes` | `CustomerQuotesView` — customer quotes (managers / admins) |
| `/sales/pricing/quote/:id` | `CustomerQuoteDetailView` — one quote |
| `/sales/pricing/roles` | `PricingRolesView` — inside the module, not under `/admin` |

Six lists on **`SITES.salesTeam`**, created by
`scripts/create-pricing-lists.ps1` (idempotent, `-WhatIf`, readable internal
names — **the internal names are the contract** with `lib/pricingMapper.ts`):

| List | env | Holds | Who can read it |
|---|---|---|---|
| Pricing Roles | `VITE_SP_PRICING_ROLES_LIST_ID` (default `b7d55541-…`) | Title = email, `PersonName`, `Roles` (lowercase CSV), `Note` | every pricing user (ARC reads it to decide access) |
| Pricing Requests | `VITE_SP_PRICING_REQUESTS_LIST_ID` (default `2b0e934b-…`) | Title = `PR-YYYY-####` (unique); the request and its **FINAL price only** | every pricing role |
| Pricing History | `VITE_SP_PRICING_HISTORY_LIST_ID` (default `a59a40e1-…`) | Title = the same PR number; `RequestRef` lookup; cost, discounts, GM, comparables summary, `History` JSON | **managers and admins only** |
| New Product Pricing | `VITE_SP_NEW_PRODUCT_PRICING_LIST_ID` (default `1dae4eb5-…`) | Title = `NP-YYYY-####`; overhead, discount, GM, list, `PriceBreaks` JSON, `History` JSON, `ComparisonParts` JSON, `Communication`, `Watchers` (`RequestRef` exists, unused) | **managers and admins only** |
| NP Sub-Assemblies | `VITE_SP_NP_SUBASSEMBLIES_LIST_ID` (**no default**) | `WorksheetRef` lookup + `Rev`; `Kind` (Sub-Assembly / Part), `AltronicPartNumber`, `SapPartNumber`, `OverheadPct` (optional); `Pricing` JSON (the row's own selling price, blank = none); `Lines` JSON; file name, uploaded at / by; **attachments ON** | **managers and admins only** |
| Customer Quotes | `VITE_SP_CUSTOMER_QUOTES_LIST_ID` (**no default**) | Title = `SQ-YYYY-####-R#`; `QuoteBase`, `Rev`, status, validity, `Customer` JSON, `Lines` JSON, notes, comments, watchers | **managers and admins only** |

The first four carry documented defaults — they gate nothing by themselves.
NP Sub-Assemblies and Customer Quotes have none; unset means their screens say
so (`NEW_PRODUCT_PRICING_CONFIGURED` / `CUSTOMER_QUOTES_CONFIGURED`). All six
list-id `VITE_*` vars are in `deploy.yml`'s named list and `vite-env.d.ts`.

**EVERY LIST HAS UNIQUE (non-inherited) PERMISSIONS, and that is the
design.** Hiding a column in ARC is UI-only — the bundle is public and Graph
returns every column the caller can read — so anything a requester must not
see lives on a list they cannot open. That is why the request holds the final
price only and cost, margin and reasoning sit on Pricing History. Unlike
Insourcing Quotes (where hiding cost from a viewer is UI-only), **here the
cost lists ARE the permission boundary**. Graph can't set permissions, so the
script PRINTS the matrix to apply by hand. Grant at the LIST, never per item:
a list returning none of the rows it reports holding reads as "you can't read
this" and locks the screen. Fabric gets the same split — only managers and
admins get "Run Queries and Mutations" on the GraphQL API item.

#### Roles — `lib/pricingRoles.ts`, the ONE place the rules live

| Right | `requester` | `manager` | `admin` | `new products` |
|---|---|---|---|---|
| See requests and final prices, raise, comment, watch, customer PDF, calculator | yes | yes | yes | — |
| See cost, margin, comparables and price history | — | yes | yes | — |
| Price / re-price; Customer Quotes | — | yes | yes | — |
| New Product Pricing — see and work worksheets | — | yes | yes | yes |
| Added to SAP | — | — | yes | — |
| Manage the Pricing Roles list | — | — | yes | — |

- **admin ⊃ manager ⊃ requester.** **No role = no access** — the Quote Roles
  rule, and the opposite of EIR Roles' fall-open.
- **`new products` stands ALONE** (Ray, 2026-10-22: "a permission level that
  is only able to see and interact with new product pricing"). Rights:
  `canOpen` (the Dashboard card and the menu) and `canNewProducts`, nothing
  else — `canAccess` stays the REQUEST side. Every New Products write asks
  `newProductsGate`, and `PricingManagerGate newProducts` lets the role in.
  Landing on a request screen (the card, the menu, an old link) REDIRECTS to
  New Products rather than saying "no access" (`PricingAccessGate`); the
  Pricing bar is hidden, since the role has one tab and no calculator. In
  SharePoint the role needs New Product Pricing and NP Sub-Assemblies (and
  Pricing Roles, read by everyone) — never Pricing Requests or History.
- **An ARC admin gets ONLY `canManageRoles`**, so a roles list nobody holds
  `admin` on is never locked from the inside. Being an ARC admin is not a
  reason to see cost.
- Every control AND every `mutationFn` asks the same gate
  (`accessPricingGate`, `seePricingCostGate`, `priceGate`, `newProductsGate`, `addedToSapGate`,
  `managePricingRolesGate`, `cancelRequestGate`); the mutationFn goes through
  `useResolvePricingAccess`, which AWAITS the roles and Admins lists rather
  than trusting a render-time flag.
- **Cancel**: the person who raised a request may withdraw it until it is
  Priced; a manager or admin may cancel any that isn't already Cancelled.
- The name column is `PersonName`, never `DisplayName` (Graph silently drops
  that field).

#### Live — the roles list alone decides

**Pricing is LIVE** (Ray, 2026-11-23). The review switch that kept it to one
person — `PRICING_LIVE` / `PRICING_PREVIEW_USERS` (`VITE_PRICING_LIVE`,
`VITE_PRICING_PREVIEW_USERS`), `previewAllows`, `inPreviewOnly` and the
"Pricing — Coming soon" card and menu row — was REMOVED, not switched on.
Somebody on the Pricing Roles list sees the card and the menu entry; somebody
not on it sees nothing (the Insourcing Quotes arrangement), and an address
landing on `/sales/pricing` gets "You don't have access to Pricing".

**The tool is called "Pricing"** everywhere a user sees it — Dashboard card,
Departments menu, page title, breadcrumb, access notices (Ray, 2026-10-15).
"Sales Pricing" survives only in code comments and this file's headings. **The
Dashboard card carries NO count** — a description card, like Customers and
Visit Reports — so the Dashboard reads no pricing list at all.

#### The request workflow — `hooks/usePricingRequests.ts`

```
Awaiting SAP → Submitted → In Review → Priced       (and Cancelled)
```

- **The customer is OPTIONAL** (Ray, 2026-11-23) — a generic request has none.
  Everything downstream falls back to "the customer", the customer discount
  to the standard 34%, and the customer PDF leaves out PREPARED FOR.
- **Either part number will do** (Ray, 2026-10-13). The form looks the OTHER
  one up in SAP when either box is left, filling only BLANK boxes; somebody
  who only knows the SAP number gets the Altronic (old) number pulled in.
- **On submit ARC looks the part up in SAP** (`routeNewRequest`). Found →
  **Submitted**, SAP's number, description and MPG filled in — and the
  Altronic number when none was typed — the managers emailed (and a receipt to
  the requester). Not found → **Awaiting SAP**, the
  pricing admins emailed to set it up. While SAP data isn't connected, a TYPED
  SAP number is the requester's word that it exists — a request is never
  refused for want of a lookup.
- `RequestedDescription` keeps what the requester typed; `Description` is
  overwritten with SAP's.
- **Added to SAP** (admin only) re-checks SAP and moves it to Submitted,
  stamping `AddedToSapBy` / `AddedToSapAt`.
- **In Review is set the first time a manager opens a Submitted request** —
  quietly; a failure costs only the label.
- **Priced writes Pricing History FIRST, then the request**, then emails the
  requester and watchers. A price on the request with no record of how it was
  reached is the outcome this feature exists to prevent. An Awaiting SAP or
  Cancelled request can't be priced.
- **Leave as Contact Factory? is a required Yes/No** (Ray, 2026-10-14). The
  manager answers it in the workbench (`ChoicePills`, Set price stays disabled
  until it's answered). It is written to the REQUEST (`LeaveAsContactFactory`,
  a real boolean on Pricing Requests) in the SAME PATCH as the price, because
  requesters read that list and can't read Pricing History; it is also in the
  history entry and the priced email. The mapper reads it as `null` unless the
  request has a `PricedAt`, so an unpriced row's SharePoint default No never
  reads as an answer.
- **A manager can reopen** a Priced request (back to In Review); the old
  pricing stays in History.
- **No delete** — Cancelled, with a required reason.
- Comments, watchers and attachments follow the full house rules
  (`commentNotifyRecipients`, mention → watcher on Post, resolved on the
  **Sales** site). Any role can download a **customer price confirmation
  PDF** of a PRICED request.
- **The Tour** (`components/PricingTour.tsx`, Ray, 2026-11-23) — a button on
  the Pricing bar opening a two-track walkthrough (Requesting a price / Pricing
  a request) of explanation beside DEMO screens, invented data only. **Each
  demo screen mirrors a REAL screen** (list, form, request page, Price this
  request, comparables) — change one with the screen it copies, and check it
  against a screenshot. **Its
  email previews are built by the real `lib/pricingAlerts.ts` builders** fed
  demo data, so a change to the emails' wording or recipients reaches the tour
  with no edit; the "Every email" table beside them is hand-written — change
  it with the workflow. `PricingStatusChip` moved to `pricingFields.tsx` so
  the tour can use it without a cycle (pricingAtoms renders the button).
- **The quick price calculator** (Ray, 2026-10-15) — a **Calculator** button
  on the PRICING BAR (`PricingNav`), so it lives in the Pricing tool only —
  it was in the top bar for an hour and Ray moved it. Every pricing role gets
  it, so the bar now shows for a requester too (who has no other tab). Pieces:
  `components/PriceCalculator.tsx`, maths in `lib/priceCalculator.ts`.
  - **No back end**: a description, COGS, then a GM wanted OR a manual price.
    It shows the CUSTOMER price (`cost ÷ (1 − GM)` — **no list price**),
    the GM and profit. The GM shown is what the ROUNDED price earns.
  - **A price from a GM is rounded UP to the cent** (`priceForGm`; Ray,
    2026-10-15: "why doesn't the GM line up"). Rounding to the NEAREST cent
    let a cheap part fall short of the target — $0.2493 at 60% is $0.62325,
    and $0.62 earns only 59.8% — so the price never goes below the GM asked
    for ($0.63, 60.4%). The cents are trimmed to 12 significant digits first,
    or float noise bumps an exact price a cent ($2.10 at 30% is $3.00, which
    floats as 300.00000000000006 cents). The ladder rows round up the same
    way. A typed manual price is taken as typed. This is the Calculator only:
    a request's list price still rounds to the whole dollar (`pricingMath`).
  - **The ladder is at ROUND GMs — multiples of 5** (Ray: "rounded to 5, like
    5, 10, 15%"): from the multiple of 5 nearest the result, 10 below to 20
    above, steps at ≤0% or ≥100% dropped. The result is always its own row:
    it IS the round row when its GM is one, otherwise it's slotted in between.
  - **SAP part #** + Look up brings in SAP's CURRENT cost as COGS and
    REPLACES the description with SAP's on every new number — applied once per
    lookup (and per plant pick), so typing over it sticks, and the COGS hint
    says "From SAP" only while the box still holds SAP's figure. Not found / no cost / no
    access / unreachable each say so and leave the cost alone. **This is the
    FIRST real Fabric read** — see "The Calculator's cost view" below.
  - **Copy results** writes plain text with TAB-separated columns (and the
    SAP # when one was looked up), so it pastes into email, Teams or Excel.
  - What was typed survives closing and reopening in the same page session
    (module state — tests call `__resetPriceCalculatorSession`); nothing is
    stored anywhere.
  - **`pricingFields.tsx` exists to break an import cycle**: `pricingAtoms`
    renders the calculator in the bar, and the calculator needs the field
    grid, so the grid and panels moved out; `pricingAtoms` re-exports them.
- **A worksheet is never started from a request** (Ray, 2026-10-13) — the
  button was built and removed; `RequestRef` on New Product Pricing is unused.

Emails (`lib/pricingAlerts.ts`, pure): recipients are read from Pricing Roles
at SEND time; the queue emails drop the actor only if somebody is left; the
priced email drops the actor strictly; a queue nobody holds `manager` for
falls back to the admins.

#### The maths — `lib/pricingMath.ts`, pure, nothing re-derives it

- **Base GM is measured at the DISTRIBUTOR price**, never at list:
  `distributor = list × (1 − distributor discount)`,
  `base GM = (distributor − cost) ÷ distributor`. Every comparable is measured
  the same way.
- **The manager types a target base GM OR a list price.** From a GM:
  `list = cost ÷ (1 − GM) ÷ (1 − discount)`, **rounded to the whole dollar**,
  and the ACTUAL base GM is recomputed from the rounded list. A list price
  typed by the manager is taken as typed (to the cent).
- **Distributor discount**: SAP's per MPG, else the standard **34%**
  (`STANDARD_DISTRIBUTOR_DISCOUNT_PCT`); editable either way, and its source
  (`SAP` / `Default` / `Manual`) is saved with the price. Cost's source
  (`SAP` / `Manual`) likewise.
- **The customer's price is list less THEIR discount — by customer group**
  (Ray, 2026-10-15; it REPLACED "the customer's price IS the distributor
  price", 2026-10-13). `resolveCustomerDiscount` (`lib/pricingMath.ts`) is the
  ONE rule, the way SAP prices a customer:
  1. the customer group's discount on the **material** itself — set per
     customer group, and it beats the MPG's;
  2. else the group's discount on the **material price group**;
  3. else the standard **34%** — and **34% with no customer at all**.
  **TWO discounts on a request, on purpose** (Ray picked this over one): the
  **distributor** discount (SAP's per MPG, else 34%) turns the target GM into
  the LIST price, so the list is the same for every customer; the
  **customer** discount comes off that list to give this customer's price, and
  the result shows its own **Customer GM**. Both are editable and seeded once;
  the customer one's source (`Material` / `MPG` / `Default` / `Manual`) is
  saved as `customerDiscountSource` in the history entry (optional — older
  entries have none; no SharePoint column, it's inside the History JSON). The
  request's `CustomerDiscountPct` / `CustomerPrice` columns already existed.
  `useCustomerDiscount` answers the RESOLVED discount, and `null` only while
  SAP is being asked, so a field isn't seeded with 34% a beat before the
  group's real figure lands. The seam is `sapCustomerGroupDiscounts` (the
  group's material and MPG discounts in one call); mock tables
  `MOCK_SAP_GROUP_DISCOUNTS` (group × MPG) and
  `MOCK_SAP_GROUP_MATERIAL_DISCOUNTS` (group × SAP #: OE gets 25% on
  2001-0310-15, against 15% on HRN).
- **Comparables**: two panels — the part's **MPG**, and its **family** (the
  first six digits of the Altronic number). Each part is measured at ITS OWN
  MPG's discount (a family can span several MPGs), the average is a **simple
  average**, and the part being priced plus any part with no list price or no
  cost are excluded and say why. Only the SUMMARY (key, average, count) is
  saved to History, never every row.
- **A manager can TYPE the material price group** when SAP has none for the
  part (Ray, 2026-10-15) — the first field under Price this request, saved on
  blur / Enter to the request's own `Mpg` column (`useSetPricingRequestMpg`,
  `priceGate`'d, upper-cased). It then drives the MPG comparables and the
  distributor discount exactly as SAP's would. **SAP's MPG always wins** and
  shows read-only; a priced (locked) request shows the typed one read-only.
  The workbench is keyed on `${id}-${status}`, so opening a Submitted request
  (→ In Review) REMOUNTS it — a test must wait for In Review before typing.

#### SAP data — the Fabric seam, ALL live

`api/pricingLookup.ts` is the ONE seam to SAP: parts (by either number),
customers, per-MPG distributor discounts, each customer group's discounts
on a material and its MPG (`sapCustomerGroupDiscounts`), MPG and family parts.
It is **read-only** — ARC never writes to SAP or Fabric. **Every lookup is
live** (2026-11-23), through the Fabric API for GraphQL (`api/fabric.ts`).

- **Mock mode** reads the warehouse stand-in in `data/pricingMockData.ts`.
- **Live** (`SAP_PART_LOOKUP_LIVE`: real mode, or the dev demo with
  `FABRIC_IN_DEMO`) reads the tables below. Without a Fabric endpoint every
  call throws `PricingDataNotConnectedError`, `SAP_DATA_CONNECTED` is false,
  and every screen shows **typed entry from the start** rather than breaking.

**ARC's tables, in the `Altronic_Business_IT` warehouse** — created and
refreshed by `arc-pricing-tables.sql` (given to Ray, 2026-11-23; kept out of
the public repo) from the mirrored S/4 `rpt` views, refreshed daily by
`dbo.usp_refresh_arc_pricing` (TRUNCATE + INSERT — dropping a table can drop
it from the GraphQL item):

| GraphQL | From | Feeds |
|---|---|---|
| `tbl_arc_material_list_prices` | `rpt.vw_material_list_price`, one row per material | the part lookup, the Calculator's cost, MPG + family comparables (`MaterialPriceGroup`, `FamilyPrefix`) |
| `tbl_arc_price_group_discounts` | `rpt.vw_price_group_discount`, current ZD04 % rows | the customer's MPG discount; `PriceGroup = 'A0'` IS the distributor discount (`DISTRIBUTOR_PRICE_GROUP`) |
| `tbl_arc_price_group_material_discounts` | `rpt.vw_price_group_material_discount` | the customer's material discount (beats the MPG one) |

Five things that are load-bearing:

- **The materials table holds EVERY material.** The COGS cost table
  (`tbl_cogs_material_api`, from `rpt.vw_cogs_material`) keeps only plant
  status 40/45/50, so a new part at status 12 — 1027-0397-00, reported by
  Ray — read as "not in SAP" (359 parts at 12, 3,050 at 60). The part lookup
  and the Calculator moved off it; the column names are the same.
  **`api/panelBomCosts.ts` still reads the COGS table** and has the same gap.
- **The "customer group" is SAP's customer PRICE GROUP** (KNVV-KONDA, A0–AC) —
  the code `vw_sales_customer` hands the picker as `CUSTOMER_GROUP`.
- **Discounts are stored POSITIVE** (SAP holds ZD04 as `-25.000`), current
  percentage rows only (`IS_CURRENT = 'X'`, not 'Y').
- **A0 as the distributor discount is a reading, not a decision on record** —
  it is "DIST Domestic Distributor" and reads 34% on the common price groups.
  `rpt.vw_material_price_group_discount` looks like the distributor table and
  has NO current rows (all expired 2018).
- **The list price still comes from `tbl_altronic_user_pricings`** for one
  part; the materials table's `ListPrice` agreed with it on every row
  (2026-11-23 — the 863 "differences" were all $0, which is no price), and is
  what the comparables use. A panel that runs past 10,000 parts throws rather
  than averaging a partial list.

Pinned in `pricingLookup.discounts.real.test.ts`, `.part.real.test.ts` and
`.materialCost.real.test.ts` (`USE_MOCK: false`, invented values).

#### The Calculator's cost table — the first real Fabric read

Ray, 2026-10-15. ONE lookup in the seam is live: `lookupSapMaterialCosts`
reads the warehouse TABLE **`tbl_cogs_material_api`**, exposed on the
Fabric API for GraphQL as **`tbl_cogs_material_apis`** (the SQL name plus an
`s`, no schema prefix; field names match the SQL columns). **It replaced the
view `rpt.vw_cogs_material_api` on 2026-10-20** (Ray): same six columns, same
dashed SAP numbers, and a warm lookup by SAP # took ~0.3s against ~1.9s on
the view (by old number ~0.6s against ~1.8s). The first call of a session is
still ~2.8s on either — the token and a cold endpoint, which the warm-up
covers. Every query names it in one place per function in
`api/pricingLookup.ts`; the old view still exists and nothing reads it. Confirmed with a
live query on 2026-10-15 — introspection is OFF on the API item, so names are
read from the warehouse explorer and proved with a query, not discovered.
Only the Calculator uses it (`useSapMaterialCosts`); everything else in the
seam is still "not connected" and `SAP_DATA_CONNECTED` stays false.
`SAP_COST_LOOKUP_CONNECTED` is this lookup's own switch (`USE_MOCK ||
FABRIC_ENABLED`). The pure half is `lib/sapMaterialCost.ts`.

What the live rows taught, each load-bearing:

- **A material has a row PER PLANT.** One typed number can answer several
  rows; `sapMaterialPlants` keeps ONE material, a row per plant, sorted by
  plant. The Calculator brings in the first plant's cost and shows a **Plant**
  picker (each plant with its cost) when there is more than one.
- **It searches by SAP NUMBER ONLY, and asks for four columns** (Ray, same
  day: "it needs to be faster… only look for the SAP number and the unit
  cost"). The first version OR'd `Material` with `OldMaterialNumber` (two
  `varchar(max)` columns) and returned eight columns, and was noticeably slow.
  Now: one `eq` on `Material` (the dashed SAP #, 9100-0002-00), and only
  `Plant`, `Material`, `MaterialDescription`, `UnitCost` back. **Don't widen
  it again without measuring** — an Altronic-number search is the OR that was
  dropped. The box dashes as typed, and Look up waits for all 10 digits
  (`sapMaterialLookupKey`), so a half-typed number never reaches Fabric.
- **Speed, on ARC's side** (Ray, 2026-10-16: "much faster"):
  `warmSapCostLookup` runs a ONE-ROW query as the Calculator opens — once per
  page session, never throws — so the first lookup doesn't also pay for the
  silent token and a cold Fabric endpoint; and the lookup fires on the 10th
  digit, no click. Look up stays, and `lookupSeq` makes pressing it again on
  the same number re-apply SAP's figures. What was left was Fabric's own
  time — `varchar(max)` columns in a VIEW — and the table that replaced the
  view on 2026-10-20 fixed that on Fabric's side.
- **The description FOLLOWS the part** (Ray: "whenever you enter a new SAP part
  number, the description must be … updated"). Every new lookup replaces it
  with SAP's `MaterialDescription`. When SAP doesn't hold the new number, a
  description the PREVIOUS lookup put there is cleared (it described another
  part), but one the person typed is kept — `sapDescription` in the dialog
  remembers which is which.
- **`UnitCost` is the cost of ONE** at the price SAP uses (moving price ÷ price
  unit for V, standard for S) — taken as it comes. **0 or blank is NO cost**,
  never a $0 COGS.
- **A blank `MaterialPriceGroup` is no group.**
- **The cost table holds no list price** — that is `tbl_altronic_user_pricing`, read by the part lookup (below).
- **The number goes through a variable, never string interpolation**
  (`filter: { Material: { eq: $sap } }`).
  Pinned in `api/pricingLookup.materialCost.real.test.ts` with `USE_MOCK:
  false` — mock mode never builds a query.
- **A refusal says which**: a sign-in with no Fabric grant
  (`FabricAuthError`), a 401/403 from the API (no read permission on the
  item), or SAP unreachable (`describeSapCostFailure`). Only a network blip or
  a 5xx is retried (`isRetryableSapCostFailure`).

**Who can look up a cost is decided by Fabric, not ARC.** The Calculator is
open to every pricing role, but the plan gives only managers and admins
"Run Queries" on the API item, so a requester's lookup is refused and says
so — the typed COGS box still works for everyone. Whether requesters should
see SAP cost is Ray's call, still open.

**The demo knows a few parts, and says it's the demo.** `MOCK_SAP_MATERIAL_COSTS`
holds INVENTED rows shaped like the live view (9100-0001-00 at $0.2493 and
five more) — never rows copied from SAP, since the repo is public (rule 8;
real rows were copied here once and scrubbed in v0.192.0). Cost lookup ONLY — they aren't in the part
catalogue, so they never appear as comparables or quote parts. A number the
demo doesn't hold says "isn't in the demo data — the demo isn't connected to
SAP. Try 2001-0310-15" (`SAP_COST_LOOKUP_IS_DEMO`), never "SAP doesn't have
it": Ray tried a real number in the demo and read that as a broken lookup.

**Demo data WITH the live Calculator — the local default** (Ray,
2026-10-16: "I want the live connection for the calculator to the query").
`FABRIC_IN_DEMO` (`VITE_FABRIC_IN_DEMO=true`) keeps demo data everywhere but
sends the Calculator's cost lookup to the LIVE view. It needs all three of the
dev server (`import.meta.env.DEV` — false in every build), demo mode and the
flag, so production can't switch it on. Demo mode never boots MSAL, so:

- `getFabricMsalInstance` (`auth/AuthProvider.tsx`) builds a SEPARATE MSAL
  instance the first time the Calculator asks (real mode returns the app's
  own). `acquireFabricToken` uses it, so a lookup is still silent-only.
- **"Sign in to SAP"** appears in the Calculator when the lookup only needs a
  sign-in (`needsSapSignIn`) and calls `signInToFabric` — a `loginPopup` for
  the Fabric scope, the ONE interactive Fabric path, button-only. Asking for
  the scope there also grants its consent.
- The popup returns to the app's base URL (`http://localhost:5173/`), the
  redirect the app registration already holds; it needs
  VITE_AZURE_CLIENT_ID / VITE_AZURE_TENANT_ID.
- In this mode a part the live view lacks says "SAP doesn't have…", not "not
  in the demo data" (`SAP_COST_LOOKUP_IS_DEMO` is false).

Ray's `npm run dev` gets it from a git-ignored **`.env.development.local`**
(`VITE_USE_MOCK`, `VITE_FABRIC_IN_DEMO`, the client and tenant ids). Vitest
runs in `test` mode and never reads it. Pinned in
`PriceCalculator.fabricInDemo.test.tsx`.

**Testing it ALL live (real SharePoint too)**: `npx vite --mode fabric --port 5173`
with a git-ignored `.env.fabric.local` holding the repo's `VITE_*` variables
(pulled with `gh variable list`; the multi-line `VITE_QZ_CERTIFICATE` left
out) and `VITE_USE_MOCK=false`. That server reads and writes LIVE SharePoint.
`/dev/fabric-test` there runs any GraphQL query by hand.


#### The request form's part and customer lookups

Ray, 2026-10-17. Two more lookups read the warehouse, both on
`SAP_PART_LOOKUP_LIVE` / `SAP_CUSTOMER_LOOKUP_LIVE` (`!USE_MOCK ||
FABRIC_IN_DEMO`) and their `…_CONNECTED` twins (also `FABRIC_ENABLED`).

- **Part — `lookupSapPart`, on `tbl_cogs_material_apis`**, six columns
  (`SAP_PART_FIELDS`: Plant, Material, OldMaterialNumber, MaterialDescription,
  MaterialPriceGroup, UnitCost). A 10-digit SAP # is ONE `eq` on `Material`;
  otherwise the Altronic number, upper-cased, is one `eq` on
  `OldMaterialNumber`; an SAP miss falls back to the Altronic number. Never an
  OR across the two `varchar(max)` columns — that is what made the first cost
  lookup slow. The first plant by number gives the cost. `toSapPart` in
  `lib/sapMaterialCost.ts`.
- **List price — `tbl_altronic_user_pricing`** (GraphQL
  `tbl_altronic_user_pricings`, Ray, 2026-10-22), asked as a SECOND ROOT FIELD
  of the same request, so a lookup is still one round trip (measured: no
  slower than cost alone). Columns, read off the live table since
  introspection is off: `PartNumber` (the DASHED SAP #, i.e. the cost table's
  `Material`), `OldMaterialNumber`, `PartDescription`, `Amount`, `Currency`,
  `UoM`, `ValidFrom`, `ValidTo`. ARC asks for the last four
  (`SAP_LIST_PRICE_FIELDS`), keyed by `PartNumber` or `OldMaterialNumber` to
  match the cost query. `currentListPrice` picks the USD row valid TODAY
  (latest ValidFrom wins; a missing bound is open; 0 or blank is no price) —
  one row per part when checked, all USD, current rows end 9999-12-31. It
  feeds `SapPart.listPrice`, so the New Product SAP comparison and a customer
  quote's SAP-part line get it with no change of their own. Pinned in
  `pricingLookup.part.real.test.ts` (verified by dropping the price).
- **The per-MPG distributor discount is live** (A0, above). An MPG with no
  A0 row is the standard 34%; `useSapComparison` still reads a not-connected
  answer as 34% rather than hiding real list and cost figures behind a banner.
- **The form looks the part up AS YOU TYPE** — at once on the 10th SAP digit,
  else 400 ms after typing stops — and warms the endpoint as it opens. It
  fills only BLANK boxes, so a typed Altronic number is kept.
- **Customer — `searchSapCustomers(query, by)`, on `rpt.vw_sales_customer`**
  (`vw_sales_customers`), four columns (`SAP_CUSTOMER_FIELDS`). The picker is
  ALWAYS three fields (Ray: "not a single field that changes"): **Sold-to #**
  searches `CUSTOMER` with `startsWith`, **Customer name** searches
  `CUSTOMER_NAME` with `contains`, tried as typed / Title Case / UPPER CASE
  (the warehouse matches case exactly — `sapCustomerSearchTerms`), and
  **Customer group** is read-only, filled from `CUSTOMER_GROUP`. Not
  `CUSTOMER_LABEL`: searching the joined label was the first version and was
  replaced. 250 ms debounce, `keepPreviousData`, at most 25, one row per
  sold-to (`sapCustomersFromRows`). A group label of "(not mapped)" is no
  group, and the picker says the standard discount applies.
- **Typing in a box CLEARS the group** while SAP can be searched, so a
  hand-edited name can't keep another customer's discount.
- **A failed search SHOWS Fabric's message** and leaves the boxes typeable —
  "can't be searched from your account" was once hidden behind a generic line.
- **A lookup that can't run never blocks a request** — `askSap` in
  `usePricingRequests.ts` reads not-connected, sign-in and request failures
  as "not found, not connected", so the request still routes.
- Pinned in `pricingLookup.part.real.test.ts` and
  `pricingLookup.customer.real.test.ts` (`USE_MOCK: false`). **Every value in
  them is invented** — the repo is public.
#### New Product Pricing — worksheets for products not yet in SAP

- **A worksheet holds SUB-ASSEMBLIES and standalone PARTS** — both rows of NP
  Sub-Assemblies (`Kind`). A part is held as a row with exactly ONE line, so
  the roll-up and revisions are identical for both. Sub-assemblies, parts and
  their components each carry an **Altronic # AND an SAP #** (Ray,
  2026-10-13); a line's Altronic number is the JSON field `partNumber` (its
  original name — the contract) beside `sapPartNumber`.
- **Components come from a CSV, are added by hand, or both.** The CSV
  (`lib/subAssemblyCsv.ts`) needs Part Number and/or SAP Part Number,
  Description, Current Cost and Qty — matched by header name with spelling
  slack; a file missing them is REFUSED, naming what; a row needs at least one
  number. ARC stamps the upload time and who uploaded. Every component's
  numbers, description and quantity are editable, and any line removable.
- **A standalone part** is looked up in SAP by either number (its cost comes
  in as the base cost, chipped SAP) or typed by hand.
- **A new worksheet starts with NO row** and asks what goes in — Add a
  sub-assembly / Add parts (Ray, 2026-10-22). Sub-assemblies and Parts are
  two SECTIONS, each shown once it has a row or is chosen; the draft array
  still holds both in one order, which is what Save writes.
- **New components and parts are looked up AS THEY ARE TYPED**
  (`useSapPartAsYouType`, shared with the request form: at once on the 10th
  SAP digit, else 400 ms). The fill rule is `lib/sapPartFill.ts`: SAP fills a
  box only if it is blank or still holds what SAP put there last
  (`SapFill`), so a typed description survives; SAP's COST always comes in
  as the base. Only TYPED numbers are looked up (`sapLookupArgs`) — a number
  SAP filled for the last part would otherwise steer the next lookup back to
  it. A number SAP lacks takes back what SAP filled (`clearSapFill`). A SAVED
  part is never looked up on open (`touched`), or opening a worksheet would
  quietly re-cost it.
- **Add several** (`components/MultiPartAdd.tsx`) — the SAP comparison's
  paste box, on a sub-assembly (components) and on the Parts section (one
  part per number). Each number is looked up through `useLookUpSapParts`
  (the same cache entry as `useSapPart`, in parallel, at most 100 a paste);
  10 digits = SAP #, else Altronic # (`lookupArgsFor`). A number SAP lacks is
  still added as a MANUAL line to fill in; one already there (`samePart`,
  either number) is skipped and counted. A number SAP COULDN'T BE ASKED about
  is retried once, then LEFT IN THE BOX with the reason (`sapFailureReason`,
  plus Sign in to SAP when that's it) — never added as a blank row; only "not
  connected" is added as typed, since asking again changes nothing. Words
  with no digit (a pasted header) are dropped (`pastedPartNumbers`).
- **Each card collapses to one line** (`CollapseToggle` / `CollapsedRow`) —
  view-only state, the draft untouched.
- **The worksheet's right column is ONE sticky block** on wide screens
  (`xl:sticky`, scrolling inside itself past the window height). Only the
  Save panel used to be sticky, and the cards under it slid beneath it.
- **↻ Pull SAP cost** (Ray, 2026-11-23) on every component row and standalone
  part asks SAP FRESH (`usePullSapPart`, `staleTime: 0`, same cache entry as
  `useSapPart`) and puts SAP's cost in the BASE, marked `sap`, whatever the
  line came from (`pullSapCost` in `lib/sapPartFill.ts`). A blank number is
  filled from SAP; typed numbers, the description and the adjusted cost are
  never touched. Not in SAP / no cost there: nothing changes, and a toast says
  why. A CSV line pulled this way is `sap` now, so a re-upload that no longer
  carries it drops it like any CSV line.
- **Each line has a BASE cost** (the JSON field `uploadedCost`, named for the
  CSV case) and a `source`: `csv` and `sap` base costs are never edited — the
  manager types an ADJUSTED cost; a `manual` line's base cost is typed and
  editable. The cost used is `adjusted ?? base`; both are shown, per line and
  in the totals. A line saved before `source` existed reads as `csv`.
- **Re-uploading REPLACES the CSV lines**, keeps each part's adjustment
  (`mergeUpload`, keyed by Altronic # else SAP # — `lineKey`) and **keeps
  every hand-added line** the file doesn't carry; it says what changed.
- **Files per sub-assembly / part** (`npSubAssembly` attachments, on NP
  Sub-Assemblies). A row must be SAVED before it can take a file. **Save as
  new revision copies each row's files onto its fresh row**, best-effort per
  file — the revision is saved by then, so a failed copy is a warning naming
  what to re-attach.
- **Comments and watchers are on the WORKSHEET** (not per sub-assembly — a
  sub-assembly is a fresh row every revision, so a thread on it would split):
  the full house rules, mentions resolved on the Sales site, every write
  gated by `priceGate`.
- Unit cost = Σ (sub-assembly or part) cost × (1 + ITS overhead %) × quantity
  per product. **Overhead is per row and optional** (`OverheadPct` on NP
  Sub-Assemblies, blank = none — Ray, 2026-10-13); it REPLACED the single
  worksheet-wide overhead. The worksheet's own `OverheadPct` is now written
  0, and `worksheetCost`'s second argument applies an OLDER save's figure on
  top (the Excel export passes it); the page warns when a worksheet still
  carries one. The mock moved its 22% / 15% onto each row, so the demo totals
  didn't change. The product is
  priced with the same maths as a request — plus a third input a request
  hasn't got: a **customer price** (`PriceInput.kind = "customer"`, Ray,
  2026-10-13). It IS the distributor price, so `list = customer ÷ (1 −
  discount)`, rounded to the CENT (not the dollar) so the price typed is the
  price shown. **Quantity breaks** (up to three)
  are a % off list, rounded to the dollar, each showing its base GM.
- **THE PAGE EDITS A DRAFT.** Nothing is written until **Save**, which
  overwrites the CURRENT revision, or **Save as new revision**, which needs a
  note and writes **fresh rows** on NP Sub-Assemblies for rev + 1 — the
  previous revision's rows and snapshot are never touched. Leaving with unsaved
  changes asks first. Earlier revisions open read-only.
- **A save writes the rows FIRST**, then the worksheet's columns and its
  revision snapshot, worked out from the rows AS SAVED so the history can't
  disagree with the lines. The `Rev` column moves in the same PATCH.
- The worksheet's `History` is JSON keyed by revision (one totals snapshot
  each). Its `Bom` column predates sub-assemblies and is unused.
- **Compare to SAP was REMOVED** from the right column (Ray, 2026-10-22);
  the SAP comparison card below the rows covers it. The worksheet's
  `SapPartNumber` column it remembered is left as it is, unread. **Excel
  export** (`lib/worksheetExcel.ts`, ExcelJS dynamically imported).
  Cancelled, never deleted.
- **Layout** (Ray, 2026-10-22): field labels are `SMALL_LABEL`
  (`components/pricingFields.tsx` — 10px, never wraps, so a row's boxes line
  up); a card's cost row and a component row's figures sit on the same
  label-row / 36px-control-row grid. **Collapse all / Expand all** above the
  sections drive every card's fold (`open` / `onOpenChange` on both cards,
  keyed by the draft key, view-only); a row's own selling price folds on its
  own to a one-line summary.
- **A sub-assembly or part can have its OWN selling price** (Ray,
  2026-10-14) — so one worksheet can price a few parts individually, each with
  its own quantity breaks. `components/RowSellingPrice.tsx` ("Sell
  separately"), maths in `rowSellingPrice` / `rowPricingProblems`. Six rules:
  - **Independent of the product price.** A worksheet can price the whole
    product, its rows separately, or both; neither hides the other.
  - **Priced on ONE of the row**, at its own cost with its own overhead
    (`rowUnitCost`) — never times the quantity per product.
  - **The discount is the worksheet's unless the row overrides it** (a part
    that sells in another MPG). Blank = the worksheet's, said beside the box.
  - **Stored as JSON in the row's `Pricing` column**, so it moves with the
    row: Save as new revision writes fresh rows carrying it. A `Pricing` value
    ARC can't read is `pricingCorrupt` and the save LEAVES THE COLUMN OUT —
    never written over (the ECN checklist rule). Blank = not sold separately.
  - **Save is blocked only by what was TYPED** (a blank or out-of-range price,
    bad breaks, a bad discount) — not by a component still missing its cost,
    which the product price doesn't block on either. The draft holds a blank
    box as `NaN`, which `rowSellingPrice` reports rather than pricing at 0.
  - **Each revision's snapshot records the row's price**
    (`SubAssemblyTotals.sellingPrice`) — that is what a quote line pins to.
- **SAP comparison** (`components/SapComparisonCard.tsx`, Ray, 2026-10-14):
  any number of existing SAP part numbers kept on the worksheet
  (`ComparisonParts` JSON, up to `MAX_COMPARISON_PARTS`), each shown with
  list, MPG discount, distributor price, cost and base GM, read from SAP
  through `useSapComparison` (the same cache as `useSapPart`). The worksheet
  keeps the NUMBERS, never the figures, so the reference can't go stale; it
  is **saved straight away and not revisioned** — it describes the market,
  not the product; and base GM is at the distributor price, each part at its
  own MPG's discount (else 34%), like every comparable here. Paste a column
  from Excel: `parsePartNumberList` splits on lines, commas and spaces. While
  SAP isn't connected the numbers are kept and the screen says so.

#### Customer Quotes

- **`SQ-YYYY-####-R#`** (`lib/customerQuotes.ts`) — the Insourcing Quotes
  shape: next base = highest that year + 1, a **New revision is a new Draft
  row** sharing `QuoteBase`, the latest is DERIVED (highest `Rev`), and the
  old one is untouched. Statuses Draft / Sent / Won / Lost / Expired; a
  validity in days.
- **Lines come from four places**: a New Product worksheet (its list and
  breaks, **pinned to the revision** — when the worksheet has moved on, the
  line offers **"Update to R#"**), an existing SAP part, a priced request, or
  a free line (freight, tooling, NRE). The discount each starts from, shown
  and editable on the line:
  - **an SAP part** — the quote customer's discount by `resolveCustomerDiscount`
    (group × material, else group × MPG, else 34%; Ray, 2026-10-15);
  - **a worksheet** — the WORKSHEET's own distributor discount, NOT the
    customer group's. A deliberate earlier call for a product not yet in SAP
    (pinned in `QuoteLineModal.test.tsx`), left in place when the group rule
    arrived; changing it is Ray's call;
  - **a priced request** — the customer price it was given.
- **A worksheet line can be ONE separately priced sub-assembly** (Ray,
  2026-10-14), not the whole product — `lineFromWorksheetRow`, read from the
  CURRENT revision's snapshot (`pricedRowsOf`), at the row's own discount.
  The line remembers the row by name (`worksheetRow`); **"Update to R#" is
  offered only while a later revision still prices that row**, and otherwise
  the line is left as it was. A worksheet with no product price but a priced
  row is still offered (`worksheetIsQuotable`).
- **Each line shows its SAP # when it has one, and takes an optional CUSTOMER
  part number** (Ray, 2026-10-13); both print on the PDF under the part
  ("SAP part no. … · Your part no. …").
- **The customer and the lines are JSON** (`Customer`, `Lines`). **Lines and
  the header (customer, contact, validity — the Customer card's Edit button)
  are editable only while Draft**; once Sent, change them with New revision.
- **The PDF is built from a model that CANNOT carry cost, margin, list price
  or discount** (`PricingPdfModel` in `lib/pricingPdf.ts`) — a line's
  `listPrice` and `customerDiscountPct` are internal and never printed.
- Comments, watchers and attachments; every write is gated by `priceGate`.

#### Load-bearing rules

- **Single lookups and single-person columns select BOTH halves and are
  written as a bare integer** — `RequestRef`, `WorksheetRef`, `RequestedBy`,
  `PricedBy`, `AddedToSapBy`. A person who can't be resolved on the **Sales
  site** REFUSES the write rather than clearing the column.
- **Pricing History is append-only**: the first pricing creates the row, every
  later one appends to `History` after a FRESH read. **A History or Lines value
  ARC can't parse is never written over** (`HistoryUnreadableError`,
  `linesCorrupt`) — the ECN checklist rule.
- **Fresh rows per revision**, on NP Sub-Assemblies and Customer Quotes alike.
  An earlier revision is never rewritten.
- **Draft-then-save** on the worksheet page.
- **Colour by MEANING** (Ray, 2026-10-15) — `pricingAtoms.tsx`:
  `PricingCard`'s `tone` and the `PRICE_PANEL` / `COST_PANEL` /
  `REFERENCE_PANEL` classes. **Green = what we SELL at** (list, customer
  price, GM, breaks, a quote's lines and total); **blue = what we compare
  AGAINST** (SAP comparison, MPG / family comparables, Compare to SAP);
  **neutral = cost and working-out**. Cost always sits in its own neutral box
  BESIDE the green price box, never inside it. Yellow and red keep their jobs
  (warnings, errors). The brand hexes are fixed, so colour goes on borders, a
  left accent bar and light tints — never on text, where blue on the dark
  theme is hard to read. A new pricing card picks a tone by what it holds,
  or none.
- **A width on an `.input` needs `!`** (`w-24!`, `px-1.5!` — a suffix since
  Tailwind 4). `.input` in
  `globals.css` sets `width: 100%` AFTER Tailwind's utilities, so a plain
  `w-20` is silently ignored — that is why the break fields once stretched
  across the card. Fixing `.input` itself would resize every screen in ARC,
  so the pricing screens opt in instead.
- **Request edits are DIFFED** against the row the edit started from.
- **Numbers** (`PR-`, `NP-`, `SQ-`) are highest + 1, never count + 1, from a
  fresh read; `Title` is unique, and a unique-value refusal ONLY re-reads,
  renumbers and retries once.
- **The cost lists are the permission boundary**; ARC's gating decides what is
  offered.
- **Verify the JSON / Communication columns behaviourally** after the script
  runs: post two comments and price one request twice — the second write must
  REPLACE the value, not double it (FAIT 89).

### QC Time Tracking (Panels, panelTeam site)

`d3d97708-1d55-4307-8e3f-9411cd98a2fa` (env: `VITE_SP_QC_TIME_TRACKING_LIST_ID`)
on `SITES.panelTeam` — a fourth list on the same site as Panel Orders/Tasks
and the Panel Project Reference/Roles lists. Added 2026-09-01. A simple log
of hours QC spent on a project: who did the work, when, and how long.

| Domain field | Column | Notes |
|---|---|---|
| `project` | `Title` | the list repurposes Title as the project name — no "title" in the domain type, same as CSA Listings/Visit Reports |
| `week` | `Week` | plain number; blank on plenty of rows |
| `dateIntoQc` | `DateintoQC` | date-only; mostly blank in the migrated data |
| `dateStarted` | `DateStarted` | date-only |
| `sapNo` | `SAPNo` | text |
| `serialNo` | `SerialNo` | text |
| `performedBy` | `PerformedByPeople` | **multi-person** — a "combo" row (two names typed into one CSV cell on import) carries both people |
| `performedByRaw` | `PerformedByRaw` | the original CSV text, kept as a backup; ARC reads it but never writes it |
| `hoursRaw` | `HoursRaw` | **TEXT, not a number** — the source data has non-numeric entries, so it's held and shown as-is |
| `effortType` | `EffortType` | choice: Repeat Panel / Support / New Panel / Project Work — not clamped on read, since the column allows fill-in values |
| `notes` | `Notes` | multi-line |

**A simple log — no role gating, no comments, no watchers, no detail page.**
Any signed-in user can add or edit an entry; clicking a row opens the same
`QcTimeEntryFormModal` in edit mode rather than navigating anywhere, since
every field fits on one screen. `useQcTimeTracking.ts` therefore has no
per-field patch hook the way Visit Reports' detail-page pattern does — the
form always saves the whole draft at once.

**`PerformedByPeople` is resolved through the Graph-first resolvers**
(`resolvePeopleLookupIds` against `SITES.panelTeam` /
`SP_PANELTEAM_SITE_URL`), not the older `ensureLookupIds` pair the other
three Panels modules still use — this is a NEW person write, and CLAUDE.md's
own guidance is to prefer the newer resolvers there. Unlike a single-person
column, an unresolved person here is simply left off the write rather than
refusing the whole save (`multiPersonField` drops anyone with no
`lookupId`): a partial match on a multi-value field is still useful, where a
silent partial write on a single-person column would read as "cleared".

**No delete**, same call as Visit Reports and every other record-of-what-
happened list in this app: a mistake is corrected with an edit, not a
removal. `qcTimeTracking.test.ts` asserts the module exports nothing
matching /delete|remove/.

**The date columns' write-time-of-day convention is UNCONFIRMED** — this
list was populated by a CSV migration, not by SharePoint's own UI or by ARC,
so neither the "midday UTC" nor the "local-midnight-in-the-site's-timezone"
assumption behind `parseSpDateOnly`'s midday pivot has been verified against
a live sample row. The pivot rule handles both cases correctly regardless
(see `lib/spDates.ts`), so nothing is broken today — but if a date ever
renders a day off from what SharePoint's own list view shows, check the
actual stored time-of-day on a live row before assuming the bug is
elsewhere, the same lesson Visit Reports and Gray Market already paid for.

### QC Forms — the form engine (Quality Control)

About 60 paper QC forms are to be digitized (`docs/QC-FORMS-ROADMAP.md`, a
trimmed copy of Tim's Claude Doc, which is the source of truth — local file
paths and customer names are left out, since the repo is public). Copying CPU-95's
12–15 files per form 60 times was the cost risk, so **Phase 0 (2026-10-23)
pulled a generic engine out of CPU-95** and rebuilt CPU-95 on it with no
change to how it works. GET-1 is the Phase 1 pilot, built 2026-10-26, and
QCFRM-035 (Series X) the second, built 2026-10-28 (see both below).

**A form is a `QcFormSpec`** (`lib/qcFormEngine.ts`): its fields (one
descriptor per SharePoint column), sections, `unitOf(values)` (what the part
number says: a `variant` and how many grid `slots`), status keys, list
columns and search keys, an optional `firingGrid`, and its paper `sheet`
(layout, scan geometry, blank variants). Everything else is generic and reads
only the spec:

| Generic piece | File |
|---|---|
| Visibility, labels, Graph ⇄ record, status + sort | `lib/qcFormEngine.ts` |
| Sheet draw ops + blank/value helpers | `lib/qcFormSheet.ts` |
| PDF renderer (sheet → Letter) | `lib/qcFormPdf.ts` |
| CRUD, mock store per form | `api/qcForms.ts` (lists in `api/qcFormLists.ts`) |
| Hooks, cached per form (`["qcFormRecords", id]`) | `hooks/useQcForms.ts` |
| The form modal | `components/QcFormModal.tsx` |
| The list, `/qc-forms/:formId` | `views/QcFormView.tsx` |
| List script, from the form's column JSON | `scripts/create-qc-form-list.ps1 -Columns <json>` |

**Adding a form** is: a column JSON in `scripts/data/`, a descriptor file and
a sheet layout in `lib/`, a spec, one entry in `QC_FORMS` (`lib/qcForms.ts`)
and one in `QC_FORM_LISTS` (with its `VITE_SP_*_LIST_ID` in `config.ts`,
`deploy.yml`, `vite-env.d.ts`, `.env.example`). No route, view or modal.

Seven things that are load-bearing:

- **Route ids are PRODUCT slugs, not form numbers** (`/qc-forms/cpu-95`, later
  `/qc-forms/get-1`). Form numbers and revs may change once document control
  comes into ARC (roadmap decision 8), and some forms have no number yet. An
  unknown id redirects to `/qc-forms`.
- **The spec lives in `lib/`, its list in `api/`** — `lib/` may not import
  `config.ts` (layering rule 9), so `QC_FORM_LISTS` is the api half.
  `api/qcForms.test.ts` fails if a registered form has no list.
- **`qcFormEngine.test.ts` checks EVERY registered spec** — keys and columns
  unique, every field in a listed section, the serial first (a scan must land
  there), and every key named by status, list, search or grid actually
  declared. A new form that names a key it hasn't got fails there.
- **Status is generic**: Complete when every `completeKeys` field is filled,
  In Repair when `repairKey` is "Yes", In Queue when ONLY `serialKey` and
  `partNumberKey` are filled, else In Process. Same priority as CPU-95 had.
- **The firing grid is a spec block** (`QcFiringGrid`: section, at-spec key,
  spec/actual keys per slot, row letter, standard specs). The modal's
  "standard specs fill a NEW sheet, typed specs are never overwritten" rule
  is generic; CIS, TEM and CPU-2000 will reuse it (roadmap decision 6).
- **A sheet layout is per form or per FAMILY** (pixels on a scan); the shared
  part is `qcFormSheet.ts`'s `sheetBlank` (tick for Yes, NO / N/A in words,
  MM/DD/YYYY, N/A in print on a line the unit doesn't use). The GE family's
  is `qcGeLogSheet.ts`, a layout driven by a `GeLogSheetDef` (title, checks,
  board work orders, footer, and `spacing` where the paper differs) — GET-1
  and Series X use it. Grow it as each GE sheet arrives; the Yes/No checklists
  and the logs get theirs the same way.
- **A section renders its fields in the order the form declares them**
  (`qcFieldRuns`: consecutive inputs, checks and flags), so a field that
  follows its checks on the paper follows them on screen. CPU-95's sections
  were already inputs → checks → flags, which is the order the modal used to
  force, so nothing on it moved — `qcFormEngine.test.ts` pins that.
- **Mock fixtures are per form** (`MOCK_FIXTURES` in `api/qcForms.ts`); a form
  with none starts empty in the demo. `__resetQcFormMockStores()` resets all.
- **Update the roadmap as you go** (Tim, 2026-10-26). Every QC Forms change
  updates `docs/QC-FORMS-ROADMAP.md` in the same commit — the phase's status,
  the form's inventory row, any finding the scans turned up — and the Claude
  Doc it copies ("QC Forms in Arc – Digitization Roadmap", the source of
  truth) with the same news.
- **Check a sheet layout BY EYE** — generate the PDF (a throwaway vitest that
  writes `buildQcFormPdfDocument(...).output("arraybuffer")` to the
  scratchpad) and render it to PNG with PyMuPDF (`pip install --target
  <scratchpad>/pylib pymupdf`, then `PYTHONPATH`). Times is wider than most
  paper fonts, so blanks after a label need room.

### QC Forms — GET-1, the GE Transportation Log Sheet (Quality Control, PMO site)

The Phase 1 pilot (2026-10-26), at `/qc-forms/get-1`: "GE Transportation Log
Sheet — Quality Control Inspection", GET-1 Rev 3, 10-May-2016. One **log
sheet** per GE ECU (17FM760D3, a few 17FM760D2). Pieces: `lib/qcGet1Fields.ts`
(descriptors), `lib/qcGet1Form.ts` (spec + the sheet's text),
`lib/qcGeLogSheet.ts` (the paper), `data/qcGet1MockData.ts`.

**The list was created 2026-10-26** — "GET-1 GE Transportation Log Sheets"
on `SITES.pmo`, built by `scripts/create-qc-form-list.ps1 -Columns
qc-get1-columns.json` (run it in your own terminal), with
`VITE_SP_QC_GET1_LIST_ID` set as a repo variable. **No default
in `config.ts`**, and the variable is in `deploy.yml`'s named list — unlike
CPU-95's, which survives without one only because it has a default. Until it
is set the screen shows "VITE_SP_QC_GET1_LIST_ID is not set"; demo mode works.

What the form holds, read off ~130 scanned 2025 sheets:

- **Unit**: Serial Number (Title, scanned first) and Part Number (ECU),
  suggestions 17FM760D3 / 17FM760D2. The paper splits the serial
  ("FM2512 / 0012T"); ARC holds it as one text, and the blank export prints
  the slash.
- **Inspection**: fifteen Yes / No / N/A checks in the paper's order, then the
  Ship Firmware Revision text (blank on most scans). The two USB lines are N/A
  on every 2025 sheet — not defaulted, answered.
- **Board Work Orders**: twelve text fields, 672-series left, 681-series
  right. The paper says "(2 WO#'s per board)" but has one blank per board;
  ARC follows the blanks.
- **Sign-off**: QC Inspector, Inspection Date, Notes. Complete = inspector
  AND date; no In Repair flag (the paper has none). Search covers every board
  work order ("which units carry WO 508123?").

Three calls Tim made from the scans (2026-10-26), each deliberate:

- **681 105-3, not the printed 105-2.** Operators correct it by hand on
  nearly every sheet; the column is `WO681105_3` and the export prints 105-3.
  The form itself still says 105-2 — that's for document control.
- **No check for the Part Number line's tick box** — nobody ticks it. The
  export still draws the box, so the sheet looks like the paper.
- **Sheet marks go in Notes**: the circled D (Deviation, often with "Flange"),
  the circled F, "Tested", "SFI". Fields for them can come later if
  reporting needs them; don't add them unasked.

The export: one page, the GET-1 Rev 3 scan's geometry. A Yes ticks the box;
**No and N/A are written to the LEFT of the box** — where operators write N/A
on a sheet that has no box for it. Notes wrap over the three note lines and
continue on a last page.

**GET-1 turned out to be the SMALL GE sheet** (Tim, 2026-10-28): operations
haven't done many lately, and Series X (QCFRM-035) is the larger group —
which is why it came next.

### QC Forms — QCFRM-035, the Series X Controller log sheet (Quality Control, PMO site)

Phase 1's second form (2026-10-28), at `/qc-forms/series-x`: "Series X
Controller GE Transportation Log Sheet — Quality Control Inspection", QCFRM 035
Rev 0. One **log sheet** per Series X controller (17FM850A1, 17FM850A2). By
volume the biggest GE sheet: 542 scanned pages in 2024 and 441 in 2025.
Pieces: `lib/qcSeriesXFields.ts`, `lib/qcSeriesXForm.ts`,
`data/qcSeriesXMockData.ts`, on the shared `lib/qcGeLogSheet.ts`.

**The list was created 2026-10-28** — "QCFRM-035 Series X Controller Log
Sheets" on `SITES.pmo` (`6541b7d7-26d8-4738-8255-2afd4e3217e2`), built by
`scripts/create-qc-form-list.ps1 -Columns qc-series-x-columns.json`, with
`VITE_SP_QC_SERIES_X_LIST_ID` set as a repo variable. No default in
`config.ts`, in `deploy.yml` — the GET-1 arrangement.

It is GET-1's sheet with different boards. Five things, read off the scans:

- **The fifteen checks are word for word GET-1's**, so both forms read
  `lib/qcGeControllerChecks.ts`, with the same column names
  (`qcSeriesXFields.test.ts` compares the two JSONs). If one form's revision
  rewords a line, give THAT form its own copy — the other's paper hasn't
  changed.
- **Eleven boards**: 672 255-1, 007-1, 257-1, 005-1, 259-1, 265-2 on the left;
  681 100-1, 138-1, 102-1, 104-1, 105-3 on the right. The right column's
  fourth line is printed **"No populated VD board."** — no blank, no field;
  it's a `GeLogSheetBoardRow` with no `key`. 672 005-1 is sometimes a dash on
  the paper, which is a blank, not a value.
- **681 105-3, not the printed 105-2** — but unlike GET-1 the scans show the
  change happening: sheets up to early 2025 use 105-2 as printed, from about
  mid-2025 operators correct it to 105-3. ARC records 105-3, GET-1's call.
- **The two-line title and tighter rows are `spacing`** in `QC_SERIES_X_SHEET`,
  measured off the 2025 scans. GET-1's spacing is the default
  (`GE_SHEET_SPACING`), so its export didn't move.
- **The Part Number line's box is ticked on some sheets** — still not a check
  (GET-1's call), and "Turbo CC Test", "Tested", "SFI" and the circled F go
  in Notes.

### QC Forms — QCFRM-012, the CPU-95 Ignition Module test sheet (Quality Control, PMO site)

`01d4cb25-a642-4652-b3db-0370f9a04b98` (env: `VITE_SP_QC_CPU95_LIST_ID`), list
name **"QCFRM-012 CPU-95 Test Sheets"**, on `SITES.pmo` — moved from the
Engineering site's **"CPU-95"** list (`4843afdc-…`) on 2026-10-21, which is kept
as an archive and no longer read (see "Moving the list to Altronic_PMO" below).
The first digitized paper QC/test form, reached from a **"QC Forms"** card on
the Quality Control dashboard and `/qc-forms/cpu-95`. It runs on the form
engine above: `lib/qcCpu95Form.ts` is its spec, and everything below is
CPU-95's own rules, which the spec hands to the engine.

QCFRM-012 (CPU-95 Ignition Module Electrical Test and Inspection) is ONE
paper sheet — the "95" sheet — that every unit is tested on (Tim, 2026-10-21,
with operations). Which fields apply depends on the unit's Altronic Part
Number in two ways. Its **Altmode** (0–6, the old Power Apps form's `Switch()`,
`qcCpu95Altmode()` in `lib/qcCpu95Mapper.ts`) picks the firing grid and the
high-voltage spec:

| Altronic Part Number | Altmode |
|---|---|
| 791950-08 | 1 |
| 791950-16 | 2 |
| 791950-20, 791962-20 | 3 |
| 791950-18 | 4 |
| 791952-18 | 5 |
| 791962-18 | 6 |
| anything else (incl. blank) | 0 |

And its **variant** (`qcCpu95Variant` in `lib/qcCpu95Fields.ts`) picks the
checks:

| Variant | Part numbers | Differs from the base sheet |
|---|---|---|
| `highVolt` | 791952-18, 791962-18 (Altmode 5/6) | peak volts at 140/160/180 V, nothing else |
| `791956` | 791956-16 | four "On 791956-16" checks of its own |
| `95c` | 791955-16 (CPU-95C, incl. the 3516) | seven checks of its own, Application in place of Memory No., eleven base checks hidden |
| `evs` | 791963-16A, 791963-16E | E1 single supply current in place of the peak volts, E1S/CAVG, a six-energy-level check; short one primary, 4-20 mA and triac/diode leakage hidden |
| `base` | everything else | — |

Varispark is obsolete and has nothing in ARC.

**The columns are DATA** (`lib/qcCpu95Fields.ts`), the same reasoning as
Drawing File Logs and FAIT — ~150 fields in ten sections. Each descriptor
carries `only` / `hiddenIn` (variants), `labelIn` (the variant's own paper
wording), `slot` (a firing row, 1-20) and `sheetLabel` (a short name for the
export's notes line). The engine's `qcVisibleFields(spec, values)` filters
the list through the spec's `unitOf` (variant + cylinder count), and
`QcFormModal` recomputes it LIVE off the Altronic Part Number as it's typed;
`null` (the blank form) shows everything. The sheet layout uses
`qcCpu95VisibleFields(altMode, partNumber)`, the same rule
(`qcFieldShownFor`).

Five kinds that are load-bearing:

- **`check` — a choice of Yes / No / N/A**, the 54 tests and inspection
  points. Blank is "not answered", NEVER "No": the mapper writes null for it,
  and reads anything outside the three choices as blank. The form renders
  `ChoicePills` with a Not set pill; Enter skips the whole pill group
  (`[role=radiogroup]`), not pill by pill.
- **`flag` — yes/no**, the Defects / NCM boxes. Stays a checkbox.
- **`datetime`** — the oven ON/OFF: `DateField` plus a time box, held as local
  `yyyy-mm-ddThh:mm` (`toLocalDateTimeValue` / `fromLocalDateTimeValue`).
- **Firing angles are 20 row SLOTS** (`firingSpec01..20`, `firingActual01..20`),
  labelled by the unit's grid (`qcCpu95FiringGrid`): 8 rows on 791950-08
  (Altmode 1, A-L of the 16-cyl letters), 16 on Altmode 0/2, 18 on 4-6, 20 on 3.
- **"All firing actuals at spec"** (`firingActualsAtSpec`, Tim, 2026-10-21).
  Operators draw a line for "at spec"; Yes hides the actual boxes, and
  otherwise only a cylinder that was off gets an actual — a blank actual is
  at spec. The export draws the line down the TEST actual column.

The record is a flat `values: Record<string, string>` bag (mirrors FAIT's
`Fait.values`). **`qcCpu95Fields.test.ts` reads
`scripts/data/qc-cpu95-columns.json`** — the layout the PMO list was built
from — and fails if a descriptor names a column that file hasn't got, or the
types disagree. The only columns ARC leaves out are the migration's own four
(`LegacySource`, `LegacyCreated`, `LegacyCreatedBy`, `DataQualityNotes`).

**There is still no `$select` on the read** — both `listQcFormRecords` and
`getQcFormRecord` use a bare `$expand=fields`, for every form. On the old
list's ~230 columns a fully-named `$select` pushed the URL to nearly 5,000
characters and came back a bare `404 "UnknownError"` with no rows (found live,
2026-09-17). The PMO list is ~150 columns; `toQcFormRecord` only reads the
columns the form declares, so fetching every field costs a bigger response,
never a wrong one. **If a future list needs a `$select` this large, split it across two
reads or drop it — don't assume a $select is always cheaper.**

**Project Reference is TEXT on the PMO list** (an Engineering project's title,
the SCN pattern): the old list's `ProjectTag` lookup couldn't come across,
since a lookup can't reach the Projects list from another site. It is mapped
as a plain text field and nothing joins it to a project.

**The header's scan order is load-bearing**: Serial, Altronic Part Number,
then the three date codes are scanned back to back, Enter moving to the next
field, so SAP Number and Memory No. come AFTER them. Putting them earlier
broke the scan test, which is what it's there for.
**Altronic Part Number is a `SuggestInput`, not a closed dropdown** (Tim,
2026-09-17) — it drives the Altmode switch, so a typo used to silently fall
through to Altmode 0's field set with nothing saying so. First tried as a
`SingleSelect` (a closed dropdown you must open before picking), but
production enters this field with a **barcode scanner** that sends
characters then a trailing CR (Enter) — a control requiring an explicit
"open the list" gesture first eats that first scan, since there's nowhere
for the characters to land until it's opened. `SuggestInput` is the CAD
`By`/`EnteredBy`/`Software` pattern instead: the input IS the value (a real
`<input>`, focused and ready the instant you tab or scan into it), and the
known variants are offered as suggestions rather than the only choices — the
SharePoint column is, and stays, plain single-line text.

- **`QC_CPU95_PART_NUMBERS`** (`qcCpu95Mapper.ts`) is exactly the 7 keys of
  `ALTMODE_BY_PART_NUMBER`, same order as the table above.
- **Anything else is still accepted**, same as before this existed — a real
  variant this list hasn't caught up to. `SuggestInput` already flags a
  genuinely unrecognized value with its own quiet "New value…" note.
- **A bare single-digit suffix normalizes before the ALTMODE lookup** —
  `normalizePartNumberForAltmode()` pads `"791950-8"` to `"791950-08"`,
  confirmed against real data: some older rows spell the -08 variant without
  the leading zero. It's a general `-N → -0N` rule, not a second hardcoded
  map entry, in case another single-digit suffix turns up the same way.
- **`QC_CPU95_PART_NUMBER_SUGGESTIONS`, not the bare `QC_CPU95_PART_NUMBERS`,
  is what `SuggestInput` is actually given** — reported live: scanning
  `"791950-8"` correctly resolved Altmode 1 (the normalization above), but
  `SuggestInput` still called it a "New value" because ITS OWN exact-match
  check has no idea the two spellings are equivalent — confusing for a value
  that's fully recognized, just spelled the old way. `unpaddedAlias()` is the
  reverse of `normalizePartNumberForAltmode()`: it adds `"791950-8"` as its
  own suggestion alongside `"791950-08"` (the only one of the 7 with a
  zero-padded single-digit suffix, so the only one that gets an alias) —
  fixed at the CALL SITE, in the options list handed to the shared
  `SuggestInput` component, not by teaching that generic component about
  this field's normalization rule.
- **Enter here isn't handled by `SuggestInput` itself** (it only intercepts
  Escape, to close its own suggestion panel) — it fall through to
  `handleEnterAsTab` below exactly like any other field, which is what lets
  a scanner's CR land on Serial Number, then Altronic Part Number, then
  Logic Board Date Code, back to back with no manual clicking in between.

**Enter behaves like Tab, never like Save** (Tim, 2026-09-17) — reported
live: with ~200 fields on one screen, most of them plain text/number/
checkbox inputs entered one after another across the firing-angle grid,
Enter is exactly the key someone moving between cells reaches for. Left
alone, a browser implicitly submits a `<form>` the instant Enter is pressed
in a single-line text or number input — native behavior, not something this
app opted into — which saved a half-finished sheet or threw the Serial
Number required-field error mid-entry.

`handleEnterAsTab` in `QcFormModal.tsx` (every QC form) is on the DIALOG container, not
the `<form>` — Cancel and Save sit in a footer `<div>` that's a DOM sibling
of the `<form>`, not a descendant, so the handler has to cover the whole
modal for Tab-order continuity into those buttons. For an Enter on anything
that ISN'T a `<textarea>` or a `<button>`, it calls `preventDefault()` (which
is what stops the implicit submission) and focuses the next element in DOM
order — the exact same element Tab would reach. A `<textarea>` (Comments)
keeps its literal Enter, a new line; a `<button>` (Cancel, Close, a
DateField trigger, and Save itself) keeps its own native
Enter-activates-a-focused-button behavior untouched — **Save is the one
button this can ever reach, so Enter only ever submits once it's already
been tabbed (or Entered) all the way to it.** No change was needed for a
button already reaching Save on Enter — that's native browser behavior for a
focused `<button type="submit">`, not something this file has to implement.

**It skips past a field's OWN auxiliary controls, not just to the next DOM
element** — found live moving to `SuggestInput` (below): Altronic Part
Number's input is followed in DOM order by that same field's "show
suggestions" chevron `<button>`, both inside ONE wrapping `<label>` from
`Field`. Landing plain Enter-redirect on "the next focusable element" landed
on that chevron, not on the next actual field — useless for a barcode
scanner's back-to-back CRs. The fix reads `target.closest("label")` and
keeps advancing past anything still contained in THAT SAME label before
focusing, so it skips the whole field's control cluster as one unit and
lands on the next field's own. This is driven by DOM containment, not a
hardcoded "skip one button" rule, so it holds for any future field that
pairs its input with its own auxiliary button the same way.

**No delete** — a test sheet is a signed, dated record (Final Test By /
Final Inspection By), the same "correct with an edit" treatment as FAIT and
Visit Reports. `api/qcForms.ts` has no delete function at all, for any form.

**Export reproduces the paper sheet** (Tim, 2026-10-20) — **Blank form** on
the list and **Export** in the edit form, both through the shared
`QcFormExportButton`. `lib/qcCpu95Sheet.ts` is a pure layout model in PIXELS
of the 950 × 1230 scan of the paper form; the shared `lib/qcFormPdf.ts` scales it to
Letter and draws it with jsPDF (Times for the form, blue Helvetica for
entries). The things that are load-bearing:

- **It is the "95" sheet, FORM QCFRM-012 REV 2**, plus its Post Test
  Inspection page — every unit is tested on it, so the blank export needs no
  variant pick. **Every export carries the inspection page** (Tim,
  2026-10-21: it is used for all units, though its title says "per QWI-342
  and 791950 Print"); Yes and No tick their columns, N/A is written across Yes.
- **Height is stretched, width is not.** The paper leaves a fifth of the page
  empty at the bottom; `qcFormPdf.ts` maps the scan's content band
  (`CONTENT_TOP_PX`–`CONTENT_BOTTOM_PX`) onto the page between the margins,
  so the extra room goes between the lines. Text keeps its size. Times is
  wider than the scan's font: leave room after a label (the header blanks
  start at 250px for that reason).
- **A filled sheet prints only `qcCpu95VisibleFields(altMode, partNumber)`**,
  the edit form's rule, so a stale value on a hidden field never reaches
  paper. A check prints a tick for Yes and the words NO / N/A.
- **A blank can be printed for ONE unit** (Tim, 2026-10-21) — the picker
  beside Blank form, `QC_CPU95_BLANK_VARIANTS` in `qcCpu95Sheet.ts` (each
  stands for its part numbers by one of them), passed as `blankVariantId`.
  A filled sheet is "for one unit" too (`ctx.known`), and both follow the
  same rules: only that unit's grid letter column (headed by its cylinder
  count) and rows; its own peak-volt spec on the left, with the "791962-18
  and 791952-18 Units only" column dropped; the 791956-16 lines only on a
  791956-16; the lines it doesn't use pre-printed **N/A in black** — the
  form's own print, telling it apart from an operator's blue N/A. A blank
  for a 95C / EVS gets a tick line per check of its own above Comments, a
  single-part-number blank prints that number in the header, and the footer
  names the unit. Every-variant (nothing picked) is the old sheet, unchanged.
- **The paper's own variant lines are reused**: the 20V/24V blanks take the
  791952/62-18 readings too, and their final-test labels switch to
  140/160/180 V; an EVS prints E1S and CAVG; a 95C prints APPLICATION where
  the 95 sheet has MEMORY NO.
- **The 95C and EVS checks the sheet has no line for go above Comments**
  (`qcCpu95VariantLines`), by their short `sheetLabel`, on two lines (one if
  Defects / NCM also print, below them). The full wording would always run
  to a third page.
- **ARC holds ONE firing-angle spec and ONE actual per cylinder, and both
  are the TEST figure** (Tim, 2026-10-20) — the paper's SHIP columns stay
  blank. Operators confirmed (2026-10-21) that they record only the TEST spec
  and actual, so SHIP needs no SharePoint columns. **All at spec prints as a
  line down the TEST actual column**, the way operators draw it.
- **A NEW sheet's firing specs are pre-filled from the part number** (Tim,
  2026-10-21, reversing an earlier "always typed" call), and still stored and
  editable per cylinder. The table is `src/data/qcCpu95FiringSpecs.json`
  (`offset`, `pair`, `cylinders` per part number), read by `qcCpu95Fields.ts`
  (`qcCpu95StandardFiringSpecs` expands it) AND by
  `scripts/backfill-qc-cpu95-firing-specs.ps1`, which filled the 30 migrated
  rows; a test checks each entry's `cylinders` against the unit's grid.
  **Each sheet stores its own specs, so a later spec change never rewrites a
  unit already tested** — that is the record of which spec it was tested to,
  and why the backfill fills only BLANK specs and lists (never changes) typed
  ones that differ from today's standard. Four rules:
  - **The TEST spec comes from the TEST PROGRAM**, not the unit: the 95C and
    the 3516 both load CAT16TST, so 791955-16 has one spec.
  - **The pattern wraps at 360.** Operators write "0, 45, 90 ↓"; the REV 2
    workbook pre-prints the full column on CPU-95C / 3516 (0, 60, 90, 150,
    180, 240, 270, 330, then again for M-V) and Varispark (0, 45 … 315 twice),
    and `(floor(i/2)·pair + (i%2)·offset) mod 360` reproduces both. The 18-cyl
    entries ([50, 80], from "0, 50, 80 ↓") use the same wrap, and 791962-18
    takes 791952-18's spec — both inferences confirmed by Tim, 2026-10-21.
  - **Create mode only, and a typed spec is never overwritten**: the form
    tracks typed slots (`typedSpecs`), and a corrected part number refills the
    rest. An edit never changes by itself; "Fill standard specs" fills blanks.
  - **Only part numbers the sheets agree on are listed.** 708939 is "Per
    sheet" (a customer document), and 705162 / 702585 are 18-cyl patterns on
    customer numbers that read as Altmode 0 (16 rows), so they start blank.
  **A blank printed for one unit prints its standard TEST spec in black** (the
  form's own print, as the old 95C sheet had it); the every-variant blank and
  a unit with no standard print the column empty. The "16" blank stands for
  "791950-16 and others", so it carries 791950-16's spec.
- **Exports the SAVED record, not the draft** on screen; the footer says
  so while there are unsaved edits.
- **The ON/OFF log prints the oven ON and OFF** the operator recorded (date
  and local time). The second pair is for a re-run in the oven (Tim,
  2026-10-21): always printed, filled in by hand. The time is formatted by
  hand — `toLocaleTimeString` emits a narrow no-break space WinAnsi can't
  print. It used to be derived (ON = Created, OFF = the sign-off date); the
  2025 paper showed ON/OFF is the oven burn-in, often overnight, so it is a
  real column now.
- **Memory No. HAS a column after all** (Tim, 2026-10-21). Operators first
  said it was rare and went in Comments, but it is filled on about a quarter
  of the 2025 sheets (custom-program units), on the Memory No. line.
- **Nothing is cut off**: a `wrap` op that overflows prints "(continued on
  page N)" and the full text goes on a continuation page.

#### Moving the list to Altronic_PMO (done, 2026-10-21)

The list was rebuilt on `SITES.pmo` as **"QCFRM-012 CPU-95 Test Sheets"**
(`01d4cb25-a642-4652-b3db-0370f9a04b98`, every column verified by write and
read-back), with readable column names. `scripts/data/qc-cpu95-columns.json`
is the ONE copy of the layout, and of where each column's value came from on
the old list. It built the list (then as `create-qc-cpu95-pmo-list.ps1`, now
`scripts/create-qc-form-list.ps1 -Columns qc-cpu95-columns.json`; re-run it
after adding a column there — it adds only what's missing);
`scripts/migrate-qc-cpu95-to-pmo.ps1` copied rows into it. Add a column in
the JSON, never in a script, and add its descriptor in `qcCpu95Fields.ts` —
the test fails until both agree.

- **Only the ARC-era rows moved** (Tim): the earlier ones came from the Power
  Apps form and have paper copies, with a 64-day gap between the two. The
  cut-over is **2026-09-18**, the day the first sheet went in through ARC; 30
  rows (all written by the ARC app) were copied, 0 failed. Add-only,
  matched on `LegacySource` (`CPU-95#<id>`); the old list was never changed.
  A sheet entered on the old list after the copy is picked up by re-running
  the migration with the same `-Since`. None had attachments.
- **The old list holds 601 rows Ray bulk-loaded on 2026-07-16** — the same
  count as the 601 Power Apps rows, very likely a re-import of them. Not
  copied; worth knowing before reporting off the old list.
- **Migrated values**: a ticked check became "Yes", an unticked one BLANK
  (never "No" — the old list can't tell "not done" from "failed"); the
  791952/62-18 voltage set or the standard one by part number; firing angles
  from the unit's grid in row order, with "at spec" Yes when every typed
  actual matched its spec, No (and only the differing actuals copied) when
  one didn't; date-only columns through ARC's own midday pivot, so a row
  shows the date it showed before. Oven ON/OFF, SAP Number and Memory No.
  came across blank, for operations to fill in from the paper.
- **Graph sign-in for these scripts can't run from Claude's shell**: the
  module signs in through the Windows account window (WAM), which needs a
  window a background process hasn't got, and device-code sign-in timed out
  twice. Run them in your own terminal; from VS Code the WAM window can open
  behind it (`-DeviceCode` is the fallback).

The built-in fonts encode WinAnsi only, so typed values go through
`toWinAnsi` (Greek μ → micro sign µ, anything unencodable → `?`). Check a
layout change BY EYE, not only by test: generate a PDF and render it to PNG
(PyMuPDF into the scratchpad worked; no tool here views a PDF directly).

**Any signed-in user can create or edit** — no admin gate, matching Visit
Reports and QC Time Tracking. Reading and searching are open to everyone;
SharePoint's own list permissions remain the real boundary.

**No detail page** — clicking a row in `QcFormView` opens the same giant
`QcFormModal` in edit mode, the QC Time Tracking shape, since every
field (whichever the current Altmode shows) fits on one scrollable form.

**The list is a card/table split on mobile, the `QcTimeTrackingView` shape**
(Tim, 2026-09-17) — the table's eight columns don't fit a phone even
truncated, so `QcFormView.tsx` renders two sibling elements over the same
`table.rows`: a `<div className="... sm:hidden">` of `RecordCard`s and a
`<div className="hidden ... sm:block">` `<table>` of `Row`s, split at the `sm`
(640px) breakpoint. `RecordCard` is a real `<button>`, not a `<div>` —
unlike `QcTimeTrackingView`'s card, there's no competing delete/edit icon
here, so the whole card is the one tap target, leading with the status dot
and serial number and listing every other column as a `<dl>` label/value
pair underneath. **jsdom renders both at once** (no real CSS breakpoints),
so `QcFormView.test.tsx` says so up top and uses `getAllByText`/
`getAllByTitle` with a length assertion instead of the singular form —
the same convention `QcTimeTrackingView.test.tsx` already established.

**The firing-angle grid is 2 columns on a phone** (Tim, 2026-09-17) —
`QcFormModal`'s grid className is `grid-cols-2 gap-2 sm:grid-cols-6
md:grid-cols-8`; 4 across made each box too small to tap or read
comfortably. No re-ordering logic was needed: the letters are already
declared in the paper form's own left-to-right, top-to-bottom order (A, B,
C, D, …) in `QC_CPU95_FIELDS`, and CSS grid's default row-major auto-flow
lays them out that way at any column count.

**Altmode is never shown in the list** (Ray, 2026-09-17) — it's an internal
routing value that decides which fields the FORM shows, not something a user
reading the list needs to see. The list's own status signal is a coloured LED
in the leading column instead: yellow **In Process**, blue **In Queue**
(Tim, 2026-09-17: ONLY Serial Number and Altronic Part Number are filled
in — the barcode-scanned identifying pair, nothing from the actual test
yet), red **In Repair** (`values.inRepair === "Yes"`), green **Complete**
(`finalInspectionBy` AND `finalInspectionDate` both set). `qcFormStatus()` /
`qcFormStatusSortKey()` in `lib/qcFormEngine.ts` are the pure functions, generic
over the spec's `status` keys.

Priority order, each checked before falling through to the next:

1. **Complete wins over everything** — a unit that failed, got fixed, and
   was signed off is done, not still flagged red or blue because of what it
   went through earlier.
2. **In Repair wins over In Queue and the plain In Process default** — a
   unit flagged for repair is never "just queued", whatever else is or
   isn't filled in.
3. **In Queue requires BOTH identifying fields non-blank, and EVERY other
   field blank** (`hasOnlyIdentifyingFieldsFilled`) — a sheet with only one
   of the two (or with a single other field started, even just Date Tested)
   doesn't match; it falls through to the plain In Process default instead.
   This means a genuinely queued record can never carry a Date Tested —
   filling one in is exactly what moves it out of "queued" — worth
   remembering when writing a fixture: giving a "queued" test record a
   `dateTested` silently makes its real status "new" instead, and a test
   that doesn't assert the status directly can pass for the wrong reason
   anyway (this happened once here — see the comment in
   `qcFormEngine.test.ts`'s `qcFormStatusSortKey` suite).

The list's default sort groups by that status — **In Process, then In
Queue, then In Repair, then Complete** (Tim, 2026-09-17: In Queue sorts
below In Process but above In Repair) — with the newest Date Tested first
inside each group, one combined sortable-table column (`kind: "number"`,
`sortValue` = rank scaled well past any real date's epoch, minus the date)
rather than a bespoke multi-key sort, so it still plugs into the shared
`tableSort.ts` engine (clicking the header still works, if oddly, since
flipping direction reverses both the group order and the within-group date
order together — accepted, since compressing two sort keys into one numeric
value is the standard trade-off here).

### Quality Fixture Log (Quality Control, PMO site)

Tim, 2026-11-23: the "Quality Control Custom Equipment Log — calibration not
required" — every custom QC fixture, tester and gauge, numbered QF1, QF2 …
QF63A, QF63B … QF99, then QF200 … (no QF100–199). Routes `/quality/fixtures`,
`/quality/fixtures/:id`, `/quality/fixtures/roles`, lazy-loaded; a
cooper-green Dashboard card and a Departments entry under Quality Control.

**The list is QFLOG on `SITES.pmo`** (`4e8c5134-83ee-4600-ab81-286c9161e2f9`,
`VITE_SP_QUALITY_FIXTURES_LIST_ID`, that value as the documented default — it
gates nothing). Tim loaded it from the old list before ARC touched it, so two
columns are `field_N` (`lib/qualityFixtures.ts` is the one translation):

| Column | Is |
|---|---|
| `Title` | the fixture number (shown "Fixture #") |
| `field_1` | Description |
| `field_2` | Comment (single line) |
| `Active` | Yes/No — No = retired. A blank reads as ACTIVE |
| `Location` | where it's kept |
| `PartNumbers` | products / part numbers it tests (multi-line plain) |

`Active`, `Location` and `PartNumbers` — and the **Quality Fixture Roles**
list (`VITE_SP_QUALITY_FIXTURE_ROLES_LIST_ID`, default
`619dfcf7-ab4a-4dfc-9095-766be7ab6983` — it admits only the people on it, so
the default locks nobody out; empty = nobody edits, everyone reads) — come
from `scripts/setup-quality-fixture-log.ps1`,
which reports until `-Apply`, sets Active = Yes on every blank row, and
write/read-back checks every column. Its `-UpdateFrom <file>` brings QFLOG up
to date from the paper log ("Fixture|Description" per line, kept OUTSIDE the
repo): adds what's missing, updates a description that differs, trims a
padded number, only REPORTS a fixture the paper hasn't got — never deletes or
retires. The 2026-11-23 paper log (Rev. 10/98, QF1–QF390) differed in 12
places: QF388–390 new, QF40–42 descriptions cut off at "(900 ", "QF65 " and
QF75 padded, and four hyphens the paper has as "–". Tim ran it with
`-Apply` that day; a read-back found QFLOG matching the paper exactly (291
rows, all Active). **The az CLI's Graph token reads the site but is refused
writes** (no Sites scope), so the script is run by a person in their own
terminal. The old conversion errors in both
copies (`AGO@` for `"GO"`, `ABURN IN@`, `GERHARDT=S`) were left alone on
purpose.

Five things that are load-bearing:

- **Retire, never delete.** No delete in the API or the UI
  (`qualityFixtures.real.test.ts` asserts it). A retired fixture keeps its
  number, and **numbers are never reused**: the clash check counts retired
  fixtures too.
- **Next number = highest + 1, never count + 1** (`nextFixtureNumber`) — the
  log jumps QF99 → QF200 and has lettered pairs. The form fills it in and it
  can be typed over; `fixtureNumberProblem` (blank, not `QF<digits>[letter]`,
  taken — any case) is asked in the form AND by the API against a **fresh**
  read before the POST (or a PATCH that changes the number).
- **Edits are DIFFED** against the cached row; nothing changed → nothing sent.
- **Roles** (`lib/qualityFixtureRoles.ts`, the Plant Map arrangement):
  `editor` adds, edits, retires and changes attachments; `admin` (implies
  editor) also manages the roles list; **an ARC admin gets ONLY the roles
  list**. Every write asks `editFixturesGate` / `manageFixtureRolesGate`
  inside its mutationFn via `useResolveQualityFixtureAccess` (awaits the
  lists). Verified by removing the gate and the fresh check.
- **Attachments are open to read**: the detail page's `AttachmentsSection`
  (parent `qualityFixture`, PMO site) is `readOnly` for non-editors.

### Panel Orders — moving in the old Panel Job Dashboard (2026-11-13)

The panel team's orders lived on **Panel Job Dashboard** (`7c74061d-…`, same
ALTRONICPANELTEAM site, ~1,380 rows, 55 columns). ARC's **Panel Order
Headers** had one test row, so the old orders are MOVED in by
`scripts/move-panel-orders-to-arc.ps1` (Tim: "we don't need all the info").
Dry run by default; `-ColumnsOnly`, `-Apply`, `-FillOnly`, `-SkipShipped`,
`-Limit`. The full move was applied before 2026-11-19 (1,382 orders).

- **Only the columns ARC has come across** — the script's `$FieldMap` /
  `$StatusMap` are the mapping (Part Number → SAP #, Unit No. → Customer
  Reference, Notes and Quote Ref appended to Order Notes; old statuses
  folded into ARC's six). The old list is never changed.
- **Four columns it adds**: `Archived` (yes/no — set when the old Status is
  Shipped), `LegacySource` (`PanelJobDashboard#<id>`, indexed; a re-run skips
  what's already moved and never rewrites it), `LegacyCreated` (Graph
  can't set Created, so ARC shows and sorts by this) and, from 2026-11-19,
  `DrawingNumber` (text, indexed — the old DWG No.). ARC selects them and,
  on a 400, STEPS DOWN (`SELECT_TIERS` in `api/panelOrders.ts`: all four,
  then without DrawingNumber, then none) and remembers, so the deploy
  doesn't depend on the script having run and a list without DrawingNumber
  keeps its Archived flags. Without the column the order page hides the
  field (`panelOrderDrawingNumberAvailable`).
- **Project Reference is worked out, never guessed** (2026-11-19, `Find-Project`
  in the script). The old list has no project column, so an order is linked
  only when exactly ONE Panel Project Reference fits: its drawing number
  (DWG No., else the Title's first segment) equals a project's `DWGNO`
  (letters and digits, case ignored); or it's that DWG NO plus an option
  suffix after `-`, a space or `(` (`5000-221-OP1`, `5000-222 (NO HMI)`;
  longest DWG NO wins, a tie links nothing); or its Part Number is an SAP #
  written in a project's title. Drawing and SAP # disagreeing links nothing.
  Live 2026-11-19: 45 projects, 30 with a DWG NO; 127 of the 1,390 old orders
  fit (85 drawing, 27 variant, 12 drawing + SAP #, 3 SAP #); 247 drawing
  numbers fit no project (`panel-orders-no-project.csv`, with open counts —
  the list to make project references from).
- **Already-moved orders are FILLED, blanks only** — Drawing Number and
  Project Reference, re-read just before each PATCH (a value set in ARC
  meanwhile is left), every write read back. `-FillOnly` does only this.
  Dry run 2026-11-19: 1,372 drawing numbers and 127 projects to fill; not
  yet applied. Re-run after adding project references and more orders link.
- **PowerShell 7.4 gotcha**: a script block STARTING with the word `Clean`
  (`Where-Object { Clean $_.x }`) parses as the new `clean {}` block and the
  whole script fails to parse. Wrap the call: `{ (Clean $_.x) }`.
- **Archived is hidden by default** (`lib/panelOrderArchive.ts`): the list's
  Active / Archived / All switch is `?archived=only|all`; status counts are
  within the scope. Archived orders don't count on the Dashboard card, aren't
  offered when linking a BOM (`pickableOrders` keeps the linked one), and
  don't offer "Create standard tasks". Nothing stops editing one. There is
  no un-archive control yet — edit the column in SharePoint.
- **Engineer Assigned ids carry over as-is** — same site collection, so the
  lookupIds mean the same people.
- **The Status and Customer columns held "Choice 1/2/3" placeholders**; with
  `-Apply` the script sets ARC's six statuses and the moved customers (needs
  Manage Lists), which the New Order form then offers.
- **The plan CSVs hold customer data**: `-OutDir` is required and refused
  inside the repo.
- **`getPanelOrder` reads ONE item** now (it read the whole list, which every
  write re-reads through), and the list renders 150 rows with Show all.

### Panel Project Dashboard + the read-only order page (BusinessIT#42, 2026-11-19)

From the live demo with Mark. Two changes:

- **A Panel Order opens READ-ONLY.** Its fields used to save the moment
  they were touched (native selects and blur-to-save inputs), so reading an
  order was one stray click from changing it. Now each section has ONE Edit
  button and a `FieldEditModal` — title, **Order** (Status, Project
  Reference, Engineer, Sales Order, SAP #, PO) and **Customer** — plus Order
  Notes' existing inline Edit. `saveSection` sends the plain columns in ONE
  PATCH, then the project and the engineer through their own hooks, one
  after another (two optimistic patches must not race; each hook rolls back
  and toasts its own refusal). A cleared Status or title is ignored, never
  written. **Live on purpose**: Watch / Watchers (a subscription, not the
  order), comments, attachments, ticking an Order Notes checklist, raising
  standard tasks. A stored Status / Customer the live choices no longer
  offer stays in its picker (`withCurrent`).
- **Panel Project Dashboard** (`/panels/projects`, `/panels/projects/:id`),
  read-only, open to everyone signed in like Orders and Tasks. Rules in
  `lib/panelProjectDashboard.ts`. **A task belongs to a project when its
  Project Reference is the project OR it was raised for one of the project's
  orders** — a standard task copies the order's project once, and doesn't
  follow the order if the order moves. The Discussion merges every order and
  task comment, newest first, naming where each was posted; replies happen
  on that page (nothing is written here). The Orders table shows each order's
  Drawing Number. BOMs show only to the panel team
  (`canOpenBom`), like the builder. QC Time Tracking and QC Issues are NOT
  on it: neither has a link to a project (QC Time's project is free text).
  The order page's Project Reference — sidebar and header chip — links to
  the project's dashboard.
- **Customer pills** (Tim, 2026-11-19): a project built for several
  customers shows one pill per customer on its orders (`projectCustomers`,
  case- and space-insensitive, "(none)" for a blank), each with its order
  count; `?customer=` narrows orders, the tasks raised FOR those orders,
  BOMs and comments (`narrowToCustomer`). A task on no order of the project
  has no customer: hidden while one is picked, and the Tasks card says how
  many. An unknown `?customer=` is ignored. The list's Customers column is
  the distinct customers on a project's orders (`summary.customers`) — the
  project's own Customer field is mostly blank, so it was dropped.
- **Live test switch: `PANEL_PLANNING_LIVE`** (`VITE_PANEL_PLANNING_LIVE`,
  Tim 2026-11-19) — the BOM Builder's `PANEL_BOM_LIVE` arrangement for Panel
  Orders, Panel Tasks, Panel Engineering Capacity and the Panel Project
  Dashboard. Off (the default; mock mode is always live): only panel **Super
  Users** (`canOpenPlanning` in `panelTeamAccess`, not ARC admins) get the
  real menu rows and Dashboard cards; everyone else gets "Coming soon" rows
  (`panelPreview: "with" | "without"` in `Header.tsx`) and cards (Capacity's
  only for the panel team, who'd ever see it). `PanelPreviewGate` wraps the
  eight routes in `App.tsx` (projects ×2, orders ×2, tasks ×2, capacity, task
  templates), so an old email link says Coming soon too. Super Users on
  2026-11-19: Ray White, Mark Balent, Tim Webster. Going live = the repo
  variable `"true"` + a redeploy. Navigation, not security. Pinned in
  `lib/panelRoles.test.ts`, `components/PanelPreviewGate.test.tsx` and
  `views/DashboardView.panelPreview.test.tsx` (verified by breaking the rule).
- **No sideways scroll, cards on a phone**: the tables use the MRB width
  pattern (title column `w-full` + `max-w-0`, truncating; the least-needed
  columns `hidden lg:/xl:table-cell`). A phone gets cards rendered INSTEAD of
  the table (`useIsPhone`, the Parts List way) with `components/PhoneSortBar`
  — a shared Sort by picker + direction button over the same
  `useSortableTable` state, and a "column filter is narrowing this list"
  line. Orders and tasks on a project page are capped at 150 rows with Show
  all (`5900-FLX36-V2-009` has 222 orders).

### Panel Engineering Capacity + Panel Time Off (Panels, panelTeam site)

**Panel Tasks' `Communication` column was SINGLE-LINE, max 255 characters**
(found 2026-11-05, when the Wrike import's comment writes were refused with a
bare 400). The whole comment thread lives in that one column, so any panel
task thread past 255 characters could not be saved, in ARC as well as the
import. Panel Order Headers and Panel QC Issues were already multi-line. Fixed
in List settings (Multiple lines of text, Plain text, Append Changes = No);
if the list is ever recreated, check it with a read of `/columns`.

BusinessIT#42 (Ray's brainstorm on the issue; Tim, 2026-10-28). The panel team
plans in Wrike's Workload chart today; this brings that into ARC. Panel Orders
and Panel Tasks had never been used by the team, so their shape was free to
change. Pieces: `lib/capacity.ts` (pure, every rule — SHARED),
`components/CapacityGrid.tsx` (the screen body — SHARED), `lib/panelCapacity.ts`
(the Panels adapter), `PanelCapacityView` (`/panels/capacity`),
`PanelTimeOffView` (`/panels/time-off`), `api/panelTimeOff.ts`,
`hooks/usePanelTimeOff.ts`, `PanelTeamGate`.

**Built to serve Engineering and Operations tasks too** (Tim, 2026-10-28).
The engine and the grid know nothing about Panels: they take
`CapacityWorkItem`s (id, title, href, assignees, start, due, hours, done,
context, statusLabel) and `CapacityTimeOff`s (`everyone` = a company holiday). To add capacity to another
task system:

1. Give its list a start date and estimated hours (Engineering tasks have
   only `DueDate` today; check Operations), with a column script and a
   real-mode `$select` test, the way Panel Tasks got them.
2. Write an adapter beside its mapper — `lib/<dept>Capacity.ts`, like
   `panelTaskWorkItem`: a source-prefixed `id` (`task:3344`), its `href`, and
   what "done" means on that list (Complete? Closed? Cancelled?).
3. A view that gates and fetches, then renders `<CapacityGrid>`; pass
   `dailyHours` if that team's day isn't 8.
4. Time off: Panel Time Off is the panel team's list. Engineering's Where am
   I? has no person column, so it can't feed this; a company-wide time-off list
   would be the shared answer — a decision, not a tidy-up.

**Hover and planning live in the shared grid** (Tim, from Wrike, 2026-10-28).
Each bar shows hours a day and has a hover card (title, `h/d · total`, dates,
days off skipped, context). With `onSave`, the grid PLANS in day view:

- **Drags are STAGED, never saved one by one** (Tim: an email per drag would
  be a mess). The middle of a bar moves both dates, an end moves one
  (`rescheduled` — never past the other end), a bar dropped on another
  person's row swaps THAT row's person for the new one on the item, keeping
  any other assignees (`reassigned` — the drag remembers the row it came
  from), and a backlog task carried onto a person and a
  day is assigned and scheduled — the WHOLE backlog row drags except its
  title, whose own text is the link (Tim, 2026-10-28) (`placeOnDay`: undated → starts
  the first working day there, `ceil(hours / dailyHours)` working days long;
  dated → keeps its length).
- **The plan is `Map<id, CapacityChange>` against the items AS SAVED**
  (`mergeChange`): a field dragged back to its saved value drops out, so
  dragging away and back is not a change. Cells, bars and the backlog show
  the plan plus the live drag; changed bars get a dashed yellow outline.
- **Save hands the lot to `onSave` at once**; ids it reports failed stay
  staged. Discard clears it.
- **An unsaved plan is KEPT, not blocked** (Tim, 2026-10-28: he left for the
  Dashboard and lost one). ARC uses a `BrowserRouter`, which has no
  `useBlocker`, so the Header's links can't be stopped; instead, with
  `draftKey` the plan is written to localStorage
  (`arc:capacity-plan:<key>`, `serializePlan` — dates as day keys) on every
  change, read back on the next visit and announced ("kept from your last
  visit"), pruned once the items load (`prunePlan`: gone, done or already
  saved drops out), removed on Save/Discard, ignored after 7 days — the
  `useDraft` rules. Without `draftKey` the old guard applies instead
  (`beforeunload` + a confirm on links inside the grid).
- **The person under the pointer comes from `data-person-id`** on every row
  via `document.elementFromPoint`; the day from the headers' boxes
  (`data-day-key`). Tests stub both (`CapacityGrid.test.tsx`).
- Mouse and pen only — touch still opens the task, and the task page is the
  keyboard path.

Panels passes `onSave` only when `usePanelTeamAccess().canEdit`, through
`useSavePanelTaskPlan`: the team rule asked in the mutationFn, ONE PATCH per
task (`setPanelTaskPlan`: dates, Assigned in the multi-person two-key shape,
new assignees folded into Watchers, refused if anybody is unresolvable on the
panel site), one task at a time, then one assignment alert per task whose
assignees changed (newly added people only), carrying its due date. A failed
task doesn't stop the rest.

**Several people can be assigned to a Panel Task** (Tim, 2026-10-29).
`Assigned` became a MULTI-person column (`setup-panel-planning.ps1` step 6 —
run before the deploy, since ARC now writes the multi shape). `PanelTask.assigned`
is `Person[]`; the mapper reads either shape (an old single value is one
person; a bare id gets its name joined, else `User #n`). The engine splits an
item's hours evenly between its assignees (Wrike's rule, `hoursEach`), each
share spread over that person's own working days and time off. A plan kept in
the browser before this stored one `assignee`; `parsePlan` reads it as a
one-person list. The Wrike import now assigns every resolved responsible.

**Only engineers get a row** (Tim, 2026-10-29) — `onlyPeople` +
`notOnGridReason` on the grid. "Engineer" means the Engineer role on Panel
User Roles, OR **On capacity** ticked on any of the person's role rows (the
`OnCapacity` yes/no column, Tim 2026-10-30, the panel team's answer to "add a
toggle in roles"); `capacityPeople` in `lib/panelRoles.ts` is the rule, one
row per person. That list decides who may open the panel tools at all, so
`listPanelRoles` retries ONCE without `OnCapacity` when the column is missing
and remembers (the MRB Watchers arrangement); the toggle then refuses to
write, naming the setup script. An item shows on each engineer it names, at
their share; an item naming NO engineer goes to the backlog with "Assigned to
X, who isn't on the capacity grid (Panel User Roles)" (never dropped), where dragging
it onto an engineer REPLACES its assignees with that engineer (a backlog carry
assigns; a bar drag swaps one person).

**Amber is adjustable** (Tim, 2026-10-29): `CAPACITY_AMBER_RATIO` is only the
default; `buildCapacity`/`CapacityGrid` take `amberRatio`. Panels keeps its
value on the **Panel Settings** list (`VITE_SP_PANEL_SETTINGS_LIST_ID`, no
default; Title = setting name, Value = text; `lib/panelSettings.ts` +
`api/panelSettings.ts`). A whole percentage from 50 to 100; an unreadable
value falls back to 85 rather than breaking the screen. Changed from the
"Amber above N% · Change" control on the Capacity header, by a panel **Super
User** or an ARC admin only (`canManageCapacity`,
`useRequirePanelCapacityManager` inside the mutationFn). A setting's row is
found by Title and updated, or added when missing.

**Company holidays** (Tim, 2026-10-29): a Panel Time Off entry with
`CompanyHoliday` = Yes and NO person (`TeamMember` stopped being required;
setup step 5). The engine's `timeOffFor` gives an `everyone` entry to every
row. Only a panel Super User or an ARC admin sees the form's "Company holiday"
box, and adding, editing or removing a holiday asks
`useRequirePanelCapacityManager` in the mutationFn (an existing entry is
judged by its cached row). A write for a holiday clears `TeamMemberLookupId`
and never resolves a person. Everyone else sees a holiday read-only.

**Panel Tasks use the panel team's Wrike "Panel Workflow"** (Tim,
2026-10-28) — 11 statuses in Wrike's four groups: Active (New, Pending
Scheduling, Ready, In Progress, Revision Needed, Awaiting Pre-Req, Possible
Support), Deferred (On Hold - Approval, On Hold - Internal), Completed,
Canceled. `PANEL_TASK_STATUSES` + `PANEL_TASK_STATUS_GROUP` in types/task.ts;
every "open / done" question goes through `lib/panelTaskStatus.ts`
(Completed and Canceled are done; on-hold work still takes capacity). The
SharePoint Status column must declare the same eleven —
`scripts/set-panel-task-statuses.ps1` sets them (strict choice: an undeclared
value is refused), and `-MigrateRows` moves rows still on the old four, which
ARC reads as their match meanwhile (`normalisePanelTaskStatus`). Found via
`/spaces/{id}/workflows`: the account `/workflows` endpoint returns only
account-wide workflows, and 251 of 252 Wrike tasks used the space one.

**Panel Time Off is a calendar like Where Am I?** (Tim, 2026-10-28). The month
grid and day panel were LIFTED out of WhereAmIView into
`components/MonthCalendar.tsx` (`MonthCalendar` + `CalendarDayPanel`, generic
over the entry) rather than copied — a department can't import another's view,
and two copies drift. Where Am I?'s tests passed unchanged across the move.
A time-off row is a RANGE, so `panelTimeOffByDay` puts it on every day it
covers (weekends included); a part day reads "Name · 4h". Without edit rights
(`onAdd` omitted) there's no "+" and no click-to-add. A phone, and `?view=list`,
get the sortable list.

A view mixing two lists needs each item's assignee to carry an EMAIL:
`samePerson` trusts lookupIds, which are only valid on one site.

**Panel Tasks gained `StartDate`, `DueDate` (date-only) and `EstimatedHours`**
— `scripts/add-panel-task-capacity-columns.ps1` adds them and **must run
BEFORE the deploy that ships this**: the read `$select`s them, and selecting a
column a list hasn't got 400s the whole read. The same script adds
`LegacySource` + `ImportHash`, which only the Wrike import uses; ARC never
selects them.

The capacity rules (Wrike's "Basic" effort, decided with Tim):

- **A task's hours are spread EVENLY over the working days (Mon–Fri)** from
  start to due, inclusive. A task that started before the window counts at its
  real daily share, not its whole total on day one.
- **Capacity is 8h a day for everyone** (`PANEL_DAILY_CAPACITY_HOURS`), less
  time off. No per-person capacity yet.
- **Blue up to the amber threshold (85% by default), amber above it (Ray's
  addition — Wrike has none), red over 100%** — 8.05h of 8h is red, Wrike's
  rule. A week is the worst of its days.
- **A WHOLE day off moves the task's hours onto the days around it; a PART day
  only lowers that day's capacity.** Wrike skips non-working days the same way.
- **Nothing is guessed onto the grid.** No assignee, no hours, or a missing
  date → the backlog, with the reason. Complete tasks count nowhere.
- **Day loads are kept UNROUNDED**; only display rounds. A week summed from
  rounded days read 51.35h for 51.33h (caught by eye).
- Rows: everyone with the **Engineer** role on Panel User Roles, and nobody
  else (above). Generic callers that don't pass `onlyPeople` still add anyone
  with work on screen.

**Panel Time Off is its own list** (`VITE_SP_PANEL_TIME_OFF_LIST_ID`, no
default — unset means "assume nobody is off"), created by
`scripts/create-panel-time-off-list.ps1`. Engineering's Where am I? couldn't
serve: no person column, one row per day. `TeamMember` is a single person —
both halves selected, bare-integer write resolved on the PANEL site, refused
when unresolvable. It has a delete (an intention, like Where am I?).

**Access: Panel User Roles, plus ARC admins** (Tim: "limit the group but give
an ARC admin the ability to add more people"). `panelTeamAccess` in
`lib/panelRoles.ts`: any role opens; any role but **Viewer** edits; an ARC admin
does both. Matched with `matchesAnyEmail` on every address. The menu entries
and the Dashboard card show only to the team; the routes show "Panel team
only". Time Off writes ask `useRequirePanelTeamEdit` INSIDE the mutationFn
(awaits both lists; verified by breaking the Viewer rule). Two narrower
rights sit beside it, asked the same way: `canManageTemplates` (Manager,
Admin, Super User) for the standard tasks, and `canManageCapacity` (Super
User only) for the amber threshold and company holidays; an ARC admin holds
both. **Panel Order and Panel Task FIELDS are not gated, by decision**
(Tim, 2026-11-05: "everyone can edit everything") — `panelRights` is kept
unused; don't wire a gated field without a new decision.

**A Panel Order raises its standard tasks** (Tim, 2026-10-29) — ARC's
version of Wrike's "New Production Order" form + "Panel Blueprint - Production
Job". Pieces: `lib/panelOrderTasks.ts` (pure), `api/panelTaskTemplates.ts`,
`hooks/usePanelOrderTasks.ts`, `hooks/usePanelTaskTemplates.ts`,
`PanelTaskTemplatesView` (`/panels/task-templates`, the "Standard tasks"
button on Panel Orders). Rules:

- **"Create standard tasks" on the New Order form, ticked by default.**
  `useCreatePanelOrder` creates the order FIRST, then each active template in
  SortOrder as a Panel Task — one at a time, best-effort: a refused task is
  named in a toast and never fails the order. It returns `{ order, raised }`.
- **Each task:** the template's type and hours, NO dates (so it
  waits in the Capacity backlog), the order's Project Reference, and
  `PanelOrderRef` → the order (a single lookup, bare integer; a project can
  carry several orders, so the project alone can't say which). Title is
  "<project ref or order title> — <template>", like Wrike's Job # prefix.
- **Assigned to the order's Engineer Assigned, or to nobody** when that's
  blank. Any task can be reassigned on its own later; **changing the order's
  engineer later does NOT move the tasks** (it would undo a deliberate
  reassignment).
- **ONE email to the engineer** listing every task, linked
  (`buildOrderTasksAssignedEmails`, sent against the order so it threads with
  it). It replaces the order's old "assigned to this order" alert, so the
  engineer never gets two. None when the engineer raised the order.
- **The order page's Tasks card** lists `tasksForOrder`; its "Create standard
  tasks" / "Add missing standard tasks (N)" button raises only templates whose
  task title isn't on the order yet (`missingTemplates`), so it is also the
  retry after a partial failure and never doubles a task. A task's page links
  back to its order.
- **Panel Task Templates** (`VITE_SP_PANEL_TASK_TEMPLATES_LIST_ID`, no default:
  unset = the built-in four, read-only) — Title, TaskType, EstimatedHours,
  SortOrder, Active. Seeded by the setup script ONLY while empty. It HAS a
  delete: a task stores its own copy, so removing a template changes no task.
  Edited by a panel **Manager, Admin or Super User**, or an ARC admin
  (`canManageTemplates`, `useRequirePanelTemplateManager` in the mutationFn).
  A short ordered list with up/down arrows — deliberately not a table.
- **Task types BOM and Programming** were added for it (setup step 1).
- **Work Type is Production Order** on every task an order raises, and each
  copies the order's **SAP #** (`SAPNumber`, on both lists — the panel team
  said SAP# and the Sales Order are different things, 2026-10-30). Changing
  the order's SAP # later doesn't touch its tasks, like the engineer.

**The order's tasks are CHAINED, and its hold carries them** (the panel
team's answers + Tim, 2026-10-30). Rules in `lib/panelOrderChain.ts` (pure),
run by `hooks/usePanelOrderChain.ts`. This is Wrike's rules 1 and 6–9 (see
the review doc's "Wrike automation rules"), minus their faults:

- **Each standard task stores `ChainStep`** — its template's SortOrder.
  Raised as **New** when nothing earlier in the order is still to do, else
  **Awaiting Pre-Req** (`chainStartStatus`). The whole batch counts as still
  to do, so a step whose create failed still holds the later ones back.
  Templates sharing a SortOrder run side by side.
- **A step becoming done (Completed OR Canceled) opens the next**: every
  chained task of the order still Awaiting Pre-Req whose earlier steps are all
  done becomes **Ready**, and its assignees are emailed ("Ready to start"; the
  person who finished the step before is left off). Fired from
  `useUpdatePanelTaskFields`' onSuccess (the only Status write), reading the
  list FRESH. **It keeps its planned assignee** — Wrike handed it to whoever
  finished the last step (question 8: no). A task somebody already started is
  never reopened. A waiting task's page says what it waits for (`ChainNote`).
- **An order going On Hold puts its open tasks On Hold - Internal** and
  stores each one's status in `StatusBeforeHold`; coming off hold restores it
  and clears the column (`holdWrites` / `releaseWrites`, from
  `useUpdatePanelOrderFields`' onSuccess). Completed, Canceled and
  already-held tasks are left alone; a task moved by hand while held keeps
  what it was given. Coming off hold also opens any step whose turn came
  meanwhile (`chainTasksReadyToOpen`). Wrike's rules set every task to one
  status — finished ones too — and lost where each was.
- **Best-effort per task, one at a time**: the order's or task's own change
  has landed, so a task that couldn't be moved is named in a toast.
- **Not built, by the team's answers**: no reassigning (Q8), no Pending
  Scheduling → Ready rule (Q9), and a task waiting for approval does NOT hold
  its order (Q11). No per-task email when a hold moves a task.
- Imported Wrike tasks have no `ChainStep`, so the chain only applies to
  orders raised in ARC.

**Panel Tasks carry Wrike's two custom fields** (Tim, 2026-10-29): **Work
Type** (`WorkType`: Production Order / Non-Production / Improvement /
Internal) and **Priority** (`Priority`: High / Medium / Low) —
`PANEL_TASK_WORK_TYPES` / `PANEL_TASK_PRIORITIES`, strict choice columns added
by setup steps 7-8 (step 8 adds missing choices to a Priority column that's
already there). Three options each, so pills (`ChoicePills`, with Not set) on
the form and the task page; dot chips on the list and page header
(`PanelWorkTypeChip` / `PanelPriorityChip`, colour on the dot only); list
filters in the URL (`?workType=`, `?priority=`, `none` = not set). The
mapper reads an unknown value as not set. The Wrike import maps both by the
custom field's TITLE (read from the exported `/customfields`), leaving an
unknown value blank with a note. The **SAP#** text custom field goes to the
task's `SAPNumber` (hashed like any other field). Project/Job is still unmapped.

`scripts/setup-panel-planning.ps1` makes every SharePoint change above in one
idempotent run (`-WhatIf` first): TaskType choices, PanelOrderRef, the
Templates list (seeded), the Settings list, Time Off's CompanyHoliday +
TeamMember not required, Assigned → multi, WorkType and Priority, then
(2026-10-30) Panel Tasks' ChainStep / StatusBeforeHold / SAPNumber (written
and read back on a throwaway task), Panel Order Headers' SAPNumber and Panel
User Roles' OnCapacity. **Run it BEFORE the deploy** —
ARC's reads select PanelOrderRef, CompanyHoliday, ChainStep, StatusBeforeHold
and both SAPNumbers, and it writes Assigned in the multi shape. It prints the two new list ids for the repo variables.

**Wrike import** — `scripts/import-wrike-panel-tasks.ps1` + `docs/WRIKE-IMPORT.md`.
Re-runnable on purpose (Tim: pull during testing, run again before go-live):
`-Export` (token from `$env:WRIKE_TOKEN`, raw JSON outside the repo) →
`-Plan` → `-Apply`. Rows match on `LegacySource = wrike:<id>`. `ImportHash`
is PER FIELD since 2026-11-19 (`v2:` + an 8-hex src and arc hash per field,
206 chars in a 255 column): a field Wrike changed and ARC didn't is updated;
one changed in both keeps ARC's value and lands in `conflicts.csv`; so an ARC
edit (a Capacity drag) holds only that field and the Wrike status still comes
over. Watchers are merged, never removed, never a conflict. The old whole-row
hash still reads (untouched rows are upgraded with an ImportHash-only write).
The folder / status-group skips stop only NEW tasks — one already in ARC is
followed into Cancelled or `99. Archived`. Imported tasks missing from the
export are listed in `gone.csv`, never deleted. A Wrike project that matches
no reference by title is matched by its leading drawing number to the ONE
reference with that DWG NO (`projects-matched-by-dwg.csv`) — projects renamed
in Wrike would otherwise become duplicate references. Run live 2026-11-03..05 (202
tasks, all in step on 2026-11-19); the per-field logic is planned against a
copy of that export and its decision code tested in isolation, not yet
applied.

### Panel SAP BOM Builder (Panels, panelTeam site)

BusinessIT#59 (ARC Feature Request #33). Mark Balent's standalone builder —
a generated single HTML file (`dash_template.html` + `Rebuild BOM Builder.py`
reading the PANEL Parts Database workbook) — brought into ARC. The panel team
picks parts and kits and copies SAP-ready lines (Item, L, Qty, SAP #) into
SAP. Tim's decisions, 2026-11-05:

- **ARC is the master for the parts and kits.** They're loaded ONCE from the
  workbook, then edited in ARC; the workbook's rebuild step and Mark's Excel
  version of the builder retire once ARC is live.
- **Cost comes from SAP through Fabric, never a SharePoint column.** Who sees
  it is Fabric's call (the Supplier performance arrangement): somebody without
  read access on the GraphQL API item gets every cost column hidden, with a
  sentence saying why.
- **Access:** anyone on Panel User Roles (or an ARC admin) opens it; any role
  but Viewer saves a BOM (`useRequirePanelTeamEdit`); only a panel **Super
  User** or an ARC admin changes the parts and kits (`canManageBomParts`,
  `useRequirePanelBomManager`). Both asked inside every mutationFn.
- **A finished BOM is saved as JSON on its own list**, optionally linked to a
  Panel Order — and a BOM can be saved first and linked later.
- **It ships as a limited live demo: `PANEL_BOM_LIVE`**
  (`VITE_PANEL_BOM_LIVE`, the MCN / Sales Pricing switch; repo variable set
  to `false` on 2026-11-05). Off: only panel **Super Users** open, build and
  manage it — NOT ARC admins, not the rest of the team (Tim's call); everyone
  else gets "Panel SAP BOM Builder — Coming soon" on the Dashboard and in the
  Departments menu, and the screens say it's coming soon. On: the panel team,
  with the rights below, and no "Coming soon" row at all (non-team people
  don't see it, like Capacity). The rule is `canOpenBom` / `canBuildBom` /
  `bomHint` in `panelTeamAccess` (it takes `bomLive`), asked by
  `PanelTeamGate bom`, the menu (`panelBomAccess`), the Dashboard, the order
  page's BOMs card and — inside every mutationFn — `useRequirePanelBomBuild`
  / `useRequirePanelBomManager`. Mock mode is always live, so the demo-off
  behaviour is only visible in tests that pass `bomLive: false` or mock the
  config (`usePanelBom.gate.test.tsx`). Going live = set the variable to
  `true` and redeploy.

Pieces: `lib/panelBom.ts` (THE rules), `api/panelBomParts.ts`,
`api/panelBoms.ts`, `api/panelBomCosts.ts`, `hooks/usePanelBom.ts`,
`PanelBomBuilderView` (`/panels/bom-builder`, `/:id`), `PanelBomsView`
(`/panels/boms`), `PanelBomPartsView` (`/panels/bom-parts`),
`PanelOrderBomsCard` on the order page. Three lists on `SITES.panelTeam`, all
**no default** (unset = "not set up yet"), created by
`scripts/create-panel-bom-lists.ps1` (idempotent, `-WhatIf`, write/read-back
check — its internal names are the contract):

| List | env | Holds |
|---|---|---|
| Panel BOM Parts | `VITE_SP_PANEL_BOM_PARTS_LIST_ID` | Title = SAP #, AltronicPartNumber, Description, Cluster (0–9), Category, Standard, Preferred, DoNotQuote, Datasheet, QtyIfUsed, Active |
| Panel BOM Kits | `VITE_SP_PANEL_BOM_KITS_LIST_ID` | Title = kit name (unique), Description, Category, Standard, Preferred, Active, Components (JSON) |
| Panel BOMs | `VITE_SP_PANEL_BOMS_LIST_ID` | Title = Panel System #, Notes, PanelOrderRef (single lookup), Picks (JSON), BomLines (JSON snapshot) |

**The BOM rules — `lib/panelBom.ts`, the ONE copy now the Excel version
retires:**

- Sum per SAP # from parts picked directly AND kit qty × component qty —
  picking a kit's part as well is how extras go on top.
- A kit component with no SAP # is listed to enter in SAP by hand ("manual").
- Lines come out in parts-list order (cluster, category, description), one
  per SAP #. A SAP # on two rows (the live list has a few, in two categories)
  is named, clustered and numbered by its FIRST row in that order.
- Item numbers: cluster 0 runs 10, 20, 30…; cluster N starts at N × 1000,
  steps of 10. **The clusters are fixed in code** (`PANEL_BOM_CLUSTERS`),
  since they drive the numbers.
- **One deliberate change from Mark's tool: an SAP # that isn't on the parts
  list is LISTED ("unlisted"), never dropped.** His `computeBom()` skipped it
  silently, which was harmless on a frozen snapshot and is not now that the
  list is edited. ARC can't number it (no cluster), so it goes with the
  hand-entry lines, saying why. A picked kit no longer on the kits list is
  listed the same way.
- Copy in blocks of **28 rows, then 27** (`SAP_PASTE_FIRST_BLOCK` /
  `SAP_PASTE_NEXT_BLOCKS`) — Mark's numbers, **not yet confirmed** with
  somebody who pastes BOMs daily (Tim is checking). The ticks clear when the
  BOM changes.
- A kit's display cluster is its components' majority vote, the LOWER cluster
  on a tie (Python's `max(set(...))` wasn't deterministic).

Seven things that are load-bearing:

- **Picks are keyed by SAP # and kit NAME, never row position.** Mark's tool
  saved quantities by array index, which lands them on the wrong part the
  moment the list changes. Renaming a kit therefore takes it off saved BOMs —
  the kit form says so.
- **A saved BOM holds the picks AND a snapshot of the SAP lines.** Picks
  reopen and edit it; the snapshot is the record of what went into SAP, and
  the builder says when today's lines differ from it ("the parts or kits have
  changed since this BOM was saved").
- **Unreadable JSON is never written over**: Picks (`updatePanelBom`, read
  FRESH in the mutationFn) and a kit's Components (`updatePanelBomKit`) each
  refuse, and say how to recover. An unreadable snapshot just reads as empty —
  nothing is decided from it.
- **`PanelOrderRef` is a SINGLE lookup**: both halves selected, a bare integer
  on write (in the create POST — a lookup, unlike a Hyperlink, is fine there),
  `null` to unlink. Pinned in real mode in `api/panelBoms.real.test.ts`. The
  link is stored ONCE, on the BOM; the order page derives its list
  (`bomsForOrder`).
- **Fabric's `in` filter takes at most 100 values** ("IN operator filter
  object cannot process more than 100 values at a time", measured live
  2026-11-05). `listPanelBomCosts` chunks by 100 and sends the chunks
  together — all ~800 panel SAP #s took 1.5 s, 780 found, 33 with no cost,
  every row plant 4222. 0 or missing is "No SAP cost", never $0. Real mode
  only (`PANEL_BOM_COSTS_LIVE`); the demo reads invented costs.
- **Unsaved work is kept in this browser** (`arc:panel-bom:<new|id>`, 7-day
  expiry, every access in try/catch) and **announced** with
  `DraftRestoredNotice` — the `useDraft` rules, by hand because the draft is
  four fields, not one string.
- **No delete on parts or kits** — retire (Active = No): off the picker, kept
  on any BOM already using it (a picked part always shows). Saved BOMs DO
  have a delete (a working document).

**The one-time load** — `node scripts/prepare-panel-bom-load.mjs
"<PANEL Parts Database.xlsm>" "<qiu_map.json>" <dir>` (refuses a dir inside
the repo; leaves COGS behind; writes `parts.json`, `kits.json`, `report.md`),
then `scripts/load-panel-bom-lists.ps1 -DataDir <dir> -PartsListId …
-KitsListId … [-Apply]` — ADD-ONLY (parts matched on SAP # + category, kits
on name), so a re-run never puts workbook values back over ARC edits. Dry
run on the latest workbook (2026-11-05): 801 parts, 30 kits, 102 components,
580 qty-if-used hints. Two things it learned: **Kit-List's name column is a
formula on every row**, and the empty rows past the last kit carry it with no
result — read those as blank (Python's `data_only` did); and one part
(1023-3191-00) is listed twice in the same category, loaded once. Mark's
source (template, `qiu_map.json`, the Python script, the workbook) is outside
the repo at `C:\Working_Dir\ProcessImprovement\Arc\Panels\BOM Builder` — the
workbook carries COGS, so none of it is committed.

### Panel QC Issue Tracker (Panels, panelTeam site)

The panel team's production defect log — **PANEL COMPONENT FAILURES** on
`SITES.panelTeam`, with defect categories drawn from the small companion
list **PANEL COMPONENT DEFECTS** (`PanelQcDefect`, anyone can add a
category inline while recording an issue). `api/panelQcIssues.ts`,
`hooks/usePanelQcIssues.ts`, `components/PanelQcIssueFormModal.tsx`
(shared by both `/panels/qc-issues/new` and `/panels/qc-issues/:id` — one
component, not a modal despite the name), `views/PanelQcIssuesView.tsx`,
`views/PrintPanelQcIssueView.tsx`.

**Every text/choice column was renamed on the list directly by Ray,
2026-09-03** — the internal `name` didn't necessarily change with the
`displayName`, so `FIELD_CANDIDATES` in `panelQcIssues.ts` carries BOTH the
pre-rename and post-rename spellings for every renamed field, same as any
other "discovered, not hardcoded" field-name table in this app:

| Domain field | Old label | New label |
|---|---|---|
| `panelSerialNumber` | Panel / Board Serial Number (Title) | Panel Serial Number |
| `panelPartNumber` | *(new)* | Panel Part Number |
| `subComponentPartNumber` | Part Number | Sub Component Part Number |
| `subComponentSerialNumber` | Serial Reference Note | Sub Component Serial Number |
| `failureReported` | Comments | Failure Reported |
| `panelsResolution` | Subsequent Steps / Corrective Action | Panels Resolution |
| `repairTechnician` | Production Technician | Repair Technician |
| `repairDefectCategory` | *(new)* | Repair Defect Category |
| `repairIssueFound` | Production Repair Notes | Repair Issue Found |
| `repairResolution` | Production Resolution | Repair Resolution |
| `status` | *(new)* | Status |

**`panelSerialNumber`'s "Title" fallback candidate can silently resolve to
SharePoint's read-only `LinkTitle` column instead of the real `Title`** —
hit live 2026-09-09, every create 403ing with `"Field 'LinkTitle' is
read-only"`. Graph's `/columns` endpoint routinely OMITS the base `Title`
column from its results (inherited from the base content type, not a
discoverable site column the way custom ones are), while it DOES list
`LinkTitle` — the link-wrapper every list gets around Title for view
rendering — carrying the exact same `displayName: "Title"`. `getFieldNames()`
now filters out `readOnly` columns before building either lookup map, and
treats a literal `"Title"` candidate as always matching regardless of
discovery (it's a guaranteed-real, guaranteed-writable column on every
SharePoint list, so trusting it outright is safe precisely because
discovery can't be relied on to confirm it). `getDefectFieldName()` on the
companion PANEL COMPONENT DEFECTS list had the identical vulnerability
(matching `["defect","title"]` against name/displayName with no read-only
exclusion) and got the same filter, though its fallback stays a hardcoded
`"Defect"` rather than trusting `"Title"` — unlike the issues list, nothing
here confirms that list's real field is actually named `Title` if discovery
finds no match. Pinned in `panelQcIssues.linkTitle.test.ts`, both cases
verified by reverting the filter and watching the write land under
`LinkTitle` instead.

**The rename is also a split into two departments' fields** — Panel
Department (everything the panel team records when a defect is first
found: both serial/part number pairs, date, defect category, part
description, Failure Reported, Panels Resolution, Watchers-on-create) vs.
Repair Department (Repair Technician, Repair Defect Category, Repair Issue
Found, Repair Resolution). `PanelQcIssueFormModal` renders these as two
separate bordered cards, matching the Watchers/Attachments/Communication
cards below them rather than one long field list.

**The Repair Department card is hidden ENTIRELY on the New Issue form**
(Ray, 2026-09-03) — it only renders once `issue` is defined, i.e. only in
edit mode. The repair team's half of the record doesn't exist to be filled
in until the panel department has actually raised the issue.

**`Status` and `Repair Defect Category` are both strict Choice columns
("Can add values manually" is OFF)**, so a value ARC writes that isn't in
the column's own configured list is refused outright — the same failure
mode CLAUDE.md documents repeatedly for other choice columns. Rather than
hardcoding a guessed choice list (the export this list was renamed from
only ever shows `Status = "Created"`, since nothing has been closed out
yet, and several `Repair Defect Category` choices were truncated in the
screenshot they were transcribed from), **both are discovered live from
the column definition itself** — `getFieldNames()`'s `/columns` fetch now
also selects `choice`, and stashes each column's `choice.choices` array
alongside the resolved field name. `listPanelQcStatusChoices()` /
`listPanelQcRepairDefectChoices()` expose them; `usePanelQcStatusChoices()`
/ `usePanelQcRepairDefectChoices()` are the hooks. **Mock mode has no live
schema to read**, so `MOCK_PANEL_QC_STATUS_CHOICES` /
`MOCK_PANEL_QC_REPAIR_DEFECT_CHOICES` in `panelQcMockData.ts` seed the demo
picker — explicitly commented as a best-effort transcription that only
matters for the demo, since real mode never touches them. If either
column's real choices change in SharePoint, ARC picks it up automatically
with no code change.

**`Status` defaults to "Created" and has no control on the New Issue
form** (Ray, 2026-09-03) — `createPanelQcIssue` forces `status: "Created"`
server-side regardless of what the draft holds, the same belt-and-suspenders
treatment TAG Number already gets. Once the issue exists, the edit view's
header shows **"Current Status: `<value>`"** read-only next to the TAG
Number, and a `Status` picker sits on the LEFT side of the footer bar
(across from Cancel/Save) — bundled into the same whole-form save as every
other field, not an immediate-write mutation like Watchers, since a status
change is a normal part of the record rather than a subscription.

**Attachments are staged locally on the New Issue form, then uploaded
right after creation** (Ray, 2026-09-03: "attachments should be visible in
the new entry view") — a real SharePoint list-item attachment needs an
item id to attach to, which doesn't exist until the create POST succeeds,
so there's no way to genuinely upload before that. `PendingAttachmentsCard`
(a small stand-in for `AttachmentsSection`, shared since 2026-10-22 with the
New EIR form) lets the user pick/drag files into memory while filling out
the rest of the form; `submit()` uploads every staged file with
`uploadAttachments("panelQcIssue", created.id, files)`, ONE AT A TIME,
immediately after `create.mutateAsync` resolves, best-effort per file (one failed
upload doesn't fail the issue, which already exists by that point — the
same "a write that already landed must not look like it failed" reasoning
as the EIR→Task promotion's `EIRReference`/attachment follow-ups). Edit
mode keeps using the real `AttachmentsSection` once there's a genuine item
id.

**Watchers were being silently corrupted by a cross-site lookupId reuse
bug**, caught 2026-09-03 the same day this list's Communication/Watchers/
Attachments feature shipped: `useCurrentUser()`'s `lookupId` is always
resolved against the ENGINEERING site, and the creator auto-watches their
own new issue (`autoWatchers`) — so creating an issue wrote the creator's
*Engineering* numeric id into the Watchers column, and reading it back
resolved that number against the ALTRONICPANELTEAM site's OWN User
Information List, landing on whoever that id happens to belong to there (a
different, unrelated person). It was first fixed here, locally, with a
private `forSiteResolution()` helper that stripped incoming ids before
`ensureLookupIds` saw them.

**That local fix is GONE, and the note it closed on — "likely reaches
beyond this one list" — was right.** The identical bug was reported on Gray
Market Requests on 2026-09-16 (Adele raised a request, James Henson was
added as a watcher), and eight modules across four non-Engineering sites
had it. `ensureLookupIds` itself now re-resolves by email against its
target site, so this module needs no local handling and neither does the
next cross-site list. **Don't reintroduce a per-module version** — see "A
lookupId is valid on ONE site" under the cross-cutting rules, and
`api/siteUsers.crossSite.test.ts` for the pinned regression.

Communication (real comment thread, @-mentions, email notification, auto-
watch-on-mention), Watchers (immediate Watch/Unwatch + picker) and
Attachments all follow the exact same shape as `panelTasks.ts` — same
ALTRONICPANELTEAM site, same `resolvePanelSiteUserLookupId` resolver for
cold-start mentions. `TAGNumber` is `P-YYYY-####`, auto-assigned the same
way `nextEirNo`/`nextWorkOrderNumber` work elsewhere.

#### Printing the label — QZ Tray, silent to a named network printer

`views/PrintPanelQcIssueView.tsx` (`/panels/qc-issues/:id/print`) is a
chrome-less popup window, same "one component, print CSS + `window.print()`"
shape as `PrintDrawingSheetView`/`PrintBuildRequestItemView` — except this
one now tries a SILENT print first (Ray, 2026-09-08: "if I know the name of
the network printer, look for that printer and if it's available just print
without the preview, and if it's not available then open the preview with
the printer select dialog").

**A browser page cannot do this on its own.** There is no web API to
enumerate real printers, check whether one is online, or print to it without
the OS dialog — that's a deliberate browser security boundary, not a gap any
amount of JS closes. [QZ Tray](https://qz.io) is a small helper app a user
installs once on their own machine; it runs a local WebSocket server that a
web page can talk to for genuine OS-level print access. `src/api/qzPrint.ts`
is the browser side of that connection; `qz-tray` (npm, CJS, no official
types — `src/types/qz-tray.d.ts` declares it as an untyped module
deliberately, since this app only ever touches it through the one file
responsible for using it correctly) is the client library.

- **`printPanelQcLabelSilently(html)`** — resolves `true` once QZ Tray has
  accepted the job, and `false`, NEVER throws, for every reason it couldn't:
  no printer configured, QZ Tray not running, the named printer not
  currently found, or the print call itself failing. `PrintPanelQcIssueView`
  treats `false` as "fall back to the existing `window.print()` flow" —
  exactly the dialog-with-printer-picker behaviour it already had, so a
  machine with no QZ Tray installed sees no change at all. On a genuine
  silent print, the popup window closes itself afterward rather than
  leaving a spare tab to notice and close by hand.
- **The printer name is `VITE_PANEL_QC_LABEL_PRINTER_NAME`**
  (`PANEL_QC_LABEL_PRINTER_NAME` in `config.ts`), a build-time env var like
  every other `VITE_*` in this app — a repo variable + redeploy, not a
  runtime setting. **Unset = always the browser dialog**, the same
  lockout-safety shape as `EIR_ROLES_ENFORCED`/`MAINTENANCE_ROLES_ENFORCED`:
  nothing about this feature can make printing WORSE than it already was,
  only better once configured. `qz.printers.find(name)` is what actually
  checks "is it available" — it resolves the matching printer's real name
  when one is currently online, and rejects otherwise, which is exactly the
  check-then-fallback behaviour asked for.
- **Bounded by a hard `SILENT_PRINT_TIMEOUT_MS` (4s), or the "always
  degrades to `false`" promise above is a lie.** Reported by Ray,
  2026-09-09, testing on a machine with QZ Tray NOT running: the label
  opened in its popup tab and just sat there — no silent print, but no
  print DIALOG either, which the un-timed-out code had never done before
  this feature existed. Root cause: `ensureConnected()`'s
  `qz.websocket.connect()` had NOTHING bounding how long it could take, and
  ARC is served over HTTPS (GitHub Pages) while qz-tray's connect attempt
  can include an insecure `ws://` candidate alongside the secure `wss://`
  one — a browser blocking that as mixed content doesn't reliably surface
  as a rejection, so the connect promise can simply never settle. With
  nothing to catch, the `await` in `runSilentPrint` just hung forever, and
  the `window.print()` fallback line in `PrintPanelQcIssueView`'s effect
  was never reached at all. `withTimeout()` wraps both the print attempt
  AND `checkQzPrinterAvailable` (so the dev harness's "Check printer"
  button can't hang either) — pinned by two `qzPrint.test.ts` cases using
  `vi.useFakeTimers()` / `vi.advanceTimersByTimeAsync`, each verified by
  removing its `withTimeout` call and confirming the test actually HANGS
  (not just fails) rather than passing some other way.
- **Signed when `VITE_QZ_CERTIFICATE` / `VITE_QZ_PRIVATE_KEY` are both set,
  unsigned otherwise** (Ray, 2026-09-08: "let's hold off on signed cert" —
  deferred that day, decided 2026-09-09). Both blank is still a complete
  no-op — `configureQzSecurity()` in `qzPrint.ts` returns immediately, and
  requests go out exactly as before: QZ Tray shows its own native "Allow
  this site to print?" prompt the first time on each machine, with a
  "remember this" option.

  **The decision made:** a SELF-SIGNED certificate with the private key
  EMBEDDED in the public bundle, over standing up a signing endpoint (QZ's
  own recommended approach, and the only way to keep the key server-side —
  but ARC has no backend today, and this would have been its first). Signing
  needs a private key regardless of cert type; the trade-off was never
  "signed vs. not", it was always "where does that key live". Embedding it
  means the key is genuinely extractable by ANYONE who fetches the bundle —
  GitHub Pages serves the JS to anyone on the internet, and Entra sign-in
  only gates USING the app after it loads, not fetching the file. What
  bounds that exposure: a self-signed cert is only ever trusted by a machine
  Cooper has specifically configured to trust THIS cert (a clicked "Always
  allow", or an IT-deployed override file) — unlike a CA-issued cert (QZ's
  paid tier), which QZ Tray trusts on ANY machine with no prior setup at
  all, and would turn the same leaked key into a much wider problem. That
  asymmetry is why self-signed + embedded was the pairing chosen, not
  CA-issued + embedded.

  **Generated once, by hand, following QZ Tray's own documented recipe**
  (`docs.qz.io`, "Manual Certificate/Key Pair Setup"):
  ```
  openssl genrsa -out qz-private-key.pem 2048
  openssl pkcs8 -topk8 -nocrypt -in qz-private-key.pem -out qz-private-key-pkcs8.pem
  openssl req -x509 -new -key qz-private-key.pem -out qz-certificate.pem -days 3650 \
    -subj "/CN=ARC Panel QC Label Printing/O=Cooper Machinery Services"
  ```
  The PKCS8 conversion is required — `crypto.subtle.importKey("pkcs8", …)`
  rejects OpenSSL's default PKCS1 (`-----BEGIN RSA PRIVATE KEY-----`) output
  outright, and only the PKCS8 form (`-----BEGIN PRIVATE KEY-----`) is
  accepted. `VITE_QZ_CERTIFICATE` holds the (public) cert PEM as an ordinary
  repo variable; `VITE_QZ_PRIVATE_KEY` holds the PKCS8 key PEM, sourced from
  a repo SECRET in `deploy.yml` — not because that hides it from the final
  bundle (it doesn't), but so it isn't sitting in plaintext on the repo's
  Variables page or echoed into a workflow log. **Rotating either means
  regenerating both and redeploying** — there is no partial rotation.

  **Signing itself uses the browser's native Web Crypto API
  (`crypto.subtle`), not a signing library** (jsrsasign/node-forge, the
  usual QZ Tray sample-code choice) — a PKCS8 key is exactly what
  `crypto.subtle.importKey` wants natively, so no ~100–300KB dependency
  earns its place for something the platform already does. `qzPrint.ts`'s
  `configureQzSecurity()` wires `qz.security.setCertificatePromise` (resolves
  the cert verbatim), `qz.security.setSignatureAlgorithm("SHA512")`, and
  `qz.security.setSignaturePromise` (imports the key once and reuses it,
  RSASSA-PKCS1-v1_5 / SHA-512, base64-encoding the raw signature bytes QZ
  Tray hands back). Called once, lazily, right before the first connect —
  that's when QZ Tray actually asks for the certificate. Pinned in
  `qzPrint.test.ts` by generating a REAL keypair with the SAME Web Crypto API
  (this project's tsconfig has no Node types, so `node:crypto` isn't an
  option in a test either) and verifying the produced signature against the
  public half — proof the signature is genuinely valid, not just
  base64-shaped — plus a case confirming `qz.security` is never touched at
  all while either half is unset. Verified by mismatching the hash algorithm
  and watching the verification fail.
- **The printed HTML is NOT the on-screen JSX's markup.** QZ Tray's HTML
  print path renders through its OWN considerably more limited HTML/CSS
  engine — no access to this app's Tailwind stylesheet (a class name means
  nothing without the rules behind it) and historically weak support for
  anything past basic HTML/CSS2. `buildPanelQcLabelHtml(issue)` in
  `PrintPanelQcIssueView.tsx` is a SEPARATE, fully self-contained,
  inline-`style=`d HTML string built specifically for QZ — no `class`, no
  flexbox (a `float` header row stands in for the one two-ends layout this
  label needs) — exported and pinned by tests precisely because it's the one
  piece of this feature that can't be exercised by installing QZ Tray in
  CI. The on-screen/browser-print JSX is untouched and still what renders
  when the fallback path runs.
- **The QZ print config's page size matches the existing `@page
  panel-qc-label` rule** in `globals.css` (`size: 3in 2in; margin: 0`) —
  `{ size: { width: 3, height: 2 }, units: "in", margins: 0 }` — so the
  silent path and the browser-dialog path produce the same physical label
  either way. **Was 2"×2" until 2026-09-09** — that was the originally
  assumed size; Ray confirmed 3"×2" is what actually prints correctly on
  the real label printer, and it's the size in every place that has to
  agree (this CSS rule, `buildPanelQcLabelHtml`'s inline styles, the
  on-screen JSX, `printPanelQcLabelSilently`'s size, the print button's
  title/aria-label, and the dev test harness's own description text).

**The `@media print { html, body { width, height } }` sizing rule MUST be
scoped with `:has(.panel-qc-label)`, never bare `html, body`** — every
`Print*` view in this app shares the SAME `<html>`/`<body>`, so an unscoped
rule there applies to EVERY print job, not just Panel QC's. Reported live
2026-09-09: printing a Drawing Work Sheet or a task showed a tiny
corner-sized page instead of a full Letter page, because this rule (present
since the label shipped, at whatever size it was) had no scoping at all.
The named `@page panel-qc-label` rule right above it was ALWAYS correctly
isolated — only a page that opts in via `style={{ page: "panel-qc-label" }}`
uses it, which only `PrintPanelQcIssueView.tsx` does — it was specifically
the plain `html, body` selector that leaked. Every OTHER print view relies
on the plain, unnamed `@page { size: letter portrait; margin: 0.4in; }`
rule further down in `globals.css`; don't add a second view-specific
`html`/`body` print rule without the same `:has()` scoping, or it will
collide with that default the same way.

**Still needs, on the real machine(s) that will use this**: QZ Tray actually
installed, `VITE_PANEL_QC_LABEL_PRINTER_NAME` set to that printer's exact
Windows name via a repo variable + redeploy, and the printed label eyeballed
against the on-screen version — QZ's HTML renderer's fidelity to what
`buildPanelQcLabelHtml` produces is not something this repo's test suite (or
any CI) can verify.

**Local testing dev harness** (`/dev/qz-print-test`, `views/DevQzPrintTestView.tsx`)
— added because Ray's own test printer only has a 1"×0.5" label, and the real
Panel QC label is fixed at 3"×2", so there was no way to end-to-end-test QZ
Tray's connection/printer-lookup/print mechanics against real hardware
without either buying a matching test roll or letting a mismatched size onto
the real printer. It exercises the SAME `api/qzPrint.ts` functions the real
feature uses, but generically: type in whatever printer name and label size
you actually have, hit **Check printer** (resolves to the real matched name,
`null` for "QZ Tray is running but nothing matched", or an error for "QZ
Tray isn't reachable at all" — three different things to fix, kept
distinguishable by `checkQzPrinterAvailable`), then **Print test label** to
send a small self-contained test label (timestamp + the size you entered) to
it. `printPanelQcLabelSilently` itself is now a thin wrapper over the same
generic `printHtmlSilently(printerQuery, html, size)` this page calls
directly — one code path for both, so the dev harness actually proves
something about the production path rather than being a parallel
reimplementation that could quietly drift from it.

**Never reaches production.** The route in `App.tsx` is guarded by
`import.meta.env.DEV`, which Vite inlines to `false` in a production build —
so the `<Route>` element is never even constructed there, and the URL falls
through to the catch-all redirect. The lazy chunk still lands in `dist/`
(harmless, a few KB, never fetched unless the route actually renders), the
same as any other code-split chunk nobody happens to navigate to.

### Visit Reports (Customer Service / Sales, salesTeam site)

`7cc4db39-6612-4c2d-b1b2-1af34d0564e7` (env: `VITE_SP_VISIT_REPORTS_LIST_ID`)
on `SITES.salesTeam`. Schema discovered live 2026-08-18 —
`scripts/visit-reports-schema.json` is the snapshot; re-run
`./scripts/discover-list.ps1 -ListName "Visit Reports" -Site salesTeam` if the
columns change.

| Domain field | Column | Notes |
|---|---|---|
| `customerName` | `Title` | **The list repurposes Title as the Customer Name** — there is no "title" in the domain type (same as CSA Listings). |
| `rmName` | `RMName` | choice — the regional manager |
| `reasonForVisit` | `ReasonForVisit` | choice |
| `visitSummary` | `VisitSummary` | multi-line, **required** |
| `actionItems` | `ActionItems` | multi-line |
| `visitDate` | `VisitDate` | date-only; midday UTC on write (`src/lib/spDates.ts`) |
| `customerStatus` | `CustomerStatus` | choice — drives the colour chip |
| `product` | `Product` | text ("Product(s)") |
| `city` | `City0` | **the trailing zero is real** |
| `state` | `State0` | choice, the 50 states spelled out |
| `hasAttachments` | `Attachments` | attachments enabled; kind `visitReport` in `api/attachments.ts` |

Five things to keep in mind:

- **`City0` / `State0`.** A City/State pair existed before and was replaced;
  SharePoint suffixed the new columns. Writing `City` saves nothing, silently.
- **`Month`, `Year`, `Day` and `Cal Title` are CALCULATED** off Visit Date and
  read-only. `VISIT_REPORT_SELECT` leaves them out and the write payload never
  includes them (a write is a 400) — the year filter derives from `visitDate`.
- **The RM Name choices do NOT cover the data.** Reports run back to 2022;
  managers have left ("Neal Keeton" is in the data, not the column), and one
  person appears under two spellings ("Paul McHenry" / "Paul Mchenry"). So
  `rmNameOptions()` offers the column's choices UNION whatever the rows hold.
  Offering only the choices would make an old report un-editable without
  silently reassigning it, and filtering on choices alone hides real reports.
- **Existing rows store the date at 22:00Z — local midnight in a site two hours
  ahead of UTC.** Reading the UTC date showed the day BEFORE the one the list
  view displays ("app says June 21, list says June 22"). `parseSpDateOnly` in
  `src/lib/spDates.ts` applies a midday pivot: a stored time after 12:00 UTC
  belongs to the next day. **Do NOT check this against the calculated
  `Month`/`Year`/`Day` columns** — SharePoint computes those in UTC, so on this
  list they disagree with the date users read. The list view is the truth.
- **Edits send only the columns that changed** (`buildVisitReportFields(input,
  previous)`). The choice columns' stored data has drifted outside their choice
  lists — managers who have left, one spelled two ways — and re-sending such a
  value makes SharePoint reject the whole PATCH, so fixing a typo on a 2022
  report would fail for an unrelated reason.
- **~1,000 rows and growing.** Under SharePoint's 5,000-item threshold, so the
  list is fetched whole (`graphFetchAll`) and filtered in the browser; the
  table renders 150 rows with a "show all". If it ever nears 5,000, copy
  `listTeradyneLog`'s year scope — and index `VisitDate` first.

**Two views, one filtered set.** `VisitReportsView` (`/sales/visit-reports`)
and `VisitReportsCalendarView` (`/sales/visit-reports/calendar`) share
`lib/visitReportFilters.ts` (pure predicates + `groupVisitsByDay`),
`hooks/useVisitReportFilters.ts` (the URL state + `visitReportFilterSearch`
for the switcher) and `components/VisitReportFilterBar.tsx` — the same
arrangement as the EIR list/board pair, and for the same reason: two copies of
a filter is how a fix reaches only one view.

**The calendar is desktop / large-tablet only** (Ray, 2026-08-18). It gates on
`useKanbanAvailable()` — the orientation-independent check the Kanban boards
use, so a phone turned sideways can't sneak in — the Header hides the Calendar
button below that size, and the view itself redirects to the list, because a
bookmark or a shared link would otherwise land a phone on a seven-column grid.

**Every date in the calendar is handled in UTC terms** (`visitDayKey`,
`calendarDays`). A date-only value is held at midday UTC once
`parseSpDateOnly` has normalised it; local getters would put every visit on the
day before for anyone west of Greenwich.

**There is no delete — not in the UI, and not in `api/visitReports.ts`**
(Ray, 2026-08-18). A visit report is a record of something that happened:
correcting one is an edit, removing one is a deliberate trip to SharePoint.
The absence from the API is the point, so a future screen or bulk action can't
quietly acquire one; `visitReports.test.ts` asserts the module exports nothing
matching /delete|remove/.

Creating and editing is open to **any signed-in user** — no admin gate, no
role gating. The list is **Sales-only**: nothing else reads it, and it imports
nothing from another department.

### CRM Tool (Customer Service / Sales, salesOrderEntry site)

Four lists on **`SITES.salesOrderEntry`** — the `OrderEntry` subsite of
ALTRONICSALESTEAM (a subsite of `SITES.salesTeam`, sharing its
`Sites.Selected` grant). Discovered live 2026-08-26; IDs in `src/api/config.ts`.

| List | env / id | Shape |
|---|---|---|
| Customer Notes | `VITE_SP_CUSTOMER_NOTES_LIST_ID` — `7e199193-5608-4e8d-b138-f146dc45d602` (102 rows) | the anchor |
| Customer Contacts | `VITE_SP_CUSTOMER_CONTACTS_LIST_ID` — `8bcf0b63-93b5-43a7-b596-da119a7cd8f9` (109 rows) | `Customer` lookup, single |
| Special Pricing | `VITE_SP_SPECIAL_PRICING_LIST_ID` — `254ce15b-7489-42ae-88bb-828b9307727a` (2 rows) | `Customer` lookup, single |
| Capacity | `VITE_SP_CAPACITY_LIST_ID` — `28797b1c-d755-4c3a-b2c1-50517ff5e18a` (5 rows) | `Customer` lookup, single |

**Customer Notes is the anchor; the other three have no top-level screen of
their own** (Ray, 2026-08-26: "You have to start with Customer Notes, then be
able to see that customer's contacts"). `CustomerNoteDetailView` renders
Contacts, Special Pricing and Capacity as sections scoped to the customer
being viewed, each with its own Add button and its own form modal — that's
why `CustomerContactsView` / `SpecialPricingView` / `CapacityView` don't
exist. The three child lists are small (2–110 rows), so each is fetched
whole (`listCustomerContacts()` etc.) and scoped to one customer
client-side, the same pattern as the Teradyne reference lists.

Five things about Customer Notes' columns:

- **`Group` is a SINGLE choice; `CustomerType` is MULTI.** Both look like
  ordinary short choice columns, but Graph returns `Group` as a bare string
  and `CustomerType` as a bare string array — verified against live sample
  rows. Writing `Group` is a plain string (or `null`); writing `CustomerType`
  is `multiChoiceField`'s array **with** the `Collection(Edm.String)`
  annotation — `CustomerType` is a genuine MultiChoice column
  (`displayAs: "checkBoxes"`) and a bare array is a 400. This note used to
  say the opposite; see "A MultiChoice column needs the annotation" below.
- **`GeneralNotes` and `ComplianceNotes` hold rich HTML in practice**, even
  though the column metadata Graph reports says `text.textType: "plain"` —
  confirmed by reading live sample rows, which contain `<p>` and
  `<span style="...">` markup. This is the same class of gap as FAIT's
  Communication append-behaviour: unverifiable from the schema API, settled
  by looking at the data instead. They're edited through `FieldEditModal`'s
  `richText` kind (`toPlainTextForEditing` / `toStoredRichText`), the same as
  the EIR/ECN long text fields, and rendered through the `looksLikeHtml` +
  `sanitiseHtml` check ECN's `FieldRow` uses.
- **`CSR` is multi-person; `KAM` is single-person.** Both write through
  `ensureLookupIds` / `ensurePersonLookupId` against
  `SP_SALES_ORDERENTRY_SITE_URL` (a dedicated site URL for the OrderEntry
  subsite — a lookupId is per site collection, and a person newly picked from
  the tenant directory needs `ensureuser` called against the right one before
  a write will succeed). Both save **immediately** on pick, the same as a
  task's Assigned field — not through the card-Edit-modal pattern, since a
  person field isn't a batch of text to compose before committing.
- **`Communication` exists on the list, but there's no Watchers column and
  no "submitter" concept** — a customer record isn't raised by one person the
  way an EIR or ECN is. So a comment reaches **only whoever is @-mentioned,
  and nobody else** (Ray, 2026-08-26) — narrower even than ECN's rule, which
  still has a submitter. `customerNoteCommentRecipients` in `lib/mentions.ts`
  is the whole rule; there is no auto-watch, and no Watch button, because
  there is nowhere to store a watch.
- **There IS a delete**, on all four lists — unlike Visit Reports or Gray
  Market Requests, a customer record (or a contact, a pricing note, a
  capacity line) is a maintained address book entry, not a record of
  something that happened. Anyone signed in can add, edit or remove one on
  any of the four lists — no admin gate, no role gating, the same as
  "Where am I?".

`CustomerP/N` on Capacity is written under its escaped internal name,
`CustomerP_x002f_N` — SharePoint escapes the `/` the same way it escapes
spaces and colons elsewhere in this app (`Customer_x003a__x0020_SAP_x0020_`,
the read-only PROJECTED lookup columns showing a related customer's SAP/Old
number, present on all three child lists but never written).

**The Dashboard's `Customers` card carries no count at all** — it started as
a bare `{ count: customerNotes.length }` (Ray, 2026-08-26: "no count needed
for mine or company" — deliberately not wired to `mine`/`myEmail`/`projectId`
the way `taskCard`/`ecnCard`/`faitCard` are, since a `CustomerNote` has no
assignee-style field the Mine/Company switch can read), then dropped the
count entirely for a plain description (Ray, 2026-08-27), matching Open
Orders Report and Visit Reports: a register you open to look something up,
not a queue with a size worth headlining. `DashboardView` no longer queries
`useCustomerNotes` for this card. Don't "fix" this into a CSR/KAM-scoped
count without being asked; a Mine/Company-scoped version was tried and
reverted the same session it shipped.

### Open Orders Report Tool (Customer Service / Sales)

A once-a-week job, run by a person: somebody exports the open orders report out
of SAP, uploads the xlsx at `/sales/open-orders`, and ARC builds one branded
master dashboard plus one workbook per customer on a managed list. **ARC has no
server and no scheduler** — the screen states the cadence in words, because
nothing here happens by itself.

**The screen leads with the FILES, not the upload form** (Ray, 2026-08-24).
The latest master, then this week's customer workbooks already expanded, then a
button that opens the generating tool. One person runs this weekly; everybody
else arrives to download, and an upload form at the top made the page read as a
job to do rather than a shelf to take a file off. The newest week is expanded on
arrival for the same reason.

**Where the files go** — `General/Order Management/OPEN ORDERS` in the default
document library of `SITES.salesTeam`; masters at the root, customer workbooks
in `Week of <Monday>`, raw extracts in `RAW UPLOADS`.

The path was **not** taken from the sharing link Ray supplied. A share token can
be regenerated — the two links he sent carried different `e=` values — so it was
derived from the OneDrive sync mapping for that same folder (`MountPoint` and
`UrlNamespace` under `HKCU:\Software\SyncEngines\Providers\OneDrive`), which
resolves to the path above. `scripts/verify-open-orders-folder.ps1` proves it
against live Graph, read-only, and can also resolve the share link to compare.

**Six things the SAP extract does NOT tell you from its headers**, all verified
against a live export (2,031 rows, 2026-08-21) and documented in
`lib/openOrdersFields.ts`:

1. **`Ship Date` is OUR promise; `Customer required date` is theirs.** They
   differ on 743 of 2,031 rows, so they are two real dates rather than a
   duplicate pair. Aging keys off Ship Date (Ray, 2026-08-24).
2. **There is no shipped-quantity column** — only Order Quantity and Open
   quantity, so shipped is derived. 55 rows are part-shipped.
3. **Repairs are NOT ZS1 in this extract.** `Sales Document Type` carries the
   literal lower-case `repair` on 442 rows, and `Repair order` carries a number
   on exactly those same 442. ZS1 is still accepted, since that is what people
   call these orders and another export may use it.
4. **Every repair line is unpriced** — all 442 at Net Price 0. So "repairs = $0"
   is the data, not a bug, and the workbooks say so rather than showing a table
   of zeros.
5. **`Customer Name` is truncated at 30 characters** ("Wabtec Transportation
   Systems,", "INNIO Waukesha Canada Corporat"). This is exactly why the managed
   customer list holds its own `CustomerName`: a file a CUSTOMER receives must
   not be named after a truncation.
6. **The extract can mix currencies** — 2,029 USD and 2 EUR. Money is carried
   per line and totalled PER CURRENCY; no exchange rate is applied and there is
   no single combined figure.

**The repairs rule cost real money before the live data corrected it.** An
earlier version also matched the word "repair" in the material description, as a
"safety net". The extract has six priced ZTA lines reading `REPAIR KIT,
ALTRONIC V` and `ALTRONIC REPAIR KIT, ALTRK3U-F` — parts orders for a repair-KIT
product — and that match pulled **$16,037 of Global Compression Services'
genuine parts backlog** out of their standard table. It caught nothing the two
real signals missed. `isRepairLine` now reads the order type and the repair-order
number only, and those kit strings are fixtures and tests. The lesson
generalises: SAP says what an order IS in the order type, and a product name
containing "repair" is a product name.

**`Comments` is not prose.** 147 of the 166 comments in the live extract are
DATES — somebody types a revised expected ship date into the column — and the 19
that are words say the same thing ("Shipping in September. Exact date is pending
when the tooling is received"). A date comment is kept as a real Excel date so
it sorts and filters; prose stays prose. `dateCellOnly()` accepts a Date or an
Excel serial and refuses loose strings, because running the ordinary date parser
over "ship 3 by 08-28 / 20 to ship 09-14" invents a date nobody typed.

**ALTRONIC branding, not Cooper.** Both brand systems exist in this org and
these workbooks are Altronic: monochrome black and white, greys for structure,
gold (#CBA052 — the ignition spark) as a sparing accent, and the **official
wordmark embedded as an image** (`src/assets/brand/`).

That mark is the **12KB transparent PNG, not the 630KB JPG** sitting beside it
in the same folder. Fifty times smaller, and a JPEG can't be transparent so it
would sit in a white box on the sheet — across a weekly run of seventy-odd
workbooks the difference is about 45MB of logo. It is held as base64 in a TS
module so the identical code path works in the browser bundle and in the Node
sample generator; an asset URL would need fetching in one and resolving from
disk in the other. Its display width is derived from its own aspect ratio, so it
can't come out stretched.

**Row shading is STRUCTURE, never meaning.** Rows were once washed gold when a
line was past due, which gave the banding two jobs at once and made the table
look patchy rather than banded (Ray, 2026-08-24). Banding is now strictly
alternate Light Grey / white, and past due is marked by WEIGHT — the ship date
in bold — so the one signal the report exists for survives without colour. An earlier version was Cooper Red throughout, which
was simply the wrong company. `openOrdersWorkbook.test.ts` fails if any Cooper
colour reappears, and its colour scan reads BORDERS as well as fills and fonts —
the gold accent on the master is a hairline under the header band, so a
fill-and-font-only scan reported no gold at all.

Fonts are the brand's **Office alternatives** — Segoe UI Semibold for headings,
Arial for body. Excel has no font-fallback list, so naming Manrope on a machine
without it renders as whatever Excel substitutes, which is worse than the
sanctioned alternative.

**The sheets mirror THIS WEEK'S raw extract, column for column, in its order —
whatever that turns out to be** (Ray, 2026-08-24: "do not rearrange columns";
2026-08-26: "use the raw uploaded files columns and names as they can change
week on week... sometimes it may contain more or less columns and their
headers can change. The layout always should match the raw file"). SAP's
column set is not fixed, so the layout is built fresh from each run's own
parsed header row (`layoutFromColumns` in `openOrdersFields.ts`, fed a
`RawColumnOrder[]` produced by `parseOpenOrdersGrid`) rather than from a
hardcoded list. A recognised column still gets its tuned width/format/
alignment (`FIELD_PRESENTATION`, keyed by field); a column ARC has no field
for still appears, verbatim, sourced from `OpenOrderLine.raw[index]` rather
than a typed field. `RAW_LAYOUT` survives only as the DEFAULT for a caller
with no live parse to build a layout from — tests, and the local sample
generator run with no upload yet — never as what a real generate uses.

This replaced an earlier version where `RAW_LAYOUT` WAS the layout: a fixed
array copied from one historical extract ("OOR 8-21-2026..."), so a week that
renamed a column showed the OLD label over the NEW data, and a week that added
one lost it entirely (only surfaced as an "unmapped column" warning, never in
the report). Business logic — aging, repair detection, the per-customer split
— was never affected either way, since that always went through the typed
fields resolved by alias regardless of a column's exact wording or position;
only the WRITTEN LAYOUT was frozen to one file's shape. People reconcile these
sheets against the raw file side by side, so a column silently missing (or a
helpfully reordered one) turns that into a hunt — this is still the one thing
here not to tidy, just against a moving target now instead of a fixed one.

**Every workbook is ONE sheet** (Ray, 2026-08-24: "i do not need all of those
tabs either just the consolidated raw file", then "all should be single
sheet"). The master's Dashboard / By Customer / Aging / Repairs / Coverage tabs
and the customer file's Summary tab were all built and then removed on request.

**The one difference between master and customer:** a customer's sheet SPLITS
the repair orders into a second table below the standard ones, each with its own
header and totals ("one difference on the customer single sheet split by repair
still"). The master is one undivided table — pinned both ways in
`openOrdersWorkbook.test.ts`, since "make them consistent" is exactly the
tidy-up that would erase the distinction. The figures the Summary tab carried
survive as a single line under the customer's title.

**Customer workbooks carry the FULL column set, comments included** (Ray,
2026-08-24: "comments are customer safe show all columns for customer"). What
never appears is another customer's rows — a customer file is filtered to one
sold-to.

**Aging** is Past due / 0–30 / 31–60 / 61–90 / 90+ / No promise date, measured
on the promise date against the **run date** — passed in, never `new Date()`, so
a report regenerated on Wednesday for Monday's run produces Monday's numbers. A
line promised for the run date itself is not late yet. A line with no promise
date gets its OWN bucket rather than inflating the past-due figure the whole
report leads with.

**One customer can be rebuilt on its own**, from the extract already in RAW
UPLOADS — `useGenerateCustomerReport`, behind the "Build report" button on a
customer's row. The case: somebody is added to the list on a Thursday, after the
week has run (Ray, 2026-08-24), and the alternative is finding the extract again
and rebuilding all seventy files.

Two things it deliberately does NOT do:

- **It does not date the file today.** The run date is read back out of the
  newest master's FILENAME (`runDateFromMasterName`), so a late addition lands
  in the same week folder and is aged against the same date as the files built
  alongside it. Today's date would be the right week only by luck, and would age
  the report a few days out from its neighbours.
- **It does not rebuild the master.** Adding somebody to the report list changes
  who receives a file; it doesn't change the consolidated extract, which already
  contains their lines.

It refuses, saying which it is, when there's no master to date against, no raw
extract to rebuild from, or no open lines for that customer — rather than
writing an empty workbook.

**The past-due count EXCLUDES repair orders** (Ray, 2026-08-25) —
`metrics.pastDueStandardLines`, with `pastDueLines` still carrying every late
line for anything that wants it. On the live extract that is 146 rather than
505: repairs are unpriced and on their own workflow, so counting them made the
headline read three and a half times worse than the parts backlog is.

The summary line **says how many it left out** ("146 lines past due (excluding
359 repair)"), because the detail table below still shows those repair lines —
a reader counting by hand would otherwise get a different number and not know
which to trust. Past-due VALUE is deliberately unchanged: repairs are unpriced,
so they contribute nothing to it and excluding them would be a no-op dressed up
as a rule.

Both the master and the customer workbooks read the same `summaryLine`, so the
count means the same thing on both. Two definitions of "past due" across two
files that land in the same inbox is worse than one applied slightly wider than
asked.

**Adding or removing a customer is ADMIN-only** (Ray, 2026-08-25) —
`canAddOrRemove` on `useMyOpenOrdersAccess`, deliberately narrower than
`isReportManager`, which still governs editing. Who receives an external report
each week is a different kind of decision from correcting a name or taking
somebody off this week's run. It also matches what SharePoint will allow:
deleting a list item needs more permission than editing one, and Hailey Sturtz
hit that as a raw 403 on a button ARC had offered her. Enforced in the view AND
in each mutation's `mutationFn`.

**An account with no open lines gets no workbook** — an empty spreadsheet
arriving at a customer reads as a mistake. The master's **Coverage** tab names
them instead, which is the answer to "why did my customer get no report".

**Writes replace; raw extracts do not.** Re-running a week overwrites that
week's files, because two workbooks for one customer in one week is worse than
one that was refreshed — whoever sends it cannot tell which is current. The UI
confirms first, naming what it will replace. Raw extracts use `rename` instead:
two exports pulled on the same day are two different sets of facts.

**Two columns with the SAME NAME, differing only in case.** The extract can
carry BOTH `Customer Material Number` and `Customer material number` as
separate columns (Ray, 2026-09-08) — the customer's own part number for our
material. `normaliseHeader` deliberately ignores case (so "OPEN QTY" and
"Open quantity" land on one field), which means it **cannot tell these two
apart**: declared as ordinary aliases, both normalise to one key,
`ALIAS_LOOKUP` keeps whichever was declared last, and the parser's
"first column wins" rule then silently drops the other.

So they are matched **case-sensitively**, by `===` on the trimmed header,
in `customerMaterialHeaderKind` (`lib/openOrdersFields.ts`) — the one place
in that file where capitalisation is load-bearing. **Don't fold them back
into the alias mechanism.** Five rules:

- **They consolidate into ONE column**, `customerMaterialNumber`. The
  capitalised spelling wins wherever it has a value; the lower-case one is
  used where it's blank. **Blank in both is blank** — no placeholder, and
  never a fallback to `material`, which is OUR part number and a different
  thing.
- **The consolidated column takes the position of the FIRST of the two** in
  the raw file, keeping the standing "a report mirrors its upload" rule
  whichever order the two spellings appear in. It's written under the
  capitalised header. The second column is dropped, not rendered twice.
- **It reaches a CUSTOMER's workbook only when that account is flagged**
  (`includeCustomerMaterialNumber` on the customer list — `layoutForAccount`
  is the filter). Useful to some customers, meaningless clutter to others.
  **The master always carries it**: the flag governs what leaves the
  building, not what we look at.
- **A missing SharePoint column reads as FALSE** — deliberately the opposite
  default from `Active`, which reads a missing column as true. An absent flag
  means nobody has opted in, and the day the column is created every row is
  unset; reading that as "yes" would add a column to ~70 customer-facing
  workbooks at once that nobody asked for. (`Active` defaults the other way
  because reading IT as false would empty the whole weekly run.)
- **An opted-in customer keeps the column on a week where all their lines are
  blank in it.** The flag says "this customer's file has this column"; a file
  that changes shape because SAP sent no values that week is harder to
  reconcile than an empty column. A week with NEITHER source column raises a
  `no-customer-material` parse warning — otherwise an opted-in customer just
  gets a file without it and nothing says why.

Each tab of a **combined** workbook follows its own account's flag, so the two
tabs can legitimately differ; a combined build given no accounts omits the
column, the same conservative default.

**One list on the Sales site** (`scripts/create-open-orders-lists.ps1` creates
it, idempotently, with `-WhatIf`):

| List | env | Shape |
|---|---|---|
| Open Orders Report Customers | `VITE_SP_OPEN_ORDERS_CUSTOMERS_LIST_ID` | `Title` = sold-to number, `CustomerName`, `Active`, `IncludeCustomerMaterialNumber`, `Notes` |

**There is deliberately NO Open Orders Roles list** (Ray, 2026-08-24: "i only
want customer list not roles"). The roles code is built and dormant —
`api/openOrdersRoles.ts`, `useMyOpenOrdersAccess`, `/admin/open-orders-roles` —
and with no list id configured `OPEN_ORDERS_ROLES_ENFORCED` is false, so **any
signed-in user can run the weekly job and edit the customer list**. That matches
Visit Reports, the other Sales feature, and SharePoint's own list and folder
permissions remain the real boundary. `create-open-orders-lists.ps1
-IncludeOpenOrdersRoles` turns it on if that ever needs locking down.

**Do NOT point `VITE_SP_OPEN_ORDERS_ROLES_LIST_ID` at the EIR Roles list** to
avoid making one. Both screens parse their own tag set and DROP unrecognised
tags on save, so editing a shared row in `/admin/eir-roles` would silently strip
`report manager`, and the reverse would strip `engineer`. One list per tag
namespace.

- **Account matching goes through `sameAccount`**, never `===`: SAP pads
  sold-to numbers ("0001042" against a typed "1042").
- **A missing `Active` column reads as ACTIVE.** The opposite would silently
  empty the weekly run the moment somebody added the column.
- **Role gating is OFF until the roles list id is set**
  (`OPEN_ORDERS_ROLES_ENFORCED`), the same lockout-safety shape as
  `EIR_ROLES_ENFORCED`, and **admins always count** — otherwise a list nobody
  holds the role on is a door locked from the inside. One tag today:
  `report manager`, needed to run the job and to edit the customer list.
  Everyone signed in can download.

**A new `VITE_*` var must be added to `.github/workflows/deploy.yml`.** The
workflow passes a NAMED list, so a variable that isn't in it can never reach a
production build however carefully somebody sets the repo variable. The Open
Orders customer list id shipped missing from that list, and since it has no
default in `config.ts` the feature would have reported itself "not set up" for
ever (caught 2026-08-24, during a pre-go-live audit). Most list ids survive the
omission only because they carry documented defaults.

And `VITE_*` values are baked in at BUILD time, so setting a repo variable does
nothing until the next deploy — the setup notice on the customer list screen
says so, because that is the step people miss.

**Never `conflictBehavior: replace` on a FOLDER.** On a file it means overwrite,
which is what the workbooks want. On a folder it replaces the folder — its
contents included — so `ensureWeekFolder` would have deleted the week's
customer files before rewriting them, and a run that failed half way would have
left the week empty. `fail` plus swallowing the name conflict is the same
idempotency without the risk. Pinned in `openOrdersFiles.test.ts`, verified by
reintroducing it and watching the test fail.

**ExcelJS is dynamically imported**, once, on the first parse or generate — it is
~950KB and has no business in the main bundle for somebody reading a task list.
The Sales views are their own lazy route chunk.

Performance on the live extract: 2,031 lines parsed in ~370ms and nine workbooks
built in ~1s, so all 71 customers run comfortably in a browser.

`scripts/generate-open-orders-from-file.mjs <extract.xlsx>` builds the whole set
locally through the app's own parser and builders — the way to eyeball a change
to the workbooks without a round trip through SharePoint.

### Operations task numbering — highest + 1, never count + 1

`TaskNumber` on the Operations Task List is app-owned (`Task {code}-{n}`,
`src/lib/operationsTaskNumbering.ts`), and `n` is **the highest n already
used under that 4-digit project code, plus one**. From 2026-08-17 it was
count-of-tasks-in-project + 1, inferred from two data points, and that handed
numbers out twice: a count slips backwards when a task is deleted, and it never
saw the legacy numbers (items up to ID 198 carry n = item ID, so `Task 0000-51`
exists with only a handful of 0000 tasks). By 2026-10-07 three distinct tasks
shared a number (`Task 0000-11`, `0000-12`, `0002-8`) and a fourth
(`0000-13`) was issued that afternoon. The list was deduplicated the same day
(16 items renumbered; snapshot `otl_dedup_backup_2026-10-07_133145` in the PMO
SharePoint Exports folder) and **Enforce unique values** was switched on for
`TaskNumber`, so a repeat is now rejected by SharePoint at save.

Two consequences for code:
- The match is on the number string's code, not `parentProject.lookupId` —
  uniqueness is a property of the string.
- **A task moved to a project with a different code is RENUMBERED**
  (BusinessIT#33; it used to keep its number). `useSetOperationsParentProject`
  writes `ProjectRefLookupId` + `TaskNumber` in ONE PATCH, from
  `renumberedOperationsTaskNumber`; a move to a project sharing the code keeps
  the number. The plan is made in `onMutate` from the row BEFORE the
  optimistic patch (after it, the row already carries the new code and reads
  as "nothing to renumber"). A refused write is retried once against a fresh
  list, the create form's rule.
- `OperationsTaskFormModal` numbers off the cached list (up to 120 s stale).
  When the create is rejected it refetches, recomputes, and retries exactly
  once — and only if the fresh list yields a different number; any other
  error surfaces unchanged. Don't "fix" a rejected create by retrying blindly.

Engineering's `computeNumberedTitle` (`src/lib/taskNumbering.ts`) still uses
count + 1 and has the same exposure; it was left alone on 2026-10-07 because
the Project Task List has no unique constraint and its `NumberedTitle` embeds
the title, so a repeat there is a cosmetic duplicate, not a rejected save.

### Changing a task's project renumbers it — and a title edit keeps the number

BusinessIT#33 (Ray, 2026-10-13). An Engineering task's `NumberedTitle` is
`T{n}-{code}-{title}`, and until this change editing the project or the title
left it stale — a task moved from 0017 to 0042 still read `T3-0017-…`. Rules,
all in `lib/taskNumbering.ts`:

- **A project move takes the next number in the new project**
  (`renumberedTitle` → `nextTaskSequence`): one past the HIGHEST `T{n}` there,
  never below count + 1, excluding the moving task. Highest, not count, so a
  deleted task can't hand its number out twice. NEW tasks still use
  `computeNumberedTitle`'s count + 1 — deliberately untouched here.
- **A title edit keeps the prefix** (`retitledNumberedTitle`). The list and
  the board SHOW `NumberedTitle`, so a prefix the rule can't read means a
  rename appears on the task page and nowhere else (reported 2026-10-27).
  `numberedTitlePrefix` reads three shapes: ARC's own `T5-276--title` (the
  code is the project title's first 4 characters, here `276-`), the old
  Power App's `T1-328-title` (the project NUMBER — 2,255 of 3,148 live tasks,
  which the rule used to miss), and a bare `T{n}-{3–4 digits}-` for a task
  whose project is unknown. A row with no prefix gets no number invented, but
  if its `NumberedTitle` ends with the old title that ending is replaced.
  Fifteen live tasks had been renamed before this, and their numbered titles
  were corrected to match on 2026-10-27 (number kept, text after it replaced;
  no EIR named any of the old ones).
- **Re-picking the same project is not a move** — the number stays.

Four things in the hooks that are load-bearing:

- **One PATCH.** `useSetParentProject` writes the lookup and `NumberedTitle`
  together; `useUpdateTaskFields` adds `NumberedTitle` to any write carrying
  `Title` (`withNumberedTitle`). The edit form, when the project AND the title
  change, sends the title through `useSetParentProject({ title })` and drops it
  from the fields write — two parallel writes would each rebuild
  `NumberedTitle` from a different half.
- **Plan from the row BEFORE the optimistic patch.** After `onMutate` patches
  the cache the task already sits in the new project, so planning from it
  reads as "same project" and skips the renumber. The pre-patch row is stashed
  with the plan; this bug was caught by test.
- **Never write without a number.** If the projects or tasks aren't cached,
  the mutationFn loads them (`ensureQueryData`) and plans again.
- **Linked EIRs follow** (`relinkEirTaskReferences`). The EIR's Task Reference
  holds the FULL numbered title and is matched exactly, so after a renumber or
  retitle every EIR naming the old title is PATCHed to the new one
  (`sameTaskReference`), best-effort, naming any it couldn't fix in a toast.
  Undo reverts the task and re-points the EIRs back.

EIRs and Build Requests need nothing: their numbers (`EIR_YYYY-####`,
`BR_YYYY-####`) don't carry the project, and both already edit their project
reference after creation (an EIR's only by the two named editors).

### CMMS — maintenance (Operations, PMO site)

Three lists on **`SITES.pmo`**, alongside the Operations Task List: **Altronic
Maintenance Tasks** (the work orders), **Scheduled Maintenance** (the PM
schedules work orders are raised from), and the **Altronic Equipment List**
that both point at — which the Operations task form has read as a bare picker
since day one. Schemas captured live 2026-08-27 in
`scripts/altronic-maintenance-tasks-schema.json`,
`scripts/scheduled-maintenance-schema.json` and
`scripts/altronic-equipment-list-schema.json`.

| List | env / id | Rows at discovery |
|---|---|---|
| Altronic Maintenance Tasks | `VITE_SP_MAINTENANCE_TASKS_LIST_ID` — `ff9d837f-227f-4a9b-b534-5fc722ff8c3b` | 0 |
| Scheduled Maintenance | `VITE_SP_SCHEDULED_MAINTENANCE_LIST_ID` — `9179e16d-5cc8-41bd-b085-eccd39293f98` | 0 |
| Altronic Equipment List | `VITE_SP_ALTRONIC_EQUIPMENT_LIST_ID` — `6f2fb6e1-3b41-40de-b78b-2c43c3c3d068` | 378 |

Both new lists were EMPTY at discovery, so ARC is the only thing that has ever
written to them — which is why their choice values are clamped to unions in
`types/task.ts`. The Equipment list is **not** clamped: 378 rows of imported
legacy data on fill-in-enabled choice columns, so a value ARC has never heard
of has to render as itself rather than vanish.

Seven things that shape this module:

- **ARC NEVER writes `DueStatus`.** A Power Automate flow owns that column and
  recomputes it. It is read, shown, and dropped from every write —
  `stripFlowOwnedColumns` in `api/maintenanceTasks.ts` enforces that on the
  create POST and every PATCH rather than trusting each caller to remember,
  because there is no error when this goes wrong: SharePoint accepts the value,
  the flow overwrites it minutes later, and in between the list shows a due
  status ARC invented.
- **ARC sets `TaskType` itself, and it is never a picker.** "Regular
  Maintenance" when the work order carries a `ScheduledMaintenanceRef`,
  "Request" when it doesn't (`maintenanceTaskTypeFor`). It is written in the
  SAME PATCH as any change to that reference — letting the two be set
  separately is how a "Regular Maintenance" work order ends up with no
  schedule behind it, and the reporting people run off this list groups by
  TaskType.
- **Six SINGLE-value columns, all of them the trap CLAUDE.md already
  documents.** Assigned / ReportedBy / CompletedBy (person) and EquipmentRef /
  ScheduledMaintenanceRef / OperationsTaskReference (lookup) on the work
  orders; AssignedTo / LastCompletedBy and EquipmentRef on the schedules;
  ResponsibleTech and ParentAsset on the equipment. Every one of them comes
  back from Graph as a bare `<Name>LookupId`, so both halves are `$select`ed,
  `personOrLookup` / `lookupRef` read either shape, and the names are joined
  from the PMO site's User Information List once per list load. Writing one is
  a **bare integer**, and a person write that was asked for and can't be
  resolved is **REFUSED** (`requireResolved`), never sent as `null`.
  `maintenanceTasks.people.test.ts` and `scheduledMaintenance.people.test.ts`
  force `USE_MOCK: false` and assert the request shapes — none of this is
  visible from mock mode.
- **`lib/maintenanceSchedule.ts` is the file to be careful with.** Pure, no
  `Date.now()`, and the one place where a bug means a PM silently never
  appears. Three rules it holds: calendar-correct month arithmetic (31 Jan +
  1 month is 28 Feb, and a projection measures every occurrence from the
  ANCHOR so the clamp can't compound into 28 Mar); Fixed advances from the
  previous DUE date while Floating advances from `LastCompleted`; and **an
  overdue occurrence keeps being returned until it is closed out** — it does
  not roll forward. An inactive schedule projects nothing at all.

#### Run-hours (Hourmeter) scheduling — a third basis with no date

`ScheduleBasis` carries **Hourmeter** beside Fixed and Floating, and
`FrequencyUnit` carries **Hours** beside the four date units. A meter schedule
is **not due on a date — it is due at a READING**:

```
NextDueHours = LastCompletedHours + FrequencyInterval   (unit = Hours)
due  ⇔  asset.CurrentMachineHours >= NextDueHours
```

`NextDueHours` is app-owned and written on completion the way `NextDueDate`
already is. Fixed vs Floating has no meaning here — there is one behaviour,
because "advance from the due reading" and "advance from the reading it was
actually done at" are the same thing when the clock is the machine's own
running. It advances from the reading it was **done** at: a PM due at 5,000
and done at 5,340 is next due at 5,840, not 5,500, or a late job stays
permanently late.

**Every date function refuses a meter schedule** — `anchorDueDate`,
`nextDueDates`, `daysUntilDue` and `advanceSchedule` all return null / empty
rather than treating "every 500 hours" as 500 days. That is not tidiness:
`addInterval` THROWS on a unit of Hours, so a missing guard is a crash. The
meter half of the file (`meterStatus`, `anchorDueHours`,
`advanceMeterSchedule`, `meterReadingFor`, `meterStatusLine`) is its
counterpart.

**`isMeterSchedule` treats EITHER signal as enough** — basis `Hourmeter`, or
unit `Hours`. Both combinations are contradictory data somebody can produce in
SharePoint, and reading either as a meter schedule is the safe direction: the
alternative is a date projection 16 months out, or a 3-hour "quarterly".

**Three states, not two: due, not due, and CAN'T TELL.** This is the whole
point of the design. The real failure mode is not the arithmetic — it is a
**stale or missing reading**, which makes a PM that can never come due and
that nothing on screen would flag. So:

- `CurrentMachineHours === null` is **"can't tell"**, never "not due", and
  every screen renders it in the same red weight an overdue job gets. **`null`
  and `0` are different**: 0 is a real reading off a new machine.
- **A schedule with no equipment link — or one pointing at an asset not in the
  register — is a FAULT on the row**, not a blank. It can never be evaluated.
- **A stale reading is flagged as a heuristic and labelled as one.**
  `meterReadingStaleAfterDays` = `interval / MAX_METER_HOURS_PER_DAY (24)`,
  floored at `MIN_STALE_READING_DAYS (7)`. It reads the asset row's
  `modifiedAt`, which is **not** the reading's own timestamp — SharePoint keeps
  no per-column one — so the UI says "asset last edited", never "last read",
  and the stale warning's tooltip says "A guess, not a fact". 24 h/day is the
  LEAST alarmist honest window: anything tighter needs a duty-cycle figure
  nobody has recorded, and inventing one is exactly what this feature refuses
  to do.
- `isOverdue` / `isVisible` take an optional `reading` and return **`false`
  without one**, because a boolean has no third answer. Nothing user-facing
  relies on them for a meter schedule — `meterStatus` is what the screens use.

**`GraceDays` and `LeadTimeDays` are in DAYS and are IGNORED on a meter
schedule**, deliberately not reused as hours: three grace days is not three
grace hours, and there is no hours column on the list to hold the analogue.
The schedule form **disables both with the reason on them** rather than hiding
them (an existing schedule may hold values, and a field that vanishes reads as
data loss). So a meter PM is due the moment the reading reaches the target — no
grace window, and no early "coming up" visibility.

**Where a meter schedule shows up, and where it deliberately doesn't:**

- **The PM library is its primary home** (`PmLibraryView`). Its Next due cell
  reads `Due at 5,200 hrs · now 5,043 hrs · 157 to go`, plus the asset's
  last-edit line and the faults above. This is the screen somebody checks to
  see one coming.
- **The calendar shows it only once it is actually DUE**, as a chip on today
  (`meterProjectionFor` in `lib/maintenanceCalendar.ts`), and nowhere at all
  before that — there is no honest date to put it on. **Do not add an estimated
  due date from average usage**; it fabricates a number nobody measured and it
  would then be sorted, filtered and reported on as though somebody had. Note
  it is dated today each day it is evaluated rather than keeping a fixed
  position, because there is no measured date for it to keep. The calendar and
  agenda both need the equipment register passed in (`assets`), or no meter PM
  can be evaluated at all.
- **The overdue strip and the dashboard count them** (`meterPmSummary` in
  `lib/maintenanceMetrics.ts`, and the Run-hours PMs card), so a due meter PM
  can't hide for lacking a date. It is deliberately its OWN card rather than
  being folded into "Overdue work orders": those are rows past a date, and
  changing what that headline means would be worse than leaving it alone. The
  card leads with "Due now" and **"Can't tell" side by side, in the same
  weight**.
- **`compareScheduledMaintenance` sorts a meter schedule with the UNDATED
  ones**, never interleaved by reading — hours and dates are different units.

**Logging one asks for the hourmeter reading off the machine**
(`LogPmCompletionModal`), required on Complete because without it
`advanceMeterSchedule` writes nothing and the schedule records a completion
then stays due at the same reading for ever. It is seeded from the asset in a
`useEffect` with a `touched` latch, NOT a `useState` initialiser: the register
is an async query, so a one-shot initialiser leaves the box empty on open for
an asset that has a reading (found by test, 2026-09-01). **Skipping a meter PM
cannot move its target** — that would mean inventing a reading — so it stays
due, and the modal says so.
- **Scheduled Maintenance has no `Communication` column and is not getting
  one.** A schedule is a rule; the conversation belongs on the work order the
  rule produced. There is no `addComment` in that module for a view to reach
  for, and no `comments` field on the domain type for one to be quietly added
  to. Work-order comments follow the full house rules —
  `commentNotifyRecipients`, `autoWatchFromMentions` against
  `resolvePmoSiteUserLookupId` (the **PMO** resolver: a site user lookupId is
  per site collection), and `autoWatchers()` on create.
- **No delete on either list.** A work order is the record of work that was
  done — or deliberately not done, which is what the Canceled status is for —
  and deleting one takes its labour hours, downtime and failure cause with it.
  A schedule that has stopped applying is set `Active: false`, which
  `maintenanceSchedule` honours by projecting nothing, so it leaves every
  calendar without orphaning the work orders that point at it. Both test files
  assert their module exports nothing matching /delete|remove/.
- **Completing a work order is guarded, in the `mutationFn`.** The assignee or
  an admin; anybody else is refused. An UNASSIGNED work order is assigned to
  whoever completes it **in the same write** (`buildMaintenanceAssignmentFields`
  merged into the completing PATCH) — two writes would leave a window where the
  job is Complete with nobody against it. The guard reads the work order
  FRESH rather than out of the React Query cache: the cache is up to two
  minutes stale, and letting somebody complete a work order the cache still
  thinks is unassigned is the worse half of that. It lives in the hook rather
  than a view because there are three ways to reach Complete — the status
  picker, a Kanban drag and the Complete form — and a rule enforced in one of
  them is a rule that isn't enforced.

**The Equipment list is read two ways, and the old contract is unchanged.**
`listOperationsEquipment()` still returns `ProjectReference[]` — the shape the
Operations task form's Equipment picker has always spoken — and
`listEquipment()` returns the full `Equipment` record for the CMMS screens.
Both read the same rows, so an Operations task and a work order naming the same
asset agree about which one it is. ARC can **create** a new row (added
2026-09-01, maintenance-admin-gated) but still offers **no delete** on that
register — a retired machine is `AssetStatus = "Retired"`, since work orders
and PM schedules point at it — plus the handful of edits a technician makes
with a work order open: marking a machine Down or back In Service, moving the
responsible tech, correcting a warranty date.

`WONumber` is `WO-YYYY-####`, generated client-side by
`nextWorkOrderNumber()` (`lib/workOrderNumber.ts`) — the `nextEirNo`
arrangement exactly, including its caveat that two people creating a work order
in the same second could land on the same number.

### Teradyne lists (Operations, PMO site)

Four lists on `SITES.pmo`, discovered live 2026-07-28
(`scripts/discover-teradyne-lists.ps1`). All env-overridable:

| List | env | Default ID |
|---|---|---|
| Teradyne Log | `VITE_SP_TERADYNE_LOG_LIST_ID` | `1fc8d786-cbc0-4c0d-8473-b1eb7aca8f3d` |
| Teradyne Employees | `VITE_SP_TERADYNE_EMPLOYEES_LIST_ID` | `1d7900c4-a6a0-4a14-86f7-62024d846a7a` |
| Teradyne Products | `VITE_SP_TERADYNE_PRODUCTS_LIST_ID` | `0113f8d2-4c8b-4bba-955f-323c90a91a16` |
| Teradyne Remarks | `VITE_SP_TERADYNE_REMARKS_LIST_ID` | `3d7ccd9a-e1d8-4faa-9d46-bcbf94d76e3b` |

Four things about this data that will bite if forgotten:

1. **Lookups come back as ids only.** `$expand=fields` returns
   `ProductLookupId: "201"` with **no** `LookupValue`, so display names must be
   joined client-side. `listTeradyneLog()` fetches the log + all three reference
   lists in parallel and returns entries with lookups already resolved. A lookup
   whose target is gone resolves to `(missing #n)` rather than null, so a
   dangling pointer stays visible.
2. **These are SINGLE-value lookups** — write a bare integer
   (`ProductLookupId: 201`). Do **not** use `multiLookupField`; the
   `Collection(Edm.Int32)` annotation is for multi-value lookups and 400s here.
   Employee 1 and Employee 2 are two separate columns, not one multi-value one.
3. **`Title` is app-derived on two lists.** Teradyne Log's Title is
   `{Product} - {Defective Parts}`; an Employee's Title is `{First} {Last}`.
   Both are writable text columns that no user types — `teradyneMapper.ts` owns
   the formats and every create/update recomputes them (same arrangement as
   `NumberedTitle` on Engineering tasks).
4. **`EnterDate` is a date-only column stored at midday UTC**
   (`2026-02-17T12:00:00Z`). Match that on write. Midnight UTC renders as the
   previous day for every US timezone — use `toSpDateOnly` / `parseSpDate` and
   format with `timeZone: "UTC"`.

**Volume — the log is fetched ONE YEAR AT A TIME.** Legacy history was imported
in 2026, taking the list past **16,000 rows**, and it grows. Almost all of that
is historical: ARC is for the current year's work, and the legacy rows are read
directly in SharePoint for reporting. So `listTeradyneLog(scope)` filters
server-side by `EnterDate` year and defaults to `CURRENT_YEAR_SCOPE()`.

**The year picker is ADMIN-ONLY** (Ray, 2026-07-28): the log is this year's log
for everyone, but admins can step back up to `ADMIN_YEARS_BACK` (5) years,
because an entry made on 30 December still needs correcting on 2 January and
would otherwise be unreachable. `?year=` is honoured only for admins and only
inside that range — non-admins always get the current year whatever the URL
says, and a past year shows a banner plus a one-click way back so it can't be
mistaken for "this year's entries are missing". The React Query key is scoped per
year, so mutations invalidate the `["teradyneLog"]` *prefix*.

**The date literal must be BARE, not quoted.** Graph is OData v4:
`fields/EnterDate ge 2026-01-01T00:00:00Z`. Quoting it (`ge '2026-01-01…'`)
makes it a string literal and SharePoint rejects the comparison — that shipped in
v0.72.0 and made the log fall back to downloading all 2,926 rows on a list well
under the 5,000-item threshold, so the "index it" advice was a red herring.
`scopeFilterVariants()` now tries bare first, then quoted, and both forms are
pinned by tests. Encode with `encodeFilter()`, not `encodeURIComponent` — the
latter turns the literal's colons into `%3A`, which some OData parsers reject.

**Above ~5,000 items `EnterDate` also needs an INDEX** (list settings → Indexed
columns): past the threshold SharePoint refuses to filter or sort on an unindexed
column however few rows match — which is where the PMO list now sits, so the
server-side filter is currently being refused.

That is a **performance** concern only, and is deliberately NOT surfaced in the
UI. When the filter is refused the API fetches the list and applies the same year
filter in the browser, so the user still sees exactly the year they asked for;
`filteredServerSide: false` + `filterError` are returned for diagnostics and
logged to the console, and `serverFilterUnavailable` remembers the refusal for
the rest of the page session so a doomed request isn't repeated on every load. An
earlier version showed a warning banner about this — it read as a fault when
nothing was actually wrong. Don't re-add it.

Two consequences worth remembering:

- **Lookup-usage counts have their own all-years query**
  (`listTeradyneLookupUsage`, keyed `["teradyneLookupUsage"]`). The delete guard
  on the reference lists asks "does ANY log row use this", and a product used
  only by 2019 rows is still in use — scoping that to the loaded year would make
  the guard confidently wrong. It selects only the four lookup-id columns, so
  16k rows is a small payload, and it only loads on the manage screens.
- **Anything time-windowed must match the loaded scope.** The dashboard card
  counts "this year", not a rolling 30 days: a 30-day window reaches into the
  previous year every January, which is no longer fetched.

Rendering is capped separately: `TeradyneLogView` shows `INITIAL_ROWS` (200) with
a "Show all" escape hatch, because thousands of rows × 10 cells makes typing in
the search box stutter. Filters and totals always run over the whole loaded
scope — only the rows put in the DOM are capped.

**Name and clock number are two pickers over the same person, and each fills the
other** (Ray, 2026-07-30). `Employee1Clock` / `Employee2Clock` are real columns
the app writes; the clock control is a `SingleSelect` over the Employees list
keyed on `ClockNum`, so picking a number sets the employee lookup and picking an
employee sets the number. Clearing either clears both — they identify one person,
and a name left behind a cleared number is exactly the mismatch this shape
prevents.

**The clock options are bare numbers — no name on the label** (Ray, 2026-07-30).
They briefly read `#Clock · Name`, which repeated what the Employee box beside it
already says. The employee picker's own label keeps `Name · #Clock · WorkCentre`,
because that one filters on label text and finding someone by number is the point.

Neither box is free text, so an entry can't carry a clock number that disagrees
with the employee record; a number is still maintained once on the Employees
list. It was a read-only display box until 2026-07-30 — the reason it isn't an
`<input>` now is the same reason it was read-only then.

Two details in `TeradyneLogFormModal`:

- Clock options are **deduped by number** — the legacy import can repeat one, and
  two options sharing a value makes the pick ambiguous.
- `clockOptionsWith()` prepends a **stand-in option for a stored number that
  matches nobody** (`9001 · not on the employee list`). The log keeps its own
  copy of the number, so an old entry can carry one whose employee was since
  renumbered or removed; without the stand-in the picker falls back to its
  placeholder, the entry looks like it never had a clock number, and saving
  quietly agrees. The clock state is still seeded from the entry being edited
  rather than re-derived on open, so an old entry keeps what it was logged with.

**"Altronic Part Number" lives in the `OldSAPNumber` column.** The field was
renamed for users (2026-07-28); the SharePoint column was deliberately NOT
renamed, since existing SharePoint views and anything reporting off the list
point at `OldSAPNumber`. The domain field is `altronicPartNumber` and the
mapping is pinned by tests in `teradyneLog.test.ts` / `teradyneMapper.test.ts`.
It's a separate value from `sapNumber` — don't collapse the two into one column
again; a fallback between them shows one under the other's heading.

**`IDRem` is writable; `IDEmp` and `IDProd` are not.** The remark number is a
code operators use, so it's entered when adding a remark and editable after —
which is why `readOnlyLegacyIdOf` in `teradyneRefs.ts` deliberately omits
`idRem` (re-applying the old value after an edit would silently revert it).
Employee and product legacy ids stay read-only import artefacts. Remark numbers
are NOT enforced unique — SharePoint doesn't, and no rule was specified.

**Who can do what on the log:** anyone signed in can **add** an entry and
**edit** one; only admins can **delete** (Ray, 2026-07-29). The asymmetry is
deliberate — an edit leaves a corrected record, a delete leaves nothing, so an
operator fixing their own typo at the bench shouldn't need an admin. Enforced in
the view AND in `useDeleteTeradyneLogEntry`'s `mutationFn`.

Use `useAdminAccess()` rather than `useIsAdmin()` wherever the UI would otherwise
say "you lack access" before the Admins list has loaded — it reports
`isResolving` so the message can wait. As ever this is UI-level gating;
SharePoint list permissions are the real boundary.

**An employee is findable by name OR clock number.** The picker filters on option
label text, so the label is `Name · #Clock · WorkCentre`; people on the floor
identify themselves by either. Don't shorten it back to just the name.

**Operator notes render inline** under Defective Parts. That dates from when the
form was admin-only and the pencil was the only way to read them; it's still the
better default for scanning a shift's failures.

The three reference lists are editable by **any signed-in user** from the
"Manage lists" menu on the Teradyne Log — no admin gate, by design. Deleting a
row is blocked while the log still references it (`useTeradyneRefUsage`), since
these lists don't have SharePoint referential integrity enabled. That guard also
holds while the log query is still loading, when every row would otherwise look
unused. `IDEmp` / `IDProd` / `IDRem` are legacy ids from the original import —
read and preserved, never written.

### The Harness department

**Harness is its own department** (Tim, 2026-10-27), moved out of Operations:
the Harness Production Log and Crimp Height Checks have their own Departments
menu group, Dashboard section (between Operations and Coils), Manual group and
About-diagram group. Routes live under `/harness/`; the old
`/operations/harness-log` paths redirect through `components/MovedTo.tsx`,
which keeps the query string. The lists stay on `SITES.pmo` — a department
in ARC is not a SharePoint site.

**"Harness" is in `DASHBOARD_DEPARTMENTS` and `FEATURE_REQUEST_DEPARTMENTS`**,
so it's offered by Admin → Quick Links and the feature request form. Both
SharePoint `Department` columns are strict choices (`allowTextEntry: false`),
so **`scripts/add-harness-department-choice.ps1` must run BEFORE the deploy**
that ships this, or a Quick Link or feature request tagged Harness is refused.
A new department anywhere in ARC needs the same choice added to both columns.

**No cross-department imports**: Harness code used to borrow `encodeFilter`
from `api/teradyneLog.ts` and `toLookupId` / `toNumberOrNull` from
`lib/teradyneMapper.ts` (Operations). They now live in the shared layer
(`lib/odata.ts`, `lib/graphValues.ts`); the Teradyne modules re-export them.

### Harness Production Log (Harness, PMO site)

Two lists on `SITES.pmo`, replacing an **Access database on a production PC**
(Tim, 2026-10-08). Both ids are **unset by default** —
`VITE_SP_HARNESS_PRODUCTION_LOG_LIST_ID` / `VITE_SP_HARNESS_PART_NUMBERS_LIST_ID`,
in `deploy.yml` — and an unset id shows a "not set up yet" notice
(`HARNESS_CONFIGURED`). Nothing gates on them, so setting them locks nobody out.

| List | Columns |
|---|---|
| Harness Production Log | `Title` (app-derived, "593027-15 / WO 1000209528"), `ProductionDate` (date-only, **indexed**), `WorkOrder`, `PartNumber` (**single lookup**), `Quantity`, `ReworkQuantity`, `Comments`, `BuiltBy`, `VisualCheck`, `DataQualityNotes`, `LegacySource` (**indexed**) |
| Harness Part Numbers | `Title` (shown "Part Number", **indexed**), `Description`, `Active`, `Note` |

**The pipeline is three scripts, run in order:**

1. `node scripts/clean-harness-production-log.mjs "<export.csv>" [outDir] [today]`
   — runs `src/lib/harnessLegacyClean.ts` (pure, tested) and writes the clean
   log CSV, the part list CSV and a report BESIDE the input, never into the
   repo, because it is production data.
2. `scripts/create-harness-production-lists.ps1` — creates both lists,
   indexes, and **writes and reads back every column** with a throwaway row.
3. `scripts/load-harness-production-log.ps1 -CleanDir … -PartsListId …
   -LogListId … [-Apply]` — **add-only**: parts matched on Title, log rows on
   `LegacySource`; an existing row is never rewritten. The Access database
   stays in use until cutover, so re-export, re-clean and re-run to top up.

**The cleaning rule: fix what is unambiguous, FLAG the rest, never lose a
value.** Every change lands in the row's `DataQualityNotes` with the original
text. What the export held (22,184 rows, 2026-10-08):

- **Dates were typed by hand** — M/D/YYYY, then M/D/YY from late 2021, M/D
  with no year, and typos ("10/8/269", "2/202026"). Rows were appended in
  order, so a date is judged against the MEDIAN of its ±10 believable
  neighbours (`settleDates`): believed within 60 days; otherwise repaired
  (same month/day in a neighbouring year, a month that lost a digit, day and
  month swapped); a complete real date no repair explains is kept as typed;
  only then is the previous row's date borrowed. ~2,450 rows carry a date note.
- **Part numbers: 1,310 spellings for ~1,050 parts.** `mechanicalPart` fixes
  case and stray punctuation; `WAUKESHA_TO_ALTRONIC` maps Waukesha numbers
  (read off the rows' own comments) and `EXPLICIT_PART_FIXES` a handful of
  typos. Then `decidePartSpellings`: a spelling used 3+ times and well-formed
  is KNOWN; a rare one is matched by dash placement, a missing suffix with
  exactly one known variant, or — **only if MALFORMED** — one edit from
  exactly one spelling in the data that is known. A well-formed rare number
  is left alone (it may be a real part), and a dashless 7-digit run is never
  "fixed" by dropping a digit. 32 spellings stay flagged and retired.
- **The first nine rows are a setup test** (clock "KN", part 999888), dropped
  as everything before the first real ten-digit work order.
- `LegacySource` is built from the row's RAW values plus a duplicate counter —
  never its line number, since a re-export can come out in another order.
- A part is **Active** on import if built in the last 24 months.

Five things about the app side:

- **Read one year at a time** (`listHarnessLog(scope)`), the Teradyne Log
  arrangement exactly — bare DateTimeOffset literal first, quoted second,
  whole-list fallback remembered for the session. ~22,000 rows at import.
- **But every year is open to EVERYONE, plus All years** — unlike Teradyne's
  admin-only year picker. The old database held the whole history and people
  looked things up in it; hiding it would make ARC a step back from Access.
- **`PartNumber` is a single lookup**: read `PartNumberLookupId`, joined to
  the part list client-side; written as a bare integer. Pinned in real mode
  by `api/harnessProductionLog.real.test.ts`.
- **Who can do what** (Tim): anyone signed in adds and edits entries; **only
  ARC admins delete** one, and **only ARC admins add, rename or retire** a part
  number. Every admin write asks `useRequireHarnessAdmin` INSIDE its
  `mutationFn`, which awaits the Admins list (`ensureQueryData`) rather than
  trusting the render-time flag. Verified by removing the delete guard.
- **No part-number delete.** Retire (`Active = false`) leaves the dropdown;
  every entry using it keeps it (`harnessPartOptions` keeps the current value,
  marked "(retired)"). A rename never re-sends `Active`, and a part number may
  be on the list once (checked case-insensitively before every write).

`DataQualityNotes` and `LegacySource` belong to the import: read, shown (the
yellow **i** beside the part number, and in the edit form), never written by
ARC. `Built By` / `Visual Check` stay free text with suggestions — they hold
clock numbers AND initials ("342/208", "PJ"), so a closed list would refuse
real values. Their SUGGESTIONS are the values used in the last 12 months
(`listHarnessRecentCodes` → `useHarnessRecentCodes`, most-used first), read
separately from the year on screen: this year alone is nearly empty in January,
and "All years" is every leaver and typo since 2018. Nothing is stored — a new
code typed today is a suggestion on the next load. The Built By FILTER on the
log still offers the loaded entries' values, since it filters them. **`HARN1` appears in ~2,950 comments** and its meaning is
unconfirmed; it is left as comment text rather than guessed into a field.

### Crimp Height Checks (Harness, PMO site)

BusinessIT#55 (David Bulkley via Feature Request #31; built with Tim,
2026-10-27). Replaces the paper **Terminal Crimp Verification Chart (MFGFRM
002 REV 0)**, part of the CAT CES coil corrective action. Pieces:
`types/crimp.ts`, `lib/crimpCheck.ts` (the rules), `lib/crimpMapper.ts`,
`lib/crimpAlerts.ts`, `api/crimpSpecs.ts`, `api/crimpChecks.ts`,
`hooks/useCrimpChecks.ts`, the two `Crimp*FormModal`s, `CrimpChecksView`
(`/harness/crimp-checks`, `/:id` opens one check) and `CrimpSpecsView`
(`/harness/crimp-checks/specs`).

Two lists on `SITES.pmo`, created by `scripts/create-crimp-lists.ps1`
(idempotent, `-WhatIf`, write/read-back check; **its internal names are the
contract** with `lib/crimpMapper.ts`). **No defaults** — unset shows "not set
up yet", the Harness arrangement:

| List | env | Holds |
|---|---|---|
| Crimp Specs | `VITE_SP_CRIMP_SPECS_LIST_ID` | one row per **terminal + applicator + wire gauge**: crimp height, ± tolerance, settings |
| Crimp Height Checks | `VITE_SP_CRIMP_CHECKS_LIST_ID` | one row per **check** of three readings; `CheckedAt` indexed |

Tim's decisions, 2026-10-27:
- **One entry per CHECK** (Start / In process / End), not one per paper
  column. The paper says "every 100 terminations" but only has start and
  end; each check is saved in one go, nothing to reopen.
- **Any single reading out of spec** sends the alert — never the average
  alone, which hides one bad crimp.
- **Anyone signed in records and corrects a check**; only **ARC admins**
  delete one and manage the specs (Tim: "a way for an ARC admin to
  add/remove and adjust the specs").

Seven things that are load-bearing:

- **The limits are IN spec**, compared with a millionth-of-an-inch slack
  (`LIMIT_SLACK`). The 610494 paper sheet reads .038 against .040 ± .002 over
  and over, and 0.04 − 0.002 isn't exactly 0.038 in binary.
- **A check COPIES its spec's figures** (terminal, gauge, applicator, crimp
  height, tolerance) as well as pointing at it (`SpecRef`, a SINGLE lookup,
  bare integer). An admin correcting a spec must never re-judge last month's
  checks — the CPU-95 firing-spec rule. An edit keeps the stored figures
  unless a different spec is picked, and says when the spec has changed since.
- **`Average`, `OutOfSpec` and `Title` are derived on every write**
  (`buildCrimpCheckFields`), stored only so SharePoint's own views show them.
- **The email goes when a check BECOMES out of spec** (`shouldAlertOutOfSpec`):
  a new out-of-spec check, or an edit that turns one out. Re-saving a check
  that was already out (fixing the harness number) sends nothing. Sent from
  `onSuccess`, not awaited by the save, and its outcome is TOASTED — "emailed
  3 people", or, with nobody on the list, "tell your supervisor". Who is told
  comes from **Harness Alert Recipients** (below), read FRESH at send time.
  The actor rule is `withoutActorUnlessEmpty` (a work queue).
- **The micrometer types the reading and presses Enter.** The form's Enter
  moves to the next field (the CPU-95 `handleEnterAsTab`, with
  `data-enter-group` on every plain field so a SuggestInput's chevron is
  skipped). A reading **10× the nominal or more** (half an inch with no
  nominal) is refused as millimetres — the 342-371-32 is switchable. The
  form then says so, not "out of spec", and shows no average. The
  micrometer sends readings through a Mitutoyo U-WAVE Bluetooth adaptor
  when its orange button is pressed. Readings show to 5 decimals
  (`formatCrimp`): it reads to 0.00005", and 4 decimals printed 0.04205
  (High) as "0.042".
- **A spec with no crimp height (or no tolerance) can't judge a check** —
  five rows on the sheet have no height, one no tolerance. The check is still saved, as **Not judged**, never "In
  spec"; the specs screen counts them.
- **Delete a spec only while NO check uses it**, asked FRESH inside
  `useDeleteCrimpSpec` (`listCrimpSpecUsage`), not from the screen's cached
  count. A used spec is retired (`Active = false`); the check form keeps a
  check's retired spec in its own picker.

**Loading the spec sheet:** `scripts/load-crimp-specs.ps1 -CsvPath <csv>
[-ParseOnly | -SpecsListId <id> [-Apply]]` — ADD-ONLY, keyed on terminal +
applicator + gauge (`crimpSpecKey`). A continuation row (blank terminal)
inherits the terminal, manufacturer part #, applicator and table height from
the row above. The CSV holds Altronic data: **keep it out of the repo**. The
mock specs are invented. Dry-run on Tim's CSV (2026-10-27): 19 specs, 6 with
no crimp height (615611, 504350, 504351, 615626, 704206; 504373 has a height
but no tolerance), 615345's table height "603243" and 504427's margin note
("0.120 ± 0.005", probably an insulation crimp height) to check.

**`WorkOrder` (text) was added 2026-10-29**, after the list was live, and is
REQUIRED on the form (Tim) — except when editing a check that never had one,
so a check saved before the column existed can still be corrected without a
work order being invented (`workOrderRequired` in `CrimpCheckFormModal`; an
existing one can't be blanked). It is NOT required in SharePoint, where the
older rows are blank. It sits beside Harness or assembly on the form, has its own column in the log,
is searched, and goes in the out-of-spec email. Nothing reads it as a number
(the Harness Production Log's `WorkOrder` is text too); a check saved before
the column existed reads blank. **Re-run `create-crimp-lists.ps1` BEFORE the
deploy that selects it** — it adds only what's missing and reads every column
back — or `CRIMP_CHECK_SELECT` asks for a column the list hasn't got and the
whole log 400s blank.

**Machines — which press a spec runs on** (Tim and the Harness manager,
2026-11-12). One terminal can run on different applicators on different
presses, so a spec names its presses and the check form asks for the press
first. Pieces: `lib/crimpMachines.ts` (pure), `api/crimpMachines.ts`,
`useCrimpMachines`. Seven things that are load-bearing:

- **The presses are rows of the Altronic Equipment List** (the CMMS asset
  register), not a list of ARC's: maintenance already keeps them there.
  `api/crimpMachines.ts` is Harness's OWN five-column read of that list (plus
  Maintenance Locations for the names), deliberately NOT
  `api/operationsEquipment.ts` — no cross-department import. Read-only.
- **The picker filter is `isCrimpMachine`: Equipment Type PRESS, in a Harness
  location, not retired.** The register has two Harness locations ("HARNESS
  DEPARTMENT", "HARNESS"), so it matches the word. Live (2026-11-12) that is
  AMP PRESS #1/#2, MECAL APPLICATOR PRESS #1/#2 and PACKARD APPLICATOR PRESS
  (Tim retyped it from APPLI that day). **The Schleuniger crimp center
  SCHCC36S stays typed CUT/STRP and is offered by NAME** —
  `CRIMP_MACHINE_EXCEPTIONS`, the one place a machine joins the list without
  the type rule (still not when retired). Applicators are assets too
  (their serials match the specs' Applicator values), but Applicator stays
  text for now (Tim).
- **Specs: `Machines`, a MULTI lookup** — written with
  `multiLookupField` (the `Collection(Edm.Int32)` annotation; `[]` clears),
  read as `[{ LookupId, LookupValue }]` (`parseMachineRefs`). A bare id is
  named from the register (`withMachineNames`), never shown blank.
- **Machine is NOT in the unique key.** Several presses per spec (Tim), so a
  spec is still one per terminal + applicator + gauge.
- **Checks: `MachineRef` (SINGLE lookup, bare integer) + `Machine` (the name
  COPIED)**, the SpecRef + copied-figures rule: a renamed asset doesn't change
  what an old check says.
- **The check form: press first, then that press's specs, then the specs with
  NO machine yet** (marked "no machine set"), so the floor isn't stopped while
  the specs are assigned. A spec for another press is left out; an edit keeps
  its own spec. Changing the press drops a spec that doesn't run on it. The
  press is required on a new check and on an edit of a check that has one —
  **unless the asset list can't be read or offers no press**, when the form
  still records (a form that can't record is worse). Remembered per browser
  (`arc-crimp-machine`, try/catch). A picker keeps a picked machine that no
  longer passes the filter, saying why (`crimpMachineOptions`).
- **`create-crimp-lists.ps1` adds the three columns and must run BEFORE the
  deploy**: they are `$select`ed, and a missing column 400s the whole read.
  `check-crimp-specs-against-wi.ps1 -MachinesByTable @{ "3-1" = …; "3-2" = … }`
  sets machines on the WI's specs (new ones, and existing ones with none —
  never overwriting). Pinned in `crimpChecks.real.test.ts` (request shapes,
  real mode; the annotation verified by removing it) and
  `CrimpCheckFormModal.test.tsx`.

Not built: insulation crimp height (only wire crimp height is checked), and
any chart of readings over time.

#### Who's notified — Harness Alert Recipients, a LIST, not a variable

Tim, 2026-10-27: "an admin can also select who gets notified … so we just set
that id and don't have to redeploy each time." A third list on `SITES.pmo`,
**Harness Alert Recipients** (`VITE_SP_HARNESS_ALERT_RECIPIENTS_LIST_ID`, no
default; created by `create-crimp-lists.ps1`): `Title` = name, `Email`,
`Alert` (strict choice: `Crimp out of spec` / `Part number request` —
`HARNESS_ALERTS` in `types/harness.ts`, change both together). One row per
person per alert. Managed at `/harness/alert-recipients` ("Who's notified",
linked from the Admin page and a note on Admin → Notification recipients;
the button on both Harness logs shows to **ARC admins only**, Tim,
2026-10-27): the route itself is readable by anyone who has the link, and
**ARC admins** add and remove (`useRequireArcAdmin` in the mutationFn).

- **People are PICKED from the staff directory, never typed** — Graph accepts
  mail for a mailbox that doesn't exist, so a typo would be silent for ever.
  That's also why this list isn't on Admin → Notification recipients: that
  screen audits typed `VITE_*` lists. The `VITE_CRIMP_OUT_OF_SPEC_ALERTS`
  variable this replaced never shipped.
- **Read FRESH at send time** (`readHarnessRecipients`, `staleTime: 0`), so
  an admin's edit reaches the very next email. Whoever triggers an email
  reads the list, so the list must be readable by the floor.
- **It HAS a delete** — a membership list, not a record. A duplicate (same
  email, same alert) is refused. A row with no email or an unknown alert is
  dropped on read, never guessed at.
- **A new Harness email gets an alert here**, not a new variable.

#### Requesting a harness part number

Only ARC admins add or restore part numbers, so anyone else gets **Request a
part number** — under the Part Number box in the entry form, and on the Part
Numbers screen (Tim, 2026-10-27; "send to me directly for now" = Tim puts
himself on the `Part number request` alert). `lib/harnessPartRequest.ts`
says what the typed number is (new / retired → "restore" / already live →
refused, pick it); `useRequestHarnessPartNumber` sends it AWAITED and throws
when it reaches nobody, the Parts List new-list request's rule, so "Sent to
…" is true. Not about one item: `thread: null`, the button links to the part
numbers screen. `HarnessPartRequestDialog` is **portalled to `<body>`** — it
opens inside the entry form, and a form in a form is invalid. Escape is
handled on the document (after a send the focused button is gone), and the
entry form ignores Escape while it's open — pinned, verified by removing it.

### Pull Tests (Harness, PMO site)

BusinessIT#64 (David Bulkley via Feature Request #38; built with Tim,
2026-11-09). Crimp height and crimp force can't judge the MACHINED pins
(DriveCOM), so those are pull tested on a **Mark-10 WT3-200** wire crimp pull
tester, and stamped terminals can be too. The Crimp Height Checks
arrangement, copied on purpose (Tim: "yes copy that") — anyone records and
corrects a test, ARC admins delete tests and manage specs, a failed test
emails the "Pull test failed" people on Harness Alert Recipients. Pieces:
`types/pullTest.ts`, `lib/pullTest.ts` (the rules), `lib/pullTestMapper.ts`,
`lib/pullTestAlerts.ts`, `lib/mark10.ts`, `api/pullTestSpecs.ts`,
`api/pullTests.ts`, `api/mark10Serial.ts`, `hooks/usePullTests.ts`,
`hooks/useMark10Tester.ts`, the two `PullTest*FormModal`s, `PullTestsView`
(`/harness/pull-tests`, `/:id` opens one) and `PullTestSpecsView`
(`/harness/pull-tests/specs`).

Two lists on `SITES.pmo`, created by `scripts/create-pull-test-lists.ps1`
(idempotent, `-WhatIf`, write/read-back check; its internal names are the
contract with `lib/pullTestMapper.ts`). **No defaults** — unset shows "not
set up yet":

| List | env | Holds |
|---|---|---|
| Pull Test Specs | `VITE_SP_PULL_TEST_SPECS_LIST_ID` | Title = terminal (blank = any), WireGauge, MinimumForce + ForceUnit, SpecSource, SpecReference, PullsStart / PullsInProcess / PullsEnd (1–5, blank = 3) |
| Pull Tests | `VITE_SP_PULL_TESTS_LIST_ID` | one row per test; `TestedAt` indexed; Pull1–Pull5; the spec's minimum and PullsRequired copied on |

The same script ADDS "Pull test failed" to Harness Alert Recipients' strict
`Alert` choice (keeping any choice added by hand) — **run it before the
deploy**, or nobody can be picked for the alert. `HARNESS_ALERTS` and
`create-crimp-lists.ps1` carry the third choice too.

Tim's decisions, 2026-11-09:
- **Specs are a table**, some a manufacturer's figure, some an industry
  standard (IPC/WHMA-A-620). An industry-standard spec may leave the terminal
  BLANK — the standard's table goes by wire size — and the test then asks
  which terminal was pulled. A manufacturer spec must name its terminal
  (checked in the API, not just the form). One spec per terminal + gauge; an
  any-terminal spec is one per gauge + REFERENCE (`pullSpecKey`), because a
  standard gives several minimums per gauge — IPC/WHMA-A-620 Table 19-8 has
  machined contacts (silver/tin and nickel plated wire), crimp splices, and
  stamped and formed terminals, and the reference names which. A terminal's
  own spec and the IPC rows for its gauge can all exist; the operator picks.
- **The IPC table is loaded by `scripts/load-pull-test-specs.ps1`** from a
  CSV kept OUT of the repo (a standard's table, and the repo is public).
  Pounds are loaded (lbF, the tester's default); the table's N column goes in
  Notes, and the script flags rows where the two disagree by more than 1%
  (the table has a few, e.g. 6 AWG machined silver/tin 300 lb vs 1235.0 N).
  ADD-ONLY, keyed like `pullSpecKey`; `-ParseOnly` needs no sign-in. Gauges
  are stored as the label reads: "20" (shown "20 AWG"), "1/0 AWG",
  "250 kcmil".
- **Start / In process / End**, like crimp. **How many pulls is PER SPEC
  AND PER POINT IN THE RUN** (Tim, 2026-11-17: "adjustable based on spec",
  then "based on if its a start, In Process, finish test") —
  `PullsStart` / `PullsInProcess` / `PullsEnd` on Pull Test Specs
  (`PullTestSpec.pullsRequired`, a `PullsByCheckPoint`), each a whole number
  1 to `MAX_PULLS` (5); blank means `DEFAULT_PULLS_REQUIRED` (3), so specs
  made before the columns keep asking for three. Rules (`readPullsRequired`
  / `pullsRequiredFor` in `lib/pullTest.ts`):
  - **A test COPIES the count for its own point** (`PullsRequired` on Pull
    Tests, one number, part of the snapshot), like the minimum, so raising a
    spec to five never makes last month's three-pull tests incomplete. A test
    saved before the column reads as 3. Correcting an old test's point in the
    run re-reads the spec's count for the new point; otherwise an edit keeps
    its own.
  - **Before Start / In process / End is picked, the form uses the LARGEST
    of the three** (`pullsRequiredFor(spec, null)`), so it never shows fewer
    boxes than the test may need.
  - **The form's boxes follow the spec** (`fitPullBoxes`): picking a spec
    that needs five grows to five; switching to one that needs three drops
    only EMPTY boxes, never a pull taken. "Add a pull" still adds extras up
    to five, and only boxes past the count can be removed.
  - **A stored 0, 6 or 2.5 reads as blank** (the default), and the API
    refuses to write one. More than five needs Pull6… columns on Pull Tests
    and `MAX_PULLS` raised — a list change, not just a number.
  - **`create-pull-test-lists.ps1` adds the four columns and must run BEFORE
    the deploy** that ships this: they are `$select`ed, and a missing column
    400s the whole read. The lists were live before the columns existed.
- **The test form never grows past the window** (Tim, 2026-11-17: after
  picking a spec the top, spec picker included, was cut off and couldn't be
  scrolled back to). A dialog centred with `items-center` that is taller than
  the screen loses its top; the form is `max-h-full` with `my-auto`, its
  fields scroll INSIDE it while the title and buttons stay, and from `lg` it
  is two columns (`lg:max-w-6xl`): the run on the left, tester + pulls on the
  right. The spec form uses `my-auto` without `items-center` for the same
  reason. Reuse the pattern for any tall form.
- **A spec can be DUPLICATED** (Tim, 2026-11-17) — a Duplicate button on
  each Specs row, and "Start from an existing spec" on the Add form, both
  filling `PullTestSpecFormModal` from that spec (`copyFrom`). It is an ADD:
  the copy starts active, and `pullSpecKey`'s uniqueness check makes the
  terminal, gauge or reference change before it saves. Admins only, like
  every spec write.
- **Read the tester straight into ARC** (option a), typing as the fallback.

Rules that are load-bearing (all in `lib/pullTest.ts`, pinned in
`pullTest.test.ts`):
- **A pull passes when it holds AT LEAST the minimum**; there is no upper
  limit. Any single pull below fails the test — never an average.
- **Judged in the SPEC's unit**: a reading is converted, then rounded to 3
  decimals before comparing (finer than the tester's 0.1 lbF / 0.5 N), so a
  pull converted back to exactly the minimum isn't failed by float noise.
- **A test copies its spec's minimum and unit** (and its terminal and
  reference) as well as `SpecRef` (a SINGLE lookup, bare integer), so an
  edited spec never re-judges an old test. Delete a spec only while no test
  uses it, asked FRESH in `useDeletePullTestSpec`; otherwise retire it.
- **`LowestPull`, `Failed` and `Title` are derived on every write**, and
  `ReadingSource` records Tester / Typed / Mixed per test (a pull typed over
  stops counting as the tester's).
- **The email goes when a test BECOMES failed** (`shouldAlertPullFailed`), not
  on re-saving one that already failed — the crimp rule.

#### The tester — Web Serial, no helper program

**The tester is a WT3-200** — that's the model on its label (Tim,
2026-11-17). Its manual is the **WT-205 User's Guide**, which covers the
WT3-200 too (the section numbers below are that guide's), and everything
taken from it — the settings, the serial format — was confirmed on the
WT3-200 itself on 2026-11-10, where the break threshold's floor turned out
to be 5%, not the guide's 1%.

The WT3-200's USB port is a serial port once Mark-10's USB driver is installed
(User's Guide §3.2), and Chrome and Edge can open one from a web page. So the
bench PC's browser reads it directly; ARC needs no server and no install.
From the User's Guide §12 (`lib/mark10.ts`): 8 data bits, 1 stop bit, no
parity, baud set on the tester (up to 115,200); a reading is `124.8 lbF` +
CR LF (or the number alone, "Numeric Only"); it is sent on DATA, by itself
after a break when **Auto Settings → RS232/USB Output** is ticked (the peak,
plus a date/time stamp if installed), and in answer to `?` + CR. Units: lbF,
ozF, kgF, N, kN.

- **`parseMark10Line` takes the first number and the word after it**, ignores
  the rest (the date/time stamp), and REFUSES a negative reading, an unknown
  unit, `*10` (the tester's "illegal command") and noise — shown in the
  panel, never guessed into a number. `takeLines` copes with CR and LF
  arriving in different chunks.
- **The Web Serial types are declared locally** in `api/mark10Serial.ts`
  (`SerialPortLike`), not by augmenting the global `Navigator` — they aren't
  in TypeScript's DOM lib, and a later lib that adds them must not collide.
- **Connect needs a click** (the browser's port chooser); after that
  `useMark10Tester` REOPENS the port by itself when a form opens, if the
  browser remembers exactly ONE granted port. It closes the port when the form
  closes — only one program can hold it, so leaving it open would lock out
  Mark-10's MESUR software and the next form alike. `describeSerialError` says
  which it is (in use, lost, blocked).
- **A reading fills the first EMPTY box**, then grows a box, up to five; a
  sixth is reported, not written over anything. The test's unit is the
  tester's: the first reading sets it, and a reading in a different unit once
  pulls exist is refused (`handleReading`'s guard, verified by removing it).
  With "Numeric Only" the form's unit is assumed and the panel says to switch
  the tester to Numeric + Units.
- **The baud rate is a choice remembered per browser** (`arc-mark10-baud`,
  default 9,600), because it must match the tester and nothing can detect it.
- **Demo mode has "Simulate a pull"**, feeding a made-up line through the same
  parser, so the screen can be shown without the tester.
- **Verified on the real tester** (Tim, 2026-11-10, dev server against the
  live lists). The bench setup that works: **Peak** mode, **Break Detection**
  enabled, **Auto Settings → Enabled + RS232/USB Output + Auto Zero**, Data
  Format **Numeric + Units**, baud matching ARC's panel. If readings don't
  arrive, check those before suspecting ARC.
- **The break threshold can't go below 5% on this firmware** — the manual
  says 1–90%, the tester refuses under 5%, which is **10 lbF** of the 200 lbF
  full scale. A pull that never passes 10 lbF isn't a break, so nothing is
  sent by itself: the operator presses DATA (or Read now) and then ZERO. The
  form's help text and the manual say so.
- **A reading moves the cursor on** (`focusRequest` in `PullTestFormModal`):
  to the next empty pull box, then to How it failed — unless somebody is
  typing in another field (`typingElsewhere`), when the reading still lands
  but the cursor stays. Pull boxes carry `data-pull-box` for this.

Pinned in `lib/pullTest.test.ts`, `lib/mark10.test.ts`,
`lib/pullTestMapper.test.ts`, `api/pullTests.real.test.ts` (request shapes,
real mode), `api/mark10Serial.test.ts` (the read loop against a fake port),
`hooks/usePullTests.test.tsx` and `components/PullTestFormModal.test.tsx`
(the tester is a fake `api/mark10Serial` the test feeds lines to).

**How it failed** (`HowFailed`, text, one per test — Tim, 2026-11-09) is a
`SuggestInput`, the Harness Built By arrangement: free text, offered as the
answers already used. `failureModeSuggestions` (`lib/pullTest.ts`) is the
rule:
- **The loaded tests' answers, most-used first**, with case and spacing
  differences counted as one answer and shown the way it's written most.
- **Then `STANDARD_FAILURE_MODES`** (Wire broke, Wire pulled out of crimp,
  Terminal broke) not yet used, so the box is useful on day one.
- **The box opens on the top `FAILURE_MODE_SHORT_LIST` (10)**; typing searches
  every answer (`searchOptions`). A new answer typed today is a suggestion the
  next time the log loads it. Nothing is stored apart from the test's own
  value — no list to maintain.
- **Optional, and asked on every test**, not only a failed one: a pull test is
  destructive, so every pull ends somehow, and a passing test's answer ("wire
  broke") is the healthy case worth comparing against. It is in the failed
  email, the list (a column with a value filter, and search) and the phone card.

How many pulls per setup is now set per spec (above), not an open question.

### Conformal Coating Checks (Operations, PMO site)

BusinessIT#60 (David Bulkley via Feature Request #34; built with Tim,
2026-11-04). The start-of-shift conformal coating thickness check. Built on
the Crimp Height Checks pattern, as an OPERATIONS feature, so it imports
nothing from Harness. Pieces: `types/coating.ts`, `lib/coatingCheck.ts` (the
rules), `lib/coatingMapper.ts`, `lib/coatingAlerts.ts`,
`api/coatingSpecs.ts`, `api/coatingChecks.ts`,
`api/operationsAlertRecipients.ts`, `hooks/useCoatingChecks.ts`,
`hooks/useOperationsAlertRecipients.ts`, the two `Coating*FormModal`s, and
three views: `/operations/coating-checks` (`/:id` opens one check),
`/operations/coating-checks/specs` and `/operations/alert-recipients`.

Three lists on `SITES.pmo`, created by `scripts/create-coating-lists.ps1`
(idempotent, `-WhatIf`, write/read-back check; **its internal names are the
contract** with `lib/coatingMapper.ts`). **No defaults**. An unset id shows
"not set up yet":

| List | env | Holds |
|---|---|---|
| Coating Specs | `VITE_SP_COATING_SPECS_LIST_ID` | Title = spec name; `MinMm`, `MaxMm` (always mm), `SpecUnit` (mm/in, as entered), `CoatedSides` (1/2), Notes, Active |
| Coating Checks | `VITE_SP_COATING_CHECKS_LIST_ID` | one row per check; `MeasuredAt` indexed; six readings; the spec's figures copied on |
| Operations Alert Recipients | `VITE_SP_OPERATIONS_ALERT_RECIPIENTS_LIST_ID` | Title = name, Email, Alert (`Coating out of spec`) |

Tim's decisions, 2026-11-04:
- **Three readings off an uncoated board, three off a coated one.** Each
  side is averaged and the averages are subtracted. All six are required: an
  average of two is not this check.
- **A check is JUDGED IN THE SPEC'S UNIT.** A spec is entered in mm or
  inches (Tim, 2026-11-04), and a check measured in either unit is compared
  against it. The thickness is worked out in mm (`coatingThicknessMm`, 6
  decimals), then `thicknessStatus` converts it to the limits' unit and
  rounds it to `JUDGE_PLACES` (0.0001 mm / 0.00001 in) before comparing. That
  is why an inch limit is not judged in mm: 0.0013 in is 0.03302 mm, which a
  4-decimal mm comparison reads as 0.0330 and calls low. Mils are reference
  only. The history: the first build judged in mils, then in mm, then (the
  same day) in the spec's unit. Don't flip it back.
- **A spec's limits are STORED in mm** (`MinMm` / `MaxMm`, full precision
  via `toMm`) with `SpecUnit` beside them, so `mmTo` gives back exactly what
  was typed. A missing `SpecUnit` reads as mm. **Inch limits are X.XXX**
  (Tim, 2026-11-04): typed to at most three decimals (the form refuses more)
  and always shown to three (`formatInLimit`). A measured thickness in inches
  keeps `formatIn`'s finer figure. Every screen shows a spec in mm
  AND inches, with mils for reference; the form and email lead with the
  spec's unit (`thicknessText`, `coatingSpecRefText`). Each check copies
  `SpecUnit` with the limits, and stores `ThicknessMm`, `ThicknessIn` and
  `ThicknessMils`.
- **Coated sides is per spec**, 1 or 2. A micrometer across a board picks up
  both coats, so a both-sides spec halves the difference. Each check copies
  the setting it was divided by.
- **Readings are in mm (the DEFAULT) or inches**, chosen per check
  (`COATING_UNITS` lists mm first). The last unit a browser saved with is
  remembered in localStorage (`arc-coating-unit`, try/catch); a missing or
  unknown stored `Unit` reads as mm.
- **Specs are a list**, and a new check picks the only active spec for you.
- **Each entry has machine, operator and date + time.** Machine and Operator
  are free text with suggestions from earlier checks. Operator is filled in
  with the signed-in user, since the floor may share a login. Date is a
  `DateField`, time a native time box, and both default to now.
- **The permissions are the crimp log's.** Anyone signed in records and
  corrects a check. ARC admins delete checks, manage specs and pick who's
  notified. Each admin write asks `useRequireArcAdmin` inside its mutationFn.

Five things that are load-bearing:
- **A reading that looks like the other unit is refused** (`looksLikeOtherUnit`):
  under 0.2 in mm mode is inches, and 0.5 or more in inch mode is mm. A board
  is 0.8–3.2 mm.
- **The limits are IN spec**, with a 1e-9 slack in the spec's unit.
- **A check copies its spec's figures** (name, min, max, coated sides) as
  well as `SpecRef` (a SINGLE lookup, bare integer), so an edited spec never
  re-judges an old check. A spec is deleted only while NO check uses it,
  asked fresh in `useDeleteCoatingSpec`; otherwise it is retired.
- **The averages, both thicknesses, OutOfSpec and Title are derived on every
  write** (`deriveCoatingFigures`, used by the mock AND the Graph branch).
- **The email goes when a check BECOMES out of spec** (the crimp rule), to the
  `Coating out of spec` people on Operations Alert Recipients, read fresh. The
  actor is dropped only if somebody else is left, and the outcome is toasted.

**Machine and Operator keep a SHORT list** (Tim, 2026-11-04,
`shortListSuggestions`). Before any check uses a value, opening the box shows
the whole source: the Altronic Equipment List (`useOperationsEquipment`) for
Machine, the staff directory for Operator. Once checks exist, opening shows
ONLY what they used, most-used first, and typing ALSO searches the whole
source (`SuggestInput`'s `searchOptions`). So a new machine can be picked,
and once it's saved on a check it joins the short list. Don't merge the
register into the open list; "it should just be a small list". Both stay
free text.
`SuggestInput` now filters ONLY after the person types since opening — before
that it shows every option. It used to filter on whatever the box started
with, so a prefilled name (or an edit) showed an empty list and the box looked
dead. That is a change to the shared component; the crimp, CAD log and QC
forms get it too.

**The form opens on the Spec picker** (a button), never the Machine box: a
`SuggestInput` opens its suggestions on focus, so autofocusing it opened a
dropdown over the form on every new check and edit (Tim, 2026-11-04). The
Specs screen is cards on a phone, rendered INSTEAD of the table (`useIsPhone`,
the Parts List way) so each admin button exists once.

**Operations Alert Recipients is its own list**, a copy of Harness Alert
Recipients' shape and screen. Sharing the Harness one would be a cross-department
import. A new Operations email gets an `Alert` choice here, and the
`OPERATIONS_ALERTS` const and the script's choice list change together.

**Run `create-coating-lists.ps1` before the deploy that ships this**, then
set the three repo variables. Tim created the lists and set the variables on
2026-11-04, BEFORE `SpecUnit` / `ThicknessIn` were added, so the script must
be RE-RUN before this deploys. It adds only what's missing, and ARC selects
those columns, so a missing one fails the whole read. Not built: a reminder when a shift's check
is missed, which needs Power Automate, since ARC has no scheduler.

### Manufacturing Change Notices (Operations, PMO site)

BusinessIT#38 / Feature Request #24 (David Bulkley). MCNs record changes to how
product is made, replacing the MFGFRM-021 Word form and the old log list on a
site that no longer exists (MWI-762). Design and roadmap: the two Word
documents attached to BusinessIT#38 — Dave's decisions (2026-10-21) are the
spec. Pieces: `api/mcns.ts`, `api/mcnRoles.ts`, `hooks/useMcns.ts`,
`hooks/useMcnRoles.ts`, `lib/mcn*.ts`, `types/mcn.ts`, the `Mcn*` components,
`McnsView` / `McnDetailView` / `McnSettingsView` (`/operations/mcns`,
`/operations/mcns/:id`, `/operations/mcns/settings`).

Three lists on `SITES.pmo`, created by `scripts/create-mcn-lists.ps1`
(idempotent, `-WhatIf`; **its internal names are the contract** with
`lib/mcnFields.ts`). **No defaults in `config.ts`** — `MCNS_CONFIGURED` needs all
three, and an unset id shows "not set up yet":

| List | env | Holds |
|---|---|---|
| Manufacturing Change Notices | `VITE_SP_MCNS_LIST_ID` | Title = MCNyy### (unique); every box on the form; attachments ON |
| MCN Roles | `VITE_SP_MCN_ROLES_LIST_ID` | Title = email, `PersonName`, `Roles` (member / approver / admin), `Note` |
| MCN Distribution Groups | `VITE_SP_MCN_DISTRIBUTION_GROUPS_LIST_ID` | Title = the form's Distribution role, `Members` ("Name <email>" per line), `SortOrder`; seeded with the eight roles |

Who may do what — `lib/mcnRoles.ts`, asked by every control AND inside every
`mutationFn` (`useResolveMcnAccess` awaits the lists):

| | anyone | member | approver | admin |
|---|---|---|---|---|
| Read, search, comment, watch | yes | yes | yes | yes |
| Raise, edit drafts, submit, implementation | — | yes | — | — |
| Approve / reject / reopen | — | — | yes | — |
| MCN Settings (team + groups) | — | — | — | yes |

- **The tags are independent** — an approver can't raise, a member can't
  approve; Dave holds whichever he needs. **An ARC admin gets only `canManage`.**
  Unset list = nobody can raise.
- **The pilot is `MCN_LIVE`** (`VITE_MCN_LIVE`, the Sales Pricing switch). Off:
  only tag holders and ARC admins open the section (`canOpen`); everyone else
  sees "MCNs — Coming soon" on the card and the menu. Going live is the repo
  variable and a redeploy.
- **Names go in through MCN Settings, never `src/`** — the repo is public, and
  the mock data is invented. The real team list is in the roadmap document.

The workflow — `lib/mcnWorkflow.ts`, pure:
Draft → Submitted → Approved → Implemented, or Submitted → Rejected; Approved
and Rejected reopen to Draft.

- **Every step reads the row FRESH and writes ONE PATCH** (`transitionMcn`):
  status, its stamps and a line appended to the discussion. A step from a status
  the row has left is refused (`McnMovedOnError`) and refetches — two approvers a
  minute apart can't both approve.
- **The content locks at Submit**, and after approval only the Implementation
  card is editable (`mcnEditGate`). Reopen clears the approval and the sent list;
  the discussion line records who had approved it. Reject and reopen need a reason.
- **Submit needs** process, priority, an assigned engineer and a description
  (`submitProblems`) — MWI-762: the engineer prepares and submits it.
- **Approve and send** prefills the ticked groups' people
  (`distributionRecipients`), says which ticked role has nobody, and lets the
  approver remove or add anyone. The final list is stored as `DistributedTo`
  (plain text, one "Name <email>" per line) — **not a person column**, which would
  silently drop anybody PMO can't resolve; and lines, not commas, because names
  here are often "Last, First". Implemented emails the same people.
- Emails (`lib/mcnAlerts.ts`): submitted → approvers, read from MCN Roles at send
  time, actor dropped only if somebody is left; approved → the final list;
  rejected → originator + engineer; implemented → the final list; those three
  drop the actor strictly. Comments follow the house rules.

Columns and shapes:

- **Originated By, Assigned Engineer, Approved By are single-person**: both halves
  selected, names from the PMO User Information List, written as **bare
  integers**, and a person PMO can't resolve **refuses** the write. The engineer
  is folded into Watchers in the same PATCH.
- **`Distribution` is the one multi-choice column** (`checkBoxes`) — annotated
  with `Collection(Edm.String)` at the write site.
- **Scope lines are JSON** in `ScopeLines` (department id + title, process,
  equipment). Department is picked from **Maintenance Departments** (Dave
  confirmed); process and equipment stay free text until the CMMS is in use. An
  unreadable value is `scopeCorrupt` — shown as an error, never written over.
- **The Requires… / Incorporate into lines are ten Yes/No choice columns**, nine
  with a reference text column (`MCN_ITEM_FIELDS`). Blank is unanswered, never No;
  clearing writes `null`.
- **`OperationsTaskRef` is a single lookup** into the Operations Task List (same
  site) — any team member can set it in any status; it isn't approved content.
- **Numbering is MCNyy###, highest that year + 1**, from a fresh read; Title is
  unique, a unique-value refusal renumbers once, and `settleMcnNumber` (the EIR
  pattern) covers a list without the constraint. A create whose number can't be
  confirmed is a create with a warning (`McnNumberUnconfirmedError`, `writeLanded`).
- **The New MCN form takes attachments** (`PendingAttachmentsCard`, the New
  EIR arrangement): held in memory, uploaded one at a time once the MCN exists;
  a failed file is a warning naming it, never a failed create.
- **No delete** — a withdrawn change is Rejected. `LegacySource` / `LegacyNote`
  are for the import of the eight old MCNs (roadmap step 8, not built yet; MCN20001
  is Level 3, per its signed form).

Still to do (the roadmap): run the script and verify each column by write and
read-back, plus the behavioural Communication check (FAIT 89); import the eight
MCNs; Dave names the approver delegate and the group members; pilot; go live.
Phase 2: the MFGFRM-021 print layout and MFGFRM-001 Information Requests.

### Plant Map (Operations, PMO site)

Started 2026-11-06 (Tim). The plant's layouts, drawn to scale over each
building's walls drawing, with the equipment placed on them; later an overlay
of live status (a kiosk entry). The design and the phases are in Tim's folder
OUTSIDE the repo: `C:\Working_Dir\ProcessImprovement\Arc\plant manager\`
(`plant-layout-options.md`, and `test-svgs/` — the invented plans the demo
data came from, with the Python that generated them). Tim's decisions: under
**Operations**, its own **Plant Map Roles** list, **inches**, the **PMO site**.

**Phases 1 and 2 are built (v0.223.0)**: the lists, the data layer, the
plan, the placement check, New layout, Roles, and the layout EDITOR (Tim tried
the read-only first cut in demo mode and asked for drag and drop the same day;
he also called it "a bit clunky", which is why the plan became a pan/zoom
canvas and the editor works on the plan rather than through forms).
**`docs/PLANT-MAP-ROADMAP.md` is the roadmap** — what's built, the open
decisions and the next steps; update it in the same commit as a Plant Map
change that moves any of them.
**Phase 3 is built**: Publish (Tim, 2026-11-06) and the files it leaves for
Power BI (2026-11-13) — see "Files for Power BI" below. Then Phase 4
overlays, Phase 5 live status (CMMS AssetStatus
first, then Fabric), Phase 6 Power BI. **The Plant Overlays list doesn't exist
yet**; the script adds it in its phase. **There is no Plant Tags LIST** — Tim
chose a CSV in the library instead (below). Still open from
the design doc: where live machine state comes from, Ray's sign-off on a
"builder" beside the code-defined Reports decision, and whether every placed
machine must be a CMMS asset.

Three lists and a document library on `SITES.pmo`, created by
`scripts/create-plant-map-lists.ps1` (idempotent, `-WhatIf`, write/read-back
check; its internal names are the contract). **No defaults**, the MCN
arrangement. `PLANT_MAP_CONFIGURED` needs all four:

| List | env | Holds |
|---|---|---|
| Plant Map Roles | `VITE_SP_PLANT_MAP_ROLES_LIST_ID` | Title = email, `PersonName`, `Roles` (editor / admin CSV), `Note` |
| Layout Components | `VITE_SP_LAYOUT_COMPONENTS_LIST_ID` | the symbol library: `SvgMarkup`, `FootprintW/D` (in), `Collides`, `Clearance`, `IsActive`… seeded from `src/data/plantComponentSeed.json` only while EMPTY |
| Plant Layouts | `VITE_SP_PLANT_LAYOUTS_LIST_ID` | one row per VERSION: `Building`, `LayoutKey`, `Status`, `Version`, `WallsFile` (drive item id), `LayoutJson` (items AND drawn areas), `SupersedesId` |
| Plant Layout Files | `VITE_SP_PLANT_LAYOUT_FILES_LIST_ID` | the LIBRARY's list id; walls drawings in `walls/`, Power BI files in `published/`; its drive is looked up from it once per session |

**Only the people on Plant Map Roles see it** (Tim, 2026-11-06) — no
Dashboard card, no menu row, and NOT "Coming soon" for anyone else; a link
reaching somebody else says who to ask. There is no live switch (the
`VITE_PLANT_MAP_LIVE` pilot switch was removed): opening it to everyone would
be a change to `plantMapRightsFrom`. Rights (`lib/plantMapRoles.ts`, asked by
every control and inside every mutationFn): any tag opens it (`canOpen`);
`viewer` only looks; `editor` starts layouts and edits drafts; `admin`
(implies editor) also publishes, manages the symbol library and the roles
list. **An ARC admin gets ONLY the roles list** — not even `canOpen` — reached
from the Admin page; `PlantMapAccessGate roleManagers` lets them into Roles
alone, and the section nav then shows only Roles. Unset list = nobody.

Eight things that are load-bearing:

- **Inches, origin top-left, north up.** An item's x / y is its CENTRE, `rot`
  degrees clockwise, and it stores its REAL size (w × d), never a scale.
- **A walls drawing's viewBox IS the building** (`0 0 W H`, inches,
  `data-units="in"` or absent). Walls, columns and keep-outs are axis-aligned
  `<rect>`s in `<g id="walls">`, `columns`, `keepout` (keep-outs name
  themselves in `data-kind`); that is what the check reads. A transformed
  rect is skipped, not guessed. A drawing without the groups still shows.
- **Every SVG read from SharePoint goes through `sanitiseSvg`**, and is drawn
  ONLY as an `<image href="data:image/svg+xml…">`. It is never injected, so
  there's no `dangerouslySetInnerHTML` (invariant #5), and a drawing runs no
  script even if one slipped through. `<metadata>` is cut out first, contents
  and all (the test plans carried C2PA blobs). `SANITIZE_DOM` is off because
  the result is never in the page, and it would strip ids like "body".
- **The placement check** (`findLayoutProblems`): a COLLIDING item may not
  overlap a wall, column, keep-out or another colliding item; touching is not
  overlapping. Floor zones don't collide. **Outside the building is allowed**
  (Tim, 2026-11-11): exits and extinguishers on the safety layer sit outside
  the walls, so the check takes no extent and has no "outside" problem — an
  item out there is still checked against walls and other items. Don't put
  the rule back, even for the base plan, without asking. `Clearance` is carried but NOT applied yet. Pinned against the two
  sample layouts the generator checked: the clean one has none, the other
  flags exactly i_bad1–3 plus VMC-1 and VMC-2 (the bad mill lands between them).
- **A symbol that isn't a rectangle is checked by its real shape** (Tim,
  2026-11-10). `CollisionPolygon` on Layout Components holds `[[x, y], …]` in
  the symbol's own inches (its viewBox frame); `itemPieces` stretches it to
  the item's w × d and turns it with the item, so something in the notch of an
  L isn't an overlap. A concave outline is cut into triangles by ear clipping
  (`convexPieces`, cached per outline) and every pair of pieces gets the
  separating-axis test; an outline it can't read or cut falls back to the
  RECTANGLE — the safe direction. A bounds test skips nearly every pair
  first: the Main Plant extract (948 items) checks in ~6 ms. Outlines reach
  the check through `shapeOfComponent` (`checkLayout`'s second argument), the
  same way on the layout page, in the editor and in Publish. On that extract
  outlines took the problems from 18 to 2. The CAD loader and the seed (the
  L-desk) set one, and so does the Add / Replace symbol form (2026-11-18):
  "Only an outline I draw" under Placement check, corners CLICKED on the
  preview (`PlantOutlineEditor`, snapped to the inch inside the footprint —
  `snapOutlinePoint`) or TYPED as x,y pairs. `outlineProblem` refuses fewer
  than three corners, crossing edges and a shape with no area. A new drawing
  or a new footprint clears the outline (it's in the symbol's inches); a
  replacement that keeps its drawing opens with the current outline, and a
  changed outline alone is a new version. A floor marking has none. The column was added
  after the list, so a read that 400s retries without it and remembers (the
  MRB Watchers arrangement), and a plain symbol's create leaves it out.
- **The whole layout is ONE JSON column**, so a save is one write (no
  transactions). `serializeLayoutDoc` refuses past 1,000,000 characters
  (`LAYOUT_JSON_MAX_CHARS`) rather than let SharePoint truncate it. That
  figure is MEASURED: `scripts/test-plant-layout-json-size.ps1` wrote up to
  1,000,000 to the live column and read each back identical (2026-11-10). It
  was 63,000, the UI's documented limit, which refused the Main Plant CAD
  extract (~162,000); `parseLayoutDoc` calls anything unreadable
  CORRUPT, and **ARC never writes over a corrupt layout**.
- **A Published row is never written** by a save. `savePlantLayoutDraft`
  re-reads the row and refuses anything but a Draft (`LayoutNotDraftError`).
  Changing a published layout is "copy to a new draft".
- **Publish** (`publishPlantLayout` + `usePublishPlantLayout`, the Publish
  button on a draft's page): a Plant Map admin (`publishLayoutGate`), and only
  with NO placement problems — `checkLayout` (lib/plantGeometry, the one
  recipe the page uses too) is asked AGAIN in the mutationFn on a fresh read of
  the layout, the walls drawing and the symbols, so a stale page can't publish
  what it once showed. The API re-reads the row (Draft, readable), PATCHes it
  `Published` FIRST, then each other `Published` row with the same `LayoutKey`
  to `Superseded`, collecting a refusal as a warning naming the version to fix
  by hand — the other order could leave nothing published. The button is
  `aria-disabled` with the reason as its title, and confirms first
  (`RichTextWarningDialog`). No email.
**Files for Power BI** (Tim, 2026-11-13) — `lib/plantPublishFiles.ts` (pure),
the published/ half of `api/plantLayoutFiles.ts`, `writeLayoutFiles` in
`hooks/usePlantLayouts.ts`, and the Files for Power BI card on the layout page.
Publish writes four files to `published/` in Plant Layout Files:
`<layoutKey>-v<n>.svg` and `-v<n>-tags.csv` (that version, as it was), and
`<layoutKey>.svg` / `-tags.csv` (the CURRENT copies, replaced by every publish
of that layout, so a report keeps one address). Seven rules:

- **A CSV, not a Plant Tags list** (Tim's pick). Main Plant has ~950 items, so
  a list meant ~1,000 row writes plus deleting the old version's rows on every
  publish — minutes from the browser, and no transactions. One file is written
  whole or not at all. Power BI reads it with the SharePoint Folder connector
  and joins `EquipmentId` to the Equipment List.
- **The element id of an item or area in the SVG IS its `TagId` in the CSV**
  (`tagIdFor`: the uid, made a valid XML id the same way every time).
- **Every symbol is INLINED** as a nested `<svg>` per item, never `<defs>` +
  `<use>`: `sanitiseSvg` strips `<use>`, and a Power BI visual colouring an
  element by id needs the shapes inside it. Main Plant comes to ~1.2 MB.
- **Ids inside the walls drawing and each symbol copy are PREFIXED**
  (`walls--`, `<tagId>--`) and their `url(#…)` references rewritten, so the
  walls' own `walls` / `columns` groups and two copies of a gradient can't
  clash with each other or a tag.
- **Layers are `<g id="layer-…">`** (base items in `layer-base`, groups as
  `layer-<key>--<group>`), and a layer that starts hidden in ARC is
  `display="none"` in the file.
- **Written AFTER the row is published, best-effort.** A failure is a warning
  toast naming **Save files for Power BI**, never an unpublished layout. That
  button (Published versions only, a Plant Map admin, gate in the mutationFn)
  is also how a layout published before this gets its files. A refused
  Equipment List leaves AssetTag / AssetName blank, with a warning.
- **`conflict: "replace"`** — `DriveConflictBehavior` gained it for these
  ARC-owned files ONLY. Never use it for a file somebody uploaded.

Downloads go through the item's pre-authenticated download link; the card's
Open link is the file's SharePoint page, which is also the address to give
Power BI. `create-plant-map-lists.ps1` creates `published/` beside `walls/`
(an upload by path would create it anyway). Pinned in
`lib/plantPublishFiles.test.ts` (the id prefixing verified by removing it),
`api/plantLayoutFiles.published.real.test.ts`, the publish cases in
`hooks/usePlantMap.gate.test.tsx` and `views/PlantMap.views.test.tsx`.

- **Delete** (`deletePlantLayout` + `useDeletePlantLayout`, Tim, 2026-11-09):
  a Plant Map admin (`deleteLayoutGate`, asked in the mutationFn), on a
  **Draft or Superseded** version only — the API refuses a Published one. The
  button is HIDDEN from everyone else. **A walls drawing is SHARED** — every
  version keeps it (copy to draft) and every layout in a building reuses it —
  so the ROW is deleted first, then the file ONLY if `layoutsSharingWalls`
  (lib/plantLayoutDoc) finds no other row using it, on a FRESH list read. A
  refused file delete, or a list that can't be read, KEEPS the file and is a
  warning naming `walls/`; the row is already gone, and a spare file breaks
  nothing (the other order could leave a layout on a missing drawing). Both
  DELETEs go to the PMO recycle bin; a 404 counts as done. The confirm says
  which layouts keep the drawing. A deleted Superseded row may leave a later
  version's `SupersedesId` pointing at nothing — it's only stored, never read.
- **New layout uploads the walls file FIRST** (the row needs its id), with
  `conflictBehavior: rename` (never overwrite), and stores the SANITISED
  drawing. If the row is then refused, the error names the file left behind.
  The drawing is checked in the form before anything is written.
- **The drawing's size wins over the stored extent** when showing a layout.

The editor (`views/PlantLayoutEditView.tsx`, `components/PlantCanvas.tsx`,
`lib/plantEditor.ts`):

- **ONE canvas for viewing and editing** (`PlantCanvas`). Its viewBox is a
  WINDOW onto the building (`x, y, px-per-inch`), sized to the box, so a
  screen point maps to inches with one number and the drawing stays sharp.
  **The wheel ZOOMS at the pointer, with no modifier** (Tim, 2026-11-06 — the
  opposite of the About page's ER diagram, where a plain scroll must scroll
  the page; here the canvas is a work surface). A NON-passive listener stops
  the page scrolling under it; line/page deltas are normalised, and a
  trackpad pinch (Ctrl + small deltas) gets a faster rate. Click and drag
  empty floor to pan; a middle-button drag pans from anywhere and never
  moves an item. It fits on the
  first real measurement and when the building changes, never on a later
  resize. Labels, handles and outlines are sized in SCREEN pixels; a label
  shows only when its item is wide enough on screen to hold it (or selected).
  A label runs along its item's LONG side and turns with it, never upside down
  (`labelAngle`, kept in [-90, 90) so vertical text reads bottom to top) —
  Tim, 2026-11-10, when a turned area label kept its text level.
- **A drag is a PREVIEW until release**, then ONE `update` — so one drag is one
  undo step. The preview is passed up (`onPreview`) so the placement check
  follows the drag live. Moves snap to the chosen grid (Alt = to the inch);
  **alignment guides** (Tim, 2026-11-06) come first: `lib/plantAlign.ts`
  compares the dragged box's left / centre / right and top / middle / bottom
  (rotated things by their bounds) with every other item's and area's, snaps
  each axis to the closest within `ALIGN_SNAP_PX` (8 screen px, turned into
  inches by the caller so it feels the same at any zoom), falls back to the
  grid on an axis with no match, and returns magenta dotted guides spanning
  everything on the line. Alt turns both off. Palette drops use the same rule
  in the edit view (`placeAt`), passing the ghost's guides in as
  `editing.ghostGuides` — and the drop lands where the ghost showed;
  the handle turns in 15° steps (Shift = 1°); corners resize about the centre
  within the symbol's `sizeLimits`. A locked item doesn't move and gets no
  handles; the reducer refuses to move it too.
- **The palette drags with pointer events, not HTML5 drag-and-drop**, so a
  ghost (red where it won't fit) follows the pointer and it works with touch.
  A press that doesn't move is a click: it drops one in the middle of the
  view. Released off the plan = cancelled. The drop happens OUTSIDE a state
  updater (a ref holds the drag) — an updater runs twice in development and
  would place two.
- **Keyboard** on `window`, ignored while typing in a box (the target may be
  the window itself, so check `instanceof Element` before `.closest`).
- **Nothing is written until Save draft**; `beforeunload` and Done ask first
  when there are unsaved changes. The editor refuses anything but a Draft. A
  published layout's **Edit** goes through `copyLayoutToDraft`: a new Draft
  row, version max + 1, same walls and items, `SupersedesId` = the source —
  or the draft that already exists for that `LayoutKey`, so there is only
  ever one.

**Aisles and no-go areas drawn ON the layout** (Tim, 2026-11-06: "edit the
aisles or no-go areas … shouldn't need to touch the wall no-go, just draw areas
and add labels"). `PlantLayoutDoc.areas` — `{ uid "a_…", kind aisle|no-go, x, y,
w, d, rot, label, locked }`, in the same LayoutJson as the items, so a save is
still one write. Added after the first layouts, so a missing `areas` reads as
none; an unknown kind reads as no-go (the safe direction). `areaObstacles`
turns them into keep-outs beside the walls drawing's own, which ARC never
edits; the problem sentence names the area ("sits in an aisle (Main
walkway)"). In the editor the Aisle / No-go tools (A / N, V or Esc back) make
a drag on the plan DRAW one — items and areas let the pointer through while a
tool is picked — and the tool drops back to Select after each, ready to label
it. A drag under a foot either way is a stray click and draws nothing. Areas
move, turn and resize with the same handles as items (at least a foot,
`clampAreaSize`); no-go areas are hatched, so they don't rely on colour. In
the viewer areas are part of the floor: a drag on one pans.

**Buildings are a FIELD, not a list** (`Building` on Plant Layouts, indexed).
The Layouts list has a tab per distinct building plus All (`?building=`);
New layout offers the existing buildings in a SuggestInput and a new name
starts a new building — its tab appears once its first layout exists. A row
saved without the column reads its Title. New layout now opens the EDITOR.

**An existing building REUSES its walls drawing** (Tim, 2026-11-06).
`NewPlantLayoutInput.walls` is `{ kind: "upload", svg, fileName }` or
`{ kind: "existing", fileId }`; the second uploads nothing, so the library
doesn't fill with copies of one building. `buildingSource` (lib/plantLayoutDoc)
picks the drawing: the building's PUBLISHED layout, else its newest; its
extent and a COPY of its areas come too (a corrupt layout lends no areas), and
the form's "Start with its N aisles and no-go areas" box (on by default) says
whether they're used. A file picked always wins over the building's, and
"Upload a different drawing" asks for one — leaving it unpicked is refused,
never a quiet fallback.

**An uploaded drawing is REVIEWED before it's saved** (Tim, 2026-11-06 — a
review, deliberately NOT a CAD cleanup: that's done once per building outside
ARC, to the rules in lib/plantSvg.ts). `PlantDrawingReview` (rules in
`lib/plantDrawingReview.ts`) shows the drawing with what ARC found
(`PlantCanvas`'s `found` overlay: walls/columns amber, keep-outs dashed),
warnings (a size under 20 ft or over 2,000 ft either way — wrong units; no
walls group; `drawing.skipped`, the shapes in the obstacle groups that aren't
plain un-transformed rects, counted by `scanObstacles`), a REQUIRED "The
building is W × H" tick, and every keep-out with tick / label / Aisle or No-go.
Ticked ones are cut from the SAVED file (`removeKeepouts`, matched by
`obstacleId` — an unnamed rect by its place in the group) and start as the
layout's areas (`keepoutsToAreas`, centre-based, uids `a_d001…`); door swings
start unticked. Text labels in the drawing beside a removed keep-out stay —
ARC can't tell which label belongs to which shape.
The dialog grows taller than the window with the review open, so it is
centred by the form's `my-auto`, NOT the backdrop's `items-center` — that
pushed its top above the scroll area, out of reach (Tim, 2026-11-06). The
same `sm:items-center` pattern is in ~23 other dialogs; fix one the same way
if it ever grows that tall. The preview passes `wheelZoom={false}` so the
wheel scrolls the dialog rather than zooming the plan under the pointer.

The demo has four layouts: Main Plant v1 Published (clean) and v2 Draft (five
problems, plus a "Forklift charging" no-go area), Panel Plant (empty draft)
and Engineering & Sales (a clean office draft with a "Main walkway" aisle —
`views/PlantMap.views.test.tsx` pins that it has no problems, so a demo edit
that breaks it fails a test).

**The demo drawings carry only DOOR SWINGS as keep-outs** (Tim, 2026-11-06:
"remove the aisles and no-go areas … add them back as editable"). Their
aisles, exit routes, docks, the overhead-door clearance and the electrical
clearances were moved onto the layouts as areas (`MAIN_PLANT_AREAS`,
`PANEL_PLANT_AREAS`, `SAMPLE_ENG_SALES_AREAS`, via `rectArea`) at exactly the
same place and size, with the drawings' small labels as the area labels; the
paired panel-face + clearance rects became one area each. So the placement
check finds the same problems, and `plantGeometry.test.ts` adds
`areaObstacles(MAIN_PLANT_AREAS)` to the drawing's obstacles. Door swings
stay in the drawing because they belong to the doors drawn there.

**Adding a symbol** (Tim, 2026-11-06: "take a drawing in another format, fill
out an info form, and ARC converts to SVG and adds the metadata"). Plant Map →
Symbols (`PlantSymbolsView`, everyone who can open the Plant Map) → Add symbol
(`manageSymbolsGate` = a Plant Map admin, the publish right; asked by the
button and inside `useCreateLayoutComponent`'s mutationFn). Every source
becomes ART in `lib/plantSymbolImport.ts`, and `buildSymbolSvg` makes the
library's shape from it: `viewBox="0 0 W D"` inches, `data-component` = key,
`data-units="in"`, `<title>`, a faint footprint, the drawing in a nested
`<svg>` (`preserveAspectRatio` meet or none — "keep proportions" / "stretch"),
and the front-edge notch. Sources:

- **SVG** — sanitised and taken as drawn; real size known only from
  `data-units="in"` or width/height with units, else asked for.
- **DXF** — parsed here, no library: LINE, LWPOLYLINE (bulges as arcs),
  POLYLINE/VERTEX, CIRCLE, ARC, ELLIPSE, SPLINE (through fit or control
  points), INSERT (blocks moved, scaled, turned, 8 deep), everything as
  straight segments, flipped (CAD's y runs up). Units from `$INSUNITS`
  (in / ft / mm / cm / m); missing = inches, said in a note. Text, dimensions
  and hatching are left out; anything else unknown is named. ASCII only — a
  DWG or binary DXF is refused with what to do.
- **Pictures** — drawn to a canvas at most `TRACE_MAX_PIXELS` (160) on the long
  side, `inkFromRgba` by a threshold slider (a mostly-dark border inverts it),
  `traceInk` as row runs stacked into rectangles. Never embedded as a picture:
  `sanitiseSvg` refuses `<image>`. jsdom has no canvas, so the view test only
  checks the refusal; the tracing is unit-tested.

The key is `symbolKeyFor` (slug + `WxD`, not doubled, `-2…` on a clash) and
`createLayoutComponent` re-checks it against a FRESH read; `SvgMarkup` over
`MAX_SYMBOL_MARKUP_CHARS` (60,000) is refused. The name follows the picked file
until it's typed over (`autoTitle`). Not built yet: a drawing tool to edit
one in place (Tim parked it, 2026-11-11 — replace the file instead).

**Retiring a symbol** (Tim, 2026-11-18) — Retire / Restore on a Symbols card
(a Plant Map admin; `useSetLayoutComponentActive`, gate in the mutationFn).
`setLayoutComponentActive` PATCHes `IsActive` on the symbol's LATEST
version only — the palette and the Symbols page go by the latest, so that
retires the whole symbol — after a FRESH read that refuses a version replaced
meanwhile. Layouts that use it keep it (they point at row ids); the
confirmation names them (`layoutsUsingSymbol`, any version, Superseded
included), and the editor's inspector says when a picked item's symbol is
retired. Replacing a retired symbol makes an active new version, which brings
it back too. Nothing is ever deleted.

**Replacing a symbol makes a NEW VERSION** (Tim, 2026-11-11) —
`lib/plantSymbolVersions.ts` (pure), `replaceLayoutComponent`,
`useReplaceLayoutComponent`, and Replace on a Symbols card (the Add symbol form
with `replacing`). Seven rules:

- **A version is a NEW ROW** with the same `ComponentKey` and `Version` + 1. The
  row being replaced is never written. A placed item points at a ROW id, so
  every layout keeps the version it was drawn with — a published layout never
  changes under anyone. `ComponentKey` is NOT unique in SharePoint, which is
  what allows this; don't make it unique.
- **A symbol is its key, case-insensitively; its latest is the highest
  Version** (a tie goes to the higher id). The Symbols page and the palette
  show only the latest (`latestSymbols`). The CAD loader picks the latest the
  same way.
- **Replace re-reads the library** and refuses if the symbol was replaced
  meanwhile, so two admins can't both make v2. A symbol with no key is refused.
- **The footprint changes only with a new drawing** — the current one is
  drawn at its size. Without a new drawing, the details change and the stored
  SVG's `<title>` is renamed (`retitleSymbolSvg`). A new drawing DROPS the
  collision outline (it was traced round the old art) and says so; keeping the
  drawing keeps it. Nothing changed is refused.
- **Items move to the latest only in a draft**: the editor's Update symbols
  (all) or Use vN in the inspector (one) — one `swapSymbols` action, one undo
  step, saved with the draft. An item keeps where it stands, its turn, label,
  asset, lock and layer. One still at the OLD footprint takes the new one; one
  that was resized keeps its size, clamped to the new version's limits
  (`symbolSwap`). A locked item is updated too.
- **A retired latest version offers no update** (`newerVersionFor`).
- **Copies on an older version count** when numbering a new copy and choosing
  its layer (`symbolVersionIds` → `nextItemLabel` / `placementLayerFor`).

The layout page tells an EDITOR when items are on an older version (a draft:
open the editor; published: Edit makes a draft). Viewers aren't told.

**Check the editor in a real browser**, not only in jsdom:
`scripts/screenshot-page.mjs` gained `SHOT_HEIGHT`, `SHOT_DRAGS` (real mouse
drags over CDP — e.g. a palette symbol onto `svg[aria-label$="editing"]`) and
`SHOT_EVAL` (prints an expression, e.g. the item count). A drag with
`"hold": true` keeps the button down, to capture what shows mid-drag (guides). Don't target
`svg[role=img]`: the header's Altronic mark matches first.

**Loading a building from CAD** — `scripts/load-plant-cad-extract.ps1`
(Tim, 2026-11-10). The extract (walls SVG, `components-reduced.json`,
`current-layout-<building>.json`) is built OUTSIDE the repo, in Tim's
`plant manager\cad-extract` folder — it is real plant data. Order: create
the layout in ARC (New layout, upload the building's walls SVG, so the
drawing is sanitised and reviewed like any other), then run the script
(reports only until `-Apply`). Two buildings: `main-plant` (loaded live
2026-11-10, base plan only) and `eng-sales` (its files in the `eng-sales\`
subfolder: `walls-eng-sales.svg`, 2520 × 1631 in; `-Building eng-sales`;
the Draft is found by "engineering" in its Building or Title, `-BuildingName`
to change that). The Eng/Sales extract was checked 2026-11-10: 101 placements,
every symbol in the library, only `hallway` (Zone, collides) not yet on the
live list.

- **Symbols are ADD-ONLY, matched on ComponentKey**, and only those the
  building uses. An existing symbol is never changed; its id is used.
- **Categories are written as the extract has them.** `Safety`, `Utility` and
  `Zone` were added to `LAYOUT_COMPONENT_CATEGORIES` for it (the live list
  was still empty, so nothing needed mapping), and `create-plant-map-lists.ps1`
  now ADDS missing choices to an existing column (never removes one). A
  category the column doesn't allow STOPS the loader before any write. Re-run
  the list script with **`-NoSeed`** first, or an empty library gets the 12
  demo starter symbols mixed in with the CAD ones.
- **Placements on a `layer` keep their `layer` and `group`**, and the
  extract's `layers` map (`{ safety: { title, default: "hidden", groups } }`)
  becomes the layout's `layers` list (see "Layers" below). The first Main
  Plant load predates layers and left its 77 safety items out;
  **`-AddLayers`** adds just the layered placements to a Draft that already
  has the rest — every existing item and area kept, a uid already there
  skipped (a re-run adds nothing), each existing item compared field by field
  before the write. It needs PowerShell 7.5+ (`ConvertFrom-Json -DateKind
  String`): older versions turn a date-like label into a DateTime on the way
  through. A Published layout is refused: press Edit in ARC first for a Draft.
- Otherwise it fills only an EMPTY Draft of the extract's exact size, keeps
  any areas on it, re-reads the row just before the write and compares the
  read-back character for character.
- `CollisionPolygon` is loaded and used (above), and so are `IsLabel` /
  `TextBox` (below). New label symbols get both columns; **`-FillLabels`**
  sets them on label symbols loaded before ARC read them (the live
  `area-label` row) — only those two columns, only where IsLabel isn't Yes,
  each read back — and touches no layout. Reports only until `-Apply`.

**Label symbols** (Tim, 2026-11-18) — `lib/plantLabels.ts` (pure). A symbol
with **`IsLabel`** (Yes/No) has each item's OWN label written inside it,
fitted to its **`TextBox`** (JSON `{x, y, w, h}` in the symbol's inches; blank
= the footprint inset 8%). Rules:

- **`labelTextLayout` is the one rule**, used by the canvas AND the Power BI
  SVG, so they place it the same. The box stretches with a resized item; the
  font is the largest that fits its height (×0.75) and width; text on an item
  turned 90°–269° is flipped to read the right way up.
- **It is part of the drawing**: plan inches, scaled with the zoom, shown
  with the Labels toggle on or off. A label item gets no floating name too.
- **The two columns came after CollisionPolygon**, so the read steps down in
  TIERS on a 400 — all three optional columns, then CollisionPolygon alone,
  then none — and remembers. A list with outlines but no label columns keeps
  its outlines. A create writes the columns only for a label symbol.
- **`create-plant-map-lists.ps1 -NoSeed` adds them**, and must run before a
  `-FillLabels` load. The Add / Replace symbol form has an "A label" box; a
  replacement that keeps its drawing keeps its TextBox, a new drawing drops it.
- The demo has an invented `area-label` symbol (id 16) and three room labels
  on the Engineering & Sales draft.

**Layers** (Tim, 2026-11-10) — `lib/plantLayers.ts` (pure),
`hooks/usePlantLayerVisibility.ts`, `components/PlantLayersPanel.tsx`. An
item may carry `layer` ("safety") and `group` ("extinguishers"); the doc may
declare `layers: [{ key, title, hiddenByDefault, groups: [{ key, title }] }]`.
No item layer = the BASE PLAN, always shown. Six rules:

- **Showing and hiding is per viewer and never saved**; the doc saves only
  whether a layer starts hidden. Hidden state is a set of keys: `safety`, or
  `safety/extinguishers` for one group. Showing a group shows its layer.
- **Hiding is display only.** The placement check reads EVERY item, shown or
  not. The canvas is handed only the shown items, so hidden ones aren't
  drawn, picked, nudged or lined up with — PlantCanvas knows nothing of layers.
- **A layer an item names but the doc doesn't declare is still a layer**
  (shown, titled from its key), so nothing becomes unreachable.
- **Picking an item from a list reveals its layer** (`pick` in both views);
  hiding the selected item's layer lets go of it.
- **Read tolerantly, written lean.** `parseLayoutDoc` reads ARC's list or the
  extract's map, and never calls a layout corrupt over its layers (a display
  aid). An item's blank layer/group is omitted on write and removed in the
  editor (`tidyLayer`), so "base plan and back" isn't an unsaved change.
- **A new copy of a symbol joins the layer its other copies are ALL on**
  (`placementLayerFor`), never a guess between two. The inspector's Layer /
  Group pickers offer only existing layers. A locked item can still change
  layer.

**Making layers in the editor** (Tim, 2026-11-18) — the editor's Layers
panel (`PlantLayersPanel` with `edit`) adds, renames and removes layers
and groups and sets "starts hidden". The layers are part of `EditorDoc`
(`layers`), so every change is ONE undo step and is saved with the draft.
Rules:

- **A key is made once from the first title** (`uniqueLayerKey`: slug,
  `-2` on a clash) and never changes; a rename changes the title only,
  because items store the key.
- **`editorDocFrom` declares, on opening, a layer an item names but the
  layout doesn't**, so it can be renamed like any other. `saved` is built
  the same way, so opening is never an unsaved change.
- **A layer or group is removed only once NO item is on it** — the reducer
  refuses, and the bin is `aria-disabled` with the count. Moving items
  off is the inspector's Layer picker; there is deliberately no "remove and
  move everything to the base plan".
- **Two layers (or two groups in a layer) can't share a title**, ignoring
  case (`layerTitleProblem`).

**The demo data is invented** (`src/data/plantMock/`, safe for the public
repo); the real plant's CAD drawing goes in the library, never in `src/`.
`Architectural Floor Plan.svg` in Tim's folder is Openclipart public-domain
clip art (2,440 traced paths, no units), not usable as a walls drawing.
Pinned in `lib/plantGeometry.test.ts`, `lib/plantSvg.test.ts`,
`lib/plantLayoutDoc.test.ts`, `lib/plantEditor.test.ts`, `lib/plantAlign.test.ts`, `lib/plantDrawingReview.test.ts`, `lib/plantSymbolImport.test.ts`, `views/PlantSymbolsView.test.tsx`,
`api/plantLayouts.real.test.ts`, `hooks/usePlantMap.gate.test.tsx`,
`components/PlantCanvas.test.tsx`, `views/PlantMap.views.test.tsx` and
`views/PlantLayoutEditView.test.tsx`; the
not-a-draft guard, the edit gate and the problem outlines were each verified by
removing them.

### Build Request Items — Assembly / Operations / Testing are MULTI-choice

Two lists on `SITES.engineering`: **Build Request Tracker** (headers,
`7e0f94cc-…`) and **Build Request Items** (the parts, `5572f186-…`). Schema
captured live 2026-09-24 in `scripts/build-request-items-schema.json`.

**THE TRAP: Graph reports these three columns as `type: "choice"` — SINGULAR —
and they are genuinely MULTI-select.** Graph says `choice` for both kinds, so
the type name cannot tell them apart. Two signals can:

- **`choice.displayAs` is `"checkBoxes"`** on all three (confirmed live
  2026-09-24 — it is NOT in the `discover-list.ps1` snapshot, so read it from
  `/columns` directly). A single-value column renders as a dropdown or radio
  buttons instead, so this field is the type signal `type` fails to give.
- **The live rows carry ARRAYS** — `["AOI", "In Circuit", "Safe Power-Up"]`.
  This is the check that needs no extra call, since the snapshot's
  `sampleRows` already show it.

So they are written as a string array **carrying Graph's
`Collection(Edm.String)` annotation** (`multiChoiceField`'s shape), and
cleared with an annotated `[]`, never `null`. A BARE array is refused with a
bare `400 invalidRequest` naming no field — reported 2026-09-24 by Femi
Olugbon on build request 70, where none of the three could be ticked at all
while Part Status and Disposition (single-value `dropDownMenu` columns) saved
fine. Callers still pass plain arrays; `annotateMultiChoice` in
`api/buildRequestItems.ts` adds the annotation at the write site.

**Do NOT "fix" this into a bare string on the strength of that type name.**
The task list's `Labels` column is the opposite case documented in this same
file — reported as `choice` and genuinely single-value, where writing an array
400s — so the two look identical from `/columns` and want opposite shapes.
`displayAs` and a real row are the only way to tell; check both before
changing either.

`BUILD_REQUEST_ASSEMBLY_OPTIONS` / `_OPERATIONS_` / `_TESTING_` in
`types/task.ts` mirror the live choice lists exactly (5 / 7 / 10 values,
verified 2026-09-24). **A value ARC offers that the column does not declare
makes SharePoint refuse the WHOLE PATCH**, so one wrong option in a picker
stops every save from that card — `allowTextEntry` is false on all three.
`buildRequestItems.multiChoice.test.ts` checks the constants against the
SNAPSHOT rather than a hardcoded copy, so re-running `discover-list.ps1` is
what updates them.

**A refused write now says WHY** (Ray, 2026-09-24: a user ticking these three
pickers "got an error that the selections were not saved").
`useUpdateBuildRequestItemFields`'s `onError` threw the error away entirely
and toasted a bare "Couldn't save the part — changes reverted", so a refused
write was indistinguishable from a bug in ARC. It goes through
`describeListWriteFailure` now — naming the SharePoint permission boundary
(the real one; ARC has no role gate on this list at all) or the
somebody-else-deleted-it case.

`describeListWriteFailure` gained a **`permission`** field for this. It
hardcoded "deleting" in the access-denied sentence, which was right for its
only previous caller (a refused delete) and would have sent somebody to check
the wrong setting for a refused EDIT. It still defaults to "deleting", so the
existing callers' wording is unchanged.

**Every column ARC selects on this list was verified to exist** — including
the `…LookupId` siblings (`BuildRequestNoLookupId`,
`ProjectReferenceLookupId`, `Task_x0020_RefLookupId`), which are selectable
even though `/columns` lists only their base names, and all 17 checklist
boolean columns. Selecting a column a list hasn't got 400s the WHOLE read, and
`updateBuildRequestItemFields` re-reads through `listBuildRequestItems()`
after its PATCH — so a bad `$select` surfaces as "couldn't save" on a write
that actually landed.

#### Build Request production hand-off

Ray, 2026-09-29. One button on `BuildRequestDetailView` moves a request
through two production steps, each gated on its parts:

| Request status | Button | Enabled when | Sets BRStatus to |
|---|---|---|---|
| anything before the hand-off | **Ready for Production** | at least one part, and EVERY part is Ready for Production or Production Complete | `Ready for Production` |
| `Ready for Production` | **Build Request Production Complete** | EVERY part is Production Complete | `Production Complete` |
| `Production Complete` | **Mark Build Request Complete** | EVERY part is STILL Production Complete | `Complete` |
| `Complete` | none | — | — |

**There is NO Status dropdown on the request any more** (BusinessIT#31,
2026-10-10). These buttons and the part buttons replace it, so the third step
was added: without it nothing in ARC could set Complete — the status alert c
asks Sheila to set, and the one a linked task waits on (BusinessIT#2, below).
Three consequences worth knowing:

- **Step 3 is for an ARC admin or a COMPLETE REVIEWER** — the people in
  `VITE_BUILD_REQUEST_COMPLETE_REVIEWERS`, the SAME list alert c emails, so
  the email asking someone to "set it to Complete" and the button they need
  can't disagree. `lib/` can't import `api/config`, so callers pass them in
  as `access.completeReviewers` (`completeReviewerEmails(raw)`).
- **The write guard judges Complete too**, and only FROM Production Complete,
  the same single forward step as step 2.
- **Blocked / On Hold / Information Needed / In-process can't be set from
  ARC.** Older rows still show them (the header badge); changing one is a
  SharePoint edit. If those are wanted back, they need a deliberate control,
  not the dropdown.

**`lib/buildRequestProduction.ts` is the ONE place the rule lives**
(`productionButtonState`, `canPressProduction`, `productionTransitionRefusal`).
It is asked twice, like the CMMS gates:

- **The button** — greyed with a reason, including how many parts still need
  to reach the required status. `aria-disabled` + a visible reason, never
  `disabled`, for the same reason as the child-task gate and the EIR At Risk
  pills: a disabled control loses its tooltip and leaves the tab order.
- **The write** — `useUpdateBuildRequestFields`' `mutationFn` refuses a write
  moving BRStatus TO `Ready for Production`, `Production Complete` or `Complete` unless
  the rule allows it, reading the request and its parts from the
  `BUILD_REQUESTS_KEY` / `BUILD_REQUEST_ITEMS_KEY` caches, and throws before
  any request goes out. It stopped the old status picker bypassing the
  button, and still stops any future caller doing so. Every other status
  change is unaffected.

Three things about the rule:

- **A request with no parts is never ready.** "Every part is ready" is
  vacuously true of an empty list, and a request with nothing on it has
  nothing to hand to production.
- **A part already at Production Complete satisfies step 1** — it has
  certainly got as far as Ready for Production.
- **WHO may press it depends on the step** (Ray, 2026-09-29, clarified after
  v0.169.0 shipped with one rule for both):
  - **Ready for Production** — the request's **assigned engineer** or an ARC
    admin. `engineerAssigned` matched with `matchesAnyEmail` against
    `useCurrentUserEmails()`, never `account.username` alone (the Steve Pirko
    lesson).
  - **Production Complete** — an ARC admin or **Amanda Hoagland**, and NOT the
    engineer: the engineer hands the build over, production signs off that
    it's done. Amanda is hard-coded in
    `BUILD_REQUEST_PRODUCTION_COMPLETE_APPROVERS`, like the EIR Project
    Reference editors — one named person, changing who needs a deploy. Change
    `NOT_PERMITTED_COMPLETE`'s wording with it.
  - `canPressProduction(br, access, target?)` takes the TARGET status; with
    none it uses the step the current status offers (the button's view). The
    write guard passes the status being written, so the picker is judged by
    the same per-step rule.

  UI-level gating; SharePoint's list permissions are the real boundary.

**The new statuses had to be added to the constants, not only to
SharePoint.** `Ready for Production` / `Production Complete` (request) and
`Production Complete` (part) already existed as SharePoint choices, but
`buildRequestMapper.ts` CLAMPS a status read to `BUILD_REQUEST_STATUSES` /
`BUILD_REQUEST_PART_STATUSES` in `types/task.ts` — so a value missing from
those arrays reads as nothing, and the button could never see a part reach
the status it waits on. Both arrays now carry them.

**Request Status and Part Status are no longer clamped or hardcoded** (Ray,
2026-10-05: both pickers had drifted from SharePoint). They read the columns'
LIVE choices — `listBuildRequestStatusChoices` (BRStatus) and
`listBuildRequestPartStatusChoices` (Part_x0020_Status), both through
`readColumnChoices` in `api/columnChoices.ts` — and the mapper keeps whatever
string a row holds, so a status added in SharePoint appears with no deploy.
That covers the detail-page picker, the part card's picker, the Build
Requests list's status pills and the Dashboard card's bar.

- `BUILD_REQUEST_STATUSES` / `BUILD_REQUEST_PART_STATUSES` are now only the
  FALLBACK (mock mode, or the column can't be read).
- `withCurrentChoice` keeps a record's current value in its picker (and its
  pill) if SharePoint stops offering it, so a save can't silently change it.
- A status with no colour in `buildRequestAtoms` / `BUILD_REQUEST_BAR_COLOR`
  renders the neutral grey — add a colour there if a new one matters.
- The production hand-off still keys off the exact strings `Ready for
  Production` / `Production Complete`; renaming those in SharePoint breaks it.
- **"Pending Submission" replaced "Submitted"** (Ray, 2026-10-10) as the first
  status: a new request is being worked on until Ready for Production submits
  it. `normaliseBuildRequestStatus` reads a blank or a legacy "Submitted" as
  Pending Submission, and `buildRequestStatusOptions` drops "Submitted" from
  the live choices and puts Pending Submission first (list pills,
  Dashboard). Once every part is ready, the detail page prints a note beside
  the Ready for Production button saying to press it now.

#### A part's status moves through BUTTONS, not a dropdown

Ray, 2026-10-05. The part card's Part Status dropdown is gone; production
buttons sit above **Print part**, with a note under them.
`lib/buildRequestPartProduction.ts` is the ONE place the rules live, asked by
the card (`partProductionState`) AND inside `useUpdateBuildRequestItemFields`
(`partStatusTransitionRefusal`, decided in `onMutate` against the pre-patch
row, thrown from `mutationFn` — the request-level guard's pattern).

| Part status | Buttons | Who |
|---|---|---|
| anything before production | **Mark as Ready for Production** (bright red) | anyone, once the part is READY |
| Ready for Production | Mark as In Production | production approver |
| In Production | Put On Hold · Mark as Production Complete | production approver |
| On Hold | Mark as In Production · Mark as Production Complete | production approver |
| Production Complete | none | — |

- **READY** = every checklist box ticked for a PCB or Harness part; for any
  other part, Part Number, Qty (> 0), Part Description, Part Type and
  Disposition all filled in. A checklist part is judged on its checklist only.
- **The production approver** is the request-level Production Complete
  approver — `isProductionApprover` (Amanda Hoagland via
  `BUILD_REQUEST_PRODUCTION_COMPLETE_APPROVERS`, or an ARC admin). Marking a
  part Ready is NOT role-gated.
- **"In Production" must be a choice on the SharePoint Part Status column.**
  It's a strict Choice, so a value it doesn't declare is refused; the card
  reads the live choices and greys the step with that reason rather than
  failing on press.
- **In Production counts as past Ready** for the request's step 1
  (`READY_PART_STATUSES`). On Hold deliberately does NOT — it predates this
  workflow as a pre-production status on older parts.
- A greyed button is `aria-disabled` with its reason printed on screen, never
  `disabled` (the EIR At Risk pills lesson).
- Statuses outside the workflow (Review Checklist, Information Needed) are no
  longer settable from ARC; set them in SharePoint if needed.

**Four alerts**, pure builders in `lib/buildRequestAlerts.ts`, sent through
`notifyChangeEmails` from `api/email.ts`, wired in the build request hooks:

| When | Who's emailed | Generic status alert |
|---|---|---|
| a. Request → **Ready for Production** | `BUILD_REQUEST_PRODUCTION_ALERTS` (Amanda Hoagland, Sheila Horn) + assigned engineer + request watchers + requestor | **suppressed** |
| b. A **part** → **Production Complete** | assigned engineer + request watchers + that part's watchers + requestor | **suppressed** |
| c. Request → **Production Complete** | `BUILD_REQUEST_COMPLETE_REVIEWERS` (Sheila Horn) — "please review and set it to Complete" | **kept** |
| d. Request **Production Complete → Complete** only | `BUILD_REQUEST_FINAL_ALERTS` (Amanda Hoagland) + request watchers + assigned engineer + requestor | **suppressed** |

Rules that are load-bearing:

- **`to !== from` is the guard** on all four — `"BRStatus" in fields` is
  presence, not change, and the "stays quiet" tests start from a fixture
  ALREADY at the target status. Alert d also requires `from ===
  "Production Complete"`: a request closed straight from another status is
  not the end of a production hand-off.
- **Suppressing the generic alert for a, b and d is deliberate** — each
  already emails the same watchers, so the generic note would double every
  one of them. **c keeps it**: the generic note tells the watchers what
  happened, and Sheila's email is the action request. Every other status
  change keeps the generic alert exactly as before.
- **Everyone is de-duped by lower-cased email** across the whole recipient
  set, so somebody who is both the engineer and a watcher gets one copy.
- **The actor is excluded** — `withoutActorUnlessEmpty` for the configured
  queue lists (a queue must not go silent because its only member pressed
  the button), strictly for watchers / engineer / requestor.
- **Links go through `appItemUrl`**, kind `buildRequest`; the part alert
  links to the part the way existing part emails do.

**Three env vars, each its OWN** — `VITE_BUILD_REQUEST_PRODUCTION_ALERTS`,
`VITE_BUILD_REQUEST_COMPLETE_REVIEWERS`, `VITE_BUILD_REQUEST_FINAL_ALERTS`,
parsed with `parseRecipientList`. Sheila and Amanda appear in more than one,
but they are different queues with different jobs, and re-pointing one must
not silently re-point another (the `FAIT_SQE_REVIEWERS` reasoning). All three
are in `deploy.yml`'s named list, and each has its own row in
`AdminNotificationRecipientsView`'s `LISTS` ("Build request — ready for
production", "— review production complete", "— complete").

### ARC Feature Requests (Engineering site)

A place for any signed-in user to request a new ARC feature or change,
separate from **"Report issue"** (`NotifyAppManagerButton`, the life-buoy
icon), which is for something BROKEN. Reached from a **"Suggest a feature"**
button (lightbulb icon) next to Report Issue in both Header render locations,
linking to `/feature-requests` — a full page, not a modal, since raising and
tracking a request needs more room. List created by
`scripts/create-feature-requests-list.ps1` — read that script for the exact
columns and reasoning.

**The list EXISTS** — `c7b00c39-4370-4063-a852-05d2c1b9fbfb`, confirmed live
2026-09-02, and `SP_FEATURE_REQUESTS_LIST_ID` (env
`VITE_SP_FEATURE_REQUESTS_LIST_ID`) carries it as a default. Unlike EIR
Roles, there was no lockout risk in giving this one a default the moment the
list existed: an unset id here only ever meant "the screen isn't configured
yet," never "someone loses an ability they have today" — nobody could create
or edit a feature request before this shipped at all. If the id is ever
unset (a fresh clone before the script has run, say), `listFeatureRequests()`
returns `[]` and `getFeatureRequest()` returns `null`, exactly like Quick
Links, so the screen shows a yellow "not configured" notice rather than
erroring.

| Domain field | Column | Notes |
|---|---|---|
| `title` | `Title` | short summary |
| `description` | `Description` | plain multi-line text |
| `department` | `Department` | single choice — mirrors `DASHBOARD_DEPARTMENTS` plus `"Cross-department"` for a request that isn't one team's alone |
| `requestedBy` | `RequestedBy` | **single person** — auto-filled to the submitter on create, never hand-picked |
| `priority` | `Priority` | single choice — Low / Medium / High |
| `status` | `Status` | single choice — Pending Review / In Work / Completed / Not Implementing; defaults to Pending Review on create |
| `targetVersion` | `TargetVersion` | plain text, blank until scheduled/shipped, e.g. `"v0.142.0"` |
| `comments` | `Communication` | the usual pipe-delimited thread — a **plain** text column here, NOT SharePoint Enhanced rich text like the EIR long-text fields |
| `watchers` | `Watchers` | multi-person, auto-watch on create (requester) and on comment via mention |

Four things that shape this feature:

- **`RequestedBy` hits the single-person-column trap CLAUDE.md documents
  repeatedly** (FAIT, Panel Orders, CMMS): Graph hands back only a bare
  `RequestedByLookupId` integer even with the friendly name selected. Both
  halves are `$select`ed, `personOrLookup` (in `featureRequestMapper.ts`)
  reads either shape, and `attachFeatureRequestPeople` fills the name in from
  the Engineering site's user directory (`listSiteUserDirectory`) once per
  list load — the exact two-step those other lists needed. It's resolved via
  `resolveCurrentUserLookupId` (the plain Engineering-site resolver
  `useCurrentUser` already uses), not the full `resolvePersonLookupId` chain,
  because it's only ever written once, to the current user, at create time —
  never re-picked afterward.
- **No admin gate anywhere** — reading, creating, commenting, and changing
  status/priority/department/target-version are all open to any signed-in
  user. This is a deliberate design choice (unlike Admins, EIR Roles, CSA
  Listings, Quick Links or Maintenance Roles, which all re-check
  `useIsAdmin`/`useAdminAccess` inside every `mutationFn`): a feature request
  is a suggestion, not a controlled record, and gatekeeping who can move one
  from Pending Review to In Work would just slow down whoever is already
  doing the work. `useFeatureRequests.guard.test.tsx` pins this by
  deliberately mocking neither admin hook — if a future edit added an admin
  check to any mutation here, that mutation would throw rather than pass
  silently.
- **No delete** — a superseded or rejected request is marked Not
  Implementing, not removed, the same call as Gray Market Requests and FAITs.
  `featureRequests.test.ts` — actually enforced by inspection, since the
  module simply has no delete function to begin with.
- **Three notification paths, added 2026-09-16** (Ray: "hard coded alerts to
  new ARC Feature Requests to email myself... ensure watching and comment
  mention alerts are wired in for these for status changes etc"). Comments and
  auto-watch-on-mention were already wired; the intake and status alerts were
  not, so a suggestion sat unseen and a status change told nobody.

  | When | Who |
  |---|---|
  | A request is raised | `FEATURE_REQUEST_ALERTS` (the intake queue) |
  | Status moves | the request's **watchers + requester** (`fireFieldChangeAlert`) AND the intake queue |
  | Somebody is @-mentioned | that person, who also becomes a watcher |

  Five things that are load-bearing:

  - **`FEATURE_REQUEST_ALERTS` is just Ray**, and deliberately its OWN env var
    (`VITE_FEATURE_REQUEST_ALERTS`) rather than a literal address or a reuse of
    another queue — adding a second person is then a repo variable, and
    re-pointing one queue can never silently re-point another with a different
    job. It has TWO rows in `AdminNotificationRecipientsView`'s `LISTS` (new
    request, status change), because a row LABEL is what somebody scans for;
    that screen's React key is `list.label` precisely so two rows can share an
    `envVar`.
  - **The generic watcher note is NOT suppressed** when the intake alert
    fires. The intake list tracks the queue; the generic note is what tells the
    REQUESTER their own suggestion moved (they auto-watch it on create). Same
    reasoning as EIR's status alerts — some people get two emails, one saying
    what happened and one saying what to do.
  - **`to !== from` is OUR guard.** `"Status" in fields` is PRESENCE, not
    change. The previous value only still exists in the mutation's `ctx`
    (captured in `onMutate`, before the optimistic patch), which is why the
    check reads `ctx?.prevRequest?.status` rather than the cache.
  - **The actor reads through a `useRef`**, not a closure over the first
    render: `useCurrentUser()` re-resolves when its lookupId arrives, and the
    callback should use whoever is signed in now.
  - **The "stays quiet" test starts from a fixture ALREADY at the target
    status.** A fixture starting elsewhere passes whether the guard exists or
    not. `__resetFeatureRequestMockStore()` was added for this: mock mode
    mutates a module-level array, so an earlier test moving a request leaked
    into the guard test and made it pass for the wrong reason — caught because
    the first version of the test failed with `from: "In Work"`.
- **Attachments** (2026-11-05): an `AttachmentsSection` on the page, kind
  `featureRequest`, and a file attached to a comment uploads there through
  `useCommentFileUpload` — before that the composer showed the file and
  dropped it on Send. Pinned end to end, mock mode, in
  `FeatureRequestDetailView.attachments.test.tsx`.
- **Comments follow the full house rules** —
  `commentNotifyRecipients`/`commentRenotifyRecipients` (not ECN's narrower
  submitter-only rule, since this list DOES have a Watchers column and a
  genuine assignee-style field in `requestedBy`), `autoWatchFromMentions`
  against `resolveCurrentUserLookupId` (Engineering site), and
  `autoWatchers()` on create so the requester starts out watching.

#### Turning a request into a BusinessIT GitHub issue (Ray and Tim only)

Tim, 2026-10-06. Ray and Tim both work the private **Altronic-LLC/BusinessIT**
repo and its **Business IT Tasks** Projects (v2) board (#8,
`BUSINESS_IT_PROJECT_ID` in `config.ts`). The Feature Requests list shows them
a **GitHub** column: the issue already tracking each request (a link that
opens GitHub), or **Create issue**. Pieces: `lib/featureRequestIssues.ts`
(pure), `api/githubIssues.ts`, `hooks/useBusinessItIssues.ts`,
`hooks/useGitHubToken.ts`, `components/FeatureRequestGitHub.tsx`.

Ten things that are load-bearing:

- **Each person's OWN GitHub token, kept in their browser's localStorage —
  never a token in the bundle.** ARC is public JavaScript on GitHub Pages, so a
  shared token there would be anybody's (the Power Automate flow URL
  reasoning). A personal token also makes GitHub the real permission
  boundary. api.github.com answers CORS for any origin, so no backend is
  needed. Fine-grained token: owner Altronic-LLC, BusinessIT repo, Issues R/W,
  org Projects R/W; classic: `repo` + `project`.
- **The link lives in the ISSUE, not SharePoint.** Every created issue carries
  `<!-- arc-feature-request:<id> -->` plus a visible ARC link, and
  `featureRequestIdsInIssue` reads either — so a hand-made issue pasting the
  ARC link is recognised too. No column to keep in step. `(?!\d)` keeps
  request 12 from matching a link to 123.
- **Issues are LISTED, not searched.** The search API lags new issues by up to
  a minute, so a just-created issue would scan as missing and be created
  twice. The repo is small; one paged list per load, shared by every row.
- **`mutationFn` re-scans FRESH before creating** and returns the existing
  issue (`alreadyExisted`) instead of making a second — the cached scan can be
  two minutes old and Ray and Tim can both be on the same request. Verified by
  removing the check and watching the hook test fail.
- **A likely match is only "Similar" until somebody presses Link.** Issues
  #1–#15 were raised by hand before this existed: REWORDED "ARC: …" titles, a
  `**Requested by:**` line, no ID or link — so the first, exact-title version
  found one of fifteen (Tim, 2026-10-06). `issueMatchScore` uses three
  signals: title words in common, the request's description words found in
  the issue, and the issue's "Requested by" naming the requester. An issue
  already linked to ANY request is never a candidate. **Link** (in the confirm
  dialog) appends `linkedIssueFooter` to the issue body as it stands NOW,
  which turns the guess into an exact match for good. It refuses an issue
  linked to a different request.
- **New issues are titled `ARC: <request>`** (never doubled) and **set to
  Backlog** on the board: `addProjectV2ItemById`, then
  `updateProjectV2ItemFieldValue` with `BUSINESS_IT_STATUS_FIELD_ID` /
  `BUSINESS_IT_BACKLOG_OPTION_ID` (read live 2026-10-06; recreating the
  option on the board changes its id).
- **The link stored in an issue is `ARC_PRODUCTION_URL`, not `appItemUrl`.**
  The latter uses the current origin, so an issue created from the dev server
  linked to `localhost:5173` (BusinessIT #28).
- **Labels are asked for only if the repo has them** (`labelsForFeatureRequest`
  against `listBusinessItLabels`) — there is no `dept: Panels` yet, and an
  invented label is clutter.
- **Issue Status (the column after Status) is the BOARD's Status, read from
  the project items** (`listBusinessItBoardStatuses`, GraphQL, paged), keyed
  by issue number, filtered to BusinessIT issues. It is its OWN query
  (`BUSINESS_IT_BOARD_KEY`), so a token lacking Projects permission still
  shows which issues exist — only this column reads "Unknown". Status names
  are shown as GitHub has them, so a new board column needs no code change.
  "Not on board" / "Closed" are said in words rather than a dash, which would
  read as "not linked".
- **The board add (and Backlog) is best-effort.** The issue is real by then,
  so a refused board write (token lacks Projects) TOASTS and the issue still
  shows. GraphQL answers 200 with an `errors` array for a refusal, so the body
  is checked.

The gate is `FEATURE_REQUEST_ISSUE_MANAGERS` (hard-coded Ray + Tim, like the
EIR Project Reference editors), asked by the view AND in the `mutationFn`. In
mock mode the demo user counts, and the API's mock branch serves
`businessItIssueMockData.ts`. Nobody else's browser ever calls GitHub — the
scan query is disabled unless the person is a manager with a token.

Three things the post-build review caught, fixed before it shipped:

- **The write guard AWAITS the Admins list** (`ensureQueryData` on
  `ADMINS_KEY`) rather than trusting the render-time `useIsAdmin` flag, which
  reads false while that list loads — a real, non-bootstrap admin was refused
  on first paint. The CMMS gates learned the same lesson.
- **The button shows "Checking your access…"** instead of "only the assigned
  engineer…" while `useAdminAccess().isResolving` — never a denial it's about
  to withdraw.
- **Alert b LOADS the parent request if the cache hasn't got it**
  (`ensureQueryData`), so a part edited before the requests list arrived still
  reaches the engineer and watchers rather than falling back to the part-only
  generic note.

## Reports — fixed KPI dashboards, not a dashboard builder

`/reports`, its own small lazy-loaded bundle. **There is NO nav entry** (Tim,
2026-10-07): the Reports tab beside Dashboard and Departments was removed
before go-live, and the routes stay reachable by URL only — the same
arrangement as `/reports/kiosk`. Re-adding it is one `NavLink` in
`Header.tsx` (icon `BarChart3`, active on `pathname.startsWith("/reports")`).

**The changelog and the user manual deliberately give NO addresses** (Tim,
2026-10-07) — not `/reports`, not `/reports/kiosk`, and not the kiosk's
`?theme=` / `?dept=` options. Both say Reports is "available for testing".
The addresses are documented here only. Put them back in the manual when the
tab goes back in the nav, not before. Tim already reports off
several of these same SharePoint lists in Power BI and wanted a handful of
those numbers live inside ARC too (2026-09-17).

**Deliberately code-defined, not a builder UI or an admin-loaded JSON
config.** The alternative considered and rejected: a generic "assemble your
own dashboard" screen, or a chart config an admin uploads as a JSON file.
ARC's whole per-list pattern (`api/<list>.ts` + hooks + views, "columns are
DATA") already gives a cheap, well-understood way to add a NEW fixed report —
a hook + a view (using the shared `ReportPageShell` shell below) + one
registry line — same as any other feature here — and Power BI already exists
for genuinely flexible, self-service reporting. A builder would mean
designing and maintaining a second, weaker reporting tool inside ARC for a
need Power BI already meets. `lib/reports.ts` is the registry `ReportsView`
renders as one card per entry (and that the kiosk, below, cycles through),
the same "declare-it-as-data, one landing page renders every entry" shape
used elsewhere in this app for a small, growing set of named things.

**Six reports today, not three** — a trend chart AND a defect-breakdown donut
for each of Teradyne, Digital QC and Ignition QC, each its OWN report with its
own route and its own landing-page card (Tim, 2026-09-18: "can we break the
donut visuals out as their own reports"). The donut shipped first as a second
section embedded on each trend-chart report's page; Tim's very next message
pivoted that to six standalone reports so the kiosk (below) could alternate
FPY → donut per source rather than grouping every trend chart together and
every donut together. Adding a seventh fixed dashboard is one array entry in
`lib/reports.ts` plus its own hook and view, same as before.

**No charting library — every chart here is hand-rolled SVG.** `package.json`
has never carried one (recharts, Chart.js, visx, …), and two fixed chart
shapes didn't justify starting now. `components/MonthlyFpyChart.tsx` is
shared by the three trend-chart reports — `unitLabel` is the only thing that
varies ("Boards" for Teradyne, "Units" for the two QC defect logs).
`components/DefectBreakdownDonut.tsx` is shared the same way by the three
donut reports. A future report reaching for either shape should reuse the
matching component rather than pulling in a dependency.

**`lib/monthlyYield.ts` is the shared month-bucketing engine**, pulled out
of what was originally `teradyneFpy.ts`-only logic the moment a THIRD source
(Digital QC) needed the identical bucketing — two sources sharing a copy is
a coincidence, three is the "rule of three" this app already applies
elsewhere (`tableSort.ts`, `calendarGrid.ts`). It owns `MonthlyFpy` (the
shared `{ monthKey, label, unitsTested, unitsFailed, fpyPercent }` shape),
`trailingMonths`/`yearsSpanned`, the generic `bucketMonthlyYield<T>(entries,
months, getMonth, getTested, getFailed)` reducer, and `monthlyQuantityYield`
— a ready-made wrapper for anything shaped like `{ dateTested, quantityTested,
quantityRejected }` (Digital QC and Ignition QC's records both satisfy this
structurally, with no per-source wrapper needed). A source's own module
still owns whatever is genuinely ITS OWN — Teradyne's batch-total-vs-defect
row split (below) has no equivalent in the other two, because a Digital/
Ignition QC row already carries its own Quantity Tested and Quantity
Rejected directly.

**`components/ReportPageShell.tsx` is the shared page shell, and it knows
NOTHING about `MonthlyFpy` or `CategoryBreakdown`** — header (icon, title, a
full `description` STRING the caller builds, including any month-range
text), a card wrapping whatever `children` it's handed, and the "Updated
`<time>`" note. It replaced an earlier `MonthlyYieldReportCard`, which baked
in a `monthly` prop and computed its own range label — that only worked while
every report was a trend chart; once the donut needed the same shell with
different content, the shell had to stop knowing what a "report" contains.
Every concrete report view (all six) is just its own hook call, its own
`description` string, plus this component wrapping either a
`MonthlyFpyChart` or a `DefectBreakdownDonut` as `children`; none of them
hand-roll the layout.

### Teradyne Board Test & FPY — the first report

Reads the SAME Teradyne Log data `/operations/teradyne` already loads —
nothing new to fill in, no new SharePoint column. A stacked bar per month
(boards passed at the bottom, boards failed capped on top, so the bar's
total height is Boards Tested) with a First Pass Yield (FPY%) line over it,
for the **trailing 3 calendar months, always ending at the current month**
(Tim, 2026-09-17 — chosen over a fixed year or an admin-configured range).

**A Teradyne Log row is one of two shapes, and only ONE field tells you
which** (Tim, 2026-09-17, after the first cut of this dashboard risked
double-counting): `boardsTested` set to a real, non-zero number means the
row IS the batch's total-tested figure for that test run; `boardsTested`
left blank means the row is a DEFECT entry instead, whose `numberOfBoards`
is how many boards in that run failed for the specific `defectiveParts`
reason it names. One batch commonly has ONE total row and several defect
rows logged alongside it — summing `boardsTested` across every row would
count that batch's total once per defect logged against it, inflating
Boards Tested for months with a lot of distinct failure reasons.
`isBatchTotalRow()` in `lib/teradyneFpy.ts` is the one place this
distinction lives; only rows it calls a batch total ever contribute to a
month's Boards Tested. **Boards Failed is NOT restricted to non-batch
rows** — it sums `numberOfBoards` across every row in the month regardless,
deliberately not assuming a batch-total row can never itself carry a
failure count; since a real batch row normally leaves that field blank,
this costs nothing in the ordinary case and is simply the safer sum.

**A month with no batch-total rows at all reports `fpyPercent: null`, never
`0`.** Zero would say every board tested that month failed, which is a
different claim from "nothing was tested yet" — the same "can't tell vs. a
real answer" distinction the CMMS's meter-schedule status already draws.
The chart renders no line point and no percentage label for a `null` month
rather than drawing a misleading dip to 0%.

**The trailing window can reach into the PREVIOUS calendar year** (e.g.
viewed in January, it wants Nov/Dec too), and the Teradyne Log is normally
fetched one year at a time (see the Teradyne section above — SCALE).
`useTeradyneMonthlyFpy()` in `hooks/useTeradyne.ts` fetches the previous
year ONLY when the window actually needs it (`enabled: needsPreviousYear`
on that query), so for most of the year this costs nothing beyond the
current year's fetch every other Teradyne screen already shares. Verified
by faking only `Date` (not the timer queue — see the test file's comment)
and asserting which years the log API was actually called with, for both a
mid-year window and a January-crossing one.

**The bars and the FPY% line each get their OWN vertical band in the
chart**, not two 0-max scales sharing the full plot height. Reported live,
2026-09-17, from a real screenshot: a tall month's Boards-Tested label and a
high FPY% point's label landed at nearly the same height and rendered as
overlapping, unreadable text ("4,664" and "94.6%" collided). Splitting the
plot into a bar band (bottom ~70%) and a line band (top ~30%, with a fixed
16px gap between them) means neither series' labels can ever reach into the
other's space, however the numbers land — and bars were slimmed down at the
same time (capped narrower, `min(56, barW * 0.4)`) so the chart reads less
like a wall of solid blocks.

**The passed count sits INSIDE the blue segment**, white for contrast
against `superior-blue`, in addition to the total-tested figure already
labelled above the bar — total minus failed, the same `passed` value the
bar's own height already uses, so the label can never disagree with what's
drawn. **Only shown when the passed segment is tall enough to hold it**
(`barBottom - yPassedTop >= 22`, in the chart's own viewBox units, so this
threshold means the same thing at any display size — kiosk mode's larger
rendering is the SAME viewBox scaled up by CSS, not a second copy of the
maths) — a month where nearly everything failed still shows its total above
the bar, it just doesn't try to cram a label into a sliver a couple of
pixels tall.

**The FPY% axis floor is 50%, not always 0%, but only when every month
actually clears 50%** (Tim, 2026-09-17) — `percentFloorFor()` in
`MonthlyFpyChart.tsx` checks every REAL (non-null) value in the data handed
to the chart and floors at 50 only if all of them are ≥ 50; a `null` month
(nothing tested) doesn't count either way, and a single genuinely bad month
under 50% pulls the floor straight back to 0. The point isn't a fixed
"FPY is usually high" assumption — it's that the bottom half of a 0-100%
axis carries no real data on it most of the time, and cropping it gives the
line more room to actually show month-to-month movement. A real low figure
is never silently cropped off; the floor only ever moves DOWN to cover one.

**The chart polls itself every 2 minutes — unlike every other Teradyne
screen** (Tim, 2026-09-17: a report screen is typically left open on a
monitor with nobody driving a navigation or a mutation to refresh it).
`REPORT_REFETCH_INTERVAL_MS` (`hooks/useTeradyne.ts`) is passed as a NEW,
opt-in second argument to `useTeradyneLog(scope, { refetchInterval })` —
the option defaults to `false` (no change) for every other call site, so
`TeradyneLogView` (someone actively editing a table) still refreshes only
on navigation, a mutation, or the header's manual Refresh, exactly as
before. Only `useTeradyneMonthlyFpy`'s own two queries (current year, and
the previous year when the window needs it) opt in. Verified in
`hooks/useTeradyne.monthlyFpy.test.tsx` by faking every timer (not just
`Date`, as the other two tests in that file do) and driving the elapsed
time with `vi.advanceTimersByTimeAsync` rather than `waitFor`, which polls
on a real `setTimeout` that full fake timers would otherwise freeze.

**"Updated `<time>`" sits in the card's lower-right corner** (Tim,
2026-09-17) — `lastRefreshedAt` in `useTeradyneMonthlyFpy`'s return value is
the LATER of the current and (when fetched) previous year's query
`dataUpdatedAt`, so it reflects whichever of the two queries actually landed
last rather than always trusting the current year's alone. `null` before the
first fetch resolves, so nothing is shown (and nothing claims a time) before
there's a real one to report.

### Digital QC & Ignition QC Board Test & FPY — a report spanning many lists

Two more reports, added 2026-09-17, the SAME chart shape as Teradyne but a
genuinely different data-access pattern — Tim flagged up front that these
sources are "a bit bigger" than Teradyne, and the reason is real: **Digital
QC has NO single list.** It's **18 separate SharePoint lists**, one per
product family (`DIGITAL_QC_FAMILY_LIST_IDS` in `api/digitalQc.ts`), all on
the Engineering site, all with the identical column shape. Ignition QC is
the same pattern at **36 lists** (`IGNITION_QC_FAMILY_LIST_IDS` in
`api/ignitionQc.ts`). Building this report meant fetching and merging every
family, not reading one list.

**Each row already carries its own denominator — no batch/defect split
needed, unlike Teradyne.** `quantityTested` and `quantityRejected` are real
per-row fields on both `DigitalQcRecord` and `IgnitionQcRecord` (confirmed
live 2026-09-17; the form even enforces `quantityRejected` equalling the sum
of that row's 13 defect-category columns). So the monthly calculation for
both is just `lib/monthlyYield.ts`'s generic `monthlyQuantityYield()` handed
the merged records directly — no per-source classification function like
Teradyne's `isBatchTotalRow()` exists here, or is needed.

**`useAllDigitalQcRecords()` / `useAllIgnitionQcRecords()`
(`hooks/useDigitalQc.ts` / `useIgnitionQc.ts`) fan out with `useQueries`**,
one query per family, run in parallel and flattened. Each query reuses the
**EXACT SAME query key** (`["digitalQcRecords", family]` /
`["ignitionQcRecords", family]`) that family's own
`useListDigitalQcRecords(family)` / `useListIgnitionQcRecords(family)` call
already uses on the Digital QC / Ignition QC screens — so a report open
alongside either screen shares its cache instead of doubling the request
count, the same reasoning behind reusing `useTeradyneLog`'s query key for
the Teradyne report.

**The refetch interval is 5 minutes here, not Teradyne's 2** — a refresh
means re-querying 18 or 36 lists, not one, so the interval is matched to the
actual cost of a refresh rather than copied verbatim from Teradyne. Every
family list still polls independently; on an unattended kiosk cycling every
60 seconds (below), this is a background timer running underneath whichever
report happens to be on screen, not something the kiosk itself has to
manage.

**`lastRefreshedAt` is the MOST RECENT successful fetch across every
family**, not the current time at render — a first draft of this computed it
as `isLoading ? null : new Date()`, which would have bumped the displayed
"Updated" time on every unrelated re-render even when no new data had
landed. The real fix reads each family query's own `dataUpdatedAt` (the same
signal `useTeradyneMonthlyFpy` reads) and takes the max, `null` until at
least the first one resolves — pinned in each hook's own test file by
asserting it's `null` immediately after mount and a real `Date` only once
`isLoading` goes false.

**No lookups, no column-name discovery quirks to worry about for this
report** — unlike the CRUD side of these two features (which discovers each
family's real column names at runtime, since they vary list to list), the
report only ever reads `dateTested` / `quantityTested` / `quantityRejected`
off the already-mapped `DigitalQcRecord` / `IgnitionQcRecord` objects
`listDigitalQcRecords()` / `listIgnitionQcRecords()` return — that mapping
work is already done by the time this report sees the data.

### Defect Breakdown — a donut per source, its own report

Teradyne Defect Breakdown, Digital QC Defect Breakdown and Ignition QC
Defect Breakdown (Tim, 2026-09-18). Each is a donut chart for the LATEST
month only — the center shows that month's total units tested (the same
number the matching trend chart's last bar would show), and the ring is
segmented by defect category.

**Each source's own hook decides what counts as a "category" — there is no
shared classification function, because the two sources don't agree on what
a category IS.** Teradyne has no fixed category list; `remark` is a free
lookup a technician picks per defect row, so
`latestMonthRemarkBreakdown(entries, month)` (`lib/teradyneFpy.ts`) groups
non-batch rows (see `isBatchTotalRow()` above) by `remark?.title?.trim() ||
"Unspecified"` for the one month asked for. Digital QC and Ignition QC both
have a FIXED set of 14 named defect-category columns instead
(`QC_DEFECT_CATEGORIES` in `lib/monthlyYield.ts`), so their hooks call the
generic `categoryBreakdown(records, categories)` reducer against
`quantityRecordsInMonth(entries, month)` — no per-source wrapper needed,
mirroring why Teradyne alone needed `isBatchTotalRow()` for its trend chart.
Both shapes return the same `CategoryBreakdown[]` (`{ label, count }`, zero
counts dropped, sorted descending) `DefectBreakdownDonut` actually renders.

**The ring's total is the sum of what FAILED, deliberately not the same
number as the center.** The center answers "out of how many" (units
tested); the ring answers "of what failed, what actually broke" — a
smaller, different denominator on purpose. A month with zero defects shows
the plain empty state ("No defects logged in Sep.") rather than an empty
ring with nothing to draw.

**Colors are evenly-spaced HSL hues, not the app's usual four brand
tones** (`segmentColors()` in `DefectBreakdownDonut.tsx`) — the "only four
brand tones per dashboard section" rule (see "Dashboard cards" under
Cross-cutting rules) exists for a handful of cards on one screen, not a
single chart that can carry anywhere from 1 to 14+ segments needing to stay
visually distinct from their immediate neighbours. The legend beside the
ring is the definitive label-to-color mapping; a swatch alone was never
meant to be identifiable on its own.

**This started as a SECOND section embedded on each trend-chart report's own
page, then was pulled out into three standalone reports the same day** (Tim:
first "can we now make a donut chart for each dataset", then immediately
"can we break the donut visuals out as their own reports and in kiosk mode
alternate fpy then donut for one dataset then fpy and donut from the
next"). The embedded version needed `ReportPageShell` to accept a second,
optional content block; splitting it out needed the shell to stop knowing
about report content at all (see the `ReportPageShell` note above) —
`children` is now the whole page's content, one chart, whichever kind.
`lib/reports.ts` deliberately lists each source's FPY report immediately
followed by its Defect Breakdown report (not all three FPYs then all three
donuts) specifically so the kiosk cycle below — which just walks that same
array in order — alternates naturally with no cycle-specific ordering logic
of its own.

**In kiosk mode the ring dominates and the legend sits beside it at a capped
width, rather than growing to fill the row** (Tim, 2026-09-18: "make the defect
donut larger and make the donut take the majority of the space with a much
smaller legend"). **Its TEXT is large, though** (Tim, 2026-10-16: "make the
legend font much larger") — `text-xl` with 16px swatches, capped at
`max-w-[480px]` and allowed to shrink (`min-w-0`, labels truncate). The
`text-xs` described below was unreadable from across the room, which is where
a kiosk is read from; "smaller legend" meant narrower, not tinier text. `DefectBreakdownDonut`'s `large` prop now does three
things together: the ring's rendered size jumps from `h-40 w-40` to as much
as `h-[30rem] w-[30rem]` on a wide kiosk screen (the `SIZE`/`RADIUS`/
`STROKE` constants driving the SVG's `viewBox` are UNCHANGED — a bigger
CSS box scales every coordinate-based value inside the same `viewBox`
uniformly, arcs, stroke width and `<text>` font-size alike, the same
"the SVG needs no per-prop resizing" point the trend chart's kiosk note
below already makes); the legend switches from growing (`flex-1`) to a
capped width (`max-w-[480px]`, originally 280px with `text-xs` — enlarged
2026-10-16, see above) so it reads as a key beside the chart rather than
competing with it for width; and the whole group centers itself in the page rather than
sitting flush left, so the extra room a 1800px-wide kiosk card leaves
around a big donut reads as breathing space, not an accident.

### The trend vs last month — an arrow, not a trend line

Every report leads with this month's figure so far and a chip comparing it
with last month (Tim, 2026-10-07). `lib/monthTrend.ts` holds the rule (pure);
`components/MonthTrendHeadline.tsx` renders it above the chart in all six
views. FPY reports compare **FPY**; Defect Breakdowns compare the **failure
rate** (`100 − FPY`).

**A best-fit trend line was mocked beside it and turned down.** With three
months on the chart, a line through three points nearly retraces the FPY
line already drawn, and a donut has nowhere to put one. If the window ever
grows well past three months, that's the time to revisit it.

Three rules that are load-bearing, each tested and verified by breaking it:

- **Rates, never counts.** The latest month in a trailing window is always
  the current, PARTIAL month, so comparing units tested would show a fake
  drop every month until the last day. Don't add a "units tested vs last
  month" chip.
- **`good` is not `up`.** FPY rising is green; the failure rate rising is
  red. The component reads `good`, never the arrow direction.
- **Too early to compare.** No chip until the month has tested
  `MIN_UNITS_FOR_COMPARISON` (50, Tim's pick) units, or a quarter of last month's total
  if that's fewer (`unitsNeededToCompare`) — so a low-volume source isn't left
  waiting for a number it never reaches. Until then it says how many so far.

A change under 0.05 pts reads "No change", neutral, because it would print
as "0.0". The per-category share deltas shown in the mock were left out;
they'd need each hook to return the previous month's breakdown too.

### Kiosk — cycling every report on a monitor

`/reports/kiosk` (`views/KioskReportsView.tsx`). **No link to it anywhere in
ARC** (Tim, 2026-09-17: "I will setup the machine that displays this to
navigate directly to /reports/kiosk") — it briefly had a "Kiosk view" link
on the Reports landing page, removed once Tim confirmed the display machine
would be configured to open the URL directly. It is never in the main nav
either way; nobody should stumble into it while browsing ARC.

**It reuses all six concrete report views AS-IS, each rendered with
`kiosk`** — they already fetch their own data and auto-refresh on their own
interval; `KIOSK_REPORTS` in `KioskReportsView.tsx` is a small fixed array
of `{ key, Component }`, and a `setInterval` advances an index into it every
60 seconds, wrapping back to the first after the last. It mirrors
`lib/reports.ts`'s own order — FPY then Defect Breakdown, source by source
(Teradyne, Digital QC, Ignition QC) — so the cycle alternates trend chart
and donut for one source before moving to the next, rather than grouping
every trend chart together and every donut together (see the Defect
Breakdown section above for why the registry is ordered that way).  Adding
a seventh report to the kiosk cycle is one more entry in that array, not new
cycling logic.

**Every concrete report view (and `ReportPageShell` / `MonthlyFpyChart` /
`DefectBreakdownDonut` underneath it) takes a `kiosk` prop** that changes
THREE things at once, all because Tim's first look at the shipped kiosk was
on a real monitor with a lot of unused space around a small, 900px-capped
card (2026-09-17):

- **No `DetailTopBar`** — the "← Back" button and the "REPORTS" chip both
  disappear. Neither means anything on an unattended screen: there's no
  browser-history "back" worth offering, and no nav bar for a breadcrumb to
  orient against. The report's own title (e.g. "Teradyne Board Test & FPY")
  stays — it's the one thing worth knowing at a glance.
- **A much wider, more generously padded layout** — `max-w-[900px]` becomes
  `max-w-[1800px]` at full width, with bigger gaps and padding throughout.
- **Bigger text and a bigger icon tile**, sized explicitly in the HTML around
  the chart (title, description, the "Updated `<time>`" note, and
  `MonthlyFpyChart`'s own `large` prop for its legend). The chart's SVG
  itself needed NONE of this — it already scales with whatever width its
  container gives it, and because SVG geometry (including `font-size` set
  via a CSS class on an SVG `<text>`) is interpreted in the coordinate
  system the `viewBox`-to-rendered-size mapping establishes, every axis
  label, bar value and FPY% label inside it grows right along with the SVG
  itself. Only the plain HTML around it (legend, title, timestamp) needed
  its own explicit sizing.

**Chrome-less, the same way a print route is** — `App.tsx` already hid
`Header`/`UpdateAvailableBanner`/`Footer`/`ToastContainer` for any path
ending `/print`; that check became `hideChrome = isPrintRoute ||
isKioskRoute` rather than a second parallel set of conditionals, since a
monitor left running unattended for hours has exactly the same "no nav, no
banners, no toasts nobody is there to dismiss" needs as a printed page.

**The fade is its OWN `kiosk-fade` animation (1000ms), not the app-wide
`fade-in` (150ms)** — the first cut reused `fade-in` as-is, and Tim reported
it live as "really fast... almost not visible": at full-screen scale a
150ms cut reads as barely a flicker, not a transition. Rather than slow
down the shared `fade-in` utility (which nothing else in the app used at
the time, but a FUTURE small-UI-element caller shouldn't silently inherit a
kiosk-length timing because this file happened to change its duration),
`kiosk-fade` (`--animate-kiosk-fade` in `globals.css`'s `@theme`) is a separate named animation at
1000ms — long enough to see, short enough not to feel sluggish against a
60-second dwell time. Still no true crossfade: the outgoing report simply
unmounts as the incoming one mounts, re-keyed on the report's own `key` so
`kiosk-fade` re-triggers on every cycle. Holding the outgoing report's DOM
around while the incoming one fades in over it would need real two-layer
stacking and its own unmount timer — a bigger jump than "make the existing
fade slower," and not worth it for "maybe with a nice fade between."

**A small Fullscreen button, not automatic fullscreen on load** — browsers
require a genuine user gesture to grant `requestFullscreen()`, so the kiosk
can't enter fullscreen by itself; the button exists for the person setting
the display up once, and the call is guarded with `?.()` since jsdom (and
some older browsers) has no `requestFullscreen` at all. Actually going
fullscreen — or running the browser in a dedicated kiosk mode — is otherwise
left to whatever's driving the display, exactly as asked ("when opened in a
browser in full screen or kiosk").

**`?theme=light` / `?theme=dark` on the URL forces the theme for this page,
and this page ONLY** (Tim, 2026-09-17) — a genuinely new capability, not a
tweak to the existing per-user preference. `useTheme()` in
`hooks/useTheme.ts` gained an optional `override` parameter for exactly this
caller; when set, it wins over whatever's in `localStorage` and is never
itself WRITTEN to `localStorage` — a forced theme is a display setting for
one page, not something that should silently change what the same browser
shows across the rest of ARC the next time someone opens it there. This
also closed a real gap found while wiring it up: `useTheme()` had only ever
been called from `Header`, so with `Header` hidden on this chrome-less
route, NOTHING was applying the signed-in user's saved preference here —
`/reports/kiosk` always rendered light regardless of what was set
elsewhere. Calling `useTheme(overrideFromSearchParams)` in
`KioskReportsView` fixes both at once: the stored preference now applies by
default (there being no override), and the URL flag can pin one explicitly
for a machine with no toggle button to reach. An unrecognized `?theme=`
value is silently ignored, falling back to the stored preference exactly as
if the param were absent.

**`?dept=ICT` / `?dept=DIG` / `?dept=IGN` narrows the cycle to one source**
(Tim, 2026-09-18) — for a display dedicated to a single department rather
than rotating through all three. `ReportDef.department` (`lib/reports.ts`)
tags every entry with one of the three codes (Teradyne = ICT, Digital QC =
DIG, Ignition QC = IGN) — an INTERNAL tag with no other job: it isn't a
SharePoint concept, and the Reports landing page still shows every report
regardless of it. `KioskReportsView.tsx`'s own `KIOSK_REPORTS` array mirrors
that tagging in the same order (it can't import `REPORTS` directly, since it
needs the actual view Components each entry maps to, not just their
metadata). `departmentFromSearch()` reads `?dept=` case-insensitively (typed
into a URL by hand) and an unrecognized value is silently IGNORED, falling
back to all six reports — the same "never blank the page" rule `?theme=`
already follows. The cycle interval and the starting index both key off the
FILTERED list's own length, and `index` resets to 0 whenever the filter
changes, so a shorter list can't leave `index` pointing past its end.

**No admin gate, no delete concept anywhere in Reports — there's nothing to
write.** Every report reads; none of them creates or edits a SharePoint row.
Real enforcement for the underlying data stays whatever its own screen
already has (`/operations/teradyne`, `/digital-qc`, `/ignition-qc`).

## SAP data — Microsoft Fabric, READ-ONLY

SAP data reaches ARC from the **Fabric SAP data warehouse**, never from SAP
itself. ARC only ever READS it; prices, decisions and anything a person
enters still go to SharePoint lists. Pieces: `api/fabric.ts` (transport),
`FABRIC_GRAPHQL_ENDPOINT` / `FABRIC_ENABLED` in `config.ts`, `fabricScopes`
in `auth/msalConfig.ts`, `lib/sapMaterialNumber.ts`, and the dev harness
`views/DevFabricTestView.tsx` at `/dev/fabric-test` (`npm run dev` only).

**Why GraphQL and not SQL.** The warehouse's SQL analytics endpoint speaks
TDS on port 1433, which a browser cannot open, and ARC has no server to
proxy it. A Fabric **"API for GraphQL"** item is HTTPS + a delegated Entra
bearer token, so the browser can call it directly. The endpoint is copied
verbatim out of the Fabric portal (the workspace id appears twice, once
un-hyphenated in the subdomain).

**Tested live 2026-10-15 (Tim):**

| Check | Result |
|---|---|
| CORS from ARC's origin (junk-token probe) | **Works** — Fabric answers cross-origin |
| A real query (`zBC_SRV_DX_MATs`), with a token from `az account get-access-token` | **Works** — endpoint, table and Tim's item permission all fine |
| ARC's OWN silent token (Check token) | **Fails** — ARC's app registration has no Power BI Service permission yet |

So the transport is proven and the only blocker is configuration, not code.

Six things that are load-bearing:

- **The token is a separate RESOURCE from Graph.** `fabricScopes`
  (`https://analysis.windows.net/powerbi/api/GraphQLApi.Execute.All`) must
  never join `graphScopes`: Entra issues one token per resource, and mixing
  them fails the whole request — sign-in included.
- **Silent only, never a prompt.** `acquireFabricToken` mirrors
  `graphFetchScoped`. A tenant or user without consent gets an unavailable
  lookup, never a login popup mid-form. Fabric's portal sample uses
  `InteractiveBrowserCredential` and `user_impersonation`; don't copy either
  (the second doesn't exist on the Power BI resource for a custom app).
- **Read-only does NOT come from the scope.** `GraphQLApi.Execute.All` grants
  queries AND mutations; Fabric has no read-only variant. So two things must
  hold instead: the GraphQL item exposes **no mutations**, and `api/fabric.ts`
  exports no write function (`fabric.test.ts` asserts it).
- **GraphQL answers 200 with an `errors` array** for a failed query.
  `fabricQuery` checks that once, and treats a PARTIAL result (data AND
  errors) as a failure — a reference list silently missing rows is worse than
  none.
- **Every request is time-bounded** (30s, `FABRIC_TIMEOUT_MS`) — the QZ Tray
  lesson: a connection that never settles must not hang the caller.
- **SAP material numbers are zero-padded** (`000000000001234`). Run them
  through `stripSapPadding` before matching or showing them; it is null-safe,
  since one null row in a GraphQL batch would otherwise throw for all of them.
- **Retry only a blip** — `isRetryableFabricFailure` in `api/fabric.ts`: a
  network failure or a 5xx. A missing endpoint, a refused token or a rejected
  query fails the same way every time. Every Fabric hook uses it.
- **Introspection is OFF, so prove a table's GraphQL name with a live query**
  before writing code against it. The quick way, read-only, as yourself:
  `az account get-access-token --resource https://analysis.windows.net/powerbi/api`
  and POST the query to `FABRIC_GRAPHQL_ENDPOINT`. That is how the supplier
  performance table's name was checked, before and after its rename.

**The dev harness's pasted-token box** bypasses MSAL so the whole route can be
proven before ARC's app registration has the scope (that is how the query was
proven above). No production code path may pass `accessToken` — a pasted
token belongs to whoever ran the CLI, not to the signed-in user.

**Still to do before a feature uses it:**

1. **Entra:** ARC's app registration → API permissions → Power BI Service →
   Delegated → `GraphQLApi.Execute.All`. Not admin-consent-required; a
   tenant-wide admin grant saves every user a one-off prompt. Then re-run
   Check token and confirm the scope is in `scp`.
2. **Fabric item permission per user:** "Run Queries and Mutations" on the
   GraphQL item — best granted to a security group. Tim's working query
   proves only his own.
3. **Confirm the GraphQL item exposes no mutations.**
4. **The first consumer is Sales Pricing** (`api/pricingLookup.ts` on
   `47-sales-pricing-tool`), which degrades to typed entry until this is
   wired and Ray supplies the table/column list.

## Dates: always `DateField`, never `<input type="date">`

**Every date in the app is picked from a calendar. Never add a bare
`<input type="date">`** (Ray, 2026-08-14) — use `src/components/DateField.tsx`.

A native date input reports a COMPLETE value as soon as all three segments hold
anything, so typing the year of 05/01/2026 emits `0002-05-01` after the first
keystroke, then `0020-`, `0202-`, `2026-`. Fields that save on change PATCHed
each one. SharePoint DateTime can't store a year below 1900 and Graph rejects it
as a misleading `404 itemNotFound` — which reached users as "Couldn't save
changes — reverted. Graph 404 Not Found" on the EIR's LTB Date.

`DateField` has no text entry at all, so an out-of-range or half-formed date
isn't reachable. It speaks `yyyy-mm-dd` (`""` = unset) like the native input did,
takes `disabled`/`title` for role-gated fields, and forwards a ref to its trigger
for modal autofocus.

**The month and year are DROPDOWNS, not a label** (Ray, 2026-09-22: "make the
date pickers where you can choose the year easily instead of scrolling —
especially on CSA logs"). The header used to be static text with one-month
arrows either side, so a CSA Date Certified twenty years back was ~240 clicks
away. Three rules on the year list (`buildYearOptions`, exported and tested):

- **It is a WINDOW, not the full range.** `MIN_YEAR..MAX_YEAR` is 1900–2999;
  rendering 1,100 options just moves the scrolling into the dropdown.
  `YEARS_BACK` (30) / `YEARS_FORWARD` (10) covers an old certificate and a
  forward-dated warranty or LTB date alike.
- **The value's OWN year is always folded in**, however far outside the
  window, along with whatever year the arrows have paged to. A picker that
  can't show the date it is displaying would silently move it on the next
  save. Its test uses a year computed as `today - YEARS_BACK - 5` — a
  hardcoded 2004 sat *inside* the window and passed with the fold-in deleted.
- **Nothing outside 1900–2999 is ever offered**, which is the bound this whole
  component exists to protect.
- **The selects carry `bg-surface`, never `bg-transparent`.** A native
  `<select>`'s dropdown list inherits the CONTROL's background, so a
  transparent one draws its options over whatever sits behind the panel.

**`earliestYear` widens the window for one field** (BusinessIT#32,
2026-10-07). Optional; unset keeps the default `YEARS_BACK` window, so every
screen that doesn't pass it is unchanged. It only ever WIDENS (an
`earliestYear` inside the window changes nothing) and is clamped to
`MIN_YEAR`. The Drawing File Logs pass `DRAWING_LOG_EARLIEST_YEAR` (1950);
reach for it when a register genuinely documents old records, not as a
blanket default. `buildYearOptions` takes `{ currentYear, earliestYear }` or a
bare year for this.

Changing the year keeps the month (and vice versa) — one picker moving the
other is disorienting, and both are one click away anyway. The arrows stay for
nudging a month either way.

**An optimistic patch reads a picked date through `parseWrittenDate`**, never
`new Date(v)` (Ray, 2026-09-30: an EIR's date showed 9/29 for a few seconds
after picking 9/30, then corrected itself when the refetch landed). The picker
writes a bare `yyyy-mm-dd`; `new Date()` makes that UTC midnight, which the
detail pages' local getters read as the day before. The SAVE was always right —
only the moment between pressing and SharePoint answering was wrong. All five
date columns that patched this way (EIR Requested Completion + LTB, task and
Operations task Due Date, Build Request Quoted Ship Date) and their mock stores
use it now. A test for this has to pin `process.env.TZ` to a US zone — at UTC
the bug doesn't exist and every test passes.

Date maths goes through `src/lib/dateInput.ts` — `parseIsoDate` / `toIsoDate`
build and read LOCAL dates. Don't use `new Date("2026-05-01")` (parses as UTC,
lands on the previous day in every US timezone) or `.toISOString().slice(0, 10)`
(same shift in reverse). `isCommittableDate` and the 1900–2999 bounds remain as
the last line of defence for any value arriving from elsewhere.

## EIR field permissions (roles)

Several EIR fields are edit-gated by role tags from the **EIR Roles** list:

- **Engineering Response**, **Technical Priority** → require the `engineer` role.
- **Buyer Code**, **Risk Part**, **Risk Part Level**, **LTB Date** → require the
  `supply chain` role.

These are editable on the EIR detail (the Part Details choice fields, gated via
`InlineSelectField`'s `disabled` prop; LTB Date is a sidebar date input gated the
same way, with `SidebarField`'s `locked` prop drawing the padlock) and also appear
on the New EIR form's Purchasing section. **Gating is detail-view only** — the New
EIR form deliberately leaves them open, so whoever raises the EIR can fill in an
LTB date; it locks to Supply Chain once the EIR is submitted.
Every other EIR field stays editable by any signed-in user. A user can hold
both roles. This is **UI-level gating only** — it disables/locks the controls;
it is not a server-side security boundary (a user with SharePoint write access
could still edit the column directly in SharePoint).

Pieces:

- `src/api/eirRoles.ts` + `src/hooks/useEirRoles.ts` — CRUD over the EIR Roles
  list (mock + real), mirroring the Admins feature. `useMyEirRoles()` resolves
  the current user's `{ isEngineer, isSupplyChain, enforced }`.
- `src/views/AdminEirRolesView.tsx` (`/admin/eir-roles`) — admin-gated UI to
  tag users. Only admins (`useIsAdmin`) can modify it.
- The field→role map lives **inline in `src/views/EirDetailView.tsx`**: the
  `EditableTextCard`/`InlineTextField` helpers take a `disabled`/`disabledHint`
  prop, and the view passes `enforced && !isEngineer` / `enforced && !isSupplyChain`.
  To gate another field, add the same `disabled` prop where it's rendered.
- **Lockout safety:** `EIR_ROLES_ENFORCED` (in `src/api/config.ts`) is
  `USE_MOCK || !!SP_EIR_ROLES_LIST_ID`. In real mode, until the list is
  configured, gating is OFF so nobody is locked out. Admins are NOT auto-granted
  roles — they must add themselves to the EIR Roles list to edit gated fields.

## Maintenance roles (CMMS) — two levels, and the lockout-safety flag

The CMMS's own role list, on `SITES.pmo`: **Maintenance Roles**
(`VITE_SP_MAINTENANCE_ROLES_LIST_ID`, **no default in `config.ts`** — same
reasoning as EIR Roles: a default switches gating on at the next deploy and
every tech not yet on the list loses what they can do today). `Title` = the
person's email, plus `DisplayName`, `Roles` and `Note`.

| Action | Who |
|---|---|
| **Raise** a work order, edit an open one, comment, attach | **any signed-in user** — not gated at all |
| **Complete** a work order | `tech` or `admin` |
| **Log a PM** (Start / Complete / Skip) | `tech` or `admin` |
| **Create / edit / retire a PM schedule**, toggle Active | `admin` |
| **Manage assets, departments, locations** | `admin` — `MaintenanceAssetsView` and `MaintenanceReferenceListsView`, both inside the module |

### CMMS Departments and Locations are LOOKUP LISTS, not choice columns

Two admin-managed reference lists on `SITES.pmo`, migrated from CHOICE columns
on 2026-08-28:

| List | env / id | Rows |
|---|---|---|
| Maintenance Departments | `VITE_SP_MAINTENANCE_DEPARTMENTS_LIST_ID` — `3c203f31-4c07-44fd-8108-7208bb2644bc` | 9 |
| Maintenance Locations | `VITE_SP_MAINTENANCE_LOCATIONS_LIST_ID` — `77f7c05f-acdc-46ff-bc5f-f73c48fc81e3` | 64 |

Each has `Title` (the value), `Active` (boolean) and `Note` (multi-line). New
**single lookup** columns `DepartmentRef` / `LocationRef` (display column
`Title`) exist on all three CMMS lists — Equipment, Maintenance Tasks and
Scheduled Maintenance.

**Why lookups, so nobody "simplifies" it back:** a choice column's allowed
values live in the column DEFINITION, so adding a department is a column PATCH
needing site-manage rights. ARC holds `Sites.Selected` — item read/write only.
With a lookup, adding a department is adding a LIST ITEM, which ARC can already
do, so the shop maintains its own values from
`/operations/maintenance/reference-lists` instead of raising a ticket. Same
pattern as Operations Projects, Panel Projects and the three Teradyne
reference lists.

**This screen lives INSIDE the maintenance module, not under `/admin/*`**
(Ray, 2026-09-01: "locations and departments need moved from admin lists to
the app and gated by the Maintenance roles list to admin in there") —
`MaintenanceReferenceListsView.tsx`, mirroring `MaintenanceAssetsView.tsx`
exactly: reading is open to anyone signed in, and only the Add/Rename/Retire
controls disable (with `gate.hint` as the reason) for anyone who isn't a
maintenance admin under `manageAssetsGate`. It used to sit at
`/admin/maintenance-reference-lists` behind the app-wide Admins gate
(`RequireAdmin`), which meant a maintenance admin who wasn't also an ARC admin
couldn't reach it at all — the wrong gate for a CMMS-only screen. The old path
now redirects to the new one.

Six things that go with it:

- **Both lists have documented defaults in `config.ts`**, unlike
  `SP_MAINTENANCE_ROLES_LIST_ID`. These gate nothing, so a default can't lock
  anyone out — the worst it can do is point a picker at the wrong list, which
  is visible immediately. Both `VITE_*` vars are in `deploy.yml`'s named list.
- **The Equipment List ONLY keeps a legacy fallback.** Its old `Department` /
  `Location` choice columns still exist (deliberately, as a rollback path) and
  are read when the lookup is empty — 365 of 378 rows were migrated, 13 had
  neither value. A legacy value whose TEXT matches a reference row is
  *upgraded* to that row's lookupId by `attachEquipmentReferences`, so it
  buckets and filters with every migrated row; one matching nothing keeps
  `UNMIGRATED_LOOKUP_ID` (0 — SharePoint ids start at 1) and still displays.
  **The two work-order lists never had those columns**, and selecting a column
  a list hasn't got 400s the WHOLE read — so `MAINTENANCE_TASK_SELECT` and
  `SCHEDULED_MAINTENANCE_SELECT` must never gain `Department` / `Location`.
- **A write is a BARE integer** (`{ DepartmentRefLookupId: 3 }`), never
  `multiLookupField`'s `Collection(Edm.Int32)` shape; `null` clears. Invisible
  from mock mode, so it is pinned by real-mode tests in
  `maintenanceTasks.people.test.ts` and `scheduledMaintenance.people.test.ts`.
- **There is NO delete**, in `api/maintenanceReferenceLists.ts` or in the UI.
  Hundreds of rows point at these values; deleting one leaves every pointer
  dangling and each affected record reading as though it had no department at
  all. `Active = false` retires a value instead — it leaves every picker while
  every record already using it keeps showing it. `referenceOptions()` is the
  rule: active values, PLUS whatever this row already points at, marked
  "(retired)". A picker that dropped the current value would clear it on the
  next save. `maintenanceReferenceLists.test.ts` asserts the module exports
  nothing matching /delete|remove/.
- **Grouping and filtering key off `referenceKey`, never the name** — the
  lookupId as a string, so a rename in Admin carries every filtered link,
  bookmark and dashboard bucket with it. The `dept=` URL param holds ids now.
  An unmigrated legacy value has no id, so it keys by lower-cased title
  instead: keying every one of them as "0" would put PROD and QC in one bucket.
- **A value that IS set never renders as empty.** `referenceLabel()` falls back
  to `#41` for a lookup nothing answers for — same rule as `User #46` for
  people. "No department" and "a department nobody can name" are different
  answers, and showing the second as the first is how somebody overwrites a
  value they never saw.

**`manageAssetsGate` finally has a caller.** It was written with the CMMS roles
and sat unused waiting for this screen; every mutation in
`hooks/useMaintenanceReferenceLists.ts` asks it inside its `mutationFn`, and
`MaintenanceReferenceListsView` asks it for the UI. Reading is open to
anyone signed in — everybody has to see the value on the record in front of
them.

**The seeded Locations list contains junk, and it is NOT tidied.** A literal
`-`, "Q.C." beside "QC", "Q.C. DIGITAL" beside "QC DIGITAL", "HARNESS
DEPARMENT" beside "HARNESS DEPARTMENT". `duplicateHints()` (upper-cased,
non-alphanumerics stripped) flags near-duplicates on the admin screen and
**never merges anything** — which of a pair survives, and what happens to the
rows pointing at the other, is a judgement about real data that a person makes.
A value reducing to nothing (`-`) is deliberately matched against nothing, or
every punctuation-only row would flag every other.

`EQUIPMENT_DEPARTMENTS` / `EQUIPMENT_LOCATIONS` in `types/task.ts` survive as
the SEED the two lists were created from and as the record of what the choice
columns held — they seed the mock reference lists and nothing else. **Don't
wire a picker back to them**, or the demo and the live app offer different
departments.

Pieces: `api/maintenanceRoles.ts` (+ `parseRoles` / `serializeRoles`),
`hooks/useMaintenanceRoles.ts` (`useMyMaintenanceRoles()` and
`useResolveMaintenanceAccess()`), `lib/maintenanceRoles.ts` (the pure gates),
`views/AdminMaintenanceRolesView.tsx` (`/admin/maintenance-roles`).

**`lib/maintenanceRoles.ts` is the ONE place the rules live** — four gates
(`completeWorkOrderGate`, `logPmGate`, `manageSchedulesGate`,
`manageAssetsGate`), each returning `{ allowed, resolving, hint }`. Every
greyed control and every gated `mutationFn` asks the SAME function, so the
disabled button and the write behind it cannot disagree about the rule.

Seven things that are load-bearing:

- **The `tech` role REPLACED an assignee check.** Completing a work order used
  to require being its assignee (or an ARC admin), which refused any tech who
  picked somebody else's job up — ordinary shop-floor behaviour — and bought
  accountability by blocking the wrong people. `CompletedBy` is stamped on
  every completion instead. `lib/maintenanceCompletion.ts` held that rule and
  was **deleted**; its `maintenanceCompletionAccess` (and the
  `claimsOnComplete` explanation) moved into `lib/maintenanceRoles.ts`.
- **Completing an UNASSIGNED work order still assigns it to the completer**, in
  the same PATCH. That is the half of the old rule worth keeping: it's what
  gives the row an owner in every report that reads it, and the hint says so
  even though the answer is yes.
- **Gating is OFF when `MAINTENANCE_ROLES_ENFORCED` is false.** An
  unconfigured list means "everyone keeps what they can do today", never
  "nobody can do anything". Every gate short-circuits to allowed, with a hint
  saying WHY it's open. Tested at both the pure and hook level, and verified
  by deleting the short-circuit and watching nine cases fail.
- **ARC admins always count as maintenance admins**, folded in by
  `maintenanceAccessFrom` rather than checked at each gate — otherwise a list
  nobody holds `admin` on is a door locked from the inside.
- **`admin` implies `tech`.** `Roles` is a CHOICE column and may be
  single-value, so a person might hold exactly one tag; an admin who could
  create PM schedules but not close a work order out would be absurd.
- **`isResolving` is neither yes nor no.** The roles list loads
  asynchronously, so a real tech reads as untagged for a beat. A gate reports
  `resolving` separately and every caller shows a neutral "checking…" instead
  of a denial it is about to withdraw. A gated `mutationFn` never reads the
  render-time flags either — `useResolveMaintenanceAccess()` awaits the list
  through `ensureQueryData`, so a write fired on the first paint can't refuse
  somebody who does hold the role.
- **A failed roles READ refuses the write**, saying it couldn't check and to
  retry. The unconfigured case is handled by `enforced` before that point, so
  a failure here is a genuine fault; granting on error would make the gate
  advisory.

**The `Roles` column's SHAPE is unconfirmed** — Ray created it as a CHOICE
column, and whether it is single- or multi-value (and what casing its values
use) is not known. So nothing depends on it: `parseRoles` takes a CSV string,
a string array (multi choice), a bare string (single choice) or nothing, and
lowercases everything — the same answer `parsePersonField` gives to the
identical single-vs-multi person-column problem. Writes go through
`writeRolesFields`, which tries each shape until one is accepted (a wrong
shape is a hard 400 that leaves nothing behind, item creation included) and
remembers the one that worked. **When the shape is confirmed, that is the one
function to simplify.**

### The asset register (`/operations/maintenance/assets`)

`views/MaintenanceAssetsView.tsx` + `components/AssetEditModal.tsx` +
`lib/assetRegister.ts` (pure). Added 2026-08-31, closing two gaps at once.

**`manageAssetsGate` had a HOLE.** It has always been documented as covering
"the asset register, departments and locations". The two reference lists asked
it from the day they landed; **the asset register did not** — `AssetDetailView`
wrote Asset Status and Responsible Tech through `useSetEquipmentAssetStatus` /
`useSetEquipmentResponsibleTech` with no role check anywhere, so anyone signed
in could mark a machine Down or reassign its owner. Every equipment mutation
in `hooks/useEquipment.ts` now asks the gate INSIDE its `mutationFn`, exactly
as `useMaintenanceReferenceLists.ts` does, and both inline controls disable
with the gate's hint. `useEquipment.guard.test.tsx` pins it — mocking the roles
LIST, not the access resolution, so the real chain runs.

**It lives inside the maintenance module, not under `/admin/*`** (Ray:
"equipment management needs to be available inside maint task, just locked to
admin"). Reading is open to anyone signed in; every write is admin-only.

**Two columns were in SharePoint and had never been mapped**: `AssetTag`
(text) and `CurrentMachineHours` (number). Both are now on `Equipment`, in
`EQUIPMENT_SELECT` and in the mock. `modifiedAt` comes free from Graph's
item-level `lastModifiedDateTime`.

Six things that are load-bearing:

- **Create exists (added 2026-09-01, Ray); delete still doesn't.** An asset
  row used to exist only because the plant bought a machine and someone typed
  it into SharePoint directly — an "Add asset" button on the register now lets
  a maintenance admin do the same from ARC (`useCreateEquipment`, gated by
  `manageAssetsGate` exactly like every other write here; `AssetEditModal`
  reads `asset === null` as create mode). Deleting one still orphans every
  work order and PM schedule pointing at it, so that stays absent — retiring
  is `AssetStatus = "Retired"`. The view test and the modal test both assert
  the delete button is absent (create has its own coverage instead of that
  assertion now); the API has never had a delete function.
- **`currentMachineHours === null` is NOT zero.** Null means the meter has
  never been read; 0 is a reading off a machine just installed. Only the first
  is somebody's job. It matters because that number is what a meter-based PM
  counts against — a reading that never moves is a PM that never comes due,
  silently — so blank renders as "Never recorded" in amber, and the reading is
  editable INLINE from the table rather than only inside the edit form. Making
  somebody open a form to type one figure is exactly how a meter goes stale.
- **A RETIRED asset never "needs attention".** It doesn't need its meter read,
  its tag chased or its department decided; counting it parks permanent,
  un-fixable rows in a queue that exists to be worked to nothing, which is how
  a queue stops being looked at. `assetGaps()` returns `[]` for one.
- **The gap counts are over the WHOLE register, never the filtered view**, and
  each count is a one-click filter to the rows behind it. "190 with no
  department" has to mean the same thing before and after somebody narrows, or
  the number is worthless as a target.
- **`buildAssetUpdateFields` diffs, and never writes lookupId 0.** Zero is the
  UNMIGRATED sentinel (`lib/maintenanceReferences.ts`) — a Department read out
  of the legacy choice column that matches no reference row — and SharePoint
  item ids start at 1, so writing it back is a write of a row that cannot
  exist. Clearing to `null` is still allowed: that is a deliberate edit. The
  guard is unreachable through the picker and is tested directly, because a
  test driven through `assetEditInput` passes with the guard deleted.
- **The "Updated" column is the ROW's Modified date, not the reading's.**
  SharePoint keeps no per-column timestamp, so this is the closest honest
  signal for "is this reading stale" and the tooltip says exactly that. Don't
  relabel it as when the hours were taken.

Department and Location are the two reference lookups: only **Active** values
are offered for a new selection (`referenceOptions`), but a row already
pointing at a retired one keeps it in its own picker — a picker that dropped
the current value would quietly clear the field on the next save.

## EIR triage — chasing a new EIR until someone owns it

A raised EIR belongs to nobody until it has a project reference AND an
engineer, and both used to be chased by someone noticing (Ray, 2026-08-20).
The chain, in `src/lib/eirTriage.ts`:

| When | Who's emailed | What it asks |
|---|---|---|
| Raised with **no** project reference | `EIR_TRIAGE_PROJECT_REVIEWERS` | "Please add a project reference" |
| A project reference **lands** on one that had none | `EIR_TRIAGE_ASSIGNERS` | "Please assign an engineer" |
| Raised **with** a project reference | `EIR_TRIAGE_ASSIGNERS` | Skips the first step entirely |

Each email says what happens next, so a recipient can see they're one link in a
chain rather than the end of it.

Recipients are config, not a list: `VITE_EIR_TRIAGE_PROJECT_REVIEWERS` and
`VITE_EIR_TRIAGE_ASSIGNERS`, comma-separated `Name <email>` or bare addresses,
parsed by `parseRecipientList`. Three named people didn't justify another
SharePoint list and the admin screen that comes with it.

`parseRecipientList`, `withoutActorUnlessEmpty` and `nameList` live in
**`src/lib/recipientList.ts`**, shared with the Gray Market intake alert —
moved there when the second configured list arrived, before there was a copy
to drift.

Five rules that are load-bearing, each with tests:

- **Only the empty → set transition fires the handover.** Swapping one project
  for another isn't a handover and must not re-chase anyone. `projectIdsFromFields`
  returns `null` (not `[]`) when a write doesn't touch project references at
  all — conflating those fires the email on unrelated edits.
- **An EIR that already has an engineer is never chased for one**, however its
  project changes.
- **An EIR missing both is chased only for the project.** The assigners can't
  sensibly pick an engineer without knowing the project.
- **The actor is excluded — unless that would leave nobody.** Not notifying
  someone of their own action is the rule everywhere in ARC, but these are
  work-queue requests: a queue going silent because the only reviewer happened
  to raise the EIR is worse than one redundant email.
- **The project's NAME comes from the Projects cache** (`projectTitleFor`), not
  the EIR — an EIR carries lookupIds only, so without that the email would name
  a number.

Wired in `useCreateEir` (both create paths) and `useUpdateEirFields` (the
handover), reusing the `ChangeEmail[]` + `notifyChangeEmails` machinery so the
wording is unit-testable without touching Graph.

**A test that lies:** the "swapping projects stays quiet" case originally used a
fixture EIR that happened to have a project — and passed with the empty-to-set
guard deleted, because the fixture also had an engineer, so a different guard
was doing the work. It now sets a project and then changes it. If you touch
these guards, check the test fails when you remove the one you're changing.

## Only two people may change an EIR's Project Reference

Hard-coded, in `lib/eirProjectReference.ts` — `EIR_PROJECT_REFERENCE_EDITORS`,
Sheila Horn and Ray White (Ray, 2026-08-25). Deliberately NOT a tag on the EIR
Roles list: setting a project reference is what hands an EIR from "needs a
project" to "needs an engineer" and fires that alert, so it is two named people
rather than anybody holding a role. Changing who needs a code change and a
deploy; that is the point.

- **Detail view only.** The New EIR form is untouched, so whoever raises an EIR
  can still pick a project — the same arrangement as the role-gated EIR fields,
  which lock once the EIR is submitted.
- **Matched through `matchesAnyEmail`**, against every address the account
  carries. A UPN is not a mailbox and in this tenant they differ; comparing
  `account.username` alone is what cost Steven Pirko his EIR role access, and
  here it would grey Sheila out of her own field with no explanation.
- **NOT subject to `enforced`.** That flag exists so a missing EIR Roles list
  can't lock anyone out, and there is no list here to be missing.
- **`MultiSelect` has no `disabled` prop**, so the locked state renders the
  assigned projects as static chips with the hint as a tooltip, rather than
  teaching the shared component a prop for one caller.
- **This rule is documented in `ManualView` but deliberately NOT in the
  changelog** (Ray, 2026-08-25: "Do not show this in the rev notes only in the
  manual"). The usual protocol is every user-visible change gets an entry; this
  is an explicit exception, recorded here so a later tidy-up doesn't "fix" it by
  adding one.

## Only four people may change an EIR's Status or engineer

BusinessIT#45 (Ray, 2026-10-13): Glenn Terry, Brandon Mirto, Sheila Horn —
and Ray. Hard-coded in `lib/eirWorkflowEditors.ts`, the
`eirProjectReference.ts` arrangement, NOT an EIR Roles tag, and NOT subject to
`enforced`.

- **Asked twice.** The detail page (Status `SidebarSelect` disabled + padlock;
  Assigned rendered as static chips) and the board (`planEirStatusDrop`) via
  `useCanEditEirWorkflow()`; and inside `useUpdateEirFields` (any write
  carrying `Status`) and `useSetEirAssignedEngineers` via
  `assertCanEditEirWorkflow()`, which AWAITS `/me` (`resolveMyIdentity`)
  rather than a render flag. An empty identity refuses.
- **Mock mode always allows** — the demo user isn't one of the four. So the
  write guard is only visible from a `USE_MOCK: false` test
  (`useEirs.workflowGate.test.tsx`).
- **The linked-task close is exempt** — `viaLinkedTask: true` from
  `DetailView`'s resolution prompt. Completing a promoted task closes its EIR
  whoever completes it; that's the workflow, not a hand edit.
- **The New EIR form is untouched** — it has no status choice or engineer
  picker.

## The Admin page (`/admin`)

A grid of buttons, one per screen ARC admins look after, grouped by
department, with a search box (Tim, 2026-11-19 — it replaced a column of 17
links down the side of the Admins page; built on the shopfloor-management
branch and brought forward on its own 2026-11-23). `ADMIN_GROUPS` in
`views/AdminHomeView.tsx` is the list, as DATA. **A new admin screen gets an
entry there in the same commit**, wherever its route lives: Harness specs,
Operations "Who's notified" and Fixture Log Roles are inside their
departments and still listed. `AdminHomeView.test.tsx` checks every button's
`to` is a `path=` in `App.tsx` and that nothing the old link list offered
was dropped. The header's Admin tab goes to `/admin`; the Admins list is
`/admin/admins`. **Every admin screen's "Admin →" link goes to `/admin`**,
never `/admin/admins` (that was the hub before `/admin` existed); the same
test reads every `Admin*View.tsx` and fails on a link back to the list. Only
ARC-admin screens belong there — one gated by another
role (MCN Settings, Pricing Roles while in preview) would open to "no access".
**Shop floor settings is NOT on main's list yet** — its route ships with the
shopfloor-management branch, which adds the button when it merges.

## Admin → Quick Links

One shared list (`api/quickLinks.ts`), tagged per row with one of the seven
`DASHBOARD_DEPARTMENTS` (`types/task.ts` — the same array `DashboardView`'s
`SECTION_TITLES` now derives from, so the two can't name a department
differently). Admins manage it at `/admin/quick-links`; every signed-in user
sees the resulting buttons above that department's cards on the Dashboard.

**Deliberately not per-department lists.** The request was for one admin
table with a department field, not seven separate lists to keep in sync —
matching how a single Admins/EIR-Roles-shaped list is the existing pattern
for something small and admin-curated, rather than a list per team.

**On `SITES.engineering`, no default id** — same shape as Admins and EIR
Roles: the list doesn't exist in SharePoint yet, and (unlike EIR Roles'
lockout-safety flag) there's nothing to enforce here, so an unset
`VITE_SP_QUICK_LINKS_LIST_ID` just means the Dashboard shows no Quick Links
anywhere and the admin screen shows a yellow "not configured" notice — never
an error.

**Reordering is up/down arrows within a department, not drag-and-drop**,
even though `@dnd-kit` is already a dependency (used for Kanban status
columns). A short per-department list doesn't need a drag handle to get the
same result, and arrows are reachable by keyboard and a screen reader with no
extra wiring. `SortOrder` is an admin-set integer, unique only within a
department; moving a link swaps its order with whichever NEIGHBOUR is on
that side (`useMoveQuickLink` in `hooks/useQuickLinks.ts`), so a move never
touches a link in a different department or leaves two rows sharing one
order value. A link already first or last in its department just has that
arrow disabled — there's no "can't move further" error.

**The confirmed write is applied to the cache in `onSuccess`, not left to
the background `onSettled` refetch.** `useMoveQuickLink`'s optimistic
`onMutate` patch and its `mutationFn`'s real neighbor calculation are two
separate code paths — one runs against the cache before the write, the
other against a fresh read after it — and without an `onSuccess` reconciling
them, the UI would show only the optimistic guess until an unrelated
refetch happened to land. Caught in review before shipping: an early version
of the reorder test only exercised the optimistic patch (mutateAsync doesn't
await the invalidate it triggers), so it would have passed even if the real
write's neighbor math disagreed with the guess — the test now reads the
mutation's own confirmed pair via `listQuickLinks()` after the mutation
settles, and was verified by reintroducing a direction bug in the neighbor
calculation and watching it fail.

**A department with no configured links shows NO Quick Links row at all** —
not an empty "Quick Links" heading. `QuickLinksRow` (`components/`) returns
`null` on an empty list; the same call as `PlaceholderCard` always sorting
last, applied one level earlier.

**Only a real `http:`/`https:` URL renders as a clickable button.** An
admin-entered value that doesn't parse as one — a bare hostname with no
scheme, a paste gone wrong, or (in principle) a `javascript:` URL — shows as
a visually inert, dashed button with a tooltip explaining why, rather than
either a broken link or a live one to something unintended. The admin form
(`AdminQuickLinksView.tsx`) also refuses to SAVE such a value in the first
place; the render-side check is defence in depth for a row that reached the
list some other way (edited directly in SharePoint).

**Managing is admin-only, enforced in the view AND in every mutation** —
the same defence-in-depth as Admins and CSA Listings. Reading is open to
any signed-in user, since the whole point is that everyone sees the
buttons; the real security boundary remains SharePoint's own list
permissions.

## Admin → Notification recipients

`/admin/notification-recipients` lists every configured recipient list and
checks each address against the staff directory ARC already loads for the people
pickers.

It exists because Glenn Terry didn't receive an "assign an engineer" alert that
Ray received from the same send (2026-08-25). The list and the trigger were both
right; nothing anywhere could tell you whether the ADDRESS was. Mail goes out as
one `sendMail` per recipient, **Graph accepts a message for a mailbox that
doesn't exist**, the bounce lands in the shared mailbox nobody reads, and
`saveToSentItems: false` means there isn't even a sent copy — so a wrong address
in one of these lists is silent for ever.

Two things about `lib/recipientAudit.ts`:

- **It matches the FULL address, strictly — not `sameEmail`.** That helper falls
  back to comparing the local part, which is right for deciding whether to grey
  out a field and exactly wrong here: it would call
  `glenn.terry@altronic-llc.com` a match for `glenn.terry@hoerbiger.com` and
  hide the single most likely fault in a tenant assembled from two companies.
  (`@hoerbiger.com` is retired as of 2026-09-23 — still the example of a wrong
  domain, and GUESTS now supply real ones. See "`@hoerbiger.com` is RETIRED".)
- **An empty directory reports nothing**, rather than every address as missing.
  `useDirectoryPeople` tolerates an empty result, and a slow request must not
  render a screen full of false alarms.

**A new recipient-list const needs a `LISTS` entry here too, in the SAME
commit** — the screen only audits what's in that array, so a new intake/alert
list (like FAIT's, added 2026-08-26) is invisible to it otherwise, silently
missing exactly the kind of address problem this screen exists to catch. Not
caught by any test — Ray caught it by eye ("you did not list them on the
admin notifications section") right after the FAIT alerts shipped.

**Reusing an EXISTING list for a new trigger still needs its OWN `LISTS`
row, not just a folded-in mention.** The EIR Resolved alert (2026-09-04)
deliberately reused `EIR_TRIAGE_ASSIGNERS` rather than adding a new list (see
the EIR status alerts section) — first landed as a sentence tacked onto the
"EIR — assign an engineer" row's `what` text, which Ray immediately caught
as invisible ("the recent email for resolved is not in the list"): a row
LABEL is what someone scans for, and "Resolved" wasn't findable without
reading another row's fine print. Two `LISTS` entries now share the same
`envVar`/`value` (`EIR_TRIAGE_ASSIGNERS`) on purpose — genuinely different
triggers on the same underlying recipients, each worth its own label. That's
why the row `<section>`'s React key is `list.label`, not `list.envVar`:
`envVar` is no longer unique across rows. A reused list gets its own row
whenever the TRIGGER is a different thing someone would look for — a
one-line addition to an existing row's `what` is only fine when it's the
same trigger with slightly more nuance, not a genuinely new reason to email
the same people.

The failure toast for a bad send goes to the ACTOR, incidentally — so when
Sheila's action fails to reach Glenn, Ray never sees it. That's why the check
had to be a screen an admin can open rather than a better toast.

## EIR status alerts — the transitions that need somebody to act

Status changes that raise a work request rather than a notification (Ray,
2026-08-25 for the first two; Ray, 2026-09-04 for Resolved). All were
previously spotted by someone happening to look.

| Transition | Who's emailed | What it asks |
|---|---|---|
| → **Response Accepted** | `EIR_RESPONSE_ACCEPTED_ALERTS` (Sheila Horn, Ray White) | "Please close it" |
| → **Response Not Accepted** | the EIR's **assigned engineers** | "Please revisit and give a more detailed response" |
| → **Response Not Accepted**, no engineer reachable | `EIR_TRIAGE_ASSIGNERS` | "No engineer is assigned" — different wording, see below |
| Resolution → **Resolved** | `EIR_TRIAGE_ASSIGNERS` (Glenn Terry, Brandon Mirto) | "Please review it and decide whether the response is accepted" |
| → **Closed** | `EIR_CLOSED_ALERTS` (Glenn Terry, Brandon Mirto, Sheila Horn), minus anyone the generic note reached | "This EIR is closed" — informational |

Wording lives in `lib/eirStatusAlerts.ts` (pure, returns `ChangeEmail[]`);
`fireEirResponseAcceptedAlert` / `fireEirResponseNotAcceptedAlert` in
`api/email.ts` parse the configured list and send. Both hook into the ONE
`if ("Status" in fields)` block in `useUpdateEirFields` — the only hook that can
write Status, so the sidebar picker, the board drag and the linked-task
completion path are all covered by one call site.

**Resolution → Resolved is a SEPARATE `if ("Resolution" in fields)` block in
the same hook** — Resolution and Status are two different SharePoint columns
that can each be written independently, so this needed its own `to !== from`
guard rather than piggybacking on the Status block's. `fireEirResolvedAlert`
in `api/email.ts` reuses `EIR_TRIAGE_ASSIGNERS` (Glenn Terry / Brandon Mirto)
DIRECTLY, deliberately NOT a new dedicated env var — Ray asked for those two
people by name, and they already review EIRs at this exact point in the
lifecycle (assigning an engineer). This is the one exception to "give every
alert queue its own env var" elsewhere in this file: that rule exists so
re-pointing one queue can't silently re-point another with a different job,
and here there is no other job — it's the same reviewers, asked to do the
next thing in the same review.

Six rules that are load-bearing:

- **`to !== from` is OUR guard.** `"Status" in fields` is PRESENCE, not change.
  The only existing transition test lives inside `buildFieldChangeEmails`, which
  these alerts don't go through, so re-saving the same status would otherwise
  email people about a transition that never happened. The "stays quiet" tests
  use a fixture **already at** the target status — with one starting elsewhere
  they pass whether the guard exists or not, which is the trap this repo has
  already been caught by twice.
- **`"EIR Not Accepted"` does NOT fire the engineer alert.** That status means
  the request was rejected, not the engineer's answer, so "give a more detailed
  response" would be the wrong instruction. Only `"Response Not Accepted"`.
- **THREE cases, three sentences.** Engineers reachable → "revisit and give
  more detail". Nobody assigned → "no engineer is assigned". Assigned but not
  reachable → *"the assigned engineer couldn't be asked"*. That third sentence
  exists because the first version sent the second one: a `Person` with no
  mailbox is indistinguishable from an empty list once the unmailable are
  filtered out, so an EIR that DID have an engineer told the assigners it
  didn't — pointing them at replacing an engineer who was already on it
  (caught in review, 2026-08-25).
- **The actor is excluded STRICTLY from the engineer alert**, unlike the
  accepted-response queue. An engineer marking their own response Not Accepted
  doesn't need an email telling them to revisit it and naming them as the
  person who rejected it; `withoutActorUnlessEmpty` would have sent exactly
  that when they were the only engineer. Instead it falls through to the
  assigners, so somebody other than the actor hears about it.
- **The generic status note is deliberately NOT suppressed.** The specific
  alerts go only to the people who must act, so dropping the generic one would
  stop the REPORTER hearing that their own EIR was accepted. Some people get
  two emails: one says what happened, one says what to do.
- **Its own env var**, `VITE_EIR_RESPONSE_ACCEPTED_ALERTS`, not a reuse of
  `EIR_TRIAGE_PROJECT_REVIEWERS` — the default pair is identical today, but that
  list is the "missing project reference" queue and re-pointing it must not
  silently re-point this. It is wired in `deploy.yml`; a `VITE_*` var absent
  from that named allowlist can never be set in production (see v0.112.6).
- **Undo sends no retraction.** `buildUndo` calls the bare `updateEirFields`
  API rather than the mutation, so undoing a mis-drag to Response Accepted
  leaves Sheila with a "please close this" email and nothing to correct it.
  Pre-existing for the generic status alert; more consequential now, and stated
  rather than silently accepted (Ray, 2026-08-25 — accepted as-is).

**→ Closed (BusinessIT#44, 2026-10-13)** has its OWN env var,
`VITE_EIR_CLOSED_ALERTS` (in `deploy.yml` and its own `LISTS` row) — not a
reuse of `EIR_TRIAGE_ASSIGNERS`, which carries Ray and is the "assign an
engineer" queue. The generic status note still reaches watchers + engineers +
reporter; `fireEirClosedAlert` takes them as `alreadyNotified` and drops them
BEFORE `withoutActorUnlessEmpty`, the FAIT closed-alert rule, so nobody gets
two emails. It fires on the linked-task completion path too.

## @-mention email notifications

When a user posts a comment with `@SomeoneName` chips (picked from the mention dropdown in CommentComposer), the app POSTs `/users/{shared-mailbox}/sendMail` for each mentioned person. The mail comes from the configured shared mailbox via Send-As, so every recipient sees a consistent "From" address rather than the sender's personal mailbox.

**Recipients = every watcher + every @-mentioned person** (computed by
`commentNotifyRecipients()` in `src/lib/mentions.ts`), deduped by email, **minus
the comment's author** — even if the author is a watcher — **unless the author
explicitly @-mentioned themselves**. Each recipient carries a `reason`:
`"mentioned"` people get the "You were mentioned…" email; `"watching"` people get
a "New comment on…" variant. Mentioning someone still auto-adds them as a watcher
(so they keep getting future comment emails). Comment **edits** notify only the
*newly* added mentions, not all watchers.

This fires for comments on **six entities** — Engineering tasks, EIRs, Operations tasks, panel orders, panel tasks and build-request parts — wired in each of `useTasks` / `useEirs` / `useOperationsTasks` / `usePanelOrders` / `usePanelTasks` / `useBuildRequests` onSuccess → `notifyMentions()` in `src/api/email.ts` (20 call sites, all fire-and-forget). The HTML template (`renderMentionEmail`) is shared and parametrised on `kind: "task" | "eir"` (wording, callout label, and the "Open this task/EIR" button). Design notes: the header bar is **Cooper Red** (a near-black header gets washed to muddy grey by Outlook dark mode; saturated red survives), with the ARC wordmark + intro + tagline; the button URL is built from `import.meta.env.BASE_URL` so it keeps the `/altronic-arc/` Pages sub-path. The Report-issue email (`src/api/errorReport.ts`) shares the same red-header styling.

**One-time setup for the shared mailbox (Exchange admin task):**

1. Create the shared mailbox in the Exchange admin centre (the app uses `automation@altronic-llc.com`).
2. Under **Mailbox delegation → Send As**, add every user who can post comments.
3. In the Entra ID app registration, ensure `Mail.Send.Shared` is included in the requested scopes (already in `src/auth/msalConfig.ts`). The first user to send mail will trigger an admin-consent prompt for this scope — an admin needs to consent.
4. Set the repo variable `VITE_SHARED_MAILBOX` to the mailbox address.

If `VITE_SHARED_MAILBOX` is unset, the app falls back to a console.warn (real mode) or console.info (mock mode) — no mail goes out, comments still post normally.

**A send that FAILS is no longer silent** — see "Mail that doesn't send says so" under Cross-cutting rules. Step 2 above (Send As per user) is the one that bites in practice: a person who was never added notifies nobody, and before the toast existed nothing anywhere said so.

### Out of office — shown in the comment box, before Send (BusinessIT#4)

Brandon Mirto: the Power Apps app sent mail AS the commenter, so automatic
replies reached them; ARC sends from the shared mailbox, so they land there
unread. Now a line above every comment box says who the comment will email
that is out of office (`components/OutOfOfficeNote.tsx`, `hooks/useOutOfOffice.ts`,
`api/mailTips.ts`, rules in `lib/outOfOffice.ts`). Built 2026-11-25. It was
first an after-send toast; Tim asked for before-Send, so the toast was removed
— don't bring both back, or people are told twice.

- **The scope is `MailTips.ReadBasic.Shared`** (`mailTipsScopes`), NOT
  Mail.Read. The Graph docs list Mail.Read as "least privileged", but it reads
  the signer's inbox; Exchange's own refusal (tested with the az CLI token)
  named MailTips.ReadBasic.Shared as accepted, and it is user-consentable.
  Plain `MailTips.ReadBasic` is not a delegated scope on the Graph service
  principal. Asked SILENTLY, like `directoryScopes`, never in `graphScopes`.
  **It must be added to ARC's app registration** (and ideally admin-consented)
  before the line ever shows; until then the call fails and nothing is shown.
- **Looked up when someone becomes relevant, never as a company-wide sweep.**
  A daily all-directory cache was considered and turned down (Tim agreed):
  replies change during the day, a morning copy misses the sick-day case, and
  storing everyone's reply in localStorage leaves it on shared PCs.
- **Each PERSON is cached in memory for 15 minutes** (`MAIL_TIPS_CACHE_MS`),
  "not away" included, so adding a mention asks only about the new name. A
  failure pauses asking for 15 minutes. `findOutOfOffice` never throws.
- **Who is checked**: mentions from the moment they're picked, while their
  `@Name` is still in the text; the page's `notifies` (watchers + assignees,
  `commentAudience(...)` with the same arguments the page's add-comment hook
  gives `commentNotifyRecipients`) only once something is written, so opening
  a page costs nothing; on a reply, also the person replied to. **Never the
  signer** — `findOutOfOffice` drops every address `resolveMyIdentity()` has.
  Copies to a linked record (task / BR mirrors) are not checked.
- **Every comment box must be given `notifies`** — the composer AND the
  thread. `views/commentOutOfOffice.wiring.test.ts` reads all 25 files; a new
  comment box belongs in its list. Customer Notes (mentions only) passes none.
- **The hook is plain state, not React Query**: the composer renders in many
  places with no query client, and it sets state only when the set of away
  people changes, so the usual "nobody away" never re-renders the box.
- **Only replies active NOW count** (blank message = off; a start in the
  future or an end in the past is skipped; times asked in UTC); a recipient
  Exchange answers with an `error` is skipped. Demo mode: the synthetic
  Marcus Webb is always away.

UNVERIFIED until the scope is on the app registration: a real successful call,
what Exchange returns for a scheduled-not-started reply, and for a guest's
external address. Pinned in `lib/outOfOffice.test.ts`,
`api/mailTips.real.test.ts`, `components/CommentComposer.outOfOffice.test.tsx`
and the wiring test — each guard verified by removing it.

### One email per reason, Bcc'd — not one per person

Every recipient used to get their own `sendMail`, one after another, so a
comment on an item with a dozen watchers took several seconds to send, and
**closing or reloading the tab part-way cancelled the rest with nothing logged
anywhere**. Alexandra Russell's mention of Jerrod Waldron and Thomas Westbrook
on EIR 1205 (2026-10-26) never arrived, while Glenn Terry, the first watcher in
the loop, got his. Watchers sorted first; the mentioned people were last.
SPA navigation never cancelled anything; only an unload did. Now
(`api/email.ts`, both `notifyMentions` and `notifyChangeEmails`):

- **A comment sends one message per REASON** (mentioned, replied, assigned,
  submitted, edited, watching), in that order, so the people somebody is
  waiting on go first. A change alert merges emails that are identical apart
  from the greeting (subject, headline, detail, actions), so a builder that
  words one person's email differently still sends them their own.
- **Several people go in `bccRecipients`, never To or Cc.** Nobody sees the
  list, and nobody can reply-all from `automation@`, which nobody reads. A
  message to ONE person keeps `toRecipients` and the "Hello Name" greeting;
  several get "Hello,". `recipientName` in the renderers is `string | null`
  for this.
- **At most `MAX_RECIPIENTS_PER_MESSAGE` (100) per message.** Exchange
  Online refuses past 500 by default.
- **A failed message fails everyone on it.** `MailSendResult` still lists
  addresses, so the toast still names who missed out.
- **`beforeunload` asks before leaving** while a send is in flight
  (`warnIfSendingOnUnload`). Browsers show their own wording.

**`fetch` keepalive was considered and NOT used.** It would let a send survive
the unload, but a keepalive request that needs a CORS preflight (Graph's
`Authorization` header does) was refused outright by Chrome for years, and
whether today's browsers allow it was not verified. Getting it wrong fails
EVERY notification, and a POST can't safely be retried without keepalive in
case it was sent. Verify it live before adding it.

A test that reads who an email went to must read `bccRecipients` as well as
`toRecipients` — see `email.grouped.test.ts` and
`email.buildRequestProduction.test.ts`.

### One Outlook conversation per item — the subject is the ITEM, not the event

BusinessIT#7 (Brandon Mirto; built 2026-10-12, Tim). Every email about one
item groups into a single Outlook conversation. `lib/emailThread.ts` holds the
rules and applies them in BOTH send paths in `api/email.ts`
(`threadingFor` + `threadedMessage`), so no builder or hook knows about it.

**What groups was MEASURED, not assumed** — five rounds of test sends from the
shared mailbox to Tim's Exchange Online inbox, read in new Outlook with
conversation view on. `/dev/email-grouping-test`
(`views/DevEmailGroupingTestView.tsx`, dev-only) still sends the final shape,
so re-run it before changing anything here:

| Tried | Grouped? |
|---|---|
| Identical subject alone | no |
| Shared `PidTagConversationIndex` (`Binary 0x0071`), different subjects — with or without `PidTagConversationIndexTracking` | no |
| …plus a shared `PidTagConversationTopic` (`String 0x0070`) | no — Exchange takes the topic from the subject |
| `In-Reply-To` / `References` (MAPI `0x1042` / `0x1039`) to a root, the root sent first, saved to Sent Items or not | no — they arrive, and Exchange still starts a fresh `Thread-Index` |
| **Shared index AND identical subject** | **yes** |

So every email about an item carries:

- **The item's title as the SUBJECT** — the same string whatever happened.
  `emailThreadFor(target)`: `kind:id` as the key, `target.title` (one line)
  as the subject.
- **The SAME conversation index** — 22 bytes, a fixed date
  (`THREAD_INDEX_DATE`) plus the first half of a SHA-256 of `arc:kind:id`, no
  reply block, no tracking flag. A pure function of the item, so any sender
  produces the same bytes without knowing what went out before. **Never change
  `THREAD_INDEX_DATE` or the hash input** — every open conversation would split.
- **What happened as a hidden preview line** (`previewLineHtml`) at the top of
  the body — what used to be the subject. Outlook shows it under the subject;
  the visible email is unchanged. `ChangeEmail.subject` and `sendOne`'s wording
  therefore still say "Status changed on …" — they are the SUMMARY now, and
  only become the subject for an email that doesn't thread.

Five things that are load-bearing:

- **Every call site for one kind must build the SAME title**, or its emails
  split into two conversations. An audit on 2026-10-12 found Build Requests
  with three spellings ("BR-12", "BR-12 — title", the mirror's own); they all
  go through `buildRequestEmailTitle` now. A build request PART goes through
  `buildRequestPartEmailTitle` — "672255-01 on BR_2026-0081 — name", since one
  part number can sit on several open requests (BusinessIT#56). It reads the
  parent from the cache or `ensureQueryData`, best-effort; with no parent it
  falls back to the part number alone. A new email about an existing kind
  reuses that kind's existing label — check its other call sites.
- **`target.thread` overrides the default.** An `EmailThread` files the email
  under ANOTHER item's conversation: a quote component's comments go to the
  quote (the old quote component threads did), and a quote-to-task email to the
  quote. **`thread: null` opts out** — the two parts-list requests, which
  aren't about one part. (The EIR-promotion email and the PM-schedule alert
  used overrides until v0.218.0; both are now sent with their OWN kind, `eir`
  and `scheduledMaintenance`, whose default keys are the ones they used, so
  no open conversation split.)
- **`id: 0` never threads**, nor does a blank title — `emailThreadFor`
  returns null and the email keeps its summary as its subject.
- **Renaming an item starts a new conversation.** Accepted (Tim): an id-only
  subject never splits but is much harder to scan.
- **No Web Crypto, no index** — `threadingFor` catches and sends ungrouped
  rather than not at all. A notification must never fail for its grouping.

`api/email.threading.test.ts` pins the guarantee in real mode across both
paths — a comment and a status alert on one item share subject AND index —
and was verified by removing the index and watching it fail.

### Task, EIR and build request emails: three blocks (BusinessIT#67)

Valerie Sweeney (Feature Request #41): an email should say what it's about
before it's opened. Decided with Tim, 2026-11-06, from mock-ups of every
email (the "ARC Email Cut Sheet" Claude Doc). A target may carry a
**`context`** (`lib/emailContext.ts`, on `MentionTarget` and `ChangeTarget`);
when it does, `renderEmailShell` draws three blocks under the greeting:

1. **The card** — the item's number and title, with `context.above` on a line
   above it as a link: a task's **Parent task**, a build request's linked
   **Task**.
2. **What's new** — the headline (who did what), then the comment / change /
   request. Always ABOVE the description, so a phone shows it first.
3. **Description** — `descriptionExcerpt` (lib/changeAlerts.ts, the 600-char
   word-boundary cut the assignment email already used, renamed from
   `assignmentDescriptionExcerpt`), with "Read the full description in ARC"
   only when it was cut. A build request has no description column, so
   `context.details` (product, type, sample phase, quoted ship date, customer,
   blanks dropped) fills this block instead.

Rules that are load-bearing:

- **Only Engineering tasks, EIRs and build requests carry a context**
  (`taskEmailTarget`, `eirEmailTarget` in useEirs, `brEmailTarget` in
  useBuildRequests, and `audienceFor` in useCommentMirror for the mirrored
  copies). Every other email keeps the single-message layout, pinned in
  `api/email.context.test.ts`. Build request PART emails were left alone
  (Tim). Operations tasks weren't asked for.
- **The subject never changes** — the parent is NOT in it (Tim): a moved task
  would start a new Outlook conversation, and subjects would run long.
- **The assignment email doesn't repeat the description**: with a context,
  callers pass `details: { dueDate }` only, so the due date sits in What's new
  and the description in its own block. `AssignmentDetails.description` is
  optional for this; Operations tasks still pass it.
- **A build request's linked task is read from the cached task list**
  (`["tasks","list"]`, else the recent preview). The mention scanner keeps it
  mounted on every page; when it isn't cached the card has no Task line.
- **The EIR promotion email is the EIR's** — card, description and
  conversation — with the new task named as a link in What's new and the
  button pointed at it (`link`). It used to be the task's card and button
  under the EIR's subject.

**The potting alert is the deliberate odd one** (`sendOpenAlert`): the
standard layout, but NO button (everything is in the email), everyone in
**To** so Reply all reaches the list (Tim: they discuss a sample by email),
a footer inviting Reply all instead of "Do not reply", its own subject, and
failures reported like every other send. It runs in the background so the
sample's save no longer waits on mail.

**A PM schedule is its own email kind, `scheduledMaintenance`** ("PM
schedule", button "Open this PM schedule"). As `maintenanceTask` the email
said "this work order" and its button opened the work order with the
schedule's id. `KIND_SEGMENTS.scheduledMaintenance` is
`/operations/maintenance/schedules/:id`, which `PmLibraryView` reads as "show
just this schedule" (retired included, filters hidden, Show all link).

## Theming

**`color-scheme` is declared on `:root` (light) and `.dark` (dark), beside the
theme tokens.** It is the ONLY lever over how the browser paints NATIVE UI —
the list a `<select>` opens, scrollbars, date and number spinners. None of
that is reachable from CSS: styling the `<select>` element does not touch the
popup it opens.

ARC declared no `color-scheme` at all until 2026-09-22, so every native
control rendered with the LIGHT palette in both themes. It surfaced when the
date picker gained month/year dropdowns and Ray hit black-on-white options
over the dark calendar panel — but it had been true of every native control
all along.

**It must live in those two rules**, not once on `html`: ARC switches theme by
toggling a `.dark` class, so a single static declaration could never change
with it. Anything that adds a third theme adds a third `color-scheme`.

**Not covered by a test, deliberately.** Vitest runs with `css: false` and
jsdom computes no user-agent styles, so neither the declaration's effect nor
the CSS text is observable from a test — a `?raw` import of a `.css` file
returns an EMPTY STRING, since Vite's CSS pipeline intercepts it first (tried,
2026-09-22). `DateField.test.tsx` pins the half that IS observable: the
selects' own `bg-surface` / `text-fg` classes.


Two themes, light and dark, controlled by a `.dark` class on `<html>`.
All colours flow through CSS variables defined in `src/styles/globals.css`
and exposed to Tailwind as `bg-bg`, `text-fg`, `border-border`, etc.
Adding a new colour means adding a CSS var first and then a `--color-*` entry
in the `@theme` block at the top of `globals.css`.

### Tailwind 4 — configured in CSS, kept looking like Tailwind 3

ARC moved from Tailwind 3 to 4 on 2026-10-19 (the npm audit chore; the only
fix for the braces → micromatch → chokidar advisory chain). There is **no
`tailwind.config.js` or `postcss.config.js` any more**: the theme lives in
`@theme` in `src/styles/globals.css`, and Tailwind runs as the
`@tailwindcss/vite` plugin. The `@tailwindcss/upgrade` codemod did the class
renames; the rest was made deliberately so nothing on screen moved.
Screenshots of nine screens, both themes, desktop and phone width, plus three
open modals, compared pixel for pixel with Tailwind 3: identical except the
detail-page titles (below). Four things in `globals.css` hold that, and each
is a silent visual change if removed:

- **The custom rules (`.input`, `.select`, the h1/h2/h3 font, `.comment-html`,
  `.mention`, the scrollbars) sit in `@layer utilities`, AFTER Tailwind's
  own.** Tailwind 3 emitted them as plain CSS after the utilities, so
  specificity then source order decided. Unlayered in v4 they would beat
  EVERY utility, `hover:`/`focus:`/`dark:` included; in `@layer components`
  every utility would beat them. Checked in the built CSS, not assumed.
- **Text sizes keep v3's ABSOLUTE line-heights** (`--text-xs--line-height:
  1rem`, …). v4 writes them as ratios, which render the same on the element
  but INHERIT differently: a `text-[10px]` chip in a `text-xs` row went from
  16px to 13.3px, shrinking every badge in every list. This one change took
  the screenshot diff from up to 20% to zero.
- **`@custom-variant hover (&:hover)`** — v4 fires `hover:` only on devices
  that can hover; v3 also showed it on a tap.
- **Preflight compat in `@layer base`**: border colour gray-200 (not
  currentColor), buttons `cursor: pointer`, placeholders gray-400.

What DID change, accepted: **an explicit `leading-*` now beats a responsive
`sm:text-*`**. The twelve detail-page titles are `text-xl leading-tight
sm:text-2xl`; v3 let `sm:text-2xl`'s line-height win (32px), v4 honours
`leading-tight` (30px). 2px tighter, and what the class list said all along.

**`translate-*`, `scale-*` and `rotate-*` set their OWN CSS properties**
(`translate`, `scale`, `rotate`), not `transform`. The built-in
`transition-transform` lists all four, so it works; a hand-written
`transition-[transform,…]` does NOT, and the element jumps instead of
moving. Name `translate` in an arbitrary transition list, and check
`propertyName === "translate"` in a `transitionend` handler. Found on the
footer slide (2026-11-19), by sampling the position in headless Chrome
every 80ms — a screenshot can't show motion.

Two syntax changes worth knowing: **the important modifier is a SUFFIX**
(`w-20!`, not `!w-20`; the prefix still works but is deprecated), and
renamed scales (`shadow-sm`→`shadow-xs`, `rounded`→`rounded-sm`,
`outline-none`→`outline-hidden`, `ring`→`ring-3`). **The codemod also
rewrote those words in PROSE** — "the ring", "rounded to the cent", "on blur"
in changelog entries, test names, comments and the manual — so if it is ever
run again, read every changed line that isn't a class string.

Browser floor is now Safari 16.4+, Chrome 111+, Firefox 128+.

The accent colour is Cooper Red (`#CB2C30`). Cooper brand secondary colours
are available as Tailwind classes (`text-cooper-green`, `bg-ajax-yellow`, etc.).

## PWA / home-screen icon

Until 2026-08-26 there was no web app manifest and only a bare
`<link rel="icon">` pointing at `public/favicon.svg`. Without a manifest
declaring real icons, "Install app" / "Add to Home Screen" doesn't use that
SVG at all — the browser falls back to a generated placeholder: a flat
colour square with the site's first letter ("A"). That's the icon Ray
reported as "not nice."

Fixed with:

- **`public/manifest.webmanifest`** — name, short_name, theme_color
  (`#CB2C30`), and an `icons` array covering both `"any"` (192/512) and
  `"maskable"` (192/512) purposes. `start_url` and `scope` are `"."`, and
  every icon `src` is a bare relative path (`icons/icon-512.png`, no leading
  `/`) — both resolve against the MANIFEST's own URL, which already carries
  the GitHub Pages sub-path, so this works in dev (`/`) and production
  (`/altronic-arc/`) with no env-specific branching.
- **`public/icons/*.png`** — generated, not hand-drawn, by
  `scripts/generate-pwa-icons.mjs` (needs the `sharp` devDependency) from the
  same spark-mark path `Brandmark.tsx` and `favicon.svg` already use: white
  mark on a Cooper Red square. Two variants:
  - **plain** (mark ~70% of the canvas) — favicon PNGs, `apple-touch-icon`,
    and the manifest's `"any"` icons. iOS fills a transparent apple-touch
    icon with black, which would look wrong, so this one needs the opaque
    red background regardless.
  - **maskable** (mark ~50% of the canvas) — Android's adaptive-icon mask
    can crop a maskable icon to any shape (circle, squircle, …), so its
    content has to sit inside the centered ~80% "safe zone" or a crop clips
    it. The plain variant's tighter mark would lose its points to a circular
    mask.
- **`index.html`** — `<link rel="manifest">`, `<link rel="apple-touch-icon">`,
  two PNG `<link rel="icon">` fallbacks alongside the existing SVG one (some
  browsers still prefer a raster favicon over SVG), and the
  `apple-mobile-web-app-*` meta tags iOS reads for its own icon/title.

**Re-run the generator if the brand mark changes**: `node
scripts/generate-pwa-icons.mjs`. It's deterministic — same mark path in, same
seven PNGs out — so there's nothing to hand-tune afterward.

## Cross-cutting rules (each one is here because a bug taught it)

These apply app-wide, not to one department. They were all learned from a real
report, and each has tests pinning it — if you change one, expect a test to
argue with you.

### Frontend changes are checked by EYE, not only by tests

jsdom computes no layout, so "these fields line up", "nothing overlaps" and
"it reads in dark mode" can't be asserted by Vitest. Before calling a UI
change done, screenshot it from the running dev server:

```
VITE_USE_MOCK=true npx vite --port 5180          # in the background
node scripts/screenshot-page.mjs http://localhost:5180/<route> '<css selector>' out.png [light|dark]
```

`scripts/screenshot-page.mjs` (Ray, 2026-10-14) drives the installed Chrome
headless over the DevTools protocol — Node's built-in `fetch` + `WebSocket`,
no Playwright or Puppeteer — presses **Continue as Demo User**, routes
in-app (a reload would lose the in-memory demo sign-in), waits for the
selector and captures just that element; the image can then be read back and
looked at. Three things it had to learn:

- **Click the demo button until the sign-in page is GONE**, not once on a
  timer. The page only appears after MSAL settles, and a single timed click
  missed about half the time.
- **`--remote-debugging-port=0`**, read back from `DevToolsActivePort`. A
  fixed port collides with the previous run's Chrome still shutting down.
- **The theme is `localStorage["aets-theme"]`**, set before the app renders.
  Check light AND dark — native controls and tinted panels differ between them.
- **`SHOT_HEIGHT=900`** sets the window height (default 1600, which hides a
  dialog too tall for a laptop screen — the Pull Test form's was, 2026-11-17).
- **`SHOT_WIDTH=768 node scripts/…`** checks another width — EMULATED through
  the DevTools protocol, because headless Chrome won't open a window narrower
  than ~500px, so phone widths (360, 390) are real. Every run reports when the
  PAGE scrolls sideways ("WARNING: the page scrolls sideways by 55px") — the
  house rule a screenshot of one element can't show. Sweep a few widths
  (390, 768, 1024, 1300, 1600) after a layout change.
- **`SHOT_CLICK="Price calculator"`** presses a button (by aria-label or text)
  before capturing — for a dialog or menu that only exists once opened — and
  **`SHOT_TYPE='{"COGS":"12"}'`** fills inputs by aria-label the way React
  sees typing. **`SHOT_THEN_CLICK="Look up"`** presses a second button AFTER
  the typing (and says if it was disabled), and **`SHOT_WAIT_MS=1500`** waits
  for the result.
- **`SHOT_STORAGE='{"arc-open-items":[…]}'`** seeds localStorage before
  sign-in (a non-string value is stored as JSON) — how to start a page with
  tabs kept open, or any other remembered choice.
- **Page errors are printed** after the capture (exceptions, `console.error`,
  `console.warn`) — a screenshot alone can't show why something didn't
  happen.

### The footer can be slid away — `data-fixed-footer` only while it's shown

BusinessIT#77 (Alexander Masgras, 2026-11-19): the fixed footer covered the
bottom of the page. An arrow at its left slides it off (`-translate-x-full`
+ `invisible`, so it leaves the tab order); a tab at the bottom left brings it
back. Plain `useState` in `Footer` — gone until pressed or the page reloads,
never remembered, so nobody loses the version and access notices for good.
Two things read the footer's position and both key on `data-fixed-footer`,
which is dropped while it's hidden: dropdown placement (`visibleBottom` in
`SearchableSelect`) and `useFitToWindow`. Toggling dispatches a `resize`
event so fitted tables measure again. A new "stay clear of the footer"
reader must query `[data-fixed-footer]`, not `footer`.

### The header fits every width — labels at 2xl, the buttons wrap below

Found 2026-10-15 with the screenshot sweep above: at 1300px the header's
buttons showed their text labels (from `xl`, 1280px) and pushed the whole page
55px sideways, and at 768px the one-row header overflowed by 149px. Two rules,
in `Header.tsx` / `NotifyAppManagerButton.tsx`:

- **Button labels (My Agenda, Refresh, Suggest a feature, Report issue) show
  from `2xl` (1536px)**; below that they're icon-only, each with a `title`
  and an `aria-label`, as they always were on smaller screens. A new header
  button follows the same `hidden 2xl:inline` label and keeps both.
- **The header row is `sm:flex-wrap`**, so when it can't fit, the button
  group drops to a second line (right-aligned by its `ml-auto`) instead of
  widening the page. Re-run the width sweep after adding anything to it.

A `data-testid` on the section being changed makes a stable selector. There
is no app-UI design skill installed in this environment (the `artifact-*`
skills are for published Artifact pages, not ARC's screens); the rules below
and this screenshot loop are what stands in for one.

### A row of form fields shares ONE grid: label row, control row, hint row

Ray, 2026-10-14, on the pricing workbench: four fields side by side didn't
line up, because one column put a toggle where the others had a label (taller,
so its input sat lower) and another held Yes/No pills (a different height
from an input). `FieldColumn` (with `FieldLabel`) in `components/pricingAtoms.tsx` is the
pattern: every field is three rows, each a FIXED height —

- **label row `h-6 items-end`** — a plain label, or a compact control sized
  to fit (the Target GM / List price toggle is `h-6`, `text-[11px]`);
- **control row `h-9 items-center`** — inputs are `!h-9`, pills centre in it,
  a `$` / `%` affix sits beside;
- **hint row** — free height, `max-w-[16rem]` so a long hint wraps rather
  than widening its column.

Put the row in `flex flex-wrap items-start`. A control that takes the
label's place must be a `<div>` with the input named by `aria-label` — a
button inside a `<label>` steals its click (the `SearchableSelect` nesting
lesson). Reach for this whenever fields sit side by side, and check it with
the screenshot above, since no test can.

### Detail pages read; a card's Edit button writes

Gray Market requests and ECNs both used to edit field by field: an "Edit" link
per text column that swapped it for an input with its own Save, next to choice
columns and checkboxes that committed the moment you touched them. One card
carried half a dozen edit affordances in half a dozen places, under two
different rules about when a change was saved (Ray, 2026-08-19: *"the edit
button locations do not make sense"*).

Now **the page is read-only and each card header has ONE Edit button**, behind
which sits `src/components/FieldEditModal.tsx` — shared, not copied per
department, because two editors is how a fix reaches only one of them. It's
descriptor-driven like everything else on those pages: a view maps its own
field descriptors to `EditableFieldSpec[]`.

Three things to preserve:

- **Only changed fields come back.** `onSave` receives just the keys that
  moved. On Gray Market that's load-bearing rather than tidy: several stored
  choice values have drifted outside their column's choice list, and
  re-sending one makes SharePoint reject the whole PATCH — the same reason
  Visit Reports diffs its writes.
- **Rich-text columns are handed over as PLAIN TEXT.** The caller converts
  (`toPlainTextForEditing`) before opening and converts back through its
  field-patch helper on save. Editing raw `<div class="ExternalClass…">` in a
  textarea is how that markup gets corrupted.
- **Drafts are seeded once.** The list behind the page refetches on its own
  cadence; re-seeding from it would wipe whatever is half-typed.

A new card of fields on either page needs no new editor — add the descriptors
and point the Edit button at the section.

### A short choice list is pills, never a dropdown or a checkbox

`src/components/ChoicePills.tsx` is the control for any choice set of
`MAX_PILL_OPTIONS` (3) or fewer — Yes/No, Yes/Pending, Pass/Fail, In
Process/Yes/No. `YesNoField.tsx` is a thin wrapper over it for real boolean
columns.

Two complaints produced this, a day apart:

- A bare checkbox left people reading a tick to work out what it meant, with
  no visible "No" to choose (Ray, 2026-08-19).
- Two or three options behind a dropdown cost a click to open, a read to find
  the option you already knew you wanted, and a second click to pick it (Ray,
  2026-08-19: *"make sure all yes no are selections throughout the apps and
  modals. Easy to toggle."*).

The rule lives in the renderers, not at each call site: `FieldEditModal`,
`EcnFormModal` and `GrayMarketRequestFormModal` all send a `choice` field to
pills when it has ≤ 3 options and to `ChoiceSelect` otherwise, so a new
descriptor gets the right control automatically.

Four things to preserve:

- **Blank is usually a real state.** Most of these are TEXT columns where the
  majority of rows have never been answered, so the pills carry a **Not set**
  option (`allowUnset`). Without it, opening a record and saving quietly
  answers a question nobody had answered. A field the list marks *required*
  (Gray Market's Testing Required on create) omits it — nothing is selected
  until it's picked, and validation catches the empty.
- **`allowUnset` forces the literal "No".** On a real boolean column No IS
  blank, so No and Not set would share a value and both light up. A column
  needing a distinct "not answered" is a text/choice column by definition.
- **Stored casing varies** — older rows carry `yes` / `no` lower case — so
  matching is loose and the canonical form is written back.
- **A pill group can't sit inside a `<label>`**: its options carry their own
  labels, which nest and steal the click. Wrappers are `<div>`s (the `plain`
  prop on each form's `Field`), and neighbouring controls name themselves with
  `aria-label`.

**What deliberately stays a checkbox:** the PCB task checklist
(`PcbChecklistCard`) and the Build Request Items PCB/Harness checklists
(`BuildRequestItemCard`). Those are 13 and 17 boolean columns rendered as a
progress list you tick as you go — turning them into 30 radio pairs would make
them harder to use, not easier, and a checklist is not a Yes/No question. The
description checklists, the comment "notify everyone again" option, and the
EIR role tags are UI affordances, not stored Yes/No fields, and stay as they
are too.

### A lookupId is valid on ONE site — `ensureLookupIds` re-resolves, always

**This bug was reported twice and shipped past the test suite both times.** It
is the single most expensive trap in this repo's person handling, so it is
written down at length.

Every SharePoint site collection has its own hidden User Information List, so
**a lookupId is only meaningful on the site it was resolved for.** Id 88 is one
person on Engineering and a different person — or nobody — on PMO, the panel
team site, or Sales.

**`useCurrentUser()` always resolves against the ENGINEERING site**
(`SP_SITE_URL`, via `resolveCurrentUserLookupId`). It is the app-wide identity
and cannot know which list a caller is about to write. Every cross-site create
then passes that `Person` straight in as the requestor / assignee /
creator-watcher.

`ensureLookupIds` used to open with `if (p.lookupId) return p;` — treating an
incoming id as already-verified. So the Engineering id was written to another
site's person column, and on the next read resolved, against *that* site's
directory, to whoever holds that number there. **Nothing anywhere reported a
fault**: SharePoint accepts the write, and the value reads back as a real
person.

| Reported | Symptom |
|---|---|
| 2026-09-03 | Panel QC — created an issue, added one watcher, an unrelated third person appeared |
| 2026-09-16 | Gray Market Requests — Adele raised a request and **James Henson was added as a watcher**, having had nothing to do with it |

The first was fixed **locally**, with a private `forSiteResolution()` helper in
`panelQcIssues.ts` that stripped incoming ids. That helper is now **deleted**:
the second report was the identical bug in a module that never got the patch,
and **eight modules across four non-Engineering sites had it** — Gray Market
Requests, Operations tasks, Panel orders, Panel tasks, Suppliers, Supplier
Contacts, Supplier Issues and the CRM's Customer Notes.

**The fix is in the shared resolvers** (`api/siteUsers.ts`), so it reaches all
of them and the NEXT cross-site list is correct without anybody remembering:

- **`ensureLookupIds`** and **`resolvePeopleLookupIds`** (which had the
  identical early return) now **re-resolve by email against their target site
  and ignore whatever lookupId arrived.** Re-resolving an already-correct id
  returns the same number back — slightly more work, always right.
- **An unresolvable person has a foreign id DROPPED**, not passed through.
  Writing it would name the wrong person silently, which is strictly worse than
  the caller's existing "drop unresolved" / "refuse the write" path.
- **A person with NO email keeps the id they arrived with.** That is the
  legitimate case — a `Person` read straight off the list being written, where
  Graph returned a bare `LookupId` with no email attached (see "A single-person
  column needs BOTH halves selected"). There is nothing to re-resolve them by.

**Why the tests didn't catch it, twice** — worth understanding before writing a
test for anything in this area:

1. **Mock mode resolves every email to a deterministic id regardless of site**
   (`mockLookupIdForEmail`), so cross-site confusion is *structurally
   invisible* from a mock-mode test. It needs `USE_MOCK: false` and a mock that
   answers differently per site.
2. **`siteUsers.test.ts` actively asserted the bug** — a case literally named
   *"leaves people who already have a lookupId untouched"*. It is now
   *"RE-RESOLVES a person who already carries a lookupId from another site"*.
3. **`panelQcIssues.watchers.test.ts` mocked `./siteUsers` wholesale**, so the
   module containing the bug never ran. It also asserted the *mechanism* (the
   id was stripped before the call) rather than the *guarantee* (the right
   site is asked, and the resolved id is what lands) — so it failed against the
   correct implementation. It asserts the guarantee now.

`src/api/siteUsers.crossSite.test.ts` is the regression file: real mode, one
person holding a different id on each of two sites, the Engineering id
deliberately belonging to somebody else on PMO. Verified by reintroducing the
early return and confirming six cases fail.

**Prefer `resolveSiteUserLookupId` / `resolvePeopleLookupIds` /
`resolvePersonLookupId`** (Graph-first, then `ensureuser`) for any NEW person
write — `ensureuser` alone answers 0 when the classic SharePoint scope isn't
granted. Both families are now site-safe.

### A MultiChoice column needs the `Collection(Edm.String)` annotation

**This bug has been introduced TWICE and spanned three modules, so the rule is
here rather than in one list's section.**

A genuine multi-select Choice column is written as the array **plus** Graph's
annotation, exactly as a multi-value lookup needs `Collection(Edm.Int32)`:

```json
{ "Operations@odata.type": "Collection(Edm.String)",
  "Operations": ["Programming", "Machining"] }
```

A **bare array is refused with a bare `400 invalidRequest` naming no field** —
which is why this is expensive: the values, the column and the array all look
correct in isolation, and the error points at nothing.

**`choice.displayAs` is the ONLY reliable signal.** Graph's `/columns` reports
`type: "choice"` for single- and multi-value columns alike, and
`discover-list.ps1` does not record `displayAs` at all — read it from
`/columns` directly:

| `displayAs` | Type | Write as |
|---|---|---|
| `checkBoxes` | MultiChoice | array **+ annotation**; clear with annotated `[]` |
| `dropDownMenu` / `radioButtons` | single Choice | bare string; **never** annotate |

Annotating a single-value column breaks it the same way omitting it breaks a
multi one. The live ROWS are the corroborating check the snapshot already
shows: a multi column's sample values are arrays.

**Every multi-choice column ARC writes, confirmed live 2026-09-24:**

| List | Columns |
|---|---|
| Build Request Items | `Assembly`, `Operations`, `Testing` |
| Suppliers List | `CoreCompetency` (and `PrimarySupplyFocus`, still unconfigured) |
| Customer Notes | `CustomerType` |
| ECN NEW | `Distribution` (added 2026-11-05, BusinessIT#57) |

`Project Task List` has one (`Orderanynewpartsthatwedonothavey`) that ARC
never writes. The Build Request **Tracker** and the EIRs list have none.

**The annotation is applied at each module's WRITE SITE, not per call** —
`annotateMultiChoiceFields(fields, names)` in `lib/graphFields.ts`, wired into
the PATCH (and the create, where one writes such a column). Callers keep
passing plain arrays, so a new caller cannot forget it. A non-array value is
left alone, because a deliberate `null` clear must stay `null`.

**How it got in twice, which is the part worth remembering:**

1. `multiChoiceField` originally emitted the annotation — correctly.
2. **v0.17.5 removed it** while fixing a write to `ProjectReference`, which is
   **not** a multi-choice column. Dropping the annotation fixed that field,
   and the doc comment then generalised one case into a rule: *"adding the
   annotation actually breaks the write on some tenants."*
3. `api/buildRequestItems.ts` inherited that comment as fact, and the helper
   ended up with **no callers at all** — so nothing in ARC emitted the
   annotation, and all three lists' multi-choice columns were silently
   unwritable.
4. On 2026-09-24 a first pass verified the values, the array shape and the
   `$select` against the live schema, found them all correct, and concluded
   ARC was fine — **because it never questioned the annotation, having read
   that comment.** A test was even written asserting the absence of the
   annotation, which would have defended the bug.

The lesson generalises beyond this field type: **a doc comment asserting that
something "breaks on some tenants" deserves the same scepticism as code.**
This one was a correct observation about one column, written as a universal
rule, and it cost two investigations. Where a shared helper has NO callers,
that is itself a signal — either it is dead, or everything that should use it
is hand-rolling the shape.

Pinned by `lib/graphFields.multiChoice.test.ts` (the helper) and
`api/multiChoiceWrites.test.ts` (all three modules, `USE_MOCK: false`). Both
were verified by removing the annotation and watching seven cases fail.

### A field called `DisplayName` is silently dropped by Graph

Found 2026-09-28, creating Parts Roles: a list column whose internal name is
**`DisplayName`** cannot be written or read through Graph's `listItem.fields`.
- A POST or PATCH carrying `DisplayName` is accepted with a 2xx, and nothing
  is stored.
- The field never appears on a read, even with `$expand=fields` and nothing
  else.
- `/columns` still lists it as a normal, writable text column, so nothing in
  the schema warns you.

**The EIR Roles list has this bug.** Its name column is `DisplayName`, and
none of its 22 rows had a name saved at the time of finding. The admin screen
falls back to deriving a name from the email (`deriveNameFromEmail`), which is
why nobody noticed. Not fixed yet; the fix is the one Parts Roles got: a
column with another internal name (`PersonName`), read and written instead.

**Rules that follow from it:**
- Don't name a new column `DisplayName`.
- After creating ANY column, write a value through Graph and read it back
  before building on it. A 2xx from a write is not evidence the value landed.

### A single-person column needs BOTH halves selected, and its own read step

`$expand=fields($select=Assigned)` on a MULTI-person column returns the
expanded people. On a **single**-value person column Graph routinely returns
only `AssignedLookupId` — a bare integer, no name, no email — whatever the
`$select` says. Three lists have now been caught by this: panel orders'
Engineer Assigned, build requests' Requestor/EngineerAssigned, and all three
FAIT person columns (2026-08-27, where it read as "we cannot assign an
engineer" because the value saved and then came back as nobody).

So a list with a single-person column needs three things, not one:

1. **`$select` both** the friendly name and the `<Name>LookupId`.
2. **A mapper that accepts either shape** — `personOrLookup` in
   `faitMapper.ts` is the pattern; a bare id becomes a nameless `Person`.
3. **A resolution step against the site's User Information List** —
   `listSiteUserDirectory(siteId)` in `api/siteUsers.ts`, once per list load,
   in parallel with the items and best-effort. An id nobody answers for
   renders as `User #n`: a column that IS set must never look empty.

Writing one is a **bare integer** (`{ AssignedEngineerLookupId: 46 }`), never
`multiPersonField`'s `Collection(Edm.Int32)` shape — and it must go through
**`resolveSiteUserLookupId`** (Graph first, `ensureuser` second), not
`ensureSiteUserLookupId` alone. `ensureuser` is classic SP REST and answers 0
whenever that scope isn't granted, and `?? null` then silently clears the
column. **Refuse the write instead** (`requireResolved` in `api/faits.ts`,
`setPanelOrderEngineer` in `api/panelOrders.ts`) — clearing to `null` stays
allowed, because that's deliberate.

None of this is visible from mock mode or from a rendered page. It needs a
`USE_MOCK: false` test asserting the request shape, and that test needs
verifying by reintroducing the bug.

### A lazy route needs a Suspense boundary, and the app needs ONE error boundary

Every `lazy()` view in `App.tsx` is wrapped in its own `<Suspense>`. The Open
Orders routes shipped without one (2026-08-24): React has nowhere to park a
suspended component, so rendering one throws, and the app had **no error
boundary at all** — so the whole page went blank until a manual refresh,
*including navigating away*, because the crash unmounts the router. Ray
reported it as "every navigation to and from requires me to refresh to load".

The mistake was invisible at the call site: the route was copied from
`/sales/visit-reports`, whose view is **eagerly imported** and therefore needs
no boundary. Two guards now exist:

- **`src/App.routes.test.ts`** reads `App.tsx` and fails if any `lazy()`
  component is rendered in a `<Route>` block with no `Suspense` in it, naming
  the offender. It was verified by reintroducing the bug and watching it fail —
  the first version of that test passed with the bug present, because the
  injection had silently not applied.
- **`src/components/RouteErrorBoundary.tsx`** wraps the whole route tree. It is
  the app's only error boundary.

Three things about the boundary worth keeping:

- **It is keyed on `location.pathname`** and clears on change, so one broken
  page doesn't make the rest of ARC unreachable until a reload. Going back to
  the broken page throws again, which is honest.
- **A stale chunk gets its own wording.** ARC deploys hashed filenames to GitHub
  Pages, so a tab open across a deploy asks for a chunk that no longer exists
  and the dynamic import rejects. That isn't a fault in the page being opened
  and reloading definitely fixes it, so `looksLikeStaleChunk` (a set of
  patterns, because every browser words it differently) switches the message to
  "a newer version of ARC is available".
- **The error text is shown, not hidden.** Whoever presses Report issue has to
  be able to quote it.

### Escape closes ONE thing at a time

A dropdown open inside a modal used to mean two `document` keydown listeners
waiting on the same key — the dropdown's and the modal's. Escape fired both, so
dismissing a menu you'd opened by mistake also closed the dialog and threw away
everything typed into it. Alexander Masgras lost a part-filled New Task that
way on 2026-08-20.

`dropdownKeyHandler` in `useDropdownClose.ts` handles Escape on the dropdown's
**container** and calls `stopPropagation`. React's root sits inside `document`,
so stopping the native event there ends its journey and the modal never sees
it. With no panel open the handler does nothing and Escape reaches the modal as
it should.

**Any new overlay that closes on Escape needs the same discipline**: handle the
key on your own container and stop it, or you'll close whatever is behind you.
`SuggestInput` already did this; the shared dropdown didn't.

### Every dropdown closes the same four ways

`src/components/useDropdownClose.ts` owns when a panel closes, and both
dropdown implementations (`DropdownShell` in `SearchableSelect.tsx`, and
`SuggestInput`) use it. They used to close on an outside click or Escape and
nothing else, so after picking in a multi-select the only way out was clicking
some empty part of the page, and tabbing onward left the panel hanging open
(Ray, 2026-08-19: *"all drop downs make you click away to close"*).

1. **Focus leaves the control** → close.
2. **Another dropdown opens** → close. One panel app-wide, tracked in a
   module-level claim (`claimOpenDropdown`); it's a module variable rather
   than context because dropdowns live in unrelated trees and there is one
   document.
3. Outside mousedown → close.
4. Escape → close.

Two details that are easy to get wrong:

- **A blur with no `relatedTarget` is ignored.** That's what a click on the
  panel's own padding or a scrollbar produces, and closing on those shuts the
  panel mid-use. Genuine outside clicks are already rule 3's job.
- **The container ref must wrap the trigger AND the panel**, so focus moving
  between them reads as movement *within* the control.

**A multi-select still doesn't close on a pick** — ticking several is the
point — which is why it now carries a **Done** row. If you add a dropdown that
stays open, give it a visible way out.

**A panel opens ABOVE its trigger when it won't fit below** (BusinessIT#66,
2026-11-05). On a short page the task's Watchers search opened under the fixed
footer and the page couldn't scroll far enough to reach it.
`choosePanelPlacement` in `SearchableSelect.tsx` is the rule: below when the
whole panel (`max-h-80`) fits above the footer's top (`[data-fixed-footer]`,
else the window bottom), otherwise whichever side has more room, shortened to
fit. An above panel is portalled to `<body>`, `fixed z-100`, and re-measured
on scroll and resize. Two things that go with it:

- **The panel isn't rendered until it's placed** (a layout effect, before
  paint), so it mounts once, in the right place.
- **Focus landing in the panel is recognised by `data-dropdown-panel`**, not
  only `panelRef`. The search box autofocuses during the commit, BEFORE React
  attaches `panelRef`, and a portalled panel isn't inside the wrapper — so
  without the id the panel closed the instant it opened above. The
  ColumnFilterButton lesson, met again.

Testing note: `resetOpenDropdown()` in a `beforeEach`, or a claim left by a
previous test closes the one under test. And jsdom does NOT populate
`relatedTarget` on a programmatic `.focus()`, so drive the focusout rule with
`fireEvent.focusOut(el, { relatedTarget })` or `userEvent.tab()` — a test
written with `.focus()` passes whether the rule exists or not.

### Every dropdown in a form is searchable

`SearchableSelect.tsx` exports three: `MultiSelect`, `SingleSelect`, and
`ChoiceSelect` — a drop-in for a plain `<select>` that maps `""` ↔ `null` so
callers keep their existing string state and takes bare string arrays for choice
constants. **Do not add a native `<select>` to a form.** 23 of them were
converted at once; there are none left in a modal.

- `clearable={false}` for a field that must always hold a value (a task's Status,
  an EIR's Request Type) — hides the clear button and makes re-picking a no-op.
- `disabled` greys it out for a form that's mid-save.
- Single-select shows a bare check, multi-select a checkbox. A checkbox on a
  single-select promises "tick several" and is wrong.
- Dropping a native `required` in favour of a picker is a FIX, not a regression:
  the browser's validation bubble was pre-empting the form's own message, so the
  better wording never appeared. Both the task form and the CSA form hit this.

**The clear (✕) button can never sit INSIDE the trigger `<button>`.** It did,
from launch until 2026-09-09 — `DropdownShell`'s single-trigger branch
rendered `<button>{summary}<div><button onClick={clear}>✕</button>…</div></button>`
whenever `onClear` was set (any clearable `SingleSelect`/`ChoiceSelect` with
a value picked — Panel QC's Defect Category and Repair Defect Category are
where Ray actually noticed it, via React's own `validateDOMNesting` console
warning, but every clearable single-select in the app had the identical
bug). A `<button>` can't contain another `<button>` — invalid HTML, and two
overlapping click targets, whatever browsers happen to render for it. Fixed
by giving `onClear` its OWN branch: a plain `<div>` carrying the `.select`
chrome, with the open-toggle and the clear button as SIBLINGS inside it —
the same shape the `chips` variant just above it already used for the
identical reason. The no-clear case (most triggers app-wide: `clearable`
options that are empty, or `clearable={false}`) is untouched, still one
plain `<button>`. Because a `<div>` never receives `:focus` itself, `.select`
in `globals.css` also gained a `:focus-within` twin of its `:focus` rule, so
the focus ring still shows when the inner open-button is focused rather than
the (now non-focusable) wrapping div. Pinned in `SearchableSelect.test.tsx`
by asserting the DOM structurally (`trigger.querySelector("button")` must be
`null`) rather than by spying on `console.error`, so the test keeps catching
this even if React ever stops warning about the nesting — verified by
reverting the fix and confirming the assertion fails against the exact
nested markup shown above.

### @-mentions: two pickers, one ranking

`rankMentionCandidates()` in `src/lib/mentions.ts` owns filtering, ranking and
the cap (`MENTION_CANDIDATE_LIMIT`, currently 50), and returns `total` +
`truncated` alongside the list. It was a silent `slice(0, 6)`, which made a
common first name unreachable in a 200-person tenant with nothing saying so.

**There are TWO mention pickers** — `CommentComposer` (new comment) and
`CommentThread` (editing an existing one). They had separate copies of the
filter, so the first fix reached only one of them. Change both, or better, change
the shared helper. If a cap ever bites, SAY SO in the list ("Showing 50 of 62 —
keep typing to narrow"); a silently truncated list reads as "that's everyone".

As of 2026-08-18 the *detector* is shared too —
`detectMentionQuery(text, caret)` in `lib/mentions.ts` — because both files
also carried identical copies of the backwards-walk that decides whether the
caret is inside a mention.

**A mention query may contain ONE space.** It used to close the picker at the
first whitespace, so `@Jerrod W` was unreachable and anyone who had to be
disambiguated by surname couldn't be mentioned at all. Two spaces ends it (the
user has moved on to a sentence) and a newline always does. Nothing renders
when there are no candidates, so an over-long query hides the picker by
itself.

### The EIR list opens UNFILTERED, however you arrive

`/eirs` shows every EIR — every status, every engineer — until somebody sets a
filter. Nothing applies one on their behalf.

**The one exception is the person's OWN starred saved filter** (BusinessIT#12,
below): a plain `/eirs` opens on it. That is the person's choice, made in their
own browser, and the Saved filters button names it while it's on screen — not
a filter ARC applies for them. Don't add any other default.

The dashboard's EIRs card used to send `engineer=<me>` whenever the dashboard
was in **Mine** scope, which is its default. So following that card landed
people on their own EIRs only, and it was reported as the filter being broken —
"users see only a limited number of EIRs instead of all of them" (Ray,
2026-08-25). The list itself was innocent: `useEirFilters` defaults every axis
to empty, `matchesEirView` returns true for `all`, `applyEirStatusFilter`
returns everything for a null pill, and `EirsView` renders `filtered.map` with
no row cap.

**Note the deliberate asymmetry with the Tasks card**, which DOES carry
`assigned=<me>`: the task list's Assigned filter defaults to the current user
anyway, so that param matches where the list lands on its own. The EIR list has
no such default, so injecting one made it behave differently depending on which
link you followed. Don't "make them consistent" by adding a person default to
EIRs, or by stripping it from tasks.

A picked project still travels from the dashboard — that's an explicit choice
made on that screen. Pinned in `DashboardView.test.tsx` (the card navigates to
exactly `/eirs`) and `EirsView.unfiltered.test.tsx` (the list shows all of them,
closed included, and still honours an engineer filter that was actually asked
for). The second was verified by injecting a default-to-me and watching three of
its four cases fail.

### Sortable, filterable table headers — `components/SortableTableHeader.tsx`

Sorting plus an Excel-style per-column value filter, shared. Lifted out of
`PanelQcIssuesView`, where it was private (Ray, 2026-09-16: "add the sort
buttons to all apps tools lists in arc like it is in Panel Qc issue tracker").

`useTableSort(initialKey, initialDirection)` holds the state,
`SortableHeader` renders one `<th>`, `ColumnFilterButton` is the value menu.
**Two separate affordances per column, deliberately**: clicking the LABEL
opens the filter, clicking the ICON sorts. One click doesn't have to mean both
things.

Three things inside `ColumnFilterButton` were paid for once and must not be
re-derived by a copy — which is the reason it is shared rather than pasted:

- **The panel PORTALS to `<body>` with a `fixed` position** computed from the
  trigger's rect during render. A table's `overflow-x-auto` wrapper gets
  `overflow-y: auto` from the UA rather than `visible`, so a plain `absolute`
  panel is clipped into the row area instead of overlaying the page.
- **No `autoFocus` on its search box.** It stole focus the moment the portal
  mounted, and React attaches an ancestor ref only AFTER a descendant's
  commit-time `.focus()` — so the trigger's blur reached the close handler
  while `panelRef.current` was still null, and the panel closed itself the
  instant it opened (reported 2026-09-04: "the filter popup doesn't work at
  all").
- **`selected === undefined` means "everything".** Unchecking back up to the
  full set snaps to `undefined` rather than an equivalent explicit Set, so a
  "has filters" check stays accurate.

**Rolled out to the lists people actually work from**, not all 37 (Ray: "the
only ones people work from"). Seven landed on 2026-09-16: **Visit Reports,
ECNs, FAITs, Suppliers, CSA Listings, Teradyne Log, Gray Market Requests.**

**A NEW table gets these from the start** — see "Every new table gets sorting
and column filters" under Common changes. Retrofitting seven lists at once is
what this section exists to prevent happening again.

**Adding it to another list is a COLUMNS ARRAY, not a comparator.**
`lib/tableSort.ts` is the generic engine and `hooks/useSortableTable.ts` holds
the state; a view declares accessors as data and spreads `headerProps(key)`
onto each `SortableHeader`. Seven hand-written comparators would have been
seven places for the shared rules to drift.

Four rules every column inherits, each with tests verified by breaking them:

- **An empty value sorts LAST**, whichever direction is chosen. A blank is the
  absence of a value, not the smallest one; floating a screenful of blanks to
  the top of an ascending sort buries the rows somebody asked to see.
- **Ties break on the row id, DESCENDING, never flipped by direction** — so
  equal rows don't reshuffle when the direction changes, which reads as the
  table shuffling for no reason.
- **`kind: "date"` / `"number"` sort as values, not text.** Otherwise "10"
  sorts before "9", and an Invalid Date orders by NaN. A real `0` is a value,
  not an empty — `Number.isFinite` decides, never truthiness.
- **`kind: "numeric-text"` groups its non-numeric values at the END in both
  directions.** This is QC Time's `hoursRaw` lesson generalised: a TEXT column
  that usually holds a number really does contain "see notes", a naive numeric
  sort makes those NaN, every NaN comparison is false, and the rows land
  wherever the algorithm leaves them — scattered, looking correctly sorted.
  `leadingNumber` requires the digits at the START, so "abc 5" is a note
  containing a digit rather than five of something.

Three things about declaring columns:

- **The `value` accessor must match what the CELL shows**, because the filter
  menu groups by it — a menu offering values nobody can see on screen is
  worse than no menu. Where a cell falls back (Gray Market's Part shows the
  description, then the MFG part number) the accessor falls back identically.
- **`noFilter: true` for long free text.** Grouping a description column on
  16,000 Teradyne rows lists thousands of one-row options. Those columns still
  SORT, and the search box already covers them.
- **Build the array inside the component when an accessor needs joined data** —
  ECNs and FAITs carry a project lookupId only, so their Project column reads
  the title map and the array is a `useMemo` on it. Otherwise declare it at
  module level.

**`views/listSorting.test.tsx` is the wiring test, and it is not redundant with
the engine's own.** A view whose columns array is perfect but whose `<tbody>`
still maps the UNSORTED list passes every engine test and does nothing on
screen — wiring the rows is a separate edit from wiring the headers, in all
seven. Verified by unwiring three views' rows and watching exactly those three
cases fail.

**`lib/qcTimeSort.ts` stays as it is.** Its Hours handling predates the generic
engine, is well covered, and QC Time's hold-reason grouping is genuinely
special-cased. Don't migrate it for tidiness; new lists use `tableSort.ts`.

### QC Time Tracking — sorting, the hold flag, and the one delete

Three changes on 2026-09-16, all from the floor.

**`hoursRaw` IS NOT A NUMBER, and that shapes the whole sort.** It is a TEXT
column and the imported data genuinely contains `"see notes"` beside `"6.5"`
and `""`. Sorting it numerically turns those into `NaN`, every `NaN`
comparison is false, and the rows land wherever the sort algorithm leaves
them — scattered through the list, looking like data that sorted correctly.

So `lib/qcTimeSort.ts` is explicit: numeric values sort numerically, and
anything that isn't a number **groups at the END in BOTH directions**, in its
own stable alphabetical order. A panel logged as "see notes" is not zero hours
and must not sit among the quick jobs; nor may it vanish. `hoursValue()` is
tolerant of what people type (`"6.5 hrs"`, `" 4 "`) but requires the number at
the START — `"abc 5"` is a note containing a digit, not five hours.

Two rules hold for every column, not just hours:

- **An empty value always sorts LAST**, whichever direction is chosen. A blank
  isn't the smallest value, it's the absence of one, and floating a screenful
  of blanks to the top of an ascending sort buries the rows somebody asked to
  see.
- **Ties break on `id` descending**, so the order is stable and doesn't
  reshuffle when an unrelated row is edited.

**The hold flag replaces an Excel highlight.** `OnHold` (boolean) and
`HoldReason` (SINGLE choice) were added by
`scripts/add-qc-time-hold-columns.ps1`. A single choice rather than free text
(Ray's call) so the reasons stay countable — spotting correlations when panel
times climb needs them to group, which free text never does; `allowTextEntry`
is off for the same reason.

- **Amber row AND a labelled chip.** Colour is never the only carrier: the
  tint is the at-a-glance signal the spreadsheet had, and the chip names the
  reason so it survives a mono print and reaches a colour-blind reader.
- **`QC_TIME_HOLD_REASONS` in `types/task.ts` must stay in step with the
  SharePoint column** — the script carries the same list, and a value ARC
  offers that SharePoint doesn't know is refused on save. The READ is
  deliberately NOT clamped, so a reason configured in SharePoint first renders
  as itself rather than vanishing.
- **Taking a panel off hold clears the reason** (`buildQcTimeFields`), so a
  stale one can't be counted in a correlation later. The form hides the reason
  picker entirely when the panel isn't on hold — an always-visible one reads
  as an unmet requirement, the same call as FAIT's KAM sign-off fields.
- **The "N on hold" button hides when nothing is on hold.** An always-present
  "0 on hold" is noise, and its absence is itself the answer.
- **Grouping keys off the REASON, not Yes/No** (`qcTimeColumnValue`) — "why
  are panels stalling" is the question worth answering.

**Delete exists now, and is ADMIN-ONLY.** This list had none, on the "a record
of what happened is corrected, not removed" rule the other record lists follow.
What changed it: two techs working one panel produce a genuine DUPLICATE, and
there is nothing to correct in a row that shouldn't exist (Ray: "There's no way
to remove the duplicate").

Admin-only rather than open, matching the Teradyne Log: an edit leaves a
corrected record and a delete leaves nothing, so an operator fixing their own
typo shouldn't need an admin but removing a row should. It also matches what
SharePoint permits — deleting an item needs more permission than editing one,
so offering it to everyone hands somebody a button that 403s (see
`describeListWriteFailure`). **The gate is in `useDeleteQcTimeEntry`'s
`mutationFn`, not only on the button**, so a future screen can't reach the
ungated API function without it; both directions are tested, and both were
verified by removing the gate and watching them fail.

`api/qcTimeTracking.test.ts` used to assert the module exported NO delete. It
now asserts EXACTLY ONE — that inversion is deliberate, and the comment there
says why.

### The task filter bar has a Watching axis

`watching=<email>` alongside `q` / `project` / `assigned` / `createdBy`, in
`FILTER_PARAM_KEYS` so it survives the List ⇄ Kanban switch (Ray, 2026-09-16:
the old task app had this, and without it the only ways to find something you
track but aren't assigned to are remembering it or waiting for an email).

- **A SINGLE person, not a multi-select.** "What am I watching" is the
  question; a set of watchers ORed together answers nobody's.
- **The signed-in user is pinned FIRST**, labelled "Me (name)". Hunting for
  your own name in a 200-person dropdown is the thing this filter exists to
  avoid.
- **NO first-visit default**, unlike `assigned`. Landing on a list already
  narrowed to what you watch would hide most of it with no indication why, so
  it is opt-in and absent from the URL when unset.
- **It does NOT match on assignment.** That is the whole point, and it has its
  own test — matching both would make the filter a slightly different
  "Assigned".
- **Operations shares `FilterBar`**, so `applyOperationsFilters` got the same
  predicate. A control that renders and filters nothing is worse than one
  that isn't offered.

### The task filter bar has a Category axis — Altronic-LLC/BusinessIT#76

Brandon Mirto, 2026-11-19: searching "label" finds every task that MENTIONS a
label, when the question is which tasks ARE label changes. `category=` (a
comma-separated list; no choice holds a comma) is in `FILTER_PARAM_KEYS`, and
`Filters.categories` is a multi-select, ORed.

- **`FilterBar` offers it only when given a `category` spec** —
  `TASK_CATEGORY_FILTER` (Category, `CATEGORIES`) on the Engineering List and
  Kanban, `OPERATIONS_TASK_TYPE_FILTER` (Task Type) on the Operations ones,
  each matched by its own predicate (`category` / `taskType`).
- **A task with no category never matches a selection.**
- **Not in the "All tasks" scope**: Categories and Task Types are different
  choice sets, so the view passes no spec there and `filterCombinedTasks`
  drops `categories` — the project-filter rule, so a `category=` left in the
  URL can't narrow the list invisibly.
- **An ARC-wide tagging system was floated and NOT built** — Brandon only
  asked for the dropdown. Revisit if tags are wanted across lists.

### Task filters live in the URL and must survive navigation

`filterSearch(search)` in `useFilters.ts` extracts the filter params
(`q`, `project`, `assigned`, `createdBy`) so links between List and Kanban carry
them. The switcher used to link to bare paths, which reset the filters — most
visibly the Assigned filter, which DEFAULTS TO THE CURRENT USER, so widening it
to "Anyone" got silently undone.

Two details: a present-but-empty `assigned=` is preserved (that's how "Anyone" is
encoded — drop it and the default comes back), and `status=` is deliberately NOT
carried to the board, whose columns ARE the statuses. Keep the URL as the source
of truth — a filtered view being shareable is promised in the manual.

**The List's status pill IS in the URL now** (BusinessIT#12, 2026-11-25), so a
saved filter can carry it: `readStatusParam` / `statusParamFor` in
`ListView.tsx`. Absent = Active (the default), `ALL` = the pill switched off,
a status = that status. It used to be component state read once from
`?status=` for the Dashboard's deep links. The Operations and CMMS lists still
read it once; they have no saved filters yet.

### Saved filters — named queries kept in this browser (BusinessIT#12)

Thomas Terhune (ARC Feature Request #19). Tim's decisions, 2026-11-25: **per
browser**, **Engineering tasks and EIRs first**. Pieces: `lib/savedFilters.ts`
(pure), `hooks/useSavedFilters.ts` (the store — the Keep open tabs arrangement:
localStorage `arc-saved-filters`, every access in try/catch, the `storage` event
keeps ARC tabs in step, `src/test/setup.ts` clears it), and
`components/SavedFiltersMenu.tsx` beside New Task (List, Kanban) and New EIR
(list, board). Ray asked on the issue (2026-10-06) to hold it for something he
and Matt discussed; Tim went ahead with the per-browser version, which a
SharePoint list could back later.

- **A saved filter is a NAMED QUERY STRING**, because every filter already
  lives in the URL. Each list declares a `SavedFilterSpec` beside its URL hook
  (`TASK_SAVED_FILTER_SPEC` in useFilters, `EIR_SAVED_FILTER_SPEC` in
  useEirFilters): its keys, which keys hold people, and values that mean "the
  default" (`status=ALL_ACTIVE` on tasks). A new list adds a spec and its id to
  `SavedFilterListId` — never a second engine.
- **The query is CANONICAL** (`toSavedQuery`: the spec's keys only, in its
  order, defaults dropped), so "which saved filter is on screen" is a string
  compare. The button shows that name — a list opened on a default must never
  look narrowed for no reason.
- **Your own address is saved as `@me`** (`SAVED_FILTER_ME`, matched against
  every address `useCurrentUserEmails` gives) and put back as the mailbox when
  applied. A filter that names `@me` waits (`applySavedQuery` → null) until the
  user is known.
- **Applying replaces every key in the spec and leaves the rest** (the task
  list's `scope`), as a PUSH, so Back undoes it.
- **The boards pass `exclude={["status"]}`**: they neither save nor compare
  status. A filter saved on the List still applies its other keys there.
- **Starred = "open the list on this"**, one per list. It applies ONLY when
  the URL holds none of the spec's keys (`isBareSearch`) — the header's menu, a
  Back to list button, the Dashboard's EIRs card. A shared link, the List ⇄
  Kanban switch (which always carries `assigned`) and the Dashboard's task card
  are left as they are. On tasks it REPLACES the "assigned to me" first-visit
  default, inside `useFilters`'s one effect, so the two can't race; it is opt-in
  (`useFilters({ savedFilters: true })`) because Operations shares the hook.
- **Same name (any case) REPLACES**, keeping its place and its star — that's
  how one is updated; the save box starts on the name of the filter on screen.
  At most 20 per list, names up to 60 characters, a delete has Undo.
- **The panel is clamped inside the window** (a layout effect on open): on a
  phone the button sits left of New, and a panel hung from its right edge ran
  off the left of the screen.

### A test must not depend on a `VITE_*` var being set — CI has none

**`npm test` gates the deploy, and CI has no `.env.local`.** So does a fresh
clone. Any test that reads a value out of `src/api/config.ts` is reading
`undefined` there, however green it is on a configured machine.

This is structural, not an oversight: in `.github/workflows/deploy.yml` the
**Test** step is a bare `run: npm test` with no `env:` block, and the long
list of `VITE_*` values belongs to the **Build** step below it. Tests are
*meant* to run unconfigured — so that is the environment to write them for.

v0.165.0's deploy failed on exactly this, in two of its own new files:

```
appAccess.test.ts   > de-dupes an app registered at more than one route
accessProbe.test.ts > de-dupes an app registered at more than one route
    AssertionError: expected [] to have a length of 1
```

Both asked the live `APPS` registry for Engineering Tasks' list id. **`SP_LIST_ID`
has no default in `config.ts`** — unlike most list ids, which carry a
documented fallback — so `ids()` filtered it out, the registry entry carried
`lists: []`, the denial matched nothing, and the assertion ran against an
empty array. The code was correct the whole time; only the fixture was
environment-dependent.

Three rules:

- **Build the fixture, don't read the registry** — `accessProbe.test.ts`
  already constructed hand-written `AppSpec` objects for every other case;
  this one case reached into `APPS` and was the one that broke.
- **Where a function only accepts real registry data** (`unavailableAppLabels`
  takes denials, not apps), key the test off something that is ALWAYS
  defined. A **site** id always is; a list id may not be.
- **Check which ids actually have defaults before relying on one.** Several
  are deliberately unset so a feature stays off until somebody turns it on
  (`SP_EIR_ROLES_LIST_ID`, `SP_MAINTENANCE_ROLES_LIST_ID`,
  `SP_QUICK_LINKS_LIST_ID`, `SP_ECN_CHECKLISTS_LIST_ID`) — that is a feature,
  not an oversight, and a test must not assume otherwise.

**Reproduce it the way CI sees it**: temporarily move `.env.local` aside and
run the suite. That is the whole difference, and it takes a moment.

`api/appAccess.envGap.test.ts` is the standing guard — it asserts the registry
stays well-formed with nothing configured, and that Engineering Tasks really
is registered at three routes, since both de-dupe cases quietly stop testing
anything if that ever changes.

### `beforeEach(() => mock.mockReset())` runs the mock as cleanup

**A `beforeEach` that RETURNS a function has that function run as the test's
teardown.** `mockReset()`, `mockClear()` and `mockRestore()` all return the
mock itself, so the one-line arrow form hands Vitest the mock as a cleanup
step. After the test, Vitest calls the mock with no arguments; if the test
gave it an implementation that throws (`mockRejectedValue` included), the
test FAILS with that error, pointing at the line where the error was created.

It cost an hour on `datasheets.real.test.ts` (2026-09-28): the code was
right, a probe proved `findDatasheet` returned null, and the test still
failed with "Graph 404". **Use a block body:**

```ts
beforeEach(() => {
  graphFetch.mockReset();
});
```

Two older files still use the one-line form and pass only because their
mocks don't throw when called bare: `accessProbe.hiddenRows.test.ts` and
`useCommentOriginLink.test.tsx`.

### act() warnings — the suite has none, keep it that way

The CI log carried 252 "not wrapped in act(...)" warnings across 18 files
until 2026-10-02. All tests passed; the warnings were noise that would hide a
real one. They're worth getting right before a React 19 upgrade, because 19
is stricter about act.

**You probably can't see them locally.** Vitest 4 notices it's running under
an AI agent and switches to a quiet reporter that drops console output from
passing tests. A test that deliberately updates state outside act printed
nothing. To see what CI sees, run without `.env.local` (move it aside) and
with:

```
npx vitest run --reporter=default --silent=false
```

Five patterns caused all of it:

- **`await result.current.mutateAsync(...)` in a renderHook test.** Wrap it:
  `await act(() => result.current.mutateAsync(...))`. `act` returns the
  callback's value, so `const out = await act(() => …)` works.
- **An act() that REJECTS.** `await expect(act(() => call)).rejects…` keeps
  React 18's act queue set after the rejection. Every later update in that
  test (inside `waitFor` too) then warns "the current testing environment is
  not configured to support act". Put the assertion INSIDE the act:
  `await act(() => expect(call).rejects.toThrow(...))`. The act then resolves
  and cleans up.
- **Resetting a module-level store in the file's own `afterEach`**
  (`clearAccessDenials`, `resetSessionExpired`). The file's `afterEach` runs
  BEFORE the setup file's `cleanup()`, so the reset re-renders everything
  still mounted, outside act. One reset in DashboardView.access caused 58
  warnings, one per card. Call `cleanup()` first, then reset.
- **A bare DOM call**, such as `form.requestSubmit()` or `button.click()`.
  Wrap it in `act()`, or use `userEvent`, which already does.
- **Reading the mock store right after a save while the component is still
  mounted** (`await listScheduledMaintenance()` once `onClose` has fired).
  React Query is still telling the component its mutations settled, and those
  re-renders land during the bare await. Do the read inside act (see
  `readSchedules()` in `ScheduledMaintenanceFormModal.test.tsx`).

Wrapping `requestSubmit()` made LogPmCompletionModal's refusal render
straight away, and that exposed a weak test. It had been finding the gate
NOTICE, which is on screen before anyone submits, and never checked the
refusal error at all. It now requires both copies. The same thing can happen
elsewhere: if wrapping a call in act breaks an assertion, check what the
assertion was really matching before you loosen it.

### A row-cap test must not render 150 real rows — it gates the deploy

`npm test` runs in the deploy workflow and **must pass to deploy**. On
2026-09-16 it failed repeatedly on nothing but slow tests, and the app was
fine — so this is worth knowing before writing the next capped-list test.

The row-cap tests (`ListView`, `EirsView.rowCap`, `MaintenanceListView`,
`TeradyneLogView`) seeded 160–200 fixtures to prove a 150-row cap, then
asserted through the real row components. Three costs compounded, and each one
was measured rather than guessed:

| What | Cost, 151 rows mounted |
|---|---|
| `render` | 726ms |
| **`findByRole(/show all/)`** | **4,079ms** |
| `click` | 275ms |
| `waitFor(getByText(...))` | 116ms |
| **`queryByRole(/show all/)`** | **3,411ms** |

1. **`*ByRole` builds an accessibility tree across the WHOLE document**, so it
   scales with every row on screen — those two calls were **87% of the
   runtime**. `getByText` is a flat text scan, ~30× cheaper here, and the
   show-all control carries distinctive text so it tests the same thing.
2. **Rendering the real row 150 times is the rest of it.** `EirRow` /
   `TaskRow` each render a button plus badges, chips and derived
   checklist/child-task state, and the lot re-renders on every filter change.
3. **`userEvent`'s default delay** waits between the events one click
   dispatches, and every tick drags a re-render of all those rows behind it.

Isolated, the worst file ran in 1.6s. **Inside the full 338-file suite it took
15–34s** — a 6-10× slowdown from contention alone, blowing a 20s timeout. That
gap is the whole trap: *the test passes when you run it, and fails the deploy.*

The fixes, cheapest first — apply them in this order:

- **Never `*ByRole` for a control on a capped list.** Match its text.
- **Stub the row component** (`vi.mock("@/components/EirRow", …)` rendering
  just the title). A cap test is about HOW MANY rows reach the DOM, not what a
  row looks like — that belongs in the row's own test file. This took
  `EirsView.rowCap` from 1,644ms to **159ms**, a 10× cut on top of the query
  fix.
- **`userEvent.setup({ delay: null })`** for the block that clicks with many
  rows mounted. Leave the realistic default elsewhere.
- **Seed `INITIAL_ROWS + 1`, not a round 200.** Every assertion only needs
  "more rows than the cap", and 151 makes the boundary assertion *tighter* —
  row 150 is exactly the first one excluded.

Two things that did NOT work, so nobody repeats them:

- **Raising `testTimeout` globally** (already done, to 20s, before this). Its
  own code comment calls per-test raises "whack-a-mole"; a global raise is the
  same move one level up — it treats a scheduling problem as a patience
  problem, and the suite failed anyway.
- **Capping the worker pool** (`maxWorkers: 4`). Reduced failures from 4 to 2
  and made the suite **50% slower** (10.4 min vs 6.7 min). Reverted.

**Verify a cap test still catches a broken cap** by flipping `INITIAL_ROWS` to
151 and watching it fail. A fast test that asserts nothing is worse than a slow
one.

And **a random value in a component is not something to assert on**:
`FeatureRequestsView`'s loading test matched `/loading/i` against
`LoadingTasks`, which picks its verb at random from a dozen ("Sparking",
"Igniting", "Loading", …). It passed ~10% of the time by luck. Assert the
`noun` the caller passes, which is deterministic.

### Big lists cap what's RENDERED, not what's filtered or counted

`ListView` (tasks) and `EirsView` had no cap on how many rows hit the DOM —
every other big list in ARC (`EcnsView`, `TeradyneLogView`) already learned
this lesson. Reported 2026-08-26: "searching EIRs and tasks really slows down
the app and computer" — hundreds of `TaskRow`/`EirRow` components (each
computing its own checklist/child-task/badge derivations) re-mounting on every
debounced keystroke is real, visible main-thread work, not a false alarm; on a
list that's grown into the hundreds it's a genuine freeze, not a stutter.

Both views now follow the established `INITIAL_ROWS = 150` + "Show all"
pattern: `shown = showAll ? filtered : filtered.slice(0, INITIAL_ROWS)`,
rendered instead of `filtered`, with a button that flips `showAll` and a
`useEffect` that resets it to `false` whenever the filters (or, for EIRs, the
view/status pill) change — the cap is for the unfiltered case, not to keep
hiding rows once someone has already narrowed down to a few.

Two things that must NOT be capped: **filtering, sorting, and every count**
("Showing N of M", status-pill counts) always run over the full set — only
what's mapped into JSX is capped. For EIRs' At Risk Parts view specifically,
the RiskPart-Level grouping is built from the CAPPED set (`shown`), not
`filtered` — grouping from the uncapped set would render every group in full
and the cap would only ever bite on the other views.

A new big list gets the same treatment from the start, not after someone
reports a freeze: cap what's rendered, never what's filtered.

### Task writes are optimistic; the form closes immediately

`useTasks.ts` patches the cache, then `reconcile()` lands the `Task` the write
returns, and only then invalidates. Four things worth not breaking:

- **Use the returned row.** Every task write returns the canonical `Task`.
  Throwing it away and waiting for `invalidateQueries` means waiting on a full
  list download before the true value shows.
- **Patch every cached list.** Use `getQueriesData`/`setQueriesData` against
  `TASK_LIST_FILTER`, not the exact key — several list queries can be cached.
- **Roll back only what you snapshotted.** Writing `[]` into a list query that
  had no data yet renders "no tasks" and then survives the rollback.
- **Don't clobber a sibling write.** `settleTasks()` skips reconcile/invalidate
  while another task write is in flight, because a row read before the second
  write was sent doesn't contain it.

`TaskFormModal`'s edit path fires its writes in PARALLEL (they touch different
columns) and calls `onClose()` without awaiting them. That's safe because a
failed write rolls its own field back and toasts, and React Query finishes
mutations after unmount. Validation still runs first.

### Reading one task never downloads the task list

Investigated 2026-10-26 when the Project Task List started answering Graph
`504`s. The list is ~17 sequential pages carrying every comment thread, and
three things were downloading it far more than needed:

- **`getTask(id)` reads ONE item** (`items/{id}?$expand=fields($select=…)`).
  It used to call `listTasks()` and pick a row — and every task write
  re-reads through it, while Watch and Assign read through it first, so one
  comment cost two full downloads.
- **That row has no derived fields** (parent title, child tasks, project
  titles). Anything putting it in the cache goes through `mergeTaskIntoList`
  (`lib/taskGraph.ts`; `mergeIntoCache` in the hook), which re-derives them
  against the list. Pasting it in raw blanks project names and drops a
  parent's children.
- **The detail page polls its own task** (`useTaskPoll`), not the whole list.
  It skips a tick while a task write is in flight or its previous read is
  still out, and throws away a read a write overtook. The list now refreshes
  on writes, the header's Refresh, or when a list screen mounts over two
  minutes stale — remember `refetchOnWindowFocus` is off and the mention
  scanner keeps the task query mounted, so nothing else refetches it.
- **Test Sheets takes task titles from the cache** (`fetchTestSheets`);
  `getTestSheet` reads one sheet and one task. Never pass `listTestSheets`
  bare as a `queryFn` — React Query would hand it the context as `loadTasks`.

Still downloaded in full on purpose: the list itself, with `Communication`,
because the list rows, the Kanban chips and the @-mention marker read it.
Dropping it (Phase 2) needs a decision about those three first. Measured
2026-10-26 (3,144 tasks): 16 pages, 16.1 s, 19 MB today; without
`Communication`/`Description` at `$top=999`, 8.3 s and 6.7 MB, slowest page
2.6 s. SharePoint spends ~2 ms a task even without the comments.

### The task List and Kanban show a preview while the list loads

`useTaskListWithPreview` (hooks/useTasks.ts): the full list once it's here,
and until then the 200 most recently CHANGED tasks (`listRecentTasks`), with
`TaskListPreviewNotice` above them. Five rules:

- **The preview has its own key, `["tasks", "recent"]`, never
  `TASK_LIST_KEY`.** That key means "every task" to numbering, the
  project-delete guard, the open-child completion gate, the mention scanner
  (which drops marks for ids it can't see) and EIR task links — each goes
  wrong on a partial list. Only screens that SHOW tasks read the preview.
- **It is ONE request, not a page of the full load.** `$orderby=fields/Modified
  desc` is the only sort that works on this list (checked live:
  `$orderby=id desc` and `createdDateTime desc` are silently ignored, oldest
  first; `fields/ID` is a 400). Modified changes under you, so it must never
  page the full list — a task edited mid-load could be skipped or doubled.
- **The Kanban holds drags while previewing.** A status write cancels the
  full download (`snapshotAndPatch`) and patches a list that isn't there.
- **New Task waits for the full list** (`numberingPending` in
  TaskFormModal) — the number counts the project's tasks, and from an empty
  list it came out T1. That gap predates the preview; the preview made it
  likely.
- **Past 5,000 items** the sort is refused unless `Modified` is indexed; the
  preview then fails quietly and the screen loads as it did before.

### A task can't be marked Complete with open child tasks — or an open build request

Ray, 2026-09-04: child tasks were being left open after their parent was
marked done, because nothing stopped it — a parent's "Mark Complete" and its
children's own statuses were two unrelated things as far as the app was
concerned.

`canCompleteTask(task)` in `src/lib/taskGraph.ts` is the one gate every path
to Complete checks — mirrors the CMMS's `completeWorkOrderGate` shape
exactly (`{ allowed, hint }`), so it's asked once and every caller renders
the SAME reason rather than each inventing its own wording:

- **`src/views/DetailView.tsx`** — `handleMarkComplete()` and
  `handleStatusChange()` both refuse (via `pushToast`) before writing when
  `next === "Complete"` and the gate says no. The "Mark Complete" button
  itself is `aria-disabled`, NOT `disabled`, in that case — CLAUDE.md's own
  EIR "At Risk Parts" lesson applies here too: Chrome/Edge suppress a
  disabled control's native tooltip and drop it from the tab order, which
  would hide the only explanation from keyboard and screen-reader users. The
  button keeps its `onClick` wired (belt-and-suspenders with the toast) and
  carries a `title` naming the count. `disabled` (the real HTML attribute)
  is reserved for the ALREADY-terminal case — the task is already Complete,
  nothing to click for — where there's nothing to explain. The child tasks
  card in the sidebar also prints the same hint when blocked, so a user
  isn't left guessing which children are the problem.
- **`src/views/KanbanView.tsx`** — the drop decision is pulled into a pure,
  exported `planTaskStatusDrop()`, mirroring `MaintenanceBoardView.tsx`'s
  `planStatusDrop` for the identical reason: dnd-kit's pointer sensor needs
  a layout engine jsdom hasn't got, so a synthetic drag proves nothing, and
  the RULE is what's worth testing. A refusal returns `{ refusal: string }`
  instead of calling `setStatus.mutate(...)`; not calling the mutation is
  enough to keep the card in its original column — `onMutate`'s optimistic
  cache patch is the only thing that ever moves a card, and it never runs
  unless `mutate()` is called.

Four things about the rule itself, all in `taskGraph.ts`:

- **"Done" means `status === "Complete"` exactly.** Every other status —
  including Blocked or On Hold — still counts as an open child.
  `incompleteChildTasks(task)` is the underlying filter, exported
  separately so a caller that wants the LIST of blockers (not just a
  yes/no) doesn't have to re-filter `task.childTasks` itself.
- **A task with no children is never blocked.** The gate only applies when
  there's something to wait on — `childTasks.length === 0` short-circuits
  to allowed with an empty hint.
- **`task.childTasks` is already loaded — no `resolving` state.** Unlike
  the CMMS gates, which await an async roles list, `childTasks` is
  populated synchronously by `attachTaskRelationships()` on every `Task`
  from the normal `useTasks()` load, so there's nothing to wait on and
  nothing that can read as "checking…" for a beat.
- **Un-completing a parent is a separate, unbuilt concern.** A task already
  Complete is never re-blocked by this — if a child re-opens after its
  parent was marked done, nothing here reacts to that, on purpose; that's a
  different feature nobody has asked for yet.

**A linked build request that isn't Complete blocks it too** (BusinessIT#2,
2026-10-10). `canCompleteTask(task, linked)` takes `{ buildRequests,
resolving }` — the whole loaded Build Requests list; the link is DERIVED, so
`openBuildRequestsForTask` (in `lib/buildRequestFromTask.ts`) filters by
`TaskReference`. "Done" is `status === "Complete"`, which a request only
reaches through its final hand-off step with every part Production Complete
— so the rule needs no separate part check. Three things that are
load-bearing:

- **Loading is "checking", not allowed** — `resolving: true` refuses with
  "Checking the linked build requests…", or the first second of the page is a
  window round the rule.
- **A list that FAILED to read is passed as `[]` and allows.** Somebody who
  can't read the Build Request list must not be unable to close any task.
- **There are FOUR paths now, not three** — the edit form's Status picker
  (`TaskFormModal`) never asked even the child rule until this change. When
  both rules block, the hint names both.

Pinned in `taskGraph.test.ts`, `DetailView.buildRequestGate.test.tsx`,
`KanbanView.childGate.test.tsx` and `TaskFormModal.buildRequestGate.test.tsx`
(the blocking cases verified by disabling the rule).

This is UI-level gating only, the same as every other gate in this app —
the real boundary is SharePoint's own list permissions, and a user with
direct SharePoint write access could still flip a parent to Complete from
there. Tests: `taskGraph.test.ts` (the pure functions, break-then-restore
verified), `DetailView.childGate.test.tsx` (button/dropdown/sidebar
wiring, using `MOCK_TASKS`' real task 47 → children 48/44 and task 102 →
child 110 relationships) and `KanbanView.childGate.test.tsx`
(`planTaskStatusDrop` directly, same convention as
`MaintenanceBoardView.test.tsx`'s `planStatusDrop` suite).

### Task detail: Watchers is a picker, not read-only text

Ray, 2026-09-04: "allows users to add and remove watchers from the right-view
pane in the edit screen, similar to EIRs and the other apps." Before this the
sidebar's Watchers field was a comma-joined name list with no control at
all — the only way to change it was the "Watch"/"Unwatch" button up top,
which only ever toggles the SIGNED-IN user, never anyone else.

`useSetWatchers()` in `useTasks.ts` — a whole-array mutation (optimistic
patch, undo, the same shape as `useSetAssigned`) — already existed and was
already wired into `TaskFormModal`'s edit form, but had never been connected
to `DetailView.tsx`'s read/detail page. `handleWatcherToggle` there now
mirrors `handleAssignedToggle` exactly: `PersonMultiField`'s `onToggle` hands
back one `Person`, the handler diffs it against `task.watchers` and calls
`setWatchers.mutate` with the whole next array. Same component, same pattern
EIR's sidebar already used (`EirDetailView.tsx`'s own `handleWatcherToggle`,
via `useSetEirWatchers`) — Tasks was the one department detail page that
hadn't caught up yet.

The one-click **Watch/Unwatch button stays** — it's the "watch it myself"
shortcut via `useWatchTask`/`useUnwatchTask`, a different pair of hooks that
each toggle exactly one person (the current user) with their own optimistic
patch and Undo. The sidebar picker is the FULL list; the button is a
convenience for the one entry that's almost always wanted. Both write through
the same underlying `setWatchers` API function in `api/tasks.ts`, so they
can't disagree about what "the watcher list" means.

Pinned in `DetailView.watchers.test.tsx` — no broader test harness covers
`DetailView.tsx` in this repo (see the `DetailView.projectRef` /
`DetailView.relatedProjects` test files for the same convention), so this is
scoped to the one addition: chips render for existing watchers, the empty
state reads "Nobody is watching this task" the same as the old text did,
removing a chip drops that watcher, and picking someone from the dropdown
adds them. The dropdown panel portals to `document.body` (see
`SearchableSelect.tsx`), so a test can't scope an option query to the
field's own DOM subtree once it's open — scope to the single open
`role="listbox"` instead, not `screen` as a whole, or a query can pick up
an option from an unrelated field's panel that happens to still be mounted.

### Task detail: "New Child Task" — TaskFormModal's `fromParentTask` prop

Added 2026-09-04. Creating a task under an existing one meant opening the
plain "New task" form and manually finding the parent in the Parent Task
dropdown (then hoping to also pick the matching Parent Project — nothing
enforced the two agreeing). A "New Child Task" button on the task detail
page's top toolbar, next to New Test Sheet, now opens `TaskFormModal` in
create mode with the current task passed as `fromParentTask` — its Parent
Task and Parent Project are pre-filled from the parent AND shown as a
non-editable `LockedPill`, the same read-only-reference treatment
`TestSheetFormModal`'s `fromTask` prop already uses for "create a test sheet
from this task" (see that file for the original pattern this mirrors).

**Why a differently-named prop, not `fromTask` again**: `TestSheetFormModal`'s
`fromTask` locks a Test Sheet's Task Reference + Project Reference to the
source task. `TaskFormModal`'s `fromParentTask` locks a NEW TASK's Parent
Task + Parent Project instead — a different pair of fields, on a different
entity's create form. Reusing the exact prop name across two different
components locking two different field pairs would read as one shared
contract when it isn't; the two are independent props that happen to follow
the same shape.

Three things about the implementation:

- **`lockToParent = mode === "create" && !!fromParentTask`** gates both the
  UI lock and the heading. It's `false` outside create mode on purpose —
  `DetailView` never passes `fromParentTask` to an edit-mode instance, and an
  edit editing an EXISTING child shouldn't suddenly relock its parent fields
  just because a stray prop leaked through.
- **Prefill is `task?.… ?? fromParentTask?.… ?? ""`** on both
  `parentProjectId` and `parentTaskId` — `task` wins when both are somehow
  present (shouldn't happen given the mode guard, but the precedence is the
  same defensive order `TestSheetFormModal` already uses for its own
  prefills), `fromParentTask` is the new source, empty string is the existing
  "nothing chosen" sentinel this form already used everywhere else.
- **Zero new submit-path code.** Create mode already did
  `createTask.mutateAsync({ …, parentProjectLookupId: parentProjectId, … })`
  then, if `parentTaskId !== ""`, `setParentTask.mutateAsync({ id: created.id,
  parentId: parentTaskId })`, then `navigate(`/task/${created.id}`)`. Locking
  the fields only stops the USER from changing the state that feeds that
  flow — the flow itself doesn't know or care whether the value came from a
  picker or a locked prop. This is the same reason `TestSheetFormModal`
  needed no new submit code for its own `fromTask` either.

The heading changes to `New child task of {fromParentTask.numberedTitle}` in
this mode (mirroring `TestSheetFormModal`'s own heading behavior for
`fromTask`) so there's no ambiguity about which task is about to become the
parent — a plain "New task" heading over two silently-locked fields would
read as a bug, not a feature.

Pinned in `TaskFormModal.childTask.test.tsx` (the lock, the heading, the
create → setParentTask → navigate sequence, and a same-file regression check
that a plain "New task" with no `fromParentTask` is unaffected) and
`DetailView.childTask.test.tsx` (the button exists, opens the modal wired to
the current task, and Cancel returns to the detail page) — the same narrow,
per-feature file convention as `DetailView.projectRef` /
`DetailView.watchers`, since `DetailView.tsx` has no broader test harness in
this repo.

**A child task starts with its parent's watchers** (Altronic-LLC/BusinessIT#78,
Alexander Masgras, 2026-11-23). Only the starting value of the Watchers picker
— the creator can add or remove anyone before Create, and `useCreateTask`
still adds the creator. The parent's people are put FIRST in the picker's
options (`allPeople`), because `PersonMultiSelect` rebuilds the selection from
its options on every change and would drop a selected person who isn't among
them — possible while the task list is a partial preview. Nothing else is
inherited (assignees, dates, status).

### Task detail: "Create Build Request" — and the link that is DERIVED, not stored

Added 2026-09-20 (Ray: "a clean way to create a build request from a task…
pop up the build request creation forms and load the build request after
submit linked back and forth from task and build request and copy task
comments to the build request comments").

A "Create Build Request" button on `DetailView`'s toolbar opens
`BuildRequestFormModal` with a new `fromTask` prop — the same
prefill-and-lock shape as `TaskFormModal`'s `fromParentTask` and
`TestSheetFormModal`'s `fromTask`. The pure half is
**`lib/buildRequestFromTask.ts`**, which mirrors `lib/eirPromotion.ts`
deliberately rather than inventing a second way to carry a discussion.

**THE LINK IS STORED ONCE, ON THE BUILD REQUEST.** `TaskReference` is a real
column that already existed on the Build Request Tracker and was previously
always written `null`. The TASK side is derived —
`useBuildRequestsForTask(taskId)` filters the already-loaded Build Requests
list by that column. Ray chose this over adding a Build Request column to the
Task list, and it is the decision most at risk of being "tidied" later:

- **Two columns can disagree; one cannot.** A stored reverse link is a second
  copy of the same fact, and nothing would keep them in step — a request
  re-pointed at another task would leave the old task still claiming it.
- **It costs nothing.** The Build Requests list is already fetched whole, and
  the filter runs in the browser. There is no extra request.
- **It needs no Task-list schema change** on the busiest list in ARC.

Seven things that are load-bearing:

- **`TaskReference` is a SINGLE lookup — a bare integer.**
  `multiLookupField`'s `Collection(Edm.Int32)` shape 400s it, and a 400 on the
  create means no build request exists at all. The same trap this file
  documents for every other single lookup. Pinned in real mode by
  `api/buildRequests.fromTask.test.ts` — invisible from the mock branch, which
  reads `input` directly and would pass whatever shape the real branch sent.
- **Carried comments keep their ORIGINAL author and timestamp.** A carried
  comment is a record of what was said, not a re-post by whoever pressed the
  button; re-stamping would credit the wrong person and collapse the whole
  timeline onto one instant.
- **They are stored OLDEST-first.** `parseCommunication` hands comments back
  NEWEST-first, so writing them out in display order stores the thread
  backwards. Same rule as `buildPromotedCommunication`.
- **The prefill is the task's PLAIN title, not its numbered one.** The BR's
  Title column is "Product or Project Name"; `T3-0017-…` is a task identifier
  and means nothing on a build request.
- **Status, assignee and dates are deliberately NOT carried.** A task's
  workflow, engineer and due date are not a build request's — guessing puts
  somebody's name on work they haven't agreed to. `buildRequestPrefillFromTask`
  returns exactly three keys and a test asserts that, so a later "helpful"
  addition has to argue with it.
- **The button stays available once a request exists.** A task can
  legitimately need a second one (the first was cancelled, or a second build
  is genuinely wanted), and every request raised from the task is listed on
  the task page — so hiding the button would leave no way to raise another.
  `buildRequestForTask` returns the NEWEST when a caller wants just one.
- **`buildRequestsForTask` refuses a null taskId.** `null === null` would
  otherwise link every unlinked build request to every task whose id failed
  to resolve.

`MOCK_BUILD_REQUESTS`' request #9 had `taskReferenceLookupId: 1` — a task
that does not exist in `MOCK_TASKS`. Nothing read the column, so it never
showed; it now points at task 15 so the derived link renders in the demo.

### One conversation across a task, its build request, and its parts

Added 2026-09-21 (Ray: "when comments are added on the task, and or the build
request that are linked they get sent to both places. If there is a comment on
a part within the Build request the comment goes on the task with a flag that
this was on the part within the build request with a link to jump from that
comment to the build request part comment to reply").

| Posted on | Copied to |
|---|---|
| a task | its build request |
| a build request | the task it was raised from |
| a **part** | the task **and** its own build request header |

Pieces: **`lib/commentMirror.ts`** (pure — the banner wording and the fan-out
routing), **`api/commentMirror.ts`** (performs the writes),
**`hooks/useCommentMirror.ts`** (`fanOutComment` — resolves the links from
cache, writes, notifies), **`components/useCommentOriginLink.ts`** (makes the
jump link route). Called from the `onSuccess` of all three comment hooks —
one shared function rather than three copies, the same reasoning as
`api/autoWatch.ts`.

**A mirror is a REAL STORED COMMENT, not a render-time merge** (Ray's choice
of the two options offered). The duplicate buys three things a merge can't: it
survives in SharePoint's own views of the list, it needs no cross-list read on
every page load, and it can't disagree with itself when one list is throttled.

Nine things that are load-bearing:

- **The origin marker lives in the comment's HTML BODY**, because there is
  nowhere else: `Communication` is one serialised text column and `Comment`
  has no origin field. So the banner is markup — a `span.comment-origin`
  carrying `data-origin-*` — and `sanitiseHtml` passes `class`, `data-*` and a
  relative `href` through untouched. That was **verified with a probe, not
  assumed**, and `commentMirror.test.ts` pins it: the whole design collapses
  if a future tightening of that allowlist strips the marker.
- **The jump link is a ROUTER PATH, never an absolute URL** (`appItemPath`,
  added for this). This markup sits in a SharePoint column for years; an
  origin or a Pages sub-path baked in breaks the day ARC moves. `appItemUrl`
  stays for EMAIL, which has no router to resolve a bare path against.
- **`useCommentOriginLink` intercepts the click**, because the body renders
  through `dangerouslySetInnerHTML` and the anchor is outside React's tree —
  a plain click would trigger a full page load, throwing away the bundle, the
  MSAL cache and anything half-typed. It intercepts ONLY an anchor inside a
  banner, and leaves a modified or middle click to the browser (ctrl-click for
  a new tab is exactly the complaint that started the draft-persistence work).
- **It requires a router above `CommentThread`.** `useNavigate` throws without
  one, which broke 25 of that component's own tests when this shipped — its
  test file now wraps every render in a `MemoryRouter`. Reading the navigator
  out of context to dodge the requirement was tried and REVERTED: it traded a
  loud failure in one test file for a silently dead link in production.
- **Carried comments keep their ORIGINAL author.** A mirror is a record of
  what was said, not a re-post by whoever triggered the fan-out.
- **Best-effort, per target, and it NEVER throws.** The original comment is
  already written and on screen by the time this runs, so a failed mirror
  TOASTS rather than making a successful comment look failed — and one refused
  target must not lose the other (`Promise.allSettled`, pinned three ways).
- **A mirror of a mirror is refused** (`isMirroredComment`). Three write paths
  fan out in three directions; a loop here would stack banners and point the
  jump link at the wrong hop, silently.
- **Nothing is ever mirrored TO a part.** Fanning a task-level comment onto
  every part would multiply one comment by however many parts a request has.
- **Each side notifies its OWN watchers, de-duped ACROSS the pair.** Somebody
  watching both the task and the build request gets ONE email;
  `fanOutComment` accumulates `told` as it walks the targets, so a part's two
  targets can't each email the same person.

**The de-dupe test passed for the wrong reason at first, and the fix is worth
copying.** The fixtures share NOBODY between task 15's audience and BR 9's
except Ray — who was the test's author and therefore excluded from both
anyway — so removing the `told.push(...)` line did not fail anything. The test
now INJECTS a shared watcher into both cached records and asserts that person
is genuinely in the send set before asserting uniqueness. Verified by deleting
the guard and watching it fail.

### Threaded replies — the link to the parent lives in the reply's BODY

BusinessIT#9 (requested by Matthew Traina; design picked by Tim, 2026-10-06).
Replying used to post at the top of the thread, far from the comment being
answered. Every `CommentThread` now has a **Reply** button, and a reply sits
indented under the comment it answers. Pieces: **`lib/commentReplies.ts`**
(pure — marker, parsing, grouping), `CommentThread` (Reply button, inline
`ReplyBox`, grouping), and `replyRecipient` in `lib/mentions.ts`.

**The marker is in the HTML body, not a new record field.** `Communication`
is `timestamp|||name|||email|||html`, and the guest Power Automate flow reads
author and email by POSITION from the front of each record — a fifth field
would shift them and break it. So a reply's body starts with
`<p><span class="comment-reply" data-reply-ts data-reply-email
data-reply-name>↪ Replying to Name: “snippet”</span></p>`. SharePoint views,
Power Apps and the flow see an ordinary comment opening with a readable quote.
The same reasoning as the mirrored-comment origin banner.

Seven things that are load-bearing:

- **The parent is named by timestamp + author email**, because comments have
  no id. Editing keeps a comment's timestamp (`replaceComment`), so an edited
  parent is still found.
- **A MIRRORED parent is found within a 2-minute window** (same author,
  nearest in time) after an exact match fails. A mirror is stamped "now" by
  the fan-out, a second or so after the original the reply names.
- **Threads are ordered by LATEST ACTIVITY, newest first** (BusinessIT#43,
  Matthew Traina): the later of a top-level comment's own time and its newest
  reply's. Placed by the top-level time alone, a new reply to an old comment
  sat below messages written before it and read as old. Replies INSIDE a
  thread stay oldest-first so the conversation reads downward. Ties keep the
  input order, so a thread with no replies is exactly where it always was.
  Display only — nothing stored changes.
- **ONE level of display nesting**, but the marker records the DIRECT parent.
  So deeper nesting could be shown later with no change to stored data. A
  reply whose parent can't be found shows as top-level — never dropped — and
  a cycle (hand-edited data only) falls back to top-level rather than hanging.
- **Replies post through the page's own `handleAddComment`** (`onReply`), so
  notifications, auto-watch, mirrors and restore-on-failure all apply
  unchanged. `views/commentRestore.wiring.test.ts` fails if a thread lacks
  `onReply={handleAddComment}`; a new comment thread belongs in its list.
- **The person replied to is emailed (`reason: "replied"`) on EVERY thread**,
  ECN / Customer Note / Cost Impact included. It outranks watching/assigned/
  submitted and is outranked by a mention. **It is NOT a `span.mention`**, on
  purpose: being replied to emails you once but doesn't make you a watcher.
- **Editing a reply holds the marker OUT of the edit box** (`splitReplyMarker`)
  and puts it back on save. The plain-text editor's `htmlToPlainText` would
  otherwise flatten it into words, losing the attributes — and the reply would
  come back unthreaded. Pinned in `CommentThread.replies.test.tsx`.
- **`commentReplies.ts` must not import `mentions.ts` or `commentMirror.ts`**
  — `mentions.ts` imports it, and `commentMirror.ts` imports `mentions.ts`.
  That's why it has its own `escapeHtml` and an `ORIGIN_BANNER_CLASS` copy
  (a test pins it equal to `ORIGIN_MARKER_CLASS`).

### Every build request names a task — BusinessIT#58

Build requests raised from the Build Requests list had no `TaskReference`,
so people working from tasks never saw them (Matthew Traina / Ray White).
Tim's decisions, 2026-11-02. Rules in `lib/buildRequestTaskLink.ts`; the
form, `BuildRequestTaskField` on the detail page, and `LinkedDiscussion` on
both pages use them.

- **A new build request must name a task** (`BuildRequestFormModal` without
  `fromTask`): a task picker, the request's project's open tasks first, or
  **Create a task for this**. That makes the task FIRST (in the request's
  FIRST project — no project, no task, since the number would read as 0000),
  then the request with `TaskReference` in the create POST. A task made for a
  request that then failed is kept and reused on the retry, never made twice.
- **Engineering tasks only.** Operations needs a new Number column on the BR
  Tracker (the Ops list is on another site collection), so it waits.
- **"Create a task for this" is on the detail page's picker too** (Tim asked
  after first seeing it), when linking and under Change: task first, then the
  link, so a failed create links nothing; no project reference says so
  before any confirm.
- **Anyone signed in may link or re-link**, like creating either record. A
  RE-link asks first (the warning dialog); a first link doesn't, since
  nothing moves. `RichTextWarningDialog` gained `confirmLabel` / `cancelLabel`
  for this — reuse it for the next confirm rather than writing another.
- **The link is still stored ONCE**, as a bare-integer single lookup
  (`setBuildRequestTask`, pinned in real mode). There is no "unlink" — a
  request must name a task; Undo of a first link is the only `null` write.
- **Earlier comments are SHOWN, not copied** (Tim: "keep them where they are
  but display them in the other area"). `earlierLinkedComments` is the other
  record's comments minus copies (mirror banner), minus ARC's "Raised from
  task" note, minus anything already here by `commentKey` (author + words) —
  so after the link, the live mirror's copies drop out and only pre-link
  comments remain. Read-only `CommentThread` (no `onEdit`, no `onReply`);
  nothing written, nobody emailed. Part comments from before the link are
  NOT shown — the panel covers the request's own thread only.

### A build request raised from an EIR, Gray Market request or FAIT — #68/#69/#65

Femi (EIR), Brandon (GMR), Jerrod (FAIT). Tim's decisions, 2026-11-23, all
built: a **Build requests** card on each record (`SourceBuildRequestsCard`)
lists the requests raised from it and opens `BuildRequestFormModal` with
`fromSource`. Rules in `lib/buildRequestFromSource.ts`.

- **The link is stored ONCE, on the request**: `EIRReference` and
  `FAITReference` (SINGLE lookups, same site — bare integers) and
  `GrayMarketRequestId` (a NUMBER: the Gray Market list is on the PMO site
  collection, which a lookup can't reach). The record's side is derived
  (`buildRequestsForSource`), the TaskReference arrangement.
  `scripts/add-build-request-source-columns.ps1` adds them (`-WriteCheck`
  for a throwaway-row read-back). Until it has run, the READ asks for them
  and on a 400 only retries without and remembers
  (`buildRequestSourceColumnsAvailable`), and a CREATE refused with a 400
  before any read learned the columns exist is sent again WITHOUT the link —
  the person still gets a build request, and the form toasts that the link
  wasn't stored (`sourceLinkSaved`). Pinned in real mode in
  `api/buildRequests.sources.real.test.ts`.
- **The #58 task rule still holds.** The source's linked task is PRE-PICKED,
  never locked: an EIR's promoted task (`linkedTaskForEir`), or that of the
  EIR a GMR's free-text EIR No. / a FAIT's EIR lookup names — only when
  exactly one EIR and one task answer. Otherwise the usual picker.
- **Projects**: the EIR's; a FAIT's own, else its EIR's; a GMR has no
  project column, so its EIR's.
- **The record's part becomes the first part**, after the request exists,
  through `useCreateBuildRequestItem` — a failed part is that hook's toast,
  never a failed create. EIR: Altronic # (else MFG #) + title; GMR: AI Part
  No. (else the SAP P/N Title) + description + `parseQuantity(Qty of Parts
  for BR)` (0 or unreadable = none); FAIT: SAP Part Number + description +
  drawing number. Editable on the form; clearing the number adds none.
- **Comments are copied ONCE** (`buildSourceCommunication`, oldest-first,
  original authors), under a "Raised from <noun> <label>" note. No live
  mirror — Tim's call; EIRs would otherwise get every part comment.
  `earlierLinkedComments`' note filter now matches any "Raised from …".
- **A GMR writes the new number into its own `Build Request No` text
  column** (`onCreated` on its page, through `useUpdateGrayMarketFields`, so
  the Engineering-card change alert fires). Never over what's there:
  `grayMarketBuildRequestNo` appends after a different number, skips one
  already listed.
- The request's page shows **Raised from** (`BuildRequestSourceLinks`) — an
  EIR by number (the EIR list is always cached), a GMR / FAIT by its cached
  label, else "Gray Market request #12"; it doesn't fetch those lists.
- **Link existing** (Tim, 2026-11-23 — Jerrod's #65 says "link") on the
  same card links a request that already exists: `linkableBuildRequests`
  (everything not linked HERE, open first), then `setBuildRequestSourceLink`
  through `useSetBuildRequestSourceLink` (optimistic, Undo to the previous
  link). A request holds ONE link per kind, so one linked to another record
  is MOVED, after a confirm (`linkedElsewhere`). Each linked row has Unlink
  (confirm; writes `null`). Anyone signed in, like #58's task link. No
  comments copied, no part added, no email. The GMR write-back runs on a
  link too (`onLinked`); an unlink never edits the GMR's typed number. The
  API refuses a link while the columns are known missing, naming the script.
- Not built: Operations tasks as a source.

### List or Kanban is remembered — BusinessIT#51

Thomas Terhune: "It remembers my dark mode." `hooks/useRememberedView.tsx`.
The pick is saved ONLY when List / Kanban (Board) is pressed in the header
switcher, never by which screen loaded — so a shared board link changes
nobody's default. `RememberedViewRoute` wraps the three LIST routes in
`App.tsx` (`/list`, `/eirs`, `/operations/tasks`) and redirects to the board,
filters carried, when that was the last pick and the screen is big enough
for a board. Per browser, localStorage key `arc-view-prefs`, every access
wrapped. Pressing List writes the pick BEFORE the navigation (the Link's
`onClick`), which is what stops it bouncing back to the board.

### Description checklists: sub-tasks and attribution

- **Indent = sub-task.** A checklist line indented with tab, spaces or NBSP is a
  child of the item above it. ONE level only. `Tab` in the description indents,
  `Shift+Tab` outdents — but ONLY when the caret is on a checklist line
  (`indentChecklistLine`), because hijacking Tab everywhere traps keyboard users
  in the textarea.
- **A parent never auto-ticks.** Ticking a parent because its children are done
  would stamp a name and time on a box nobody clicked, and wipe a real person's
  record when a child is unticked. Parents show a read-only `1/2` count instead.
- **A manual edit is stamped like a click.** Typing `- [ ]` into `- [x]` used to
  move the box with no attribution, leaving any earlier stamp contradicting it.
  `stampManualChecklistEdits` re-stamps items whose state CHANGED and leaves
  everything else alone — including hand-edited timestamps, which are
  indistinguishable from real ones.
- Indentation and the post-`]` gap round-trip verbatim. This text lives in a
  SharePoint field and is re-parsed, so anything lossy corrupts real data.

### A half-written draft survives navigating away

Alexander Masgras, 2026-09-17: he references other tasks while writing a
comment, navigates off to look one up, and loses the comment — "sometimes
multiple paragraphs, full lists". He had opened it as a request for ctrl+click
on the Back button; the real problem was that drafts lived in component state.

**localStorage, not a store.** Redux (or lifting the state a layer) survives
NAVIGATION and nothing else — a refresh, a crashed tab or a closed browser
still loses the draft, which is most of what people want protection from.
localStorage covers all four, is per-browser-profile (a draft is yours, not
the record's), and ARC already used it for the theme.

`hooks/useDraft.ts` persists ONE field; `hooks/useFormDraft.ts` wraps it for a
form's title+description pair. Wired into all **14 comment composers** and the
create forms.

Seven things that make a restored draft helpful rather than unsettling:

- **`draftKey` must name the RECORD, not just the field** — `"task:47"`, and
  each view passes a DISTINCT prefix (`task:` / `opsTask:` / `panelTask:`).
  Without that, two records sharing a numeric id share a draft, and opening
  task B shows the half-written comment for task A.
- **It is ANNOUNCED.** `DraftRestoredNotice` with Discard and Keep. Text
  appearing in a box by itself is indistinguishable from a bug, and on a
  create form it reads as though the record already exists.
- **CREATE forms only.** An edit form is seeded from the record, so a stale
  draft silently overwriting a real title means editing text that looks like
  the record and isn't — worse than losing a draft. Edit mode passes `null`.
- **Cleared on a successful save, BEFORE the state resets.** `clear()` cancels
  the pending debounced write, which would otherwise land after the post and
  restore a comment that had already been sent. That race has its own test.
- **The pending write is FLUSHED on unmount.** Navigating away is the exact
  moment this exists for, and the debounce would swallow the last half-second
  of typing.
- **An emptied box means NO draft**, not a draft of nothing — otherwise
  clearing a field leaves a draft that restores itself.
- **Seven-day expiry**, and an expired draft is deleted rather than
  re-checked for ever.

Three things deliberately NOT persisted, each because restoring it would be
worse than not:

- **Attachments.** A `File` can't be serialised, and restoring a comment whose
  files silently vanished is a trap. The notice says they need re-adding.
- **Pickers, dates and people.** Cheap to re-choose, and the part most likely
  to go stale — restoring a project reference that has since been renamed is
  worse than an empty field.
- **The rich-text MODE is persisted**, though, because a draft typed in rich
  mode must come back in rich mode or its markup renders as visible tags.

**Every `localStorage` access is wrapped in try/catch.** The accessor itself
throws in a private window, with site data blocked, and during thumbnail
capture — a detail page must not fail to render because a draft couldn't be
read. A failed WRITE is silent on purpose: a lost draft is the status quo, and
a toast on every keystroke would be worse than the problem.

**It is per browser.** A comment started on a laptop isn't on a phone.
Cross-device would need a server, and ARC hasn't got one.

### A pasted URL is a link — and it happens in `sanitiseHtml`

A URL pasted into a comment or a description used to be dead text (Ray,
2026-09-16). `lib/linkify.ts` turns one into a real anchor.

**It lives inside `sanitiseHtml`, which is what makes it universal** (Ray:
"make that universal across arc"). Every place ARC renders stored rich text
goes through that one function — comment threads, task and EIR descriptions,
the ECN / Gray Market / Cost Impact / Customer Note detail cards, and both
print views. Wiring each call site instead would have been a dozen edits and
a standing invitation to miss the next one; **a new render site is correct by
default.**

- **On READ, not on write.** That is what reaches the thousands of comments
  and descriptions saved before this existed. Nothing is migrated and nothing
  stored changes.
- **Linkify FIRST, then sanitise.** The anchors it adds are filtered by the
  same rules as any other markup rather than trusted because we made them.

Two entry points, because two paths hand text over differently:

- **`linkifyHtml(html)`** — real markup. **Walks TEXT NODES**, so it cannot
  linkify inside an `href`, an `alt`, or any other attribute; a string replace
  over HTML would match there and wreck the markup. Skips `<a>` contents (no
  nested anchors) and `span.mention` (chips stay chips).
- **`linkifyEscaped(escaped)`** — a fragment the caller ALREADY escaped, which
  is how the comment and description builders work. It must not escape again,
  or `&amp;` in a query string becomes `&amp;amp;` and the link breaks.

Three rules worth keeping:

- **Only `http://` and `https://`.** Deliberately NOT a bare-domain matcher.
  These fields are full of part numbers and references — `ALT.III`, `REV.2`,
  `QMP-4.3, section 4.5` — and guessing at what looks domain-shaped turns them
  into broken links. A pasted URL carries its scheme; that is the signal worth
  trusting. `javascript:` and `data:` are never matched.
- **Trailing punctuation belongs to the sentence.** "See https://x.com/page."
  — the full stop is the writer's, so it is kept out of the href and
  re-emitted after the anchor. A closing paren is only trimmed when
  UNBALANCED, so a Wikipedia-style `..._(disambiguation)` URL survives.
- **Entities are stripped before punctuation** in `splitTrailing`. Doing it
  the other way round eats the `;` off `&quot;`, which then no longer matches
  as an entity and leaves `&quot` welded to the href — found by test.

**The plain-text description branch now sets `innerHTML`.** It used to render
as raw text, which was its own protection; it escapes, linkifies and renders
instead, so a URL in a plain description is clickable in place rather than
needing a separate list of links. `whitespace-pre-wrap` still carries the line
breaks. Note that `looksLikeHtml` routes anything tag-shaped to the HTML
branch regardless — that routing predates this and is unchanged.

### Rich text is OPT-IN per field, and it always costs something

A **Rich text** button on every comment composer and on task descriptions
(Ray, 2026-09-16). Bold / italic / underline / lists, via the existing
`RichTextEditor` — no new dependency.

**Plain text is what LOADS, everywhere.** Rich mode is opt-in per field and is
never remembered across fields, because switching genuinely disables a feature
in both places. Defaulting to rich would take that feature away from everybody
silently.

**Markdown was asked for and deliberately NOT built** (Ray: "let's bypass
markdown for now"). It would need either a format column per list or storage
that renders as literal `**asterisks**` in SharePoint's own views, the Power
Apps form and every notification email — all of which read these same columns.
If it comes back, that decision is the thing to settle first.

#### Comments: rich text turns off the @-mention PICKER

The picker reads the CARET POSITION in a plain `<textarea>`
(`detectMentionQuery(text, caret)`). A contentEditable has no equivalent, so
in rich mode typing `@` opens nothing.

- **A dialog says so before the switch** — `RichTextWarningDialog`, with
  "Keep plain text" / "Use rich text". Switching BACK warns about nothing;
  it costs nothing.
- **Mentions already PICKED still work.** `injectMentionsIntoHtml` in
  `lib/mentions.ts` puts chips into HTML that is already HTML — it **walks
  TEXT NODES**, never the string, because a regex over markup matches inside
  tags and attributes (an `@name` in a `mailto:` href) and corrupts them. It
  skips existing `span.mention` (no nesting on a re-save) and `<a>` contents
  (a link's text is often an address).
- **Both builders emit the SAME chip markup**, which is the whole reason
  rich-text comments still notify: `extractMentionedRecipients` and the entire
  email path read either one unchanged. Don't let the two shapes drift.
- **The warning's "who still hears" line is a PROP**, not a constant.
  `WATCHERS_STILL_NOTIFIED` is right for most threads; **ECNs, Customer Notes
  and Cost Impact Notices have NO Watchers column** and pass
  `SUBMITTER_STILL_NOTIFIED` instead. Telling somebody "watchers are still
  notified" on those three would be a confident lie about the one thing they
  are weighing up.
- **An "@-mentions off" reminder sits in the toolbar** while rich mode is on.
  The dialog is long gone by the time somebody tries to mention someone.

#### EDITING a comment must not erase its formatting

Reported by Alexander Masgras, 2026-09-17: a comment with bold, italic and
underline lost all three the moment it was edited. The edit form only ever
opened a plain `<textarea>` — `htmlToPlainText` stripped every tag on the way
in (`.replace(/<[^>]+>/g, "")`) and the save rebuilt plain paragraphs through
`buildCommentHtml`. So opening an edit and pressing Save destroyed the
formatting, with nothing on screen warning that it would.

That lossy conversion was a reasonable trade BEFORE rich text existed — its
own comment said as much ("richer HTML from the Power Apps version loses
formatting on edit — acceptable"). Shipping the rich editor made it a bug.

**`hasRichFormatting(html)` in `lib/richText.ts` decides which editor opens.**
A comment carrying formatting opens in RICH mode with its markup intact; a
plain one still opens the textarea, so **@-mentions keep working for the
common case** rather than every edit losing the picker.

- **`<p>` and `<br>` do NOT count as formatting.** They round-trip faithfully
  through the textarea as blank lines and newlines, so forcing rich mode on
  them would cost the mention picker for nothing.
- **It is a WHITELIST of tags that matter** (`strong`/`em`/`u`/`ul`/`a`/…),
  not "any tag except p and br" — a future wrapper element shouldn't drag
  every comment into rich mode.
- **The Save button reads the RICH body in rich mode.** `text` is the stale
  plain draft there, so checking it left Save disabled on a perfectly good
  formatted edit.
- **`nonEmptyRichHtml` guards the save**, because an empty contentEditable is
  `<p><br></p>` rather than `""` — a `trim()` would let an empty edit save
  over a real comment.

#### Descriptions: rich text turns off the CHECKLIST — and may be blocked

A description's `- [ ]` lines are parsed LINE BY LINE off the raw string
(`parseChecklistItems`, on `text.split("
")`). Rich text wraps everything in
`<p>` and drops the newlines, so a rich description has no checkboxes at all.

`RichTextToggleField` therefore splits on **whether work already exists**
(Ray: "No block is if already created but if someone goes to enable mention
that feature disappears"):

| The description | Behaviour |
|---|---|
| Has NO checkboxes | **Warns** — the syntax won't be available. Reversible. |
| ALREADY has checkboxes | **BLOCKED** — button disabled, reason on screen |

The block is the important half: those ticks carry a name and a timestamp
each, and there is no undo once a rich body is saved over them. **The button
is disabled rather than hidden** — a control that vanishes reads as a bug, and
the explanation is the useful part — and the reason is printed **on screen**,
not only in a `title`, because a `title` needs a hover a phone hasn't got.
It un-blocks by itself once the checklist lines are gone.

Three things that apply to both:

- **The draft carries across** (`plainTextToHtml`). Throwing away half a
  comment on a format switch would be its own bug.
- **"Is there anything here" can't be a `trim()`** in rich mode: an empty
  contentEditable leaves `<p><br></p>`, so `nonEmptyHtml` strips tags and
  entities first. Without it the Send button enables on an empty comment.
- **A toolbar can't live inside a `<label>`.** `TaskFormModal`'s description
  block became a `<div>` with an `aria-label` on the field — nested
  interactive controls steal the label's click, and a button inside a label
  that wraps another button is invalid HTML (the same nesting rule that bit
  `SearchableSelect`'s clear button).

### The EIR long-text columns are Enhanced rich text — write HTML

`Description`, `EngineeringResponse` and `WhereUsed` on the EIRs list are
**Enhanced rich text** columns (confirmed by Ray, 2026-08-18). They hold HTML,
and everything that renders them — SharePoint's own views, the original Power
Apps form, an email preview — renders it as HTML, where a bare newline is
insignificant whitespace. Text saved verbatim out of a `<textarea>` therefore
came back as one run-on block: *"When I saved my EIR the formatting was not
saved. All sentences/paragraphs were smooshed together"* (Jerrod Waldron,
2026-08-18).

The conversion lives in **`withRichText()` in `src/api/eirs.ts`**, deliberately
on the write path rather than in the SharePoint column — the column keeps its
type, and every other consumer of the list keeps working. Rules (all in
`src/lib/richText.ts`, all tested):

- **Plain text in → paragraphs out.** Blank line = new `<p>`, single newline =
  `<br/>`, everything escaped first.
- **Already-HTML values pass through** — the rich editor's output and legacy
  Power Apps content are left exactly as they are.
- **Checklist text stays plain.** `- [ ]` is parsed line-by-line out of the raw
  stored string, so wrapping those lines in `<p>` would silently kill every
  checkbox on the EIR. `keepsPlainText()` is that guard; don't remove it.

`RichTextEditor` (bold / italic / underline / lists, no dependency) is the
editor for these fields, and everything it emits goes through `sanitiseHtml`.
A field whose stored value is a checklist falls back to the plain textarea —
"Turn into checklist" makes that swap explicitly.

If another list turns out to have rich-text columns, reuse `toStoredRichText`
in that module's write path; don't re-derive it.

### Creators and assignees watch what they're involved in

Watchers drive every notification, so the watcher list has to fill itself.
Three of the four routes onto it are automatic (Ray, 2026-08-18):

| Route | Where it happens |
|---|---|
| **You created it** | the `useCreate*` hook wraps `mutationFn` and passes `autoWatchers(input.watchers, <assignee>, actor)` |
| **It's assigned to you** | the API's `set*Assigned` / `set*Engineer` writes Assigned **and** Watchers in ONE PATCH |
| **You were @-mentioned** | `autoWatchFromMentions` (tasks/ops/panels/BRs) and `autoWatchEirFromMentions` (EIRs), already there |
| You were added by hand | the Watchers field / Watch button |

`autoWatchers()` in `src/lib/people.ts` is the union — it takes people and
lists of people in any mix (Operations, panels and build requests assign ONE
person; tasks and EIRs take several) and dedupes through `mergePeople`, which
keeps the copy carrying a `lookupId` because only that one can be written to a
person column.

Two things to preserve:

- **Nobody is ever removed.** Unassigning leaves the person watching; Unwatch
  is the deliberate way off. Auto-removing would also silently undo someone
  adding *themselves*.
- **The assign path re-reads the item** rather than trusting the caller's
  cache, so a watcher added elsewhere isn't clobbered, and writes both columns
  together so they can't disagree.

A new entity with a Watchers column gets the same treatment in its create hook
and its assign path — that's six departments doing it identically now.

### A mention becomes a watcher when Post is pressed — `hooks/mentionAutoWatch.ts`

Auto-watch-on-mention used to start in each comment mutation's `onSuccess`, so
the chip waited on the whole comment round trip (read Communication, PATCH,
re-read) plus a lookupId resolution — and then the comment's own `onSettled`
refetch, in flight before the Watchers write landed, wiped the chip until the
write re-patched it (Ray, 2026-09-25: "they should be added as a watcher more
quickly"). `beginMentionAutoWatch` splits the work across the lifecycle, and
every comment thread uses it:

| Phase | What happens |
|---|---|
| `onMutate` | chips + toast appear NOW — a chip needs no lookupId, only a write does |
| `onSuccess` | `commit()` resolves lookupIds and writes Watchers |
| `onError` | `cancel()` — a failed comment writes nothing; the snapshot rollback removes the chips |
| `onSettled` | `afterMentionAutoWatch` holds the refetch until the write has landed |

Three rules:

- **Nothing is written before the comment lands.** Optimistic display is
  free; a subscription left behind by a comment that failed is not.
- **Don't reconcile a comment write's returned row while an auto-watch is in
  flight** — it predates the new watchers and wipes their chips. Tasks'
  `settleCommentWrite` invalidates instead.
- **A mentioned person with no resolvable lookupId is taken back AND named in
  a toast.** They used to be skipped silently, which is how a mention that
  subscribed nobody went unnoticed.

`resolveLookupId` is still per-site and still required — see
`api/autoWatch.ts`, which the helper calls at commit time.
`useTasks.mentionWatch.test.tsx` pins the timing against a comment write the
test controls, and was verified by running it against the old hook (all three
cases fail).

### Comment timestamps are on one clock, not the author's

The `Communication` record starts with a bare `MM/DD/YYYY HH:MM:SS AM/PM` and
**no time zone**. It used to be written in the author's local time and read
back in the reader's, so records weren't comparable: 09:00 IST (03:30 UTC)
sorts after 08:00 CDT (13:00 UTC) even though it was posted 9½ hours earlier.
Threads with authors in different zones came out shuffled (reported
2026-08-18).

The format can't change — the Power Apps app and SharePoint's own views read
the same column — so `src/lib/communicationParser.ts` writes and reads every
record in ONE zone, `COMMENT_TIMEZONE = "America/New_York"`. Altronic is in
Girard, Ohio, so existing records (nearly all written by Eastern-time authors)
keep the time they always showed, and new records from any zone line up with
them. Parsing yields a true instant; the UI still formats it in each reader's
local time, so nobody sees Eastern unless they're in it.

`formatSpDate`/`parseSpDate` do the conversion via `Intl.DateTimeFormat` — no
dependency, DST handled by re-checking the offset at the instant being solved
for. Don't reintroduce `d.getHours()` / `new Date(y, m, d, …)` here: those are
the author's-local-time bug. Tests set `process.env.TZ` explicitly, because
"it depends where you are" IS the bug.

### Guest notifications go through Power Automate, not ARC

A guest (B2B) user can sign into ARC but **cannot send notification email**.
Graph `sendMail` needs a mailbox in THIS tenant and the signed-in user needs
Exchange Send-As + FullAccess on `automation@` — neither of which a guest can
have, because Exchange permissions need a mail-enabled recipient object here
and a guest's mailbox lives in their own organisation. Their comment SAVES and
they get a clear 403 toast; the watchers are simply never emailed.

Ray's call, 2026-09-23: **a Power Automate flow, for guests and scheduled
alerts only** — Engineering Tasks first. The employee path is untouched.

- `scripts/new-guest-notification-flow.ps1` GENERATES the flow as an
  importable package, parameterised by list, so the designer never has to be
  clicked through and the expressions can't be mis-transcribed. It writes a
  readable `.definition.json` beside the `.zip` for review. **Deliberately a
  package, not a direct Power Platform API call** — that API is undocumented
  and unversioned, and the import screen forces the connections to be chosen
  explicitly rather than failing obscurely.

  **THE PACKAGE FORMAT IS COPIED FROM A REAL EXPORT, NOT INFERRED — and the
  first attempt at inferring it FAILED SILENTLY.** Power Automate accepted a
  plausible-looking package with *"All package resources were successfully
  imported"*, listed **No items** under Review Package Content, and created
  nothing (Ray, 2026-09-23, from a screenshot). Three things were wrong at
  once, and any one of them alone produces that same silent success:

  1. **`manifest.json`'s `resources` was `{}`.** That map is what the import
     screen reads, so an empty one means an empty package however many files
     the zip contains. **Five** entries are required: the flow, plus an
     `apis` AND a `connections` entry per connector, wired by `dependsOn`
     GUIDs.
  2. **`definition.json` must be WRAPPED** — `name` / `id` / `type` /
     `properties`, with the workflow at `properties.definition` and
     `properties.apiId` = `shared_logicflows`. A bare workflow at the top
     level is not read.
  3. **Two files were missing entirely** — `Microsoft.Flow/flows/manifest.json`
     (the `flowAssets.assetPaths` index) and the per-flow
     `connectionsMap.json`. `apisMap.json` was also the wrong SHAPE: it maps
     connector name → the manifest's resource GUID, not to a descriptive
     object.

  The format was recovered by diffing against
  `FAITUpdatesNotifications_20260707130655.zip`, an export of a real flow
  from this tenant. **If an import ever silently does nothing again, export
  any flow and diff its package against what the script writes** — that is
  how this was found, and it is faster than re-reading Microsoft's docs,
  which do not describe this format at all.

  **The import screen's success message is not evidence.** The check that
  matters is whether **Review Package Content lists the flow plus two
  connections**; "No items" there means the package is wrong no matter what
  the green tick says. The script's own closing output says so.
- `scripts/add-task-last-notified-column.ps1` adds the support column.
- `docs/POWER-AUTOMATE-GUEST-NOTIFICATIONS.md` is the reference and the
  hand-build fallback. A vault-ready copy (frontmatter, callouts, wikilinks)
  was moved OUT of this repo to `C:\RCW Obsidian\ARC\` on 2026-09-24, so the
  in-repo file is the only version under version control — it is the source of
  truth, and the vault copy does not track changes to it.

Four things that are load-bearing, and the reason the doc exists rather than
code:

- **SharePoint triggers the flow; ARC NEVER calls it.** An HTTP-triggered flow
  authenticates by a secret in its URL, and ARC's bundle is public JavaScript
  — that URL would be extractable, giving anyone a way to send mail as
  `automation@`. Same reasoning as the QZ Tray private key, except the
  consequence is a public spoofing endpoint. The flow watches the list, which
  also covers comments written in SharePoint's own UI.
- **The flow must send ONLY for external authors.** Employees are already
  emailed by ARC, so an unconditional flow double-notifies every employee
  comment. Its check has to stay identical to `INTERNAL_EMAIL_DOMAINS` in
  `lib/guestIdentity.ts`.
- **It must read only the NEWEST comment, taking fields from the FRONT.**
  `Communication` is one column holding the whole thread. Indexing backwards
  from the end breaks the moment a comment body contains `|||` — every field
  shifts and the author email reads as a fragment of the body (verified
  2026-09-23; ARC's own parser re-joins the body for this reason). Split on the
  newline to isolate the last record, then take fields 0/1/2 and re-join the
  rest.
- **A `LastNotifiedComment` column stops it re-sending.** The
  created-or-modified trigger fires on every column change, so without it a
  status edit re-emails the last comment. `scripts/add-task-last-notified-column.ps1`
  creates it. Comparing against the trigger's previous run time instead would
  collapse two comments in one polling interval into one notification.

**One flow per list** is the cost of this approach — hence starting with one
and proving it.

**CHECK FIRST whether the guest even needs it.** If Exchange holds a real
`UserMailbox` for them, a Send-As grant is the whole fix. Exchange admin
centre → Recipients. (`Connect-ExchangeOnline` crashes in the module's Windows
broker on at least one machine here; `-Device` avoids it, the portal is
quicker.)

### `@hoerbiger.com` is RETIRED — and guests arrive on other domains

Two facts recorded together on 2026-09-23 (Ray), because they interact.

**The `@hoerbiger.com` domain is gone.** This tenant was assembled from
Altronic and Hoerbiger/Cooper, and for most of ARC's life real colleagues
carried `@hoerbiger.com` addresses — Sarah Shaffer, Brandon Mirto, Glenn
Terry, Steven Landreth and others appear that way throughout this file's own
examples. Those accounts are now `@altronic-llc.com`.

`src/data/mockData.ts` held 25 such addresses across 8 people (Ray's own
included) and was updated wholesale. What was deliberately NOT changed:

- **A comment quoting the migration** (`hoerbigergroup.sharepoint…`) inside a
  mock comment body. That is a historical quote about the tenant migration,
  not an address.
- **`scripts/*-schema.json`** — captured SharePoint schema snapshots. They are
  records of what a list held when it was discovered; rewriting them would
  falsify the snapshot.
- **`recipientAudit.ts`'s examples**, which cite the old domain precisely to
  illustrate a WRONG domain. Annotated as retired rather than replaced.

**No production config was ever affected** — every configured alert list
(`FAIT_NEW_ALERTS`, `EIR_TRIAGE_ASSIGNERS`, `COST_IMPACT_NOTICE_ALERTS`, …)
already pointed at `@altronic-llc.com`, and `/admin/notification-recipients`
is the screen that proves it against the live directory.

**The live SharePoint person columns are a separate question this repo cannot
answer.** If a real list row still holds a `@hoerbiger.com` address, whether
it resolves depends on whether the Entra account was RENAMED (Graph follows
it) or orphaned. Check before assuming ARC is at fault for a name that
renders as `User #46`.

**`sameEmail`'s local-part fallback is now a REAL misidentification risk.**
It exists so one person with two spellings is recognised as themselves, and
this file's own justification is that "two people sharing a local part across
two domains doesn't occur in this tenant". **Guest (B2B) users break that
premise**: guests arrive on arbitrary external domains, so
`john.smith@vendor.com` matches `john.smith@altronic-llc.com` and is treated
as the same person — by the admin check, EIR role gating, and the
"can I edit this comment" test.

Flagged, NOT yet changed (Ray's call, 2026-09-23): that helper gates
permissions in several places, so narrowing it is its own change with its own
tests rather than a side effect of a guest-notification feature. **If you are
touching `emailIdentity.ts`, this is the thing to fix**: restrict the
local-part fallback to two addresses that are BOTH on an internal domain.

### Matching a person to a stored address: `lib/emailIdentity.ts`

Anywhere ARC decides "is the signed-in user this row", it goes through
`sameEmail` / `matchesAnyEmail`. Two things that are easy to get wrong and
both cost someone their access silently:

- **`account.username` is the UPN — the name you SIGN IN with — not your
  mailbox.** They're allowed to differ, and in a tenant assembled from more
  than one company they do. Steven Pirko was tagged `engineer` on the EIR
  Roles list and had every gated field greyed out, because the lookup used
  his sign-in name while the list held his `@altronic-llc.com` mailbox
  (2026-08-20). `useCurrentUserEmails()` returns every address the account
  carries — `username` plus the `email` / `preferred_username` / `upn`
  claims — and matching checks all of them.
- **The token alone isn't enough**, because `email` is an OPTIONAL claim that
  has to be configured on the app registration, and ARC doesn't request the
  `email` scope — so in practice the token carries only the UPN. So
  `resolveMyIdentity()` reads `/me?$select=mail,userPrincipalName,otherMails`
  once per session (on the **User.Read** scope the app already has). Its
  `primary` is the **mailbox**, falling back to the UPN; `all` is every address
  the person answers to. A failed call returns an empty identity, clears its
  cached promise for a later retry, and the app degrades to the sign-in name —
  what it used before — rather than locking anyone out.
- **`useCurrentUser().email` is the MAILBOX**, not `account.username`. Steve
  Pirko signs in as `steve.pirko@altronic-llc.com` and receives mail at
  `Steven.Pirko@altronic-llc.com` — ONE account, two spellings. Everything
  stored about a person holds the mailbox, so using the UPN meant the app
  didn't recognise him as himself: his EIR role tags didn't apply, and the
  Assigned filter's default of "me" matched none of his own tasks. The
  lookupId resolution now waits for `/me`, since the User Information List is
  searched by address and searching it for a sign-in name that isn't his
  address finds nothing.
- **Two spellings of one person is NOT a duplicate account.** `steve.pirko`
  was briefly added to `VITE_HIDDEN_PEOPLE`'s default on that assumption and
  hid the only real Steve from every picker in ARC. Confirm two accounts exist
  before hiding either.
- **A match is tried whole first, then on the local part**, so a differing
  domain doesn't hide someone. The false positive that buys — two people
  sharing a local part across two domains — doesn't occur in this tenant, the
  lists involved are small and admin-curated, and what's being decided is
  whether a control is greyed out. SharePoint's per-list permissions remain
  the real boundary.

**Never gate on a display name.** Names aren't unique, they arrive written
several ways ("Pirko, Steven"), and it's how the wrong person gets access.
`looksLikeEmail` exists so a screen can TELL an admin a column holds a name
— `/admin/eir-roles` flags such a row "not an email", since it silently
grants nothing.

### Who reaches a people picker

Three filters sit between the tenant directory and every picker in ARC, all in
`mapDirectoryUsers` (api/directory.ts) and `isHiddenPerson` (lib/people.ts):

- **No mailbox at all** → out. Service accounts, and a guest Graph never
  gave a real address (their `mail` came back blank, so the fallback would
  otherwise be the `#EXT#` UPN — not an address anyone can be reached at).
  **A guest with a real address is NOT excluded** (Ray, 2026-09-24: signed-in
  guests must be assignable and @-mentionable, same as staff). This changed
  FROM excluding every `#EXT#` UPN outright, reported when
  carrie@tompkinsdesigns.com couldn't be found in any picker despite already
  having access to ARC.
- **`accountEnabled === false`** → out. Leavers, and the stale half of a
  duplicated person. Note the explicit `=== false`: some tenants don't return
  the property at all, and treating "unknown" as disabled would empty every
  picker in the app.
- **`admin.first.last`, or a person in `VITE_HIDDEN_PEOPLE`** → out. The
  built-in default hides `david.phillips` (keeping Dave Phillips). Setting the
  env var REPLACES that default rather than adding to it.

`VITE_HIDDEN_PEOPLE` is a comma-separated list, for a person who exists twice
under two enabled accounts where only one should be pickable — Ray hit this
with a "David Phillips" beside the real "Dave Phillips" (2026-08-20), and
`david.phillips` is the default. It's config rather than names in code because
which account is the stale one is DATA.

An entry can be a full address OR just the local part. The bare form means
nobody has to know which domain a mailbox is on, and getting a domain wrong
hides nobody *silently* — the failure that's hardest to notice.

**It matches on the email AND the display name**, the name compared
order- and punctuation-insensitively (`nameTokenKey`: "David Phillips",
"Phillips, David" and "david.phillips" all reduce to one key). Email-only
matching was the rule until 2026-08-20 and let the duplicate survive TWO
fixes: the pickers are built from SharePoint person columns, where Graph
routinely returns LookupId + LookupValue and no `Email` at all, so the person
being hidden arrived with nothing to match on. The cost is that a genuine
namesake would be hidden too — accepted, because entries are configured
deliberately, one named person at a time, and the near-misses that must
survive ("Dave Phillips", "Steven Pirko") reduce to different keys.

**Two funnels, not one.** The directory filters above only cover people who
come FROM the directory. Every list view's filter bar builds its options from
the ITEMS instead — `withPerson(collectXPeople(items), currentUser)` — so a
duplicate account that has been assigned real work keeps appearing there
however clean the directory is. `withPerson` therefore drops hidden people
too; it's the single funnel all ten filter bars pass through. Detail-page
pickers go through `mergePeople`, which does the same.

**It's cosmetic, not a permission** — a hidden account can still be assigned
work directly in SharePoint, and hiding it does NOT reassign the items already
pointing at it. Those keep their assignee and simply can't be filtered by that
name any more, which is the trade for getting it out of the dropdowns. A
duplicate that shouldn't exist is better disabled in Entra, and the items
reassigned to the surviving account.

### People search is token-based, and hides `admin.` accounts

Two rules for anything that lets a user pick a person.

**Every word must match, in any order.** `matchesTokens(text, query)` in
`lib/itemSearch.ts` (built on the same `tokenizeQuery` the list views use) is
the one matcher — used by `SearchablePanel` in `SearchableSelect.tsx` and by
`rankMentionCandidates`. A plain `label.includes(query)` was there before and
broke the moment a space was typed: display names come out of Entra as
`Waldron, Jerrod`, so `Jerrod W` matched nobody (Ray, 2026-08-18). Typing a
first name and then a space is how people search for a person, so this is the
default everywhere, not a people-picker special case.

The panel also matches an option's **`value` when it is an email** — people
options are keyed by address, so typing `jerrod.waldron` finds them. Options
keyed by a numeric id (projects, tasks) are matched on label ONLY; matching
those would make `5` pull in every id containing a five.

**`admin.first.last` accounts are hidden.** `isHiddenDirectoryAccount()` in
`lib/people.ts` is applied in `mapDirectoryUsers` (api/directory.ts) and again
in `mergePeople`, so it holds whether the person came from the tenant
directory or off an existing item. They don't receive mail — assigning work or
a notification to one sends it nowhere — and listing every colleague twice
makes picking the right one a coin flip.

It matches the exact `admin.` prefix on the display name or the email's local
part, and nothing looser: a colleague surnamed Adminski, and a shared
`admin@` mailbox people really do assign to, both have to survive. Don't
"improve" this into a general `admin` contains-match.

### A SharePoint write that is refused says what to ask for

ARC's role gating is UI-level; **the SharePoint permission is the real
boundary**, so a write can fail after the app has happily offered the button.
Hailey Sturtz hit that removing a customer from the Open Orders list and got the
raw Graph error in a toast — `Graph 403 Forbidden at
https://graph.microsoft.com/v1.0/sites/…/items/5: {"error":{"code":
"accessDenied"…}}` (2026-08-25) — which told her nothing she could act on and
told whoever she asked nothing about what to change.

`lib/listWriteErrors.ts` turns a failed list write into a sentence.
`describeListWriteFailure(err, { action, site, alternative })`:

- **It does NOT guess which permission layer said no.** Two can: the app's
  `Sites.Selected` grant on the site, and the signed-in user's own SharePoint
  role. From the browser they are indistinguishable, and naming the wrong one
  sends somebody to change the wrong setting — so it names both.
- **It offers the cheaper alternative where one exists.** Deleting a list item
  needs more permission than editing one, so a refused delete says you can set
  the customer to not active instead — an UPDATE, which takes them off the
  weekly run just as well.
- **404 is its own message**, not a permission one: the row was already removed,
  usually by somebody else, and the list is refetched.
- **Anything unrecognised keeps its real message.** A wrong explanation is worse
  than a raw one.

A refused delete also invalidates the query, because nothing was removed and the
row is still on screen — without the refetch the list can drift from SharePoint
after a failure.

### A refused list is said out loud, app-wide — and closes the doors to itself

The other half of the rule above, for READS. Every hook in ARC falls back to
`?? []`, so a list SharePoint refuses renders as an empty list — "you can't see
this" and "there's nothing here" look identical, and the Add entry button stays
enabled until the save is refused too. Five screens were taught to explain this
by hand in v0.164.4 (`ListAccessNotice`); there are eighty-odd screens, so
v0.165.0 made it app-wide instead of continuing one at a time.

Four pieces, each with one job:

- **`lib/listAccess.ts`** — pure. Parses the site and list out of a `GraphError`
  URL, and decides whether an error was the permission boundary at all.
- **`api/appAccess.ts`** — the registry: which lists each app needs, and what to
  call each site. Read by the banner, the Departments menu AND the Dashboard
  cards, because two copies of "which list is behind Teradyne Log" is how a fix
  reaches the menu and not the card. It lives in `api/` beside `config.ts`,
  since that is where list ids already live and `lib/` deliberately doesn't
  import `api/`.
- **`hooks/useListAccess.ts`** — the store, fed from the ONE place every read
  and write already flows through: the `QueryCache` / `MutationCache` onError
  handlers in `main.tsx`, exactly like the session-expiry store beside it. No
  feature wires itself up; a refused list registers wherever it was first
  touched.
- **`components/ListAccessIndicator.tsx`** — the app-wide notice, in the
  **FOOTER**, between the maintainer line and the About button. It shipped as a
  full-width bar under the header and moved on 2026-09-24 (Tim): it is a
  standing fact about the account, not news about this page, and a permanent
  stripe above every screen pushed the page down a row for anyone missing one
  list. Two renderings, chosen by the `lg` breakpoint rather than a
  measurement: the sentence inline (clickable, opening the full message), or a
  single alert icon that opens the same popup. The popup opens UPWARD — the
  footer is pinned to the bottom of the window.
  **A sentence too long for the row SCROLLS** (`components/Marquee.tsx`,
  BusinessIT#81, 2026-11-25). It used to wrap, which made the footer taller and
  squeezed the maintainer line onto several rows; truncating hid most of it.
  The marquee measures the text against its box (ResizeObserver) and scrolls
  only when it overflows, at a constant 40 px/s, two copies (the second
  `aria-hidden`) sliding by half the track, edges faded, paused on hover or
  keyboard focus; under reduced motion it truncates instead. **Its duration is
  set inline (`animationDuration`)**, never through a CSS variable in the
  `--animate-marquee` theme value: a var() there resolves at `:root`, so a
  per-element value never reaches it (found by checking the computed style).
  The maintainer line is `shrink-0 whitespace-nowrap` and names "Ray White"
  (the link still mails the address); the notice takes the spare width
  (`lg:flex-1`). On a phone the alert icon shares the buttons' row, so the
  footer is two rows.

Seven things that are load-bearing:

- **The denial check is STRICTER than `isPermissionDenied`** in
  `lib/listWriteErrors.ts`, which also matches "unauthorized" anywhere in the
  body. That looseness is right for a toast on a write the user just attempted
  and wrong here, because this answer disables navigation: a 401 is a dead
  session, and it must reach the sign-in screen rather than tell somebody they
  lack access they actually have. 403 or a body carrying `accessDenied`, and
  nothing else.
- **A refused LIST never marks its SITE denied.** Somebody can hold access to
  twenty lists on Altronic_Engineering and not the twenty-first; marking the
  site would lock every other app on it. The site is remembered separately
  (`implicatedSites`) purely so the banner can name somewhere to ask about.
- **An app is unavailable only when EVERY list it names is refused.** Most apps
  name one, so the readings coincide — it matters for Drawing File Logs' four
  registers and the QC families, where one refused register still leaves a
  working screen. Partial refusals are the in-screen notice's job.
- **`lists: []` means "site-level detection only"** (Project Folders is a
  document library, not a list) and must never read as "every list denied".
- **Nothing is HIDDEN.** A locked card and a locked menu row still show the
  app's name plus a padlock. An entry that vanishes reads as ARC having lost a
  feature and gives the user nothing to ask for. A "Soon" placeholder and a
  locked app are also kept visually distinct — they mean different things.
- **It is both ASKED and LEARNED — the learner alone answers too late.**
  v0.165.0 only watched requests fail, which is free but only knows after the
  fact: every Sales card looked live until Tim opened Visit Reports, was
  refused, and came back to find ONE card locked and the rest still inviting
  him in (2026-09-24). `api/accessProbe.ts` now asks up front, in **one Graph
  `$batch`** (20 sub-requests a call, `$select=id` each — "may I", not "give me
  the rows"), so the Dashboard and the menu are right the first time. The
  passive learner stays: it is free, it covers what the probe skips, and access
  can change mid-session.
- **The probe SKIPS a multi-list app** — Drawing File Logs' four registers,
  Digital QC's sixteen families, Ignition QC's thirty-seven. Those need every
  register refused to count as unavailable, so proving it would cost fifty-odd
  sub-requests to answer a question that is almost always "they're fine". They
  keep the learner.
- **Only 403 counts, and a failed probe changes nothing.** Graph answers **404
  for a missing SCOPE** as well as a missing list (see the note in `graph.ts`),
  and the two are indistinguishable from the browser — one of them is a config
  error that would lock an app for the whole company at once. A whole batch
  failing is a network or session problem, not an answer about permissions, so
  `probeAppAccess` swallows it and leaves ARC exactly as it was.
- **A refused DOCUMENT LIBRARY is not a refused site.** A library with its own
  broken inheritance is ordinary SharePoint, so `drives` is its own denial kind
  and only the `needsDrive` apps (Project Folders, Open Orders Report) read it.
  An earlier version recorded a drive 403 as a site denial, which would have
  locked Visit Reports over a folder nobody had shared.
- **There are TWO lock reasons, and they are not merged.** `appAccessState`
  answers `"no-access"` (a 403 — somebody can grant it) or `"unreadable"`
  (nothing was refused and the data still isn't there). Tim asked for the
  second case to lock like the first (2026-09-24), and it does — but with its
  own wording, because "you don't have SharePoint access" would send somebody
  to ask for access they may already have. A refusal wins when an app is both.
  Two things feed `"unreadable"`:
  - **A declared FOLDER answering 404.** `AppSpec.drivePath` names the folder
    the screen actually reads, imported from the feature rather than retyped.
    Probing the library ROOT was not enough: Tim could read the Sales library
    root and still got `itemNotFound` on `General/Order Management/OPEN
    ORDERS` inside it, so Open Orders stayed unlocked while its screen showed
    nothing. Still narrow — a 404 counts for a declared folder ONLY, never for
    a list, because Graph answers 404 for a missing scope too.
  - **A list handing back none of the rows it reports holding**
    (`hooks/useEmptyListCheck.ts` + `api/listItemCount.ts`). Customers read
    fine and returned zero rows, which is exactly how SharePoint answers an
    item-level permission problem: it SECURITY-TRIMS the result to 200 with an
    empty array, byte-for-byte identical to an empty list. Nothing in the Graph
    response separates them. The list's own **`ItemCount` is not trimmed**, so
    "ItemCount 102, and you were handed 0" is positive evidence. It is asked
    ONLY when a screen has zero rows and no error, so it costs a request on an
    empty screen and nothing on a working one.
    **It cannot fire on a genuinely empty list** — `ItemCount` would be 0 too —
    which is what makes it safe to lock on: the person whose job is to add the
    first row is never shut out of the screen that adds it. It goes through SP
    REST, whose scope this app treats as best-effort, so a missing grant
    returns null and ARC behaves exactly as it did before.
- **The probe asks about each SITE too, and a refused site takes its SUBSITES
  with it.** `salesOrderEntry` is a subsite of `salesTeam` (Tim, 2026-09-24:
  "if I don't have access to salesTeam I won't have access to
  salesOrderEntry"), so `isAppUnavailable` walks `siteAncestry`, not the app's
  own site id. Five site probes also answer for the multi-list apps the probe
  skips: "no access to Altronic_Engineering at all" locks Drawing File Logs and
  both QC logs without probing their fifty-seven registers.
  **The inference is one-directional.** A refused SUBSITE says nothing about
  its parent — a subsite can break inheritance and be shared with people who
  can't open the site above it, so `SITE_PARENTS` is only ever read upward.
- **It is deliberately NOT persisted.** A denial cached in storage outlives the
  problem: somebody granted access at 9am would stay locked out until they
  closed the tab. In memory a reload re-learns the truth — which the probe
  makes cheap, since it is two requests rather than a visit to every screen.
- **Every notice says "ask an admin", not a named person or team** (Tim,
  2026-09-24, deciding it deliberately). Naming the IT service desk, an AI
  Champion or a maintainer was the alternative, and it was considered and
  turned down: the wording appears in the footer notice, the in-screen
  notices, the locked cards and the locked menu rows, so re-pointing it is a
  handful of edits that should be made in one pass and on purpose — not one
  screen at a time.
- **"Check again" clears the store BEFORE refetching**, so anything since
  granted stops being hidden immediately and anything still refused simply
  registers again a moment later. It also bumps the probe's query key
  (`probeKey`), because React Query would otherwise hold the first answer for
  the whole session and the button would do nothing for the one person it
  exists for — somebody who has just been granted access.

**And the last mile is per-screen: a failed read is NEVER an empty list.** The
banner and the locks only fire on a 403 that ARC can attribute. Everything
else — a 404, a throttle, a bad list id — still reaches a screen that
destructures `data: x = []` and drops the error, which renders as "nothing
here". Tim hit exactly that after the gating shipped (2026-09-24): Customers
showed "No customers match these filters" over a 102-row list, and Open Orders
showed "No master dashboard yet — build one with the tool below", pointing him
at a button that would have failed too. Both now branch three ways —
`ListAccessNotice` for a refusal, a named "couldn't load" with a retry for any
other error, and the real empty state only when the read actually SUCCEEDED and
came back empty. Any new list screen owes the same three branches; the row
count is not a loading or error state.

The "does the gate exist" tests were verified by disabling each gate and
watching them fail — a test that passes either way is how this class of feature
rots. One of them didn't fail at first: the App.tsx source check matched its own
commented-out call, so it is anchored to the start of a line now.

### Mail that doesn't send says so

`notifyMentions` / `notifyChangeEmails` return a `MailSendResult` and raise a
toast when a send fails. They used to `console.error` and return `void`, so a
comment that notified NOBODY looked exactly like one that notified everyone.
**Send-As on the shared mailbox is granted per user in Exchange**, so a new
starter's mentions silently went nowhere until an admin added them.

403/401 (or an `ErrorAccessDenied` body) is classified `"permission"` and gets a
message naming the grant to ask for; anything else is `"other"` and reported
separately, because access wouldn't fix a bad address or a throttle. An unset
`VITE_SHARED_MAILBOX` is deliberately NOT toasted — it breaks every notification
for everyone, so a per-comment toast would be noise rather than something one
person can act on.

### The Save Failed email is for a save that really failed

`reportEditFailure` (`api/editFailureReport.ts`) runs on EVERY mutation error,
from the global `MutationCache.onError` in `main.tsx`. Reported 2026-10-22:
people got "Save Failed" for changes that had saved. Two causes, three rules:

- **An error meaning the write LANDED carries `writeLanded: true`** and is
  never emailed — `FaitReadBackError` (the PATCH landed, the re-read failed;
  the hook keeps the change on screen), plus `FaitInitiatorNotSetError`,
  `TaskFollowUpWriteError` and `EirNumberUnconfirmedError`. A new "it saved,
  but…" error class gets the flag too.
- **A mutation opts out with `meta: NO_EDIT_FAILURE_EMAIL`** where the email
  can't help. Attachment upload and delete do: nothing typed is lost, and
  the card already says the upload failed. `main.tsx` passes `mutation.meta`
  through.
- **A `File` variable is described by name and size.** The old describer
  walked `Object.entries`, which is empty for a File, so the email said "the
  specific values couldn't be captured".

The other cause was in the upload itself, below.

### List-item attachments upload ONE AT A TIME per item

`uploadAttachment` (`api/attachments.ts`) queues per `parent:itemId`. Every
`AttachmentFiles/add` also updates the parent item, and two landing on one
item together collide: SharePoint stores the file, then answers the item
update with a bare `500 -2147467259 "Cannot complete this action"`. Picking
several files fired one POST each in parallel (and Panel QC's staged files
used `Promise.allSettled`), so the upload "failed" with the file already there.

- **The queue is in the API, not the callers**, so the Attachments card,
  comment files, a New form's staged batch and `copyAttachments` are all
  covered. Don't parallelise uploads to one item anywhere.
- **An ambiguous failure is settled by looking.** A 5xx, a 409 or a dropped
  connection re-lists the item's attachments. The upload counts as saved only
  if the name is there now AND was absent in the listing taken just before
  the POST. Without the "before", a same-named older file would read as
  success. A 400/403/404 is a refusal and is never re-checked. That costs one
  GET per upload, which is cheap for something people do by hand.
- Pinned in `attachments.upload.test.ts`, each guard verified by removing it.

### "Attachments unavailable" has two causes, not one

The SharePoint REST token is acquired silently and never interactively — a
deliberate rule, because prompting from every detail page produced "why am I
signing in every time I open a task". When that silent acquisition fails,
`sharepoint.ts` used to report ONE cause: an admin hasn't granted the scope.

That's wrong about half the time. The other half is the **signed-in person's
own session** — MFA expired for the SharePoint resource (`AADSTS50078`), or a
password change. Telling them to chase an admin sends someone to raise a ticket
for something they can fix in ten seconds (Ray, 2026-08-20, on the ECN
attachments card).

`SharePointUnavailableError` now carries a `cause`:

- **`"reauth"`** — classified via `isReauthenticable` in `lib/authErrors.ts`.
  The notice states the real reason and offers a **Sign in again** button
  wired to `refreshSharePointAccess()`, then refetches.
- **`"consent"`** — the historical case. Keeps the admin instructions, and
  deliberately shows NO button, since pressing one couldn't help.

An unrecognised error falls through to `"consent"`: a plain failure is not
evidence of either cause, and a sign-in button that can't fix anything is worse
than none.

**`refreshSharePointAccess` is the one interactive exception, and it is only
ever called from a button.** The silent-only rule still holds for automatic
paths — don't wire this into a retry or an effect.

### A sign-in error the user must ACT on doesn't belong on nine cards

Some AADSTS failures aren't token problems the app can retry — the account
needs attention before any request will work. Ray hit `AADSTS50135`
("password change is required due to account risk") on 2026-08-20 and got nine
dashboard cards each showing the raw paragraph, trace IDs and all, with nine
Retry buttons that failed identically. Nothing in it said "change your
password".

`src/lib/authErrors.ts` maps the small set of those codes — expired password,
account risk, disabled account, blocked by policy, MFA needed — to a sentence
and a next step. `graph.ts` turns a match into a `SessionExpiredError` carrying
that text, which puts it through the existing re-auth path: one sign-in screen,
one explanation, instead of the same paragraph nine times.

Three things to keep:

- **The set is deliberately narrow.** Several AADSTS codes are normal
  silent-auth outcomes the app already handles by degrading — `50058` is just
  "nobody is signed in". Routing those to a sign-in screen would be worse than
  the problem. Unknown codes fall through untouched.
- **The code number stays in the message.** Whoever contacts IT needs to say
  which one it was.
- **`markSessionExpired(reason?)` keeps the FIRST reason.** Nine queries fail
  together; they must not overwrite each other's message.

### Session expiry: one prompt, then the sign-in screen

MSAL allows ONE interactive request at a time. The dashboard fires nine queries,
so when a token died each called `acquireTokenPopup` independently: one popup
opened and the other eight rejected instantly with `interaction_in_progress`,
leaving eight failed queries that only a manual Retry cleared.

`graph.ts` now serialises interactive sign-in behind a single shared promise —
every waiter re-reads the fresh token from the cache, so one prompt recovers the
whole page. `interaction_in_progress` is treated as "wait for the prompt already
open", not a failure. When the session IS dead, `AuthGate` renders
`SignInPage reason="expired"` rather than the app behind a banner, and signing in
clears the query cache so nothing comes back still showing the old errors.

### Never silently activate a cached account when more than one exists

MSAL's `cacheLocation: "localStorage"` (msalConfig.ts) is deliberate — it
keeps users signed in across browser restarts, the normal UX for an internal
tool. But `localStorage` is shared by every account that has EVER signed
into ARC on that browser profile, not just whoever's using it right now.

`AuthGate` and `AuthProvider` both used to auto-activate a cached account
with the same one-liner: `if (accounts.length > 0 && !getActiveAccount())
setActiveAccount(accounts[0])`. On a browser only one person has ever used,
that's harmless — `accounts` has exactly one entry, and it's genuinely
theirs. On a **shared workstation**, or any browser profile a second person
has ever signed into, `accounts[0]` is whichever account MSAL happens to
list first — with **no check at all** that it belongs to whoever is actually
at the keyboard.

Reported by Ray, 2026-09-02: a Gray Market Request's Requestor field showed
Anisha Hobbs when Patricia was the one who filled it out. Anisha had signed
into ARC on that browser before; her account was still cached and still
valid; Patricia opened ARC, saw no sign-in prompt at all, and every write
she made — `useCurrentUser()` reads whichever account is active, and that
feeds every "who did this" field in the app — went out under Anisha's
identity instead of her own. Nothing on screen looked wrong; there was no
error to notice.

The first fix (2026-09-02), in both `AuthGate.tsx` and `AuthProvider.tsx`:
auto-activate ONLY when there is **exactly one** cached account. With two or
more, activate nothing, on the assumption that `useIsAuthenticated()` would
then read `false` and `AuthGate` would fall through to `SignInPage`.

**That assumption was wrong, and the bug stayed live for six weeks** (found
by the 2026-10-16 review). Three readers still guessed:

- msal-react's `useIsAuthenticated()` returns `allAccounts.length > 0` — true
  for ANY cached account, active or not — so `AuthGate` rendered the app
  anyway with two accounts cached and none chosen.
- `api/graph.ts` (and `sharepoint.ts`, `fabric.ts`) fell back to
  `getAllAccounts()[0]` whenever nothing was active, and activated it.
- `hooks/useCurrentUser.ts` read `msal.accounts[0]` outright and never
  looked at the active account at all — so even a correct pick in the
  Microsoft dialog could still be written up under the first cached name.

And `AuthGate.test.tsx` mocked `useIsAuthenticated` to a constant `true`, so
its two-account test only asserted that `setActiveAccount` wasn't called —
which was true — and never that the sign-in page appeared, which was false.

**The rule now lives in ONE place, `auth/activeAccount.ts`**:
`resolveAccount(active, all)` is the active account, or the only cached one,
or `null`. Every reader uses it:

- `AuthGate` renders the app only when `resolveAccount()` is non-null;
  otherwise `SignInPage reason="choose"`, whose button asks MSAL for
  `prompt: "select_account"` — Microsoft's own picker, never a guess.
- `graph.ts`, `sharepoint.ts` and `fabric.ts` throw their "not signed in"
  error (with `CHOOSE_ACCOUNT_MESSAGE` when the cause is two accounts)
  instead of picking one. A single cached account is still activated there,
  because queries can fire in the same commit as the sign-in, before
  `AuthGate`'s effect has activated it.
- `useCurrentUser`, `useMyIdentity` and `useCurrentUserEmails` share
  `useSignedInAccount()`, keyed on the account id because MSAL hands back a
  fresh `AccountInfo` object from every `getActiveAccount()` call.

A genuine multi-account ambiguity costs one visible click; silently
misattributing someone's identity cost nothing visible at all, which is the
wrong trade to make by default.

Three things about this fix:

- **This is not specific to Gray Market Requests.** `useCurrentUser()` feeds
  every "who did this" field across the whole app — Requestor, Assigned,
  Watchers auto-add, comment authorship, every intake alert's actor
  exclusion. The bug reached Gray Market Requests because that's where it
  happened to be noticed first.
- **Pinned at every layer**, because the first fix was pinned at one and the
  others drifted: `activeAccount.test.ts` (the rule), `AuthGate.test.tsx`
  (two cached + none active shows the picker, with `isAuthenticated` mocked
  to the `true` msal-react really reports), `graph.interactive.test.ts`
  (two cached + none active rejects, never `setActiveAccount`), and
  `useCurrentUser.test.tsx` (the active account wins over `accounts[0]`).
- **A test that mocks the thing under test proves nothing.** The original
  two-account test passed for six weeks over a live bug because the mock, not
  the code, decided what `isAuthenticated` was. When a guard depends on a
  library's answer, assert what the USER sees, not which internal call
  happened.

### The header's Refresh button refetches; it does NOT reload

`RefreshButton` in `components/Header.tsx` calls `queryClient.invalidateQueries()`
with **no key**, so every cached query in the app is invalidated at once
(Ray, 2026-09-09). Three rules, each with a test that was verified by
reintroducing the bug:

- **No key.** A key-scoped call would freshen the page you happen to be on and
  leave the rest of ARC quietly stale — worse than no button, because it looks
  like it worked.
- **Never `window.location.reload()`.** A reload throws away the bundle, the
  MSAL token cache and whatever the user is mid-way through: an open modal, a
  half-typed comment, a set of filters. Refetching keeps all of it. The reloads
  that DO exist in ARC — `UpdateAvailableBanner`, `RouteErrorBoundary`,
  `UserMenu`'s account switch, `AuthProvider` — each need a new bundle or a new
  session, which is a different job.
- **Never `disabled`, only spinning.** `useIsFetching()` counts EVERY query in
  flight anywhere, including a page's own mount-time loads and any background
  refetch, so `disabled={fetching}` made the button unclickable exactly when
  somebody would reach for it — on a slow connection or a busy page. Found by
  test before it shipped. Invalidating twice is harmless (React Query dedupes
  in-flight fetches per key); a dead button is not.

It renders in **both** header clusters — the `sm:hidden` mobile one and the
desktop one — like `SuggestFeatureButton` and `NotifyAppManagerButton`. A
button added to only one is invisible on the other form factor.

### Records kept open — the tab strip under the header (BusinessIT#74)

Thomas Terhune (ARC Feature Request #48) kept a browser tab open per task he
was working on. Tim's decisions, 2026-11-24: a **strip of tabs** under the
header (not a header menu or a side rail), added only by a **Keep open**
button (never by visiting), for **any record with a page**, and **reorder by
drag in the first version**. Pieces: `lib/openItems.ts` (pure rules),
`hooks/useOpenItems.ts` (the store), `components/OpenItemsBar.tsx` (the
strip, rendered INSIDE the sticky `<header>` so it stays in reach), and the
button in `DetailTopBar`.

- **A page opts in with `keepOpenLabel`** on `DetailTopBar` — 28 record pages
  do; settings / admin screens using the same bar don't. Pass `undefined`
  until the record has loaded, so a tab is never saved as "Loading…". A new
  record page passes it too, usually `tabLabel(number, title)`.
- **The tab is keyed by router `pathname`** (no query string), and its label
  follows the record: `KeepOpenButton` renames a kept tab whenever the page
  renders with a different label. The category (the bar's chip) is the tooltip.
- **Per browser, localStorage `arc-open-items`**, every access in try/catch;
  the `storage` event keeps other ARC tabs in step. Not shared between devices
  or people — ARC has no server. `src/test/setup.ts` clears it after every test.
- **At most 10** (`MAX_OPEN_ITEMS`). Full REFUSES, with a toast and an
  `aria-disabled` button — never drops the oldest, since each was pinned on
  purpose. A stored list is parsed tolerantly (bad entries dropped, cut to 10).
- **Reordering**: dnd-kit drag (pointer only, 6px to start), and
  **Ctrl+Shift+← / →** on a focused tab (`shiftOpenItem`), focus put back on
  the moved tab. Only dnd-kit's `listeners` are spread on the tab wrapper,
  NOT its `attributes` — those make the wrapper a focusable role="button"
  around a link and a button.
- **The click after a drag must be cancelled at the WINDOW.** dnd-kit stops
  that click's propagation at the window when a drag ends, so React and the
  Link's `onClick` never see it — but the browser still follows the link, as
  a FULL PAGE LOAD. A `preventDefault` in the Link's `onClick` did nothing;
  `OpenItemsTabs` adds its own window capture listener, and the flag is
  cleared by the next press (a `setTimeout(0)` was outlived by the click).
  Found in real Chrome with `SHOT_DRAGS`, invisible to jsdom. **Any sortable
  list of LINKS with dnd-kit has the same trap.**
- **Closing the current page's tab keeps you on the page.** A phone gets an
  "Open (n)" menu (`useIsPhone`, no reorder there).

Pinned in `lib/openItems.test.ts`, `hooks/useOpenItems.test.ts`,
`components/OpenItemsBar.test.tsx` and `components/DetailTopBar.test.tsx`.

### The app has ONE loading screen — `LoadingTasks`

Every list, board, detail page and lazy-loaded route's `Suspense` fallback
renders `components/LoadingTasks.tsx` (60+ call sites via `noun="…"`), so a
change there reaches every load in the app at once — never build a bespoke
spinner for a new view.

**It now rotates a "did you know" fact about ARC itself**, under the
verb/noun headline (Ray, 2026-08-27: "update all loading screens with a
brief blurb about what Arc is and how it's built using Claude/vibe coding
[and] fun facts... to keep users reading and entertained while things
load"). The facts live in `data/loadingFacts.ts`, separate from the
component, so they're easy to find and update without touching the timer
logic. Two kinds of fact, deliberately mixed in one list rather than kept in
separate rotations: what ARC *is* (built by describing it to Claude — "vibe
coding" — with no backend of its own), and real numbers about the app and
its data (lines of code, test count, commit count, SharePoint row counts
already discovered elsewhere in this file).

Three things about the facts, not the verbs:

- **They're snapshots, not live counts** — ARC has no backend to compute
  "current line count" from, and a loading screen is the wrong place to add
  one more network request. A slightly stale "97,000 lines" is fine; a
  fabricated one isn't. Update `loadingFacts.ts` occasionally rather than
  treating the numbers as load-bearing.
- **They rotate SEQUENTIALLY, not by re-randomizing**, on their own 4.5s
  timer (slower than the verb's 2s — a full sentence takes longer to read
  than a word does). Re-randomizing risks the same fact twice in a row,
  which a fixed sentence makes obvious in a way a rotating verb doesn't.
- **The starting fact IS randomized**, though — across dozens of short loads
  in one session, always leading with fact #0 would make it the only one
  most people ever actually see.

### The Dashboard renders at once; each card follows its OWN list

Tim, 2026-10-13. `DashboardView` used to return a full-page `LoadingTasks`
until SIX lists had all arrived, while cards fed by the other lists (ECNs,
FAITs, MRB, SCNs, CSA, test sheets, maintenance) showed a confident **0**
during their own load. Now the page renders immediately and each counted card
takes `{...cardLoad(query)}` from its own query:

- **`loading`** (no data yet): an `aria-disabled` + `aria-busy` div saying
  "Loading…", no number, not clickable — a 0 there is a claim nobody checked.
- **`refreshing`** (a refetch over data already shown): the card KEEPS its
  count, STAYS clickable and shows "Updating". Tim asked for disabled during
  refresh too; it was deliberately not done, because every invalidation (the
  Refresh button, returning after an edit) would lock navigation for a beat
  while showing a number that's still right. One line in `cardLoad` changes it.
- **Description-only cards** take no load props and are clickable at once.
- **The access lock wins over loading** — it's checked first in `TypeCard`.

A test identifying "Coming soon" placeholders by `aria-disabled` must exclude
`aria-busy` (a loading card is live); `DashboardView.test.tsx` does. A new
counted card gets `cardLoad` from its query in the same edit.

### Dashboard cards: distinct tones per section, placeholders last

Two small rules that are easy to violate one card at a time and only look
wrong once a whole section is assembled:

- **Every `TypeCard` tone within one `DeptSection` should be visually
  distinct** — Supply Chain had three cards sharing `cooper-red` and just
  one in `superior-blue` before this was noticed (Ray, 2026-08-27: "most are
  red except FAIT... I want the colors to be relevant and stand out").
  There are only four brand tones in `TONE` (`cooper-red`, `ajax-yellow`,
  `cooper-green`, `superior-blue`) — pick whichever of the four a new card's
  section hasn't already used, and lean on the colour's own connotation
  where one fits (ajax-yellow for Gray Market's "bought outside normal
  channels" caution, cooper-red for Cost Impact's financial-alert framing)
  rather than assigning arbitrarily.
- **A `PlaceholderCard` ("Coming soon") always sits LAST in its section**,
  after every live `TypeCard`. One mixed in the middle (Coils' "Coil Defect
  Log" sat before "Potting Sample Log"; Sales' "Customer Feedback" sat
  before "Visit Reports" and "Customers") reads as a gap in a working
  section rather than "the rest is on its way". Pinned in
  `DashboardView.test.tsx` ("'Coming soon' cards sit at the end of their
  section"), one case per department — reintroducing either bug was
  confirmed to fail it before this landed.

## Common changes — recipes

### Add a new field to display on the task card

1. Confirm it exists on the SharePoint column list (PowerShell discovery).
2. Add the property to the `Task` interface in `src/types/task.ts`.
3. Map it in `toTask()` in `src/lib/taskMapper.ts`.
4. Add it to the mock fixtures in `src/data/mockData.ts`.
5. Use it in `TaskRow.tsx`, `KanbanCard.tsx`, or `DetailView.tsx`.

### Add a new mutation (e.g. update priority)

1. Add the function to `src/api/tasks.ts` (mock + real branches).
2. Add a React Query hook in `src/hooks/useTasks.ts`.
3. Use it from the relevant component.

### Add a new view

1. Create the view component in `src/views/`.
2. Add a `<Route>` in `src/App.tsx`.
3. Add a nav link in `src/components/Header.tsx`.
4. **Update the system-flow diagram in `src/views/AboutView.tsx`** so the
   new view appears in the architectural overview. See the rule below.
5. **If it renders a TABLE of records, give it column sorting and filters** —
   see "Every new table gets sorting and column filters" below. This is not
   optional and not a follow-up.

### Every new table gets sorting and column filters — REQUIRED

**Any new list view in ARC that renders a `<table>` of records ships with
column sorting and per-column value filters.** Not as a follow-up, not "if
someone asks" — in the same commit as the table (Ray, 2026-09-16: "always add
those sorts for table type additions to arc").

It went the other way round once: Panel QC had them, nine other lists didn't,
and people worked around the gap by remembering or scrolling until seven lists
were retrofitted in one go. That retrofit is why the pieces below are generic —
use them rather than writing a comparator.

The whole wiring is four steps:

1. **Declare the columns as DATA** — a `SortColumn<T>[]` (`lib/tableSort.ts`).
   Module-level unless an accessor needs joined data (a project title map, say),
   in which case a `useMemo` inside the component.
2. **`useSortableTable({ rows, columns, stableKey, initialKey })`**
   (`hooks/useSortableTable.ts`). Pass `initialDirection` to keep whatever
   default order the list already had — a new feature shouldn't change how the
   screen opens.
3. **Render `SortableHeader`** (`components/SortableTableHeader.tsx`) per
   column, spreading `table.headerProps(column.key)`.
4. **Map `table.rows`, NOT the pre-sort list.** This is the step that gets
   missed: the headers work, the clicks register, and nothing moves.
   `views/listSorting.test.tsx` exists for exactly this and a new list belongs
   in it.

Five things to get right, all learned the hard way — the reasoning is in the
"Sortable, filterable table headers" section:

- **The `value` accessor must match what the CELL shows.** The filter menu
  groups by it, and a menu offering values nobody can see on screen is worse
  than no menu. Where a cell falls back between fields, the accessor falls
  back identically.
- **`kind: "date"` / `"number"` for real dates and numbers**, with a
  `sortValue`. Otherwise "10" sorts before "9".
- **`kind: "numeric-text"` for a TEXT column that usually holds a number.**
  Free-text quantity columns in this app really do contain "see notes".
- **`noFilter: true` for long free text.** Grouping a description column over
  thousands of rows lists thousands of one-row options; it still sorts, and
  search already covers it.
- **Leave action / icon columns as plain `<th>`.** They hold no value worth
  ordering or grouping by.

**Card-based lists are the exception, for now** — Tasks, EIRs and Build
Requests render cards, not rows, so there are no headers to click. They need a
"Sort by" dropdown over the same engine; unbuilt, and worth asking before
assuming.

### Hook up the Header view switcher to add more views

Add another `<Link>` block in `src/components/Header.tsx`, matching the
pattern of the existing List and Kanban links.

### Architectural changes — REQUIRED: update the About page diagrams

`src/views/AboutView.tsx` is the in-app README. It renders two diagrams,
hand-built as React/SVG (we used to use Mermaid; replaced it because the
parser kept choking on edge cases):

1. **System flow** — defined by the `SYSTEM_TIERS` array near the top.
   Vertical tiers (User → React SPA → Auth & transport → SharePoint
   lists) with colour-coded chips.
2. **Data model** — an ER diagram you can zoom and pan
   (`components/ErDiagram.tsx`). Tables come from the `SCHEMA_TABLES`
   array, each naming the department `group` it's drawn in (from
   `ER_GROUPS`) plus a `width` and its columns; foreign-key relationships
   come from the `CONNECTIONS` array with crow's-foot cardinality. All
   three are at the top of `AboutView.tsx`. **Nothing is positioned by
   hand** — `lib/erLayout.ts` packs the groups and tables (see below).

**Anything that's structurally visible to a user belongs in these
diagrams. That means update the data at the top of `AboutView.tsx` in
the SAME commit when you:**

- Add or rename a route / view → add it to `SYSTEM_TIERS[].nodes`.
- Add a new hook category (e.g. `useTestSheets`, `useProjects`) → add it
  to the React SPA tier's Hooks chip.
- Add a new module in `src/api/` (e.g. a third SharePoint list API) → add
  it to the React SPA tier's API chip.
- Add a new SharePoint list → add a `SCHEMA_TABLES` entry with its
  `group` + columns, AND add it to the SharePoint lists tier in
  `SYSTEM_TIERS`. A new department is a new `ER_GROUPS` entry.
- Add a new column on an existing entity → add a row in that table's
  `columns` array. Nothing else moves by hand.
- Add a new foreign-key relationship between lists → add a `CONNECTIONS`
  entry with the FK column / target / cardinality. **The column names must
  match the `columns` entries exactly** (`"ecnId (EcnRef)"`, not `"ecnId"`)
  — `lib/erLayout.test.ts` fails on a mismatch, which otherwise draws the
  line from the table's first row, pointing at the wrong field. Two had
  drifted that way before the test existed.

How the Data model stays readable, so nobody "simplifies" it back
(Tim, 2026-10-07 — the hand-placed version had grown to ~1,500 × 7,300px
with overlapping cards and lines running behind them):

- **Layout is computed, never hand-placed.** Within a group, tables fill
  columns masonry-style in declaration order; groups pack into rows in
  `ER_GROUPS` order. A group joining a row picks the column count whose
  height best matches the row — unless that squeezes it more than 30%
  taller than its own natural shape, when it starts a new row instead.
  `erLayout.test.ts` asserts no two cards and no two group frames overlap
  on the REAL data.
- **Connectors route around cards.** `routeConnection` tries a bend in
  every gutter between card columns, and a C round the outside, and keeps
  the route crossing the fewest cards. The old rule — bend at the
  midpoint — ran lines through whatever card sat there. A route can
  still cross a card when no clear one exists.
- **Links to Person, Comment and Attachment are hidden by default**
  (`ER_HUB_TABLES`, a checkbox turns them on). Half the diagram points at
  them, and drawn all at once they bury every other line. A traced table
  always shows its own.
- **Hover (or tap) a table to trace it** — its links light up and every
  table it isn't connected to fades. A tap pins it.
- **A plain scroll still scrolls the PAGE.** Zoom is Ctrl/⌘ + scroll
  (also what a trackpad pinch sends), a two-finger pinch, the buttons, or
  +/−. Swallowing the wheel would trap people half way down the About
  page. In full screen there's no page, so the wheel pans there.
- **Panning re-renders only the transform** — the drawing is a memoised
  element. Don't move per-frame state into it.
- **The crow's-foot markers use `orient="auto-start-reverse"`.** With
  plain `auto`, a marker at the START of a line pointed into its own card
  and was hidden under it.

No code-review hand-wringing, no separate ticket — just edit the arrays
in the same commit. The footer "About" link is the source of truth that
new team members see when they want to understand the system.

### User-visible changes — REQUIRED: update the user manual

`src/views/ManualView.tsx` is the in-app User Manual end users see when
they click "User Manual" on the About page. Like the About diagrams, it
goes stale fast if we don't maintain it deliberately.

**Update the manual in the same commit when you:**

- Add a user-facing feature (new view, new form, new toolbar action).
- Change how an existing feature works (rename a field, move a button,
  change a default).
- Add/remove a keyboard shortcut.
- Change a notification path (email recipients, who gets pinged, etc.).
- Modify the filter / search semantics.
- **Change a workflow that has a diagram** — Build Requests, FAITs, EIRs and
  the Parts List approvals each have one (`*WorkflowDiagram.tsx`, on the
  shared `WorkflowDiagram`). The steps are hand-written DATA beside the rules
  they describe, so a new step, status, gate or email recipient means editing
  that array. Each diagram's test checks its statuses against the real
  constants and, where it can, its order against the real rule
  (`nextSignOff`, the FAIT status constants), so drift fails a test. Named
  queues are read from the same config the emails use — don't type a name in
  that config already holds.

Sections in the manual are organised by user task — drop additions into
the right section rather than starting new ones. Keep section ids stable
so external links don't break. Tone: declarative, present-tense, "you do
X to get Y." Skip implementation detail.

## Attachments

Tasks store every uploaded file in TWO places at once. This is intentional —
the two storages serve different purposes and the redundancy is by design.

### 1. Project folder (Documents library)

Files land in `General/Project Folders/<Project Folder>/` on the site's
default Documents library. Each project folder carries a `Project Reference`
lookup metadata column tied to the Projects list — that's how the app
finds the right folder for a task's project. If no folder matches the
task's project, the file goes into a `Miscellaneous` folder with the
project code prefixed onto the filename so it stays findable by search.

Comment attachments use this path EXCLUSIVELY (they end up as
hyperlinks inlined into the comment body HTML, so there's no list-item
to attach them to).

Code: `src/api/projectFiles.ts`, hooks in `src/hooks/useTaskFiles.ts`.
Auth: standard Graph `Sites.Selected` — no extra scope needed.

**Engineering can create a project folder from ARC** (Ray, 2026-08-20) —
`createProjectFolder(name, projectLookupId)` in `api/projectFiles.ts`, behind
the "New project folder" button at the ROOT of `/project-folders`. It creates
the folder and then tags it, in two calls, because a folder's metadata can only
be set once the item exists.

Four things it has to get right, all for the same reason —
`resolveFolderForProject` picks the FIRST folder matching a project, so a
duplicate makes task uploads land arbitrarily:

- **A project that already has a folder is refused**, naming the folder it has.
  The form also labels those projects "— has a folder" rather than hiding them,
  so it's obvious why one can't be picked.
- **The create uses `conflictBehavior: fail`**, so a clashing name errors
  instead of silently becoming "0017-AMP-5000 Refresh 1".
- **The write key is discovered, not hardcoded** (`projectRefWriteKey`).
  Reading already auto-detects the Project Reference column because its
  internal name varies by site; writing needs the exact key, so it's learned
  from a folder that already carries one — Graph returns a `…LookupId` sibling
  for a lookup column and that's the writable half. Falls back to
  `ProjectReferenceLookupId` on an empty library.
- **A failed tag says the folder exists.** The folder is created either way, so
  the error tells the user to set Project Reference in SharePoint or delete it
  and retry — rather than implying nothing happened.

Creating also invalidates `["project-files", "folders"]`, the separate cache
the task-upload router reads. Without that, a task on the new project keeps
routing uploads to Miscellaneous until that cache ages out five minutes later.

Only top-level folders carry the tag, so the button appears only at the root —
inside a folder the action is Upload.

### 2. SharePoint list-item attachment (SP REST)

Same file ALSO gets posted to the task list-item via the SharePoint REST
endpoint `/_api/web/lists(guid'<list-id>')/items(<id>)/AttachmentFiles`.
This makes the file visible inline on the task in the native SharePoint UI
and in any downstream automation that reads list-item attachments.

This path is **best-effort** — if the user's tenant hasn't admin-consented
to `AllSites.Manage` (Office 365 SharePoint Online), or `VITE_SP_SITE_URL`
isn't set, the list-item upload silently no-ops and the project-folder
copy still goes through. The mutation `useUploadTaskFile` always returns
the project-folder result so callers (incl. the comment composer) keep
working uniformly.

**It runs in the BACKGROUND, not awaited** (Ray, 2026-09-29: "ARC times out
when trying to upload large files"). SP REST has NO chunked attachment API, so
this copy is ONE request carrying the whole file, and a large file on a slow
or VPN connection can take minutes or be cut off. Awaiting it held the upload
— and a comment's Post button — hostage even though the project-folder copy
(chunked, retried) had already landed. `useTaskFiles.upload.test.tsx` pins it,
verified against the old awaited version.

**That background copy WRITES THE TASK ITEM while the comment PATCH is in
flight**, so SharePoint refused the comment with `409 resourceModified`
("usually an eTag mismatch") — ARC sends no If-Match; this is SharePoint's
own concurrency check. Thomas Terhune hit it on task 3347 with two pictures
(2026-09-30), and the composer had already cleared, so the comment was gone:
he re-pasted it, which turned his @-mentions into plain text that subscribed
nobody, and each retry re-uploaded the pictures as `IMG_1224 (2).jpg`. Fixed
in v0.169.5, in three places:

- **`api/tasks.ts` retries a task write on `isEditConflict`**
  (`lib/listWriteErrors.ts`), up to `CONFLICT_RETRY_DELAYS_MS`. A whole-value
  write (Status, Watchers, …) is simply sent again. **A Communication write
  is NOT** — `updateTaskFields` refuses to retry one blind, because the value
  was built from an earlier read; `addComment` / `editComment` go through
  `rewriteCommunication`, which RE-READS inside the retry. The comment's
  timestamp is fixed once, outside it. Pinned in
  `tasks.conflictRetry.test.ts` (real mode), each guard verified by breaking
  it.
- **The composer restores a failed comment** — text, rich mode, mention chips
  and files — when `onSubmit` RETURNS the save's promise and it rejects. It
  still clears at once; a fire-and-forget caller is unchanged. **Every
  composer in ARC returns its promise** (v0.169.6) — each
  `handleAddComment` does `return addComment.mutateAsync(…)`, never
  `.mutate(…)`. `views/commentRestore.wiring.test.ts` enforces it across all
  19 files that render a composer, and was verified by reverting one; a NEW
  composer belongs in its list. The inline "Your comment was removed from the
  thread" banners on the Task, Operations and Maintenance pages were removed
  — the composer reports the failure itself.
- **Files an attempt already uploaded are linked again, not re-uploaded**
  (`uploadedRef` in `CommentComposer`, keyed by attachment id).

Don't "fix" the race by awaiting the background copy again — that is the
large-file hang this section opens with.

**Every other list's attachments are that same single request**, and they
must stay list-item attachments — Ray was explicit (2026-09-29): a file goes
where its record keeps files, the project folder for a task and the item
itself for an EIR, ECN, FAIT and the rest. A "large files go to a Documents
folder instead" design was proposed and turned down for that reason. So
`uploadAttachment` can't make a big file reliable; what it does is turn a
cut-off upload (a bare `TypeError: Failed to fetch`) into a sentence naming the
file and size (`attachments.upload.test.ts`). If a chunked path for list-item
attachments is ever proven against the live tenant, `uploadAttachment` is the
one place it goes.

Code: `src/api/attachments.ts` (parametrised over `"task" | "eir"`).

### 3. Linked from the library — no copy (BusinessIT#62)

Engineers save files into a project's SUBFOLDERS first, then attach them to a
task — which uploaded them again to the top of the project folder (Robert
Ferrante, ARC Feature Request #36). Tim's decisions, 2026-11-25: a **From
library** button that browses the library and LINKS; both the Attachments card
and the comment box; a `LinkedFiles` column; Engineering tasks only.

Pieces: `lib/linkedFiles.ts` (pure), `api/taskLinkedFiles.ts`,
`hooks/useTaskLinkedFiles.ts`, `components/LibraryFilePicker.tsx`, and
`scripts/add-task-linked-files-column.ps1` (`-WriteCheckTaskId <test task>`
writes twice, reads back, restores — proves the value lands and Append
Changes is off). **Graph created the live column with Append Changes ON**
although the request asked for it off (2026-11-25); Tim turned it off in List
settings, Graph then read `false`, and the write check on test task 3584
(`T136-0000-TEST…`) showed the second write replacing the first. The script
now re-reads the column after creating it and says so in red. Rules that are
load-bearing:

- **`LinkedFiles` is multi-line PLAIN text holding a JSON array** (Graph can't
  write a Hyperlink column). Each entry: drive item `id`, `name`, `webUrl`,
  `folderPath` (below Project Folders), who and when. A value ARC can't parse is
  `corrupt` and is never written over (`LinkedFilesUnreadableError`); blank is
  no links; `null` clears it.
- **It is read ON ITS OWN** (`items/{id}?$expand=fields($select=LinkedFiles)`),
  NEVER in the task list's `TASK_FIELD_SELECT` — so a missing column (the
  script not run) costs only this card, which says to run the script, and the
  3,000-row list download doesn't carry it. A 400 is remembered for the session.
- **Every write reads fresh inside `withConflictRetry`** (exported from
  `api/tasks.ts` for this), so two people linking at once both keep their
  files; an unchanged list sends nothing.
- **Unlink never touches the file** — no drive request at all (pinned).
- **The file is looked up by id on display** (`lookUpLinkedFile`, one small
  read per file, 5 min cache): a rename or move inside the library keeps the
  link and shows the new name and folder; a 404 shows "No longer in
  SharePoint"; any other failure keeps the stored details — "couldn't look" is
  never "gone".
- **The picker opens AT the task's project folder** (or Miscellaneous) and can go
  up to Project Folders, so another project's file can be linked. Ticks are
  kept across folders. **Upload here** uploads into the folder on screen
  (`uploadFileToFolder`, one at a time) and ticks the result — the "ask where it
  should go" half of the request. Not at Project Folders itself.
- **Comments**: `CommentComposer`'s `renderLibraryPicker` / `onLibraryFilesSent`
  (passed through `CommentThread` to the reply box). A picked file is a chip
  that becomes a `📎` link in the body with NO upload; only once the comment
  POSTS are the files added to the task's links (best-effort, only when the
  column is there and readable). A failed post reports nothing.
- **A linked file is NOT also attached to the task item** — no copy anywhere.
- Demo mode: `listProjectFolders` now returns the mock tree's top-level folders
  (it returned `[]`, so the demo Attachments card had no folder);
  `mockDriveItem` answers the lookup. Mock task 15 has one link.

### UI layout

The Attachments card on the task detail view shows three sub-lists (the
linked files between the two below):

1. **On this task (N)** — task-specific list-item attachments. Shown first
   because they're specific to this task vs. shared across the project.
2. **From `<folder name>` (N)** — project-folder files. Shown second.

Deletes are scoped per-storage — removing a file from "On this task" only
deletes the list-item attachment; removing from the project folder only
deletes the file in SharePoint. The other copy is untouched. This is by
design: users may want one but not the other to disappear.

### A comment composer with no `uploadFile` DISCARDS the pasted file, silently

`CommentComposer` holds a pasted or dropped image in memory to show a
thumbnail, and only uploads it on submit **if the parent passed `uploadFile`**.
With no prop the comment posts as plain text and the screenshot is gone —
nothing on screen says so, and a type check can't catch it, because the prop
has to stay optional (two views genuinely have nowhere to put a file).

**FAIT was the only one of eleven views that passed it.** Ten others didn't:
EIRs, ECNs, Operations tasks, Panel orders, Panel tasks, Build Requests,
maintenance work orders, Suppliers and Cost Impact Notices. Reported
2026-09-16 as "screenshots are not saving as attachments to EIR and are not
saving to the comments" — EIRs were just where somebody happened to try it.

`useCommentFileUpload(parent, itemId)` in `hooks/useAttachments.ts` is the one
adapter now — it wraps `useUploadAttachment` into the composer's
`{ name, webUrl }` contract, so a pasted screenshot lands in the SAME
list-item attachment store the page's Attachments card already uses and
survives a refresh. One hook rather than the same four lines in eleven views,
for the reason the `htmlToPlainText` note gives: that is how one copy drifts.

Three things about the wiring:

- **Pass it to the THREAD as well as the composer.** Both take the prop, and
  wiring only the composer is the easy half-fix — an edited comment can attach
  a file too.
- **Call the hook ABOVE the view's early return**, next to the nullable
  `<thing>Id`. These views `return` before the item loads, and a hook cannot
  be called conditionally; the hook takes `number | null` for exactly this.
- **One view is deliberately exempt**: `CustomerNoteDetailView` has a
  Communication column but no `AttachmentParent` entry and no
  `AttachmentsSection`, so there is nowhere for a file to go — and its
  composer still shows a dropped file, then drops it on Send. Giving it comment
  attachments means adding its parent config in `api/attachments.ts` first.
  **Feature Requests was the other exemption until 2026-11-05**, when exactly
  that was reported ("it says it is attaching but doesn't show anything"); it
  now has a `featureRequest` parent (Engineering site, the list is a
  genericList so attachments were already ON) and an Attachments card.

`views/commentFileUpload.wiring.test.ts` pins it structurally — reading each
view's source via Vite's `?raw` (the app's tsconfig has no Node types), in the
spirit of `App.routes.test.ts`. A view that renders a composer AND has an
attachment store must pass the prop to both components; the two exemptions are
listed with their reason, and the test also fails if an exempt view later
gains an attachment store, so it can't stay quietly exempt. Verified by
removing the prop from `EirDetailView` and watching it name the offender.

**A `vi.mock("@/hooks/useAttachments", …)` must include this export.** Six
test files mock that module wholesale, and a mock missing a member throws
*"No `useCommentFileUpload` export is defined"* the moment a view that wires
it renders — so adding a member to that hook module means updating those
mocks in the same commit.

### Downloading a list-item attachment goes through the authenticated endpoint

`AttachmentsSection.tsx` — shared by CSA Listings, EIRs, ECNs, FAITs, Gray
Market Requests, Suppliers, Supplier Contacts/Issues and more — downloads a
file through `fetchAttachmentBlob` (fetch the bytes via the authenticated
`_api/…/$value` endpoint, then trigger a save from a `blob:` URL), never a
bare `<a href={downloadUrl} download>`.

That plain link is the SAME broken shape the Supplier Logo feature already
hit: `downloadUrl` is the unauthenticated `ServerRelativeUrl` file link, and
the `download` attribute makes the browser fetch it invisibly in the
background using only whatever SharePoint session cookie the browser
already happens to have — it is NOT a real page navigation, so it can't
follow an interactive sign-in redirect the way clicking a plain link
without `download` can. On desktop this is usually masked by already being
signed into Office 365 in the same browser; on a phone — especially inside
the installed PWA, which keeps no such cookie — there normally isn't one,
so the download silently does nothing. Reported 2026-08-27 ("I need the
ability to download attachments from CSA listing especially on mobile"),
but CSA Listings was just the one someone happened to try it on — every
consumer of this shared component had the identical bug, and the fix in one
place reaches all of them.

A `blob:` URL is same-origin regardless of where the underlying fetch's
bytes came from, and Safari (mobile included) DOES honour the `download`
attribute for a same-origin URL — unlike the cross-origin SharePoint link,
which it doesn't. The filename text and the download icon are both buttons
now, not links, since there's no href to navigate to until the fetch
resolves; a spinner replaces the icon while it's in flight, and a failed
fetch toasts rather than failing silently. The object URL is deliberately
NOT revoked immediately — some browsers start the save asynchronously, and
revoking it on the same tick as `.click()` can cancel a download that had
barely started.

### Copying attachments between two list-items (EIR → Task promotion)

The EIR's and the task's list-item attachments are two separate SP REST
stores, keyed by parent kind (`"eir"` vs `"task"`), and Graph gives no way to
move or link them across list items. `copyAttachments(from, fromId, to, toId)`
in `src/api/attachments.ts` (added alongside the EIR promotion fix,
2026-08-26) downloads each of the source's files and re-uploads them to the
target — used by `usePromoteEirToTask` when the EIR carries any attachments.

Best-effort **per file**: one failed copy doesn't lose the ones that
succeeded, and the function never throws — it returns `{ copied, failed }` so
the caller can decide what to do with a partial result rather than the copy
going quiet about it. See "Hyperlink columns" above for how the caller
surfaces a failure here as a warning rather than swallowing it.

### Adding a new attachment-related field

If you add a new attachment field to either entity, update:
1. `src/api/attachments.ts` (list-item path) or `src/api/projectFiles.ts`
   (project folder path), depending on which storage it lives on.
2. The Attachment table in `SCHEMA_TABLES` and any new connection in
   `CONNECTIONS` in `src/views/AboutView.tsx`.
3. The Attachments section in `src/views/ManualView.tsx`.
4. The changelog + this section.

## Known limitations / TODO

- **Rich-text comment editor:** The composer is plain text wrapped in `<p>`
  tags. The Power Apps version uses a full WYSIWYG. If you want feature
  parity, swap `CommentComposer.tsx` for a Tiptap-based editor.
- **Attachments — dual routing:** Tasks store uploads in TWO places at once
  (best-effort on the list-item side, source-of-truth on the project folder
  side). See **Attachments** section below for the full picture.
- **Workflow buttons** (New Test, New Field Trial, Form E028, Form E029)
  from the original app are intentionally not implemented in the MVP.
- **Detail views and admin screens still have native `<select>`s.** The
  modals were all converted to searchable `ChoiceSelect`; the inline pickers on
  the task / EIR / panel / build-request detail pages and two admin screens were
  not. Same swap when someone asks.
- **The no-access notice has no "check again".** A user whose SharePoint access
  was just granted has no way to re-check from the app short of knowing to
  reload, so the fix routes through whoever granted it.

## Testing standard

**This project targets 100% unit-test coverage** — lib, api, hooks, components,
and views. Every change ships with tests for the code being added or modified.
See `src/test/` for the runner setup (Vitest + React Testing Library +
jsdom + a shared provider wrapper at `src/test/render.tsx`).

Test files live next to source: `foo.ts` → `foo.test.ts`,
`Bar.tsx` → `Bar.test.tsx`. Coverage thresholds in `vite.config.ts` are
currently off pending a backfill of the existing codebase; once that lands,
they'll be flipped to 100% across the board and gate CI.

## Testing checklist when you change things

After any non-trivial change:

1. `npm run typecheck` — no TS errors
2. `npm run test` — full unit suite green
3. `npm run dev` — app loads with mock data, no console errors
4. Click around all three views (list, kanban, detail)
5. Try drag-and-drop on the Kanban (a card should move and persist)
6. Try adding a comment (it should appear at the top of the thread)
7. Toggle the theme (everything should re-skin cleanly)
8. `npm run build` — production build succeeds
9. The **Engineering standards — compliance checklist** near the top of this
   file: run its greps (identity, `$filter`, `dangerouslySetInnerHTML`,
   `$top`, layering) and tick the per-PR list in the PR description
10. If the change touches auth, permissions, numbering or a new list,
    schedule a re-run of `docs/reviews/REVIEW-PROMPT.md` — don't wait for the
    quarter

For real-mode testing, set `VITE_USE_MOCK=false` and confirm:
- Login pops up on first navigation
- List loads from Graph
- A drag-and-drop status change persists in SharePoint
- A new comment appears in SharePoint when viewed in the original app
