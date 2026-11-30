# Scroll-to-bottom Button in the Conversation — a round floating down-arrow that smooth-scrolls back to the latest message (frontend-only)

**Status:** active
**Owner:** Orchestrator Agent
**Last updated:** 2026-11-30

---

## Goal

When the user has scrolled up in a conversation, away from the latest message, show a
round floating button with a down-arrow over the bottom-right of the message list.
Clicking it smooth-scrolls the list back to the bottom, and the button then disappears.
While the user is already at (or near) the bottom, the button is hidden.

This is a purely presentational change inside
`frontend/src/components/ChatConversation.tsx`. It adds no fetch, no backend work, and no
change to message send/sync, search, date separators, the top bar, or Contact Info.

---

## Scope

### Frontend (`frontend/**`, Frontend Agent)

- In `ChatConversation.tsx`:
  - Add `listRef = useRef<HTMLDivElement>(null)` on the existing
    `data-testid="message-list"` div, and `showScrollButton` state (default `false`).
  - Add an `onScroll` handler on that div that computes
    `distance = scrollHeight - scrollTop - clientHeight` and sets
    `showScrollButton = distance > SCROLL_BUTTON_THRESHOLD_PX` (a named constant, `120`).
  - Add an additive effect keyed on `[messages, typingUser]` that re-runs the same check.
    New content changes `scrollHeight` without firing a `scroll` event, so without this
    the button state could go stale. It only reads; it never scrolls.
  - Wrap the message-list div in a new `relative flex-1 min-h-0 flex flex-col` container,
    and move `flex-1` positioning so the list still fills the space. The list div keeps its
    `data-testid`, `className`, and its **pre-existing** inline `style` background
    unchanged.
  - Render the button as an absolutely positioned sibling of the list inside that wrapper.
    The render condition is `showScrollButton && !isSearchActive`:
    - `type="button"`, `aria-label="Scroll to bottom"`, `data-testid="scroll-to-bottom"`
    - Round: `absolute bottom-3 right-3 w-10 h-10 rounded-full bg-white shadow-md
      flex items-center justify-center text-gray-600 hover:text-gray-800`
    - Icon: an inline `<svg>` chevron-down, with no icon library. This follows the
      search-icon pattern in `frontend/src/App.tsx`.
    - `onClick`: `listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })`.
      The button hides when the resulting `scroll` events bring the distance under the
      threshold.
- Styling (`ui-and-styling.md`): Tailwind utilities only. No new `.css` file, no **new**
  inline `style`, and no new npm dependency.
- Code style (`code-style.md`): no trailing semicolons on new lines. The file currently
  mixes both styles, so leave the untouched lines alone.

### Tests (`frontend/**`, Frontend Agent, `writing-tests` skill)

- **Unit** (new `frontend/tests/unit/ChatConversation.scroll.test.tsx`, using the existing
  mocked-`fetch` and socket style from `ChatConversation.separators.test.tsx`). jsdom has
  no layout, so stub `scrollHeight`, `clientHeight`, and `scrollTop` with
  `Object.defineProperty` on the list element, and stub `scrollTo` with `vi.fn()`.
  - The button is absent on mount, when the list is at the bottom.
  - After `fireEvent.scroll` with the distance above the threshold, the button is visible.
  - Clicking it calls `scrollTo` with `{ top: scrollHeight, behavior: "smooth" }`.
  - After `fireEvent.scroll` back to the bottom, the button is gone.
  - With search active, the button is not rendered even when scrolled up.
- **e2e** (extend `frontend/tests/e2e/chat.spec.ts`):
  - Open a conversation. If the seeded list does not overflow, send messages until it
    does.
  - Set `scrollTop = 0` on `[data-testid=message-list]` and assert the button is visible.
  - Click the button, then assert that the list reaches the bottom (poll
    `scrollHeight - scrollTop - clientHeight < threshold`) and the button is hidden.

### Explicitly NOT in scope

- An unread-count badge on the button for messages that arrived while the user was scrolled
  up (WhatsApp does this; see Q2).
- Changing the existing auto-scroll effect (`[filteredMessages, typingUser]`). That effect
  does not fire on new messages in normal mode. This is a pre-existing quirk, and this task
  does not fix it (see Q3).
- Showing the button in search-results mode.
- Backend, API, or schema work. This task has no `stack:full` marker.

### Figma

The backlog task carries no Figma URL. The button follows WhatsApp's standard affordance:
a white circle with a soft shadow and a grey chevron, using the existing palette.

---

## Assumptions

