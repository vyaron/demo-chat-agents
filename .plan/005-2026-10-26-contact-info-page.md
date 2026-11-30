# Contact Info Page — WhatsApp Contact Info screen (full stack)

**Status:** draft
**Owner:** Orchestrator Agent
**Last updated:** 2026-10-26

---

## Goal

Add a **Contact Info** screen, reached by tapping the contact name / avatar / subtitle
in the conversation top bar. This is the deferred follow-up recorded in plan
`004-2026-10-26-converstaion-top-bar-layer-name-whatsapp-chat.md` (Q2 / "Follow-up"),
which left `tap here for contact info` as static text precisely because this
`stack:full` screen did not exist yet.

The screen follows the Figma **"WhatsApp Contact Info"** frame (node `0:9486`): a large
contact avatar, the contact name, phone number, an "about" line with the conversation
start date, and the WhatsApp settings rows below it.

Because the task is marked `stack:full`, it carries real backing data. The backend adds
two nullable columns to `conversation` — `phone` and `about` — and one route,
`GET /api/conversations/:id`, that returns a single conversation including `phone`,
`about`, and `created_at` (the list payload does not carry these). The frontend adds a
`ContactInfo` component and the navigation into and out of it.

The API shapes here were pre-agreed in `.orchestrate/api-contract.yaml` (CHA-118); this
plan matches that contract rather than inventing a second one.

---

## Scope

### Backend (`backend/**` — Backend Agent, this task is `stack:full`)

- **Schema** (`database-schema` skill): add two **nullable** columns to the
  `conversation` table — `phone text` and `about text`. Additive and reversible.
  - Update **both** `backend/supabase/schema.sql` (the bootstrap source of truth) **and**
    add a migration artifact under `backend/supabase/migrations/` — never one without
    the other (database-schema skill rule).
  - Update the idempotent seed in `schema.sql` so the two demo conversations (Alice, Bob)
    carry a `phone` and an `about` value, so the screen shows real content in the demo.
- **Route**: `GET /api/conversations/:id` in `backend/src/routes/conversations.ts`.
  - Returns one conversation row: `id, name, avatar_url, phone, about, created_at`.
  - `404` with the standard error shape when no row matches the id (`error-handling`
    skill; reuse `sendValidationError` / add a `not_found` helper — see Open Questions Q5).
  - Supabase/transport failures go through the existing `sendUpstreamError`
    (`backend/src/lib/error.ts`) exactly as the list route does.
- **Tests** (`writing-tests` skill) in `backend/tests/api.test.ts`:
  known id returns the enriched fields; unknown id returns `404` in the standard shape;
  the migration-sensitive select names the new columns.
- **Docs**: add `phone` and `about` to `.doc/glossary.md` as canonical terms; update the
  HTTP surface table in `.doc/architecture.md` with the new route.

### Frontend (`frontend/**` — Frontend Agent)

- **Types**: widen `Conversation` in `frontend/src/types/index.ts` with
  `phone?: string` and `about?: string` (optional, matching the nullable backend fields).
- **New component** `frontend/src/components/ContactInfo.tsx`:
  - Props: `{ conversation: Conversation; onBack: () => void }`.
  - On mount, `fetch(`${API}/api/conversations/${conversation.id}`)` for `phone`,
    `about`, and `created_at`; render immediately from the `conversation` it already has
    (`name`, `avatar_url`) so there is no blank flash.
  - Layout per Figma `0:9486`: a top navigation bar with a Back control and the centered
    title **Contact Info**; the large square avatar; the name; the `phone` line
    (omitted when absent); an "about" block showing `about` (omitted when absent) and the
    `created_at` date formatted `MMM D, YYYY`.
  - The three contact action buttons (message / audio / video) and the settings rows
    (Media, Links & Docs · Starred Messages · Chat Search · Mute · Custom Tone · Save to
    Camera Roll · Encryption) render as **visual-only, non-interactive chrome** to honor
    the Figma match (AC-7), with no handlers — the same precedent as the visual-only call
    buttons in `ConversationTopBar`. See Open Questions Q1.
  - Tailwind utilities only; inline `<svg>` icons only; no new `.css`, no inline styles,
    no new npm dependency (`ui-and-styling.md`). No trailing semicolons (`code-style.md`).
