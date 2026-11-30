# Conversations Search — filter the chat list by contact name (full stack)

**Status:** draft
**Owner:** Orchestrator Agent
**Last updated:** 2026-10-26

---

## Goal

Make the chat-list search box actually work. Today the `<input placeholder="Search">`
in `frontend/src/App.tsx` is decorative — it is wired to nothing. This task turns it
into a working filter over the conversation list: as the user types, the list narrows to
conversations whose **contact name** matches the query (case-insensitive substring), and
clearing the box restores the full list.

Because the task is marked `stack:full`, the filter is implemented **server-side** as an
optional `?q=` query parameter on the existing `GET /api/conversations` route, and the
frontend calls it with a short debounce — the same pattern the earlier messages-search
feature established (`.plan/001-2026-06-29-messages-search.md`). This keeps one filter
implementation (the server), lets the list scale past a single payload later, and gives
the Backend Agent a real, tested deliverable.

Nothing about the conversation screen, the top bar, Contact Info, the typing indicator,
or message send/sync changes.

---

## Scope

### Backend (`backend/**` — Backend Agent, this task carries the `stack:full` marker)

- Extend the existing list route `GET /api/conversations` in
  `backend/src/routes/conversations.ts` to accept an **optional** `q` query parameter:
  - When `q` is absent, empty, or whitespace-only → behaviour is **unchanged** (return
    the full enriched list, same shape and ordering as today).
  - When `q` has content → add a case-insensitive substring filter on `name`
    (`.ilike("name", "%" + escaped + "%")`) before the existing `.order(...)`, then run
    the same enrich/last-message mapping that already exists. The response shape is
    identical — only the row count changes.
  - Escape the LIKE wildcards `%`, `_`, and the escape char in the user term so a typed
    `%` matches a literal percent, not "everything" (see Open Questions Q3).
- No new route, no new field, **no schema change, no migration** — the filter is over the
  existing `name` column (`database-schema` skill is not engaged).