1. The message list is the scroll container (`overflow-y-auto` on `data-testid="message-list"`),
   so its own `scrollTop` and `scrollHeight` measure "scrolled up". The window does not.
2. Within 120px of the bottom counts as "at the bottom". This absorbs sub-pixel rounding and
   a partially visible last bubble.
3. Smooth scrolling uses the native `scrollTo({ behavior: "smooth" })`, so no animation
   library is needed.
4. The pre-existing inline `style` background on the message list stays. The "no inline
   style" rule applies to new code only.
5. Date separators (plan 008) render inside the same list, so they do not affect the
   measurement.

---

## Open Questions

**Q1: Which threshold counts as "scrolled up"?**
*Recommended:* **120px**, a named constant. That is about one bubble height, so a tiny
nudge does not flash the button.

**Q2: Should the button show an unread-count badge for messages that arrived while the user
was scrolled up?**
*Recommended:* **No.** The task asks only for the arrow. A badge needs to track "seen"
messages, so it belongs in a separate follow-up.

**Q3: Should this task also fix the auto-scroll effect so it fires on new `messages`?**
*Recommended:* **No, not here.** That change alters existing behaviour and belongs in its own
`fix/` task. This task only adds the button.

---

## Steps

### Phase 1: Button and scroll tracking (Frontend Agent)

1. Add `listRef`, `showScrollButton`, `SCROLL_BUTTON_THRESHOLD_PX`, the `onScroll` handler,
   and the recompute effect in `ChatConversation.tsx`.
2. Wrap the list in a `relative` container and render the floating button with the inline
   SVG chevron, gated on `showScrollButton && !isSearchActive`.

### Phase 2: Tests (Frontend Agent)

1. Write the unit tests in `frontend/tests/unit/ChatConversation.scroll.test.tsx`.
2. Add the e2e test in `frontend/tests/e2e/chat.spec.ts`.

### Phase 3: QA (QA Agent)

Run the Validation checklist below, and check the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

- [ ] Button absent when the list is at the bottom on mount (unit).
- [ ] Button visible after scrolling up beyond 120px (unit and e2e).
- [ ] Click calls `scrollTo({ top: scrollHeight, behavior: "smooth" })` (unit), and the list
      actually reaches the bottom (e2e).
- [ ] Button hidden again once back at the bottom (unit and e2e).
- [ ] Button never renders while search is active (unit).
- [ ] Button has `aria-label="Scroll to bottom"` and is a real `<button type="button">` (unit).
- [ ] The message list keeps `data-testid="message-list"` and its existing background
      `style`. Existing separator, search, and typing tests still pass.
- [ ] No new `.css` file, no new inline `style`, and `frontend/package.json` is unchanged
      (`git diff`).
- [ ] No trailing semicolons on new lines (`code-style.md`).
- [ ] `cd frontend && npm test` passes.
- [ ] `cd frontend && npx playwright test` passes, and `cd frontend && npm run build` is clean.
- [ ] Layout is correct at 375px and 1280px. The button sits inside the phone frame, above
      the input, and does not cover the send button.
- [ ] `node verify-guardrails.mjs` passes.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| The wrapper div breaks the list's flex sizing, so the list stops scrolling | The wrapper takes `flex-1 min-h-0`, and the list keeps `flex-1 overflow-y-auto`. The e2e test proves the list still scrolls. |
| The button state goes stale when content changes without a scroll event | The recompute effect on `[messages, typingUser]` re-checks the distance. |
| jsdom has no layout, so unit tests pass vacuously | Stub the scroll metrics explicitly. The e2e test covers real layout. |
| The seeded conversation is too short to overflow in e2e | The e2e test sends messages until `scrollHeight > clientHeight` before asserting. |
| The pre-existing inline `style` gets stripped by an over-eager "no inline style" fix | Assumption 4 and a Validation item require keeping it. |
| The Frontend Agent edits outside `frontend/**` | The `enforce-agent-boundaries.js` hook blocks it, and `verify-guardrails.mjs` is part of Validation. |

---

## Rollout Order

1. Q1–Q3 are answered at the approval gate. All three have recommended defaults.
2. Frontend: button and scroll tracking.
3. Frontend: unit and e2e tests.
4. QA: the Validation checklist.

This is single-track work: frontend-only, with no contract or backend dependency.

---

## Rollback

1. Revert the `ChatConversation.tsx` changes: remove the wrapper, the button, the ref, the
   state, the handler, and the effect.
2. Delete `frontend/tests/unit/ChatConversation.scroll.test.tsx` and revert the
   `chat.spec.ts` addition.

No data, backend, or dependency changes were made.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