- **Top bar**: add an optional `onOpenInfo?: () => void` prop to
  `frontend/src/components/ConversationTopBar.tsx` and wire the name + subtitle region
  (and the avatar) to it as a real `<button>`/clickable with `aria-label="Contact info"`.
  The prop is optional so the component stays backward-compatible and the existing
  `ConversationTopBar.test.tsx` / `.adversarial.test.tsx` stay green (keep the `truncate`
  class on the name node; keep exactly one `<img>`; `onBack` unchanged).
- **Navigation**: `ChatConversation.tsx` owns a `showContactInfo` boolean. When true it
  renders `<ContactInfo conversation={conversation} onBack={() => setShowContactInfo(false)} />`
  in place of the thread; the top bar's `onOpenInfo` sets it true. `App.tsx` is unchanged
  (see Open Questions Q4).
- **Tests** (`writing-tests` skill):
  - Unit `frontend/tests/unit/ContactInfo.test.tsx`: renders name and avatar from props
    before fetch resolves; renders `phone`, `about`, and the formatted date after a mocked
    fetch; omits the `phone`/`about` lines when the fetch returns them null; Back calls
    `onBack`.
  - Unit addition for `ConversationTopBar`: tapping the name/subtitle region invokes
    `onOpenInfo`; when `onOpenInfo` is omitted the bar still renders and the existing
    behaviour is unchanged.
  - e2e `frontend/tests/e2e/chat.spec.ts` (or a sibling): open a conversation → tap the
    header → the Contact Info screen shows the name and title → Back returns to the thread.

### Explicitly NOT in scope

- No real behaviour behind the action buttons or the settings rows — they are visual only
  (calling, media galleries, mute, custom tones, encryption verification are all out of
  scope per `.doc/product-definition.md`).
- The **Chat Search** row does **not** wire into the existing message search in v1 — it
  stays visual-only like its neighbours (flagged as a follow-up below).
- No auth, no presence, no "Edit" behaviour (the Figma "Edit" affordance is visual only).
- No change to the chat-list header in `App.tsx` (`#075E54` stays) or to the message
  thread, search, typing, or socket paths.

### Selected Figma frames

Inspected live this session via the Figma MCP server.

| Frame / layer | Node id | What it provides |
|---|---|---|
| WhatsApp Contact Info (the screen) | `0:9486` | Overall layout, `#EFEFF4` background |
| Name & Actions group | `0:9490` | Name `0:9506`, phone `0:9507`, action buttons `0:9491` |
| Bio group | `0:9509` | "about" text `0:9510`, start date `0:9511` |
| Rows (group 1) | `0:9513` | Media/Links/Docs, Starred Messages, Chat Search |
| Rows (group 2) | `0:9548` | Mute, Custom Tone, Save to Camera Roll, Encryption |
| Large avatar | `0:9602` | 375×375 contact image |
| Navigation Bar | `0:9603` | Back control + centered "Contact Info" title |

Figma copy that is demo-placeholder, not product data: the name "Martha Craig", phone
"+1 202 555 0181", about "Design adds value faster, than it adds cost", date
"Dec 18, 2018". The app renders the real `conversation` values in their place.

---

## Assumptions

1. The contact's identity is the existing `conversation` — there is no separate `contact`
   entity. `phone` and `about` are new **fields on the conversation**, not a new table or
   a new domain term for the counterpart (`naming.md`: do not introduce a second word for
   a concept that already has one).
2. The canonical field for the status/"Bio" line is **`about`**, never `bio`, `status`, or
   `description`. The Figma layer is named "Bio"; the stored/API/UI term is `about`,
   matching `.orchestrate/api-contract.yaml` already. Documented in the glossary (Q2).
