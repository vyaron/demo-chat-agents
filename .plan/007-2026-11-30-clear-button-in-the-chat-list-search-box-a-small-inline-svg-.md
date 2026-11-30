# Clear Button in the Chat-List Search Box — inline-svg "×" to empty the search (frontend-only)

**Status:** draft
**Owner:** Orchestrator Agent
**Last updated:** 2026-11-30

---

## Goal

Add a clear control to the chat-list search box. Today the search `<input>` in
`frontend/src/App.tsx` is a controlled field bound to `query` state, with the filtering
already working end to end (plan 006): typing narrows the list, clearing the text restores
it. The only way to clear is to select-all and delete, which is awkward on both mobile and
desktop.

This task adds a small inline-`<svg>` "×" button inside the search pill that:
- is **hidden while the box is empty** and **appears only when `query` has text**,
- on click **empties the box** (`setQuery("")`) and **returns focus to the input**,
- thereby **restores the full conversation list** — which already happens for free, because
  `ChatList` refetches the plain, unfiltered route whenever the debounced query is blank.

This is a pure frontend affordance over existing behaviour. No new fetch, no new state, no
change to `ChatList`, the filter semantics, the backend, or any other screen.

---

## Scope

### Frontend (`frontend/**` — Frontend Agent)

- In `frontend/src/App.tsx`, inside the existing search pill
  (`<div className="bg-gray-100 rounded-full ...">`), add a clear button **after** the
  `<input>`:
  - Render it **only when `query` is non-empty** (`query && (...)`), so an empty box shows
    no "×". (Use the raw `query`, not a trimmed value — see Open Questions Q1.)
  - It is a `<button type="button">` wrapping an inline `<svg>` "×" (two crossed paths or an
    `m6 6 12 12`/`m18 6-12 12` cross), matching the existing search `<svg>`'s stroke style
    and sizing (`w-4 h-4`, `text-gray-400`). No new icon dependency.
  - `onClick` calls `setQuery("")` and then refocuses the input (via a `useRef` on the
    `<input>`), so the user can keep typing immediately.
  - `aria-label="Clear search"` for accessibility; `data-testid="search-clear"` so tests
    and QA can target it.
  - Keep the input flexible (`flex-1`) and let the button sit at the pill's right edge; the
    search `<svg>` stays on the left exactly as today.
- No change to `frontend/src/components/ChatList.tsx`. The cleared-state restore is already
  its behaviour (blank debounced query → plain `/api/conversations`). Confirm, don't modify.
- Tailwind utilities only; inline `<svg>` only; no new `.css` file, no inline `style`, no new
  npm dependency (`ui-and-styling.md`). No trailing semicolons (`code-style.md`).

### Tests (`frontend/**` — Frontend Agent, `writing-tests` skill)

- Unit (`frontend/tests/unit/` — App-level, mocked `fetch` as the existing suite does):
  - The clear button is **not rendered** when the box is empty.
  - Typing text makes the clear button appear (`data-testid="search-clear"` present).
  - Clicking it sets the input `value` back to `""`.
  - After clicking, the input is focused.
- e2e (extend `frontend/tests/e2e/chat.spec.ts`):
  - On the chat list, type a seeded name → list narrows **and** the "×" appears → click the
    "×" → the box empties, the "×" disappears, and the full list returns; no page reload.

### Explicitly NOT in scope

- The search filter itself (typing → narrow → restore). That is plan 006 and already ships;
  this task only adds the clear affordance on top of it.
- Any change to `ChatList`, the debounce, the fetch, or the "No conversations found" empty
  state.
- Clearing via the keyboard `Escape` key — a reasonable future nicety, not requested here
  (see Open Questions Q2).
- Any change to the conversation screen, `ConversationTopBar`, `ContactInfo`, the socket
  path, or the chat-list header's `#075E54` green.
- Backend / API / database work — this task is frontend-only; no Backend Agent runs.

### Selected Figma frames

Target frame from the task URL: **node `0:8855`** in file `tHm72cbGTItMqApwFQ7pkZ`
(`node-id=0-8855`), the WhatsApp Chats list screen — the same list frame catalogued in
plan 006.

> **Figma inspection could not be completed this session:** the Figma MCP call returned
> `403 Forbidden — Token expired`, so the frame was not re-read live. The task is a standard
> clear-input affordance with no bespoke visual spec, and the established approach is to
> reuse the existing palette and the search pill's own styling rather than invent one
> (`ui-and-styling.md`). The "×" therefore matches the existing search `<svg>` treatment
> (`w-4 h-4`, `text-gray-400`, same stroke). If the Figma token is refreshed and frame
> `0:8855` turns out to specify a distinct clear-icon treatment, that is a small follow-up
> styling tweak, not a change to this plan's behaviour (see Open Questions Q3).

---

## Assumptions

1. The feature is a per-field clear button inside the existing search pill, mirroring the
   familiar "×" in native search inputs — not a separate "Cancel" row or a Figma-specified
   new component.
2. Visibility keys off `query` being non-empty. Because `ChatList` trims and debounces,
   clicking clear while the box holds only whitespace still restores the full list; showing
   the "×" for a whitespace-only box is acceptable and simplest (Q1).
3. `setQuery("")` is the whole state change needed to restore the list — `ChatList` already
   refetches the plain route on a blank debounced query, so no extra wiring is required.
4. Returning focus to the input after clearing is the expected UX; a `useRef` on the
   `<input>` is the lightest way to do it.
5. The existing `data-testid="search-input"` stays; the new `data-testid="search-clear"` is
   added. No existing testid, markup, or class on the input changes.
6. The seeded demo data has at least two distinguishably-named conversations so the e2e test
   can narrow then restore (same fixture plan 006 relies on).

---

## Open Questions

