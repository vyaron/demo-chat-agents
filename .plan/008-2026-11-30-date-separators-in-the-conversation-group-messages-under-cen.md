# Date Separators in the Conversation — center "Today" / "Yesterday" / "DD/MM/YYYY" chips between day groups (frontend-only)

**Status:** draft
**Owner:** Orchestrator Agent
**Last updated:** 2026-11-30

---

## Goal

Group the conversation's messages by calendar day and insert a centered date chip
before the first message of each day, exactly as the product definition's Screen 2
already requires ("date separators ('Today', 'Yesterday')").

Today, `frontend/src/components/ChatConversation.tsx` renders the message list as one
flat `displayedMessages.map(...)` of `MessageBubble`s with no day boundaries, so a thread
that spans several days reads as one undifferentiated scroll. This task adds a WhatsApp-style
centered pill between day groups that reads:

- **"Today"** when the message's local calendar date is today,
- **"Yesterday"** when it is the previous local calendar day,
- **"DD/MM/YYYY"** (zero-padded day/month/year) for any earlier date.

This is a pure presentational grouping over the messages the component already has. No new
fetch, no new state, no backend, no schema, no change to message send/sync, search, the top
bar, Contact Info, or the typing indicator.

---

## Scope

### Frontend (`frontend/**` — Frontend Agent)

- Add a small pure helper that turns the ordered message array into day groups. Recommended
  home: `frontend/src/lib/messageGroups.ts` (new file) exporting
  `groupMessagesByDay(messages: Message[]): { key: string; label: string; messages: Message[] }[]`,
  and a `formatDaySeparator(iso: string, now?: Date): string` that returns `"Today"`,
  `"Yesterday"`, or `"DD/MM/YYYY"`. Keeping this logic pure and out of the component makes
  it unit-testable without rendering (see Validation).
  - "Same day" is decided on the **local** calendar date (year-month-day), consistent with
    `MessageBubble`'s existing `formatTime` which uses `toLocaleTimeString` (local). Group
    boundaries fall at local midnight.
  - Assume messages arrive already in chronological order (they do — the API returns them
    ordered and new messages are appended). The helper preserves input order and only
    inserts boundaries; it does not sort.
- Add a presentational separator. Recommended: a small `DateSeparator` component
  (`frontend/src/components/DateSeparator.tsx`) rendering a centered pill with
  `data-testid="date-separator"` and the label text, or render the chip inline in
  `ChatConversation`. Either way it carries the testid so tests and QA can target it.
- In `frontend/src/components/ChatConversation.tsx`, replace the flat
  `displayedMessages.map(...)` in the **normal (non-search) message list** with: iterate the
  grouped output, emitting one `DateSeparator` then that group's `MessageBubble`s. The
  `isOwn` / `highlightQuery` props and `key={m.id}` on each bubble stay exactly as today.
- Styling (`ui-and-styling.md`): Tailwind utilities only; reuse the existing palette and the
  WhatsApp chat-wallpaper backdrop already on the message list (`#ECE5DD`). The chip is a
  centered, horizontally-auto-margined pill — small, rounded (`rounded-lg`), subtle muted
  background with soft shadow and small muted text (e.g. `bg-white/90 text-gray-500 text-xs
  px-3 py-1 rounded-lg shadow-sm`), matching the light bubble treatment already used for the
  typing indicator. No new `.css` file, no inline `style`, no new npm dependency. No icon
  library — the chip is text only.
- Code style (`code-style.md`): no trailing semicolons in the new file(s) and new lines.

### Tests (`frontend/**` — Frontend Agent, `writing-tests` skill)

- **Unit — helper** (`frontend/tests/unit/messageGroups.test.ts`): with a fixed "now"
  (`vi.setSystemTime`), assert `formatDaySeparator` returns `"Today"`, `"Yesterday"`, and a
  zero-padded `"DD/MM/YYYY"` for a dated message; assert `groupMessagesByDay` splits messages
  spanning three days into three groups with the right labels and preserves per-group order
  and membership; a single-day thread yields exactly one group/one separator; an empty array
  yields no groups.