3. Both new fields are **nullable / optional**; when a value is absent the page omits that
   line entirely rather than showing an empty row (matches the contract).
4. `created_at` already exists on the `conversation` row; it is the "start date" shown on
   the page, formatted client-side as `MMM D, YYYY`. No new timestamp is introduced.
5. The frontend already holds the selected `conversation` (`name`, `avatar_url`) and hands
   it to `ContactInfo`, which fetches the one extra route for `phone` / `about` /
   `created_at`. The list payload (`GET /api/conversations`) is **not** widened — it stays
   lean (Q3).
6. Navigation state lives in `ChatConversation`; `App.tsx` stays a two-branch shell
   (list ↔ conversation). Contact Info is a sub-view of the conversation (Q4).
7. The action buttons and settings rows are visual chrome, consistent with how the product
   definition and plan 004 treat the call buttons ("calling is out of scope").
8. Icons stay inline `<svg>` with `currentColor`; no icon or UI library is added.

---

## Open Questions

**Q1 — How much of the Figma frame do we actually build vs. render as static chrome?**
The frame has real contact data (avatar, name, phone, about, start date) and a stack of
WhatsApp settings rows + action buttons that all map to out-of-scope features (calling,
media, mute, encryption).
*Recommended:* **Build the info block for real** (avatar, name, phone, about, start date,
Back + title) and render the **action buttons and settings rows as visual-only,
non-interactive chrome** so AC-7 ("UI matches Figma") holds without implying features that
do not exist — the exact precedent set by the visual-only call buttons in
`ConversationTopBar`. No handlers, labelled for assistive tech, no `onClick`.

**Q2 — Field name for the "Bio" line: `about` or `bio`?**
`naming.md` forbids a second word for a concept and requires documenting a new shared term
in the glossary first. The Figma layer is literally named "Bio".
*Recommended:* **`about`.** It is already the name baked into
`.orchestrate/api-contract.yaml`, and WhatsApp itself calls this field "About". Add `about`
(and `phone`) to `.doc/glossary.md` as canonical terms before wiring them through. "Bio"
stays only as the Figma layer label, never in data, routes, or types.

**Q3 — Where does the frontend get `phone` / `about` — a dedicated route, or widen the
list payload?**
*Recommended:* **A dedicated `GET /api/conversations/:id`.** It keeps the chat-list
response lean (the list shows none of these fields), matches the contract already written,
and gives the Contact Info page one obvious thing to fetch on mount. `name` and
`avatar_url` render instantly from the `conversation` already in hand, so the fetch only
fills in the extra lines.

**Q4 — Where does the "show contact info" navigation state live?**
Options: lift a third view into `App.tsx`, or keep it inside `ChatConversation`.
*Recommended:* **Inside `ChatConversation`** (a `showContactInfo` boolean). Contact Info is
conceptually a sub-screen of an open conversation and needs that `conversation` object;
keeping it there leaves `App.tsx`'s list ↔ conversation toggle untouched and the Back
control simply returns to the thread.

**Q5 — What does `GET /api/conversations/:id` return for an unknown id?**
*Recommended:* **`404` in the standard error shape** (`{ error: { code: "not_found",
message }, requestId }`, per the `error-handling` skill and the `Error` schema in the
contract). Add a small `sendNotFound` helper alongside the existing error helpers rather
than hand-rolling the JSON. Supabase/transport failures still route through
`sendUpstreamError` unchanged.

**Q6 — Route naming: `/api/conversations/:id` (plural collection + id)?**
*Recommended:* **Yes.** `naming.md` uses plural only for an HTTP collection segment and
nests under the parent id; `GET /api/conversations/:id` sits beside the existing
`GET /api/conversations/:id/messages`, so the segment stays plural and consistent. The
`ContactInfo` component name is UI-layer and may keep "Chat"/"Contact" wording.

### Follow-up (not this task)

- Wire the **Chat Search** row to the existing in-conversation message search once there
  is a product decision to make it interactive. It is visual-only here.