**Q1 — Should the "×" show when the box holds only whitespace (e.g. a typed space)?**
`ChatList` trims the query, so a whitespace-only box already behaves like an empty filter
(full list), yet `query` is technically non-empty.
*Recommended:* **Show the "×" whenever `query.length > 0`, including whitespace.** It is the
simplest, least surprising rule (the box visibly contains characters, so offering to clear
them is correct), and clicking it still restores the full list. Trimming the visibility
check would add logic for a case users rarely hit.

**Q2 — Also clear on the `Escape` key while the input is focused?**
Native search inputs often clear on `Escape`.
*Recommended:* **No, not in v1.** The task asks specifically for a clickable "×". `Escape`
is an easy additive follow-up, but adding it now widens scope and needs its own test.

**Q3 — The Figma token expired; do we block on re-reading frame `0:8855`?**
*Recommended:* **No — proceed with the existing search-pill styling.** The "×" reuses the
established palette and the current search `<svg>`'s size/stroke, which is the repo's rule
when no live design overrides it. If the token is refreshed and the frame specifies a
different clear-icon treatment, apply it as a minor styling tweak without reopening this
plan's behaviour.

**Q4 — Button on the right of the pill, or immediately trailing the text?**
*Recommended:* **Right edge of the pill.** The search icon anchors the left; a right-aligned
clear "×" is the conventional, scannable position and keeps the `flex-1` input centred
between them.

---

## Steps

### Phase 1 — Frontend implementation (Frontend Agent)

1. In `frontend/src/App.tsx`, add a `useRef<HTMLInputElement>(null)` and attach it to the
   search `<input>`.
2. Inside the search pill, after the `<input>`, add
   `{query && (<button type="button" aria-label="Clear search" data-testid="search-clear"
   onClick={() => { setQuery(""); inputRef.current?.focus() }} className="...">…inline svg…</button>)}`.
3. The inline `<svg>` is an "×" cross matching the existing search icon's stroke and
   `w-4 h-4 text-gray-400`; add a hover affordance with a Tailwind utility (e.g.
   `hover:text-gray-600`). No new `.css`, no inline `style`, no new dependency.

### Phase 2 — Tests (Frontend Agent, `writing-tests` skill)

1. Unit test(s) per the Scope list: hidden when empty; appears on input; click empties the
   value; input regains focus after click.
2. Extend `frontend/tests/e2e/chat.spec.ts` for the type → narrow → "×" visible → click →
   empty + full list restored + "×" gone flow, asserting no page reload.

### Phase 3 — QA (QA Agent)

Run the Validation checklist against this plan and the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

Each item is provable by a test or a command.

- [ ] With the search box empty, no element with `data-testid="search-clear"` is rendered —
      frontend unit test.
- [ ] Typing text into the search box renders the clear button — frontend unit test.
- [ ] Clicking the clear button sets the search input's `value` back to `""` — frontend
      unit test.
- [ ] After clicking the clear button, the search input is the focused element — frontend
      unit test.
- [ ] e2e: typing a seeded name narrows the list and shows the "×"; clicking the "×" empties
      the box, hides the "×", and restores the full list; no page reload — Playwright.
- [ ] No change to `frontend/src/components/ChatList.tsx` — `git diff` touches only
      `frontend/src/App.tsx` and the test files.
- [ ] No new `.css` file, no inline `style`, no new npm dependency — `git diff` +
      `frontend/package.json` unchanged.
- [ ] No trailing semicolons in changed lines (`code-style.md`).
- [ ] `cd frontend && npm test` passes (AC-8).
- [ ] `cd frontend && npm run test:e2e` passes; `cd frontend && npm run build` is clean.
- [ ] Search box, "×", and list render correctly at 375px and 1280px (F8, AC-7).
- [ ] `node verify-guardrails.mjs` passes — the frontend role still writes only under
      `frontend/**`; this task changes no hook.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| The "×" overlaps or crowds the input text on a narrow (375px) pill | Keep the input `flex-1` and the button fixed-size at the right edge; Validation checks 375px |
| Clicking clear leaves focus lost, so the user must re-tap to type | `onClick` refocuses the input via a `useRef`; a unit test asserts focus |
| A stale Figma spec later contradicts the chosen "×" styling | Q3: proceed with the existing pill styling now; apply any refreshed-frame tweak as minor polish |
| Scope creep into `Escape`-to-clear or restyling the pill | Q2 defers `Escape`; Scope fixes the task to the clickable "×" only |
| Accidental edit to `ChatList` or the filter behaviour | Validation asserts `git diff` touches only `App.tsx` + tests; `ChatList` is confirmed, not modified |
| Frontend Agent edits outside `frontend/**` | `.claude/hooks/enforce-agent-boundaries.js` enforces per-role write paths via `AGENT_ROLE`; `verify-guardrails.mjs` is in Validation |

---

## Rollout Order

1. **Q1–Q4 answered** at the approval gate (all have recommended defaults; none block a
   start if the defaults are accepted).
2. **Frontend**: add the `useRef` and the conditional clear `<button>` in `App.tsx`.
3. **Frontend**: unit + e2e tests.
4. **QA**: full Validation checklist.

Single-track: this is a frontend-only affordance with no contract or backend dependency, so
there is nothing to sequence ahead of it.

---

## Rollback

1. Remove the clear `<button>` and the `useRef` from `frontend/src/App.tsx`; the search pill
   returns to its current input-only form.
2. Revert the added unit test(s) and the `frontend/tests/e2e/chat.spec.ts` additions.

No `ChatList`, backend, schema, socket, or data changes were made, so there is nothing else
to undo.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
Q1 (show the "×" for a whitespace-only box) and Q3 (proceed despite the expired Figma token)
are the two worth a glance before the Frontend Agent starts; both have recommended defaults.