- **Unit — render** (extend `frontend/tests/unit/App.test.tsx` or a new
  `ChatConversation`-level test, matching the existing suite's mocked-`fetch` style): mounting
  a conversation whose messages span today + yesterday renders exactly the expected
  `data-testid="date-separator"` chips with the right text, each above its day's bubbles, and
  the message bubbles themselves are unchanged.
- **e2e** (extend `frontend/tests/e2e/chat.spec.ts`): open a seeded conversation and assert at
  least one `data-testid="date-separator"` chip is visible above the messages; no page reload.

### Explicitly NOT in scope

- **Date separators inside the per-conversation message search results view.** When search is
  active, `ChatConversation` renders `filteredMessages` in a distinct mode (highlighted hits,
  no input). Grouping that view is deferred — see Open Questions Q3. This task groups the
  normal message list only.
- Any change to message content, ordering, timestamps, `MessageBubble`, the socket path,
  optimistic send, the typing indicator, `ConversationTopBar`, `ContactInfo`, or the chat
  list (Screen 1).
- Sticky / floating date headers that re-pin on scroll (WhatsApp's "floating" date). This
  task ships static inline separators between groups — see Open Questions Q4.
- Relative labels beyond "Today"/"Yesterday" (e.g. weekday names like "Monday" for the last
  week). Product specifies "Today", "Yesterday", or "DD/MM/YYYY" — see Open Questions Q2.
- Backend / API / database / schema work. This task is frontend-only; no Backend Agent runs.
  `created_at` already exists on every `Message` (`frontend/src/types/index.ts`), so the
  frontend has everything it needs.

### Selected Figma frames

Task URL frame: **node `0:8855`** in file `tHm72cbGTItMqApwFQ7pkZ`
(`figma.com/design/tHm72cbGTItMqApwFQ7pkZ/WhatsAppUI?node-id=0-8855`).

> **Figma inspection could not be completed this session:** the Figma MCP call returned
> `403 Forbidden — Token expired`, so the frame was not re-read live (the same expiry hit
> plan 007). The date separator is a standard WhatsApp affordance with no bespoke spec needed:
> a centered muted pill. Per `ui-and-styling.md`, with no live design overriding it, the chip
> reuses the existing palette and the message list's `#ECE5DD` backdrop and the light-bubble
> treatment already in the component. If the token is refreshed and frame `0:8855` specifies a
> distinct separator treatment (exact color, radius, or a floating variant), apply it as a
> minor styling tweak — it does not change this plan's grouping behaviour (Open Questions Q5).

---

## Assumptions

1. Messages reach `ChatConversation` already in chronological (oldest→newest) order — the
   list fetch returns them ordered and new/optimistic messages are appended — so the helper
   only needs to insert boundaries, not sort.
2. "Same day" is the **local** calendar date, matching the component's existing local-time
   `formatTime`. A viewer in a different timezone sees separators relative to their own clock,
   which is the expected chat behaviour.
3. "Today" / "Yesterday" are computed against the current local date at render time. Across a
   midnight boundary a mounted view keeps its labels until it re-renders; this matches native
   chat apps and needs no timer (Q1).
4. `"DD/MM/YYYY"` means zero-padded day/month/year (e.g. `07/03/2026`), the literal format in
   the task title and product definition. Day-first, not US month-first.
5. The chip is rendered as its own full-width centered row between day groups — it is not a
   `MessageBubble` and does not affect `isOwn` alignment or the `key={m.id}` identity of any
   bubble.
6. The seeded demo conversation has messages on at least one day (and ideally spanning more
   than one) so the e2e test can see at least one separator; a single-day thread still shows
   exactly one "Today"/dated chip at the top.

---

## Open Questions

**Q1 — Compute "Today"/"Yesterday" once at render, or keep a live timer so a chip relabels at
local midnight while the view stays open?**
*Recommended:* **Compute at render, no timer.** Native chat apps relabel on the next
re-render, not on a background tick; a thread is re-rendered constantly as messages and the
typing indicator update. A midnight-crossing timer adds state and a cleanup path for a case
the demo never hits. If a precisely self-updating label is wanted later, it is an additive
follow-up.

**Q2 — Labels beyond Today/Yesterday: dated chip only, or weekday names ("Monday") for the
past week like full WhatsApp?**
*Recommended:* **Dated chip only (`DD/MM/YYYY`).** The product definition lists exactly
"Today", "Yesterday", or a date, so weekday names would invent scope with no spec behind
them. Keep to the three forms the PRD names; weekday labels can be a later enhancement.

**Q3 — Show separators inside the per-conversation message-search results too?**
*Recommended:* **No — normal message list only.** Search is a distinct mode here
(`isSearchActive` swaps in `filteredMessages` with highlighting and hides the input); its
results are a filtered set that can jump across days, where day chips read oddly. Grouping the
search view is a separate, optional enhancement. This keeps the change surgical and leaves
plan 001's search behaviour untouched.

**Q4 — Static inline separators, or sticky/floating date headers that re-pin on scroll?**
*Recommended:* **Static inline.** Floating headers need scroll listeners and sticky
positioning inside the scroll container — meaningful complexity for a demo. Static centered
chips between groups satisfy the product requirement and the "clarity beats cleverness"
teaching goal. Floating can follow if asked.

**Q5 — The Figma token expired; block on re-reading frame `0:8855`?**
*Recommended:* **No — proceed with the established palette.** The separator is a conventional
centered muted pill; `ui-and-styling.md` says reuse the existing palette when no live design
overrides it. If the token is refreshed and the frame specifies a different treatment, apply
it as a minor styling tweak without reopening this plan's grouping behaviour.

---

## Steps

### Phase 1 — Grouping helper (Frontend Agent)

1. Create `frontend/src/lib/messageGroups.ts` with pure `formatDaySeparator(iso, now?)` and
   `groupMessagesByDay(messages)`. Decide boundaries on the local Y-M-D of `created_at`;
   preserve input order; return `{ key, label, messages }[]`. No trailing semicolons.

### Phase 2 — Separator UI + wiring (Frontend Agent)

1. Add the centered date chip — a `DateSeparator` component
   (`frontend/src/components/DateSeparator.tsx`) with `data-testid="date-separator"`, or the
   equivalent inline chip — styled with Tailwind utilities reusing the existing palette.
2. In `frontend/src/components/ChatConversation.tsx`, replace the normal-list
   `displayedMessages.map(...)` with an iteration over `groupMessagesByDay(messages)` that
   emits a separator then the group's `MessageBubble`s, keeping `isOwn`, `highlightQuery`
   (undefined in normal mode), and `key={m.id}` exactly as today. Leave the search-active
   branch, loading/empty states, typing indicator, and `bottomRef` untouched.

### Phase 3 — Tests (Frontend Agent, `writing-tests` skill)

1. `frontend/tests/unit/messageGroups.test.ts` for the helper with `vi.setSystemTime`.
2. A render-level unit test for the separators appearing above the right day's bubbles.
3. Extend `frontend/tests/e2e/chat.spec.ts` to assert a visible separator in a conversation.

### Phase 4 — QA (QA Agent)

Run the Validation checklist against this plan and the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

Each item is provable by a test or a command.

- [ ] `formatDaySeparator` returns `"Today"` for a message dated today, `"Yesterday"` for the
      previous local day, and a zero-padded `"DD/MM/YYYY"` for an earlier date — unit test
      with a fixed system time.
- [ ] `groupMessagesByDay` splits a thread spanning three local days into three groups with
      correct labels, preserving each group's message order and membership — unit test.
- [ ] A single-day thread yields exactly one group (one separator); an empty message array
      yields zero groups/separators — unit test.
- [ ] Rendering a conversation whose messages span today + yesterday shows exactly the
      expected `data-testid="date-separator"` chips with the right text, each above its day's
      bubbles; message bubbles and their order are unchanged — render unit test.
- [ ] e2e: opening a seeded conversation shows at least one visible `data-testid="date-separator"`
      chip above the messages; no page reload — Playwright.
- [ ] No change to `MessageBubble`, the socket path, send/optimistic update, search behaviour,
      `ConversationTopBar`, `ContactInfo`, or the chat list — `git diff` is limited to the new
      `messageGroups.ts` / `DateSeparator.tsx`, `ChatConversation.tsx`, and test files.
- [ ] No new `.css` file, no inline `style`, no new npm dependency — `git diff` +
      `frontend/package.json` unchanged.
- [ ] No trailing semicolons in new/changed lines (`code-style.md`).
- [ ] `cd frontend && npm test` passes (AC-8).
- [ ] `cd frontend && npm run test:e2e` passes; `cd frontend && npm run build` is clean.
- [ ] Separators and grouped messages render correctly at 375px and 1280px (F8, AC-7).
- [ ] `node verify-guardrails.mjs` passes — the frontend role still writes only under
      `frontend/**`; this task changes no hook.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| Timezone handling makes a message land on the wrong day's group | Decide boundaries on the browser's local Y-M-D, matching the existing local `formatTime`; unit tests pin behaviour with a fixed system time |
| "Today"/"Yesterday" go stale while a view stays open past midnight | Q1: compute at render (the thread re-renders on every new message / typing tick); no timer to leak |
| A separator row is mistaken for or breaks `isOwn` bubble alignment | The chip is a distinct centered full-width row, not a `MessageBubble`; `key={m.id}` and `isOwn` on bubbles are unchanged; render test asserts bubbles intact |
| Grouping accidentally reorders or drops messages | Helper only inserts boundaries over already-ordered input and never sorts; a unit test asserts order/membership preserved |
| Ambiguous date format (US month-first vs day-first) | Q/Assumption 4 fixes `DD/MM/YYYY` zero-padded day-first, matching the PRD; a unit test asserts the exact string |
| Scope creep into search-mode grouping or floating headers | Q3 / Q4 defer both with recommended answers; Scope limits the change to the normal list and static chips |
| Frontend Agent edits outside `frontend/**` | `.claude/hooks/enforce-agent-boundaries.js` enforces per-role write paths via `AGENT_ROLE`; `verify-guardrails.mjs` is in Validation |

---

## Rollout Order

1. **Q1–Q5 answered** at the approval gate (all have recommended defaults; none block a start
   if the defaults are accepted).
2. **Frontend**: pure `messageGroups.ts` helper.
3. **Frontend**: `DateSeparator` chip + wire grouping into `ChatConversation`'s normal list.
4. **Frontend**: helper unit tests, render unit test, e2e extension.
5. **QA**: full Validation checklist.

Single-track: this is a frontend-only presentational change with no contract or backend
dependency, so there is nothing to sequence ahead of it. The helper lands first because the
component and its tests consume it.

---

## Rollback

1. Revert `frontend/src/components/ChatConversation.tsx` to the flat
   `displayedMessages.map(...)` normal-list render.
2. Delete `frontend/src/lib/messageGroups.ts` and `frontend/src/components/DateSeparator.tsx`.
3. Revert the added unit tests (`messageGroups.test.ts`, the render test) and the
   `frontend/tests/e2e/chat.spec.ts` additions.

No `MessageBubble`, backend, schema, socket, or data changes were made, so there is nothing
else to undo.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
Q2 (dated chip only vs. weekday names), Q3 (separators in the search-results view or not), and
Q4 (static vs. floating headers) are the three worth a glance before the Frontend Agent starts;
all have recommended defaults.