- Everything else in the settings rows (media gallery, mute, custom tone, encryption
  verification) maps to features that are out of scope in v1 and stays visual-only.

---

## Steps

### Phase 1 — API contract (Backend Agent)

1. Confirm `.orchestrate/api-contract.yaml` already describes this task (it does:
   `GET /api/conversations/{id}`, nullable `phone` + `about`, `created_at` for the start
   date, `404` on unknown id). If any detail drifts from this plan, reconcile the contract
   to the plan and note it.

### Phase 2 — Backend implementation (Backend Agent)

1. Schema (`database-schema` skill): add `phone text` and `about text` to the
   `conversation` create in `backend/supabase/schema.sql`; add a matching additive
   migration under `backend/supabase/migrations/`
   (`ALTER TABLE conversations ADD COLUMN IF NOT EXISTS phone text, ADD COLUMN IF NOT
   EXISTS about text;`). Update the seed inserts so Alice and Bob carry a `phone` and an
   `about`.
2. Add `sendNotFound(res, code, message)` to `backend/src/lib/error.ts` (404, standard
   shape, `requestId`).
3. Implement `GET /api/conversations/:id` in `backend/src/routes/conversations.ts`:
   select `id, name, avatar_url, phone, about, created_at` by id; `404` via `sendNotFound`
   when no row; `sendUpstreamError` on a Supabase error.
4. Backend tests in `backend/tests/api.test.ts` per the Validation list.
5. Docs: add `phone` and `about` to `.doc/glossary.md`; add the new route to the HTTP
   surface table in `.doc/architecture.md`.

### Phase 3 — Frontend implementation (Frontend Agent)

1. Widen `Conversation` in `frontend/src/types/index.ts` with optional `phone` and
   `about`.
2. Build `frontend/src/components/ContactInfo.tsx` per the Scope and Q1 decisions.
3. Add `onOpenInfo?: () => void` to `ConversationTopBar.tsx`; make the name/subtitle/avatar
   region a labelled control that calls it. Keep all existing top-bar tests green.
4. Add `showContactInfo` state to `ChatConversation.tsx`; render `ContactInfo` when set;
   pass `onOpenInfo` into the top bar.

### Phase 4 — Tests (Frontend Agent, `writing-tests` skill)

1. `frontend/tests/unit/ContactInfo.test.tsx` and the `ConversationTopBar` `onOpenInfo`
   cases.
2. Extend the e2e spec for the open → tap header → Contact Info → Back flow.

### Phase 5 — QA (QA Agent)

Run the Validation checklist against this plan and the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

Each item is provable by a test or a command.

- [ ] `GET /api/conversations/:id` for a seeded id returns `id, name, avatar_url, phone,
      about, created_at` — backend test.
- [ ] `GET /api/conversations/:id` for an unknown id returns `404` with
      `{ error: { code: "not_found", message }, requestId }` — backend test.
- [ ] `schema.sql` creates `phone` and `about` on `conversations`, and a matching additive
      migration exists under `backend/supabase/migrations/` — review + both files present.
- [ ] The seed gives Alice and Bob a `phone` and an `about` value — review of `schema.sql`.
- [ ] `ContactInfo` renders the contact `name` and avatar from props before the fetch
      resolves (no blank flash) — unit test.
- [ ] `ContactInfo` renders `phone`, `about`, and the `created_at` date as `MMM D, YYYY`
      after a mocked fetch, and omits the `phone`/`about` line when that value is null —
      unit test.
- [ ] Clicking Back on `ContactInfo` invokes `onBack` — unit test.
- [ ] Tapping the top-bar name/subtitle region invokes `onOpenInfo`; omitting `onOpenInfo`
      leaves the bar rendering and the existing behaviour unchanged — unit test.
- [ ] The existing `ConversationTopBar.test.tsx` and `.adversarial.test.tsx` still pass
      (name `truncate`, single `<img>`, `onBack`, inert call buttons) — unit tests.
- [ ] e2e: open a conversation → tap the header → Contact Info shows the name and the
      "Contact Info" title → Back returns to the thread, no page reload — Playwright.