- **Tests** (`writing-tests` skill) in `backend/tests/api.test.ts`:
  - `GET /api/conversations?q=<name>` returns only matching conversations;
  - the match is case-insensitive;
  - `?q=` empty / omitted returns the full list (regression on today's behaviour);
  - a `q` with no matches returns `[]` with `200`;
  - a `q` containing `%` or `_` is treated as a literal (escaping), not a wildcard;
  - a Supabase error still routes through `sendUpstreamError` unchanged.

### Frontend (`frontend/**` — Frontend Agent)

- Lift the search text into state in `frontend/src/App.tsx`: the existing inert
  `<input>` becomes controlled (`value` / `onChange`), and the query string is passed
  down to `ChatList` as a `query` prop. Keep the input exactly where it is and keep its
  current styling (the grey rounded pill with the inline search `<svg>`).
- In `frontend/src/components/ChatList.tsx`:
  - Accept a `query: string` prop.
  - **Debounce** the query (250–300ms, matching the messages-search precedent) and fetch
    `GET ${API}/api/conversations?q=${encodeURIComponent(debounced)}`; when the debounced
    query is blank, fetch the plain `/api/conversations` (no `q`) so first paint and the
    cleared state are identical to today.
  - Keep the existing `loading` / `error` handling. Add a distinct **empty-filter** state:
    when a non-blank query returns zero rows, show "No conversations found" (distinct from
    the existing "No conversations yet" shown when the list is genuinely empty).
  - Keep `onSelect`, the row markup, `data-testid="conversation-list"` /
    `data-testid="conversation-item"`, avatar, name, preview, timestamp, and unread badge
    exactly as they are.
- Tailwind utilities only; inline `<svg>` only; no new `.css`, no inline styles, no new
  npm dependency (`ui-and-styling.md`). No trailing semicolons (`code-style.md`).
- **Tests** (`writing-tests` skill):
  - Unit `frontend/tests/unit/ChatList.test.tsx`: with a mocked fetch, typing a query
    requests `?q=` with the (debounced, encoded) term; the rendered list reflects the
    returned rows; a blank query hits the plain endpoint; a zero-row response for a
    non-blank query renders the "No conversations found" state; `onSelect` still fires on
    a row click.
  - Unit (App-level or ChatList-level) that the search `<input>` is controlled — typing
    updates its value and drives the query passed to `ChatList`.
  - e2e: extend `frontend/tests/e2e/chat.spec.ts` — on the chat list, type a term that
    matches one seeded conversation → only matching rows remain; clear the box → the full
    list returns; no page reload throughout.

### Explicitly NOT in scope

- **Searching message content across conversations.** That is the separate, already-done
  messages-search feature (`GET /api/conversations/:id/messages/search`,
  `.plan/001-2026-06-29-messages-search.md`), which searches *within* one conversation.
  Conversations search filters the *list* by contact `name` only (see Open Questions Q2).
- No change to the conversation screen, `ConversationTopBar`, `ContactInfo`, the socket
  path, or the typing indicator.
- No new highlighting of the matched substring in the list rows (see Open Questions Q4).
- No search history, no recent-searches, no fuzzy/regex matching.
- The chat-list header in `App.tsx` keeps its `#075E54` green; this task touches only the
  search box's behaviour, not its or neighbouring surfaces' styling.

### Selected Figma frames

Inspected live this session via the Figma MCP server (file `tHm72cbGTItMqApwFQ7pkZ`).

| Frame / layer | Node id | What it provides |
|---|---|---|
| WhatsApp Chats (the list screen) | `0:8855` | Overall list layout on `#EFEFF4`, the row grid and separators |
| Chat row (e.g. "Martin Randolph", "Andrew Parker") | `0:8946`, `0:8885` | Row anatomy — avatar, contact name, last-message preview, timestamp — the fields a name filter operates over |
| Navigation Bar ("Chats" title, "Edit") | `0:8995` | Confirms the list header; search is the app's existing pill above the list, not a new Figma element on this frame |

Note: this frame does not contain a dedicated search-bar layer; the app already ships the
search pill in `App.tsx`. This task wires that existing control, it does not add or
relocate a Figma-specified search component.

---

## Assumptions

1. "Conversations search" means **filtering the chat list by contact `name`**, not
   searching message bodies — message-body search already exists per-conversation
   (plan 001). Confirmed against the Figma list frame, whose rows are keyed by contact
   name.
2. Match semantics are **case-insensitive substring** on `name` (e.g. `mar` matches
   "Martin Randolph" and "Martha Craig"), consistent with plan 001's choice for messages.
3. The filter is implemented **server-side** via `?q=` and consumed by the frontend with
   a debounce, reusing the existing list route and its enrich logic — not a second route.
4. When `q` is blank or absent the endpoint and the UI behave exactly as today; this is a
   pure addition, so existing list behaviour and tests must stay green.
5. No schema or migration work: `name` is an existing column on `conversations`.
6. The seeded demo data has at least two conversations with distinguishable names, so a
   query can narrow the list to a strict subset for the e2e test.
7. Debounce window is 250–300ms — long enough to avoid a request per keystroke on a
   local-network app, short enough to feel immediate.

---

## Open Questions

**Q1 — Server-side `?q=` (this plan) vs. client-side filtering of the already-loaded list?**
The list is small and fully loaded on mount, so a pure client-side `filter()` would feel
instant with zero network. But the task is `stack:full` (a Backend Agent runs regardless),
and the repo already set the precedent of debounced *server-side* search for
messages (plan 001).
*Recommended:* **Server-side `?q=`, debounced on the frontend.** It keeps one filter
implementation, matches the existing precedent, scales past a single payload, and gives
the Backend Agent a genuine, tested deliverable instead of inventing busywork. The 250ms
debounce keeps it feeling instant on a local network. If you would rather optimise for a
zero-network feel on a list that will stay tiny, the fallback is client-side filtering of
the loaded array and the Backend ticket drops to "no change" — say so at the gate and I
will re-cut the scope.

**Q2 — Filter by `name` only, or also by the last-message preview text?**
The rows show a last-message preview; a user might expect typing a word from it to match.
*Recommended:* **`name` only.** The last message is derived from a joined `messages`
relation, not a column on `conversations`, so filtering it server-side is awkward and
overlaps the existing per-conversation messages-search feature. Keeping conversations
search to contact `name` is the clean, non-duplicating boundary. Matching preview text can
be a later enhancement if asked for.

**Q3 — How are LIKE wildcards in the user's term handled?**
Supabase parameterises values, but `%` and `_` are still `ILIKE` wildcards *inside* the
pattern, so a user typing `%` would otherwise match everything.
*Recommended:* **Escape `%`, `_`, and the escape character** in the user term before
interpolating it into the `%...%` pattern, and cover it with the backend test listed in
Scope. Treat the typed characters as literals.

**Q4 — Do we highlight the matched substring in the list rows?**
Plan 001 highlighted matches inside message bubbles.
*Recommended:* **No highlight in v1.** The chat list filters to whole rows; the matched
contact name is already obviously the reason a row is shown. Highlighting is a polish item
with no Figma frame behind it — defer unless asked.

**Q5 — What shows when a non-blank query matches nothing?**
*Recommended:* a distinct **"No conversations found"** empty state, kept separate from the
existing "No conversations yet" (which means the account genuinely has none). A unit test
asserts the two are not conflated.

---

## Steps

### Phase 1 — API contract (Backend Agent)

1. Update `.orchestrate/api-contract.yaml`: add the optional `q` query parameter to
   `GET /api/conversations` (string, case-insensitive substring on `name`, omitted = full
   list, no-match = empty array). No new path, schema, or field — the `Conversation`
   schema and response shape are unchanged.

### Phase 2 — Backend implementation (Backend Agent)

1. In `backend/src/routes/conversations.ts`, read `req.query.q`; trim it; when non-empty,
   escape LIKE wildcards and add `.ilike("name", "%" + escaped + "%")` to the existing
   query before `.order(...)`. Leave the enrich/last-message mapping untouched.
2. Keep the `sendUpstreamError` path exactly as today.
3. Backend tests in `backend/tests/api.test.ts` per the Validation list.

### Phase 3 — Frontend implementation (Frontend Agent)

1. In `frontend/src/App.tsx`, make the search `<input>` controlled with a `query` state
   and pass `query` into `<ChatList query={query} onSelect={setActive} />`.
2. In `frontend/src/components/ChatList.tsx`, accept `query`, debounce it (250–300ms),
   fetch `/api/conversations?q=...` (or the plain route when blank), and add the
   "No conversations found" empty-filter state. Preserve all existing markup and testids.

### Phase 4 — Tests (Frontend Agent, `writing-tests` skill)

1. `frontend/tests/unit/ChatList.test.tsx` and the controlled-input case.
2. Extend `frontend/tests/e2e/chat.spec.ts` for the type → narrow → clear → restore flow.

### Phase 5 — QA (QA Agent)

Run the Validation checklist against this plan and the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

Each item is provable by a test or a command.

- [ ] `GET /api/conversations?q=<name>` returns only conversations whose `name` matches,
      case-insensitively — backend test.
- [ ] `GET /api/conversations` with `q` omitted or blank returns the full list, unchanged
      shape and ordering — backend test (regression on today's behaviour).
- [ ] `GET /api/conversations?q=<no-match>` returns `[]` with `200` — backend test.
- [ ] A `q` containing `%` or `_` matches those as literal characters, not wildcards —
      backend test.
- [ ] A Supabase error on the list route still returns the standard upstream-error shape —
      backend test.
- [ ] Typing in the search box requests `/api/conversations?q=` with the debounced,
      URL-encoded term; a blank box requests the plain route — frontend unit test (mocked
      fetch).
- [ ] The search `<input>` is controlled — typing updates its value and the `query` passed
      to `ChatList` — frontend unit test.
- [ ] A non-blank query returning zero rows renders "No conversations found", distinct from
      the "No conversations yet" empty state — frontend unit test.
- [ ] `onSelect` still fires when a (filtered) row is clicked — frontend unit test.
- [ ] e2e: on the chat list, typing a seeded name narrows the list to matching rows;
      clearing restores the full list; no page reload — Playwright.
- [ ] No new `.css` file, no inline `style`, no new npm dependency — `git diff` +
      `frontend/package.json` unchanged.
- [ ] `cd backend && npm test` passes (AC-9).
- [ ] `cd frontend && npm test` passes (AC-8).
- [ ] `cd frontend && npm run test:e2e` passes; `cd backend && npm run build` and
      `cd frontend && npm run build` are clean.
- [ ] Search box and filtered list look correct at 375px and 1280px (F8).
- [ ] `node verify-guardrails.mjs` passes — standing boundary check; this task changes no
      hook, and the per-role write paths (backend ↔ `backend/**`, frontend ↔ `frontend/**`)
      must still hold.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| LIKE wildcards (`%`, `_`) in the query match unexpectedly | Q3: escape them before building the `%...%` pattern; a backend test asserts literal matching |
| A request fires per keystroke | Debounce the query 250–300ms before fetching; blank query uses the plain route |
| Filtering silently changes today's list behaviour | `q` blank/absent is a pure pass-through; a regression backend test and the unchanged first-paint path guard it |
| "No results" looks like a loading error or an empty account | Q5: a distinct "No conversations found" state, separate from "No conversations yet", asserted in a unit test |
| Scope creep into message-body search | Q2: conversations search filters by `name` only; message-body search is the existing per-conversation feature and is out of scope |
| Over-engineering the backend when a client filter would do | Q1 states the trade-off with a recommended answer; the gate can collapse the Backend ticket to "no change" if client-side is preferred |
| Frontend Agent edits `backend/**` or vice-versa | `.claude/hooks/enforce-agent-boundaries.js` enforces per-role write paths via `AGENT_ROLE`; `verify-guardrails.mjs` is in the Validation list |

---

## Rollout Order

1. **Q1–Q5 answered** at the approval gate (all have recommended defaults; none block a
   start if the defaults are accepted). Q1 in particular decides whether the Backend ticket
   is real work or "no change".
2. **Backend**: `?q=` on `GET /api/conversations`, wildcard escaping, backend tests,
   contract update.
3. **Frontend**: controlled search input in `App.tsx`, debounced fetch + empty-filter state
   in `ChatList.tsx`.
4. **Frontend**: unit + e2e tests.
5. **QA**: full Validation checklist.

Backend leads: the frontend consumes the `?q=` parameter, so the server contract wants to
exist first. The two can overlap since the parameter shape is fixed in Phase 1.

---

## Rollback

1. Remove the `?q=` handling from `backend/src/routes/conversations.ts` (drop the `.ilike`
   branch and the escape helper); the route returns to its current full-list form.
2. Revert `frontend/src/App.tsx` to the inert `<input>` and `ChatList` to the no-`query`
   version; drop the debounce and empty-filter state.
3. Revert the backend, unit, and e2e test additions and the `.orchestrate/api-contract.yaml`
   `q` parameter note.

No schema, migration, socket, or data changes were made, so there is nothing to undo in
Supabase.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
Q1 (server-side `?q=` vs. a client-side filter — it decides whether the Backend ticket is
real work) and Q2 (filter by contact `name` only, not message text) are the two worth a
glance before the agents start; both have recommended defaults.