- [ ] The action buttons and settings rows have no click handlers wired (visual only) —
      unit test / review.
- [ ] No new `.css` file, no inline `style`, no new npm dependency — `git diff` +
      `frontend/package.json` unchanged.
- [ ] `phone` and `about` are documented in `.doc/glossary.md`; the new route is in
      `.doc/architecture.md`'s HTTP surface table — review.
- [ ] `cd backend && npm test` passes (AC-9).
- [ ] `cd frontend && npm test` passes (AC-8).
- [ ] `cd frontend && npm run test:e2e` passes; `cd backend && npm run build` and
      `cd frontend && npm run build` are clean.
- [ ] Screen looks correct at 375px and 1280px (F8).
- [ ] `node verify-guardrails.mjs` passes — standing boundary check; this task changes no
      hook, and the per-role write paths (backend ↔ `backend/**`, frontend ↔ `frontend/**`)
      must still hold.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| Settings rows imply features that do not exist (calling, media, mute, encryption) | Render them visual-only and non-interactive, same precedent as the call buttons; Scope + Q1 pin this; a QA item asserts no handlers |
| `bio` creeps in as a second term for `about` | Q2 fixes `about` as canonical; glossary entry + contract already use `about`; "Bio" is only a Figma layer label |
| Widening the list payload by habit | Q3/Assumption 5: the list stays lean; only `GET /api/conversations/:id` carries the new fields; a review item guards it |
| Adding `onOpenInfo` breaks existing top-bar tests | Prop is optional and additive; keep `truncate` on the name node and a single `<img>`; a Validation item re-runs both existing specs |
| Migration and `schema.sql` drift apart | database-schema skill rule: update both; Validation requires both files present and additive |
| Unknown-id path returns a non-standard error | Q5: a `sendNotFound` helper returns the standard shape; backend test asserts it |
| Frontend Agent edits `backend/**` or vice-versa | `.claude/hooks/enforce-agent-boundaries.js` enforces per-role write paths via `AGENT_ROLE`; `verify-guardrails.mjs` is in the Validation list |
| Large avatar missing (`avatar_url` null) | Degrade gracefully (empty/placeholder), mirroring the top bar's tolerance of an empty `avatarUrl` in the adversarial test |

---

## Rollout Order

1. **Q1–Q6 answered** at the approval gate (all have recommended defaults; none block a
   start if the defaults are accepted).
2. **Backend**: schema + migration + seed, `GET /api/conversations/:id`, `sendNotFound`,
   backend tests, glossary + architecture docs.
3. **Frontend**: `Conversation` type, `ContactInfo.tsx`, top-bar `onOpenInfo`,
   `ChatConversation` navigation.
4. **Frontend**: unit + e2e tests.
5. **QA**: full Validation checklist.

Backend leads: the screen's extra fields and route must exist before the frontend can
fetch them. The frontend renders name/avatar from data it already holds, so the two stages
can overlap, but the `phone`/`about`/date lines are only testable once the route is live.

---

## Rollback

1. Remove `showContactInfo` and the `onOpenInfo` wiring from `ChatConversation.tsx` and
   `ConversationTopBar.tsx`; the bar's name/subtitle revert to static text (the plan-004
   state).
2. Delete `frontend/src/components/ContactInfo.tsx` and its test.
3. Revert the `Conversation` type widening and the e2e additions.
4. Remove `GET /api/conversations/:id` and `sendNotFound`; revert the backend tests.
5. Revert the glossary and architecture doc entries.
6. Schema: the columns are additive and nullable, so leaving them is harmless; to fully
   roll back, drop `phone` and `about` via a reverse migration and restore the previous
   `schema.sql` seed. No data loss for existing messages — the change never touched them.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
Q1 (how much of the Figma frame is real vs. visual-only chrome) and Q2 (`about` vs `bio`)
are the two worth a glance before the agents start; both have recommended defaults and both
already match the pre-agreed API contract.
