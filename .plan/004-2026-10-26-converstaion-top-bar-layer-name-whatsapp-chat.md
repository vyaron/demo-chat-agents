# Conversation Top Bar — light "Contact Actions" bar (WhatsApp Chat)

**Status:** draft
**Owner:** Orchestrator Agent
**Last updated:** 2026-10-26

---

## Goal

Replace the conversation screen's current green header with the light `#F6F6F6`
**Contact Actions** top bar from the Figma "WhatsApp Chat" frame. The bar shows a
back chevron, the contact avatar, the contact name, a `tap here for contact info`
subtitle, and visual-only video-call and voice-call buttons. This brings Screen 2's
header into line with the product definition (`.doc/product-definition.md`, Screen 2)
and the UI rule in `.claude/rules/ui-and-styling.md`, which both pin this surface to
the light Figma bar rather than the app green.

Frontend-only. No server, API, or database work — the data shown (contact name,
avatar) already arrives on the `Conversation` object the screen receives.

---

## Scope

### In scope (`frontend/` only)

- Rebuild the header block in `frontend/src/components/ChatConversation.tsx`
  (currently lines ~139–155, the `bg-[#075E54]` header with the "online" dot).
- Extract the bar into a small presentational component
  `frontend/src/components/ConversationTopBar.tsx` so it can be unit-tested in
  isolation. Props: `{ name, avatarUrl, onBack }`.
- Bar contents, left to right:
  - **Back chevron** — reuse the existing inline `<svg>` arrow; `onBack` stays wired;
    `aria-label="Back"`. Dark glyph on the light bar.
  - **Avatar** — `<img>` of `conversation.avatar_url`, round, same ~36px size as today.
  - **Name + subtitle** — contact `name` in a medium-weight dark label; beneath it the
    static subtitle text `tap here for contact info` in a muted grey.
  - **Video-call button** then **voice-call button**, right-aligned — inline `<svg>`
    icons, dark glyph, `aria-label="Video call"` / `aria-label="Voice call"`. Visual
    only: no click handler, calling is out of scope per the product definition.
- Surface styling: background `#F6F6F6`, dark text, a subtle bottom divider. Tailwind
  utility classes only.
- Remove the "online" presence dot and its text — the product definition says the
  subtitle **replaces** it, since presence is not tracked in v1.
- Keep the `Reconnecting…` banner, `SearchInput`, message list, and `ChatInput`
  exactly as they are — only the header block changes.

### Explicitly NOT in scope

- The **chat-list** header in `frontend/src/App.tsx` keeps its `#075E54` green. The
  "Figma wins for this surface only" exception in `ui-and-styling.md` applies to the
  conversation bar alone; neighbouring surfaces are not restyled.
- No new UI dependency (no icon or toast library) — icons stay inline `<svg>`.
- No navigation behaviour behind the subtitle or avatar tap (see Open Questions Q2).
- No backend, socket, or type changes.

### Selected Figma frames

The Figma MCP server failed to connect this session (`CONNECT_TIMEOUT`), so the frames
below could not be inspected live. They are taken from the backlog entry and from the
design references already baked into the repo docs. Exact pixel/spacing values are
therefore sourced from the written spec, not re-measured — see Open Questions Q1.

| Frame / layer | Node id | Source |
|---|---|---|
| WhatsApp Chat (conversation screen) | `0:8257` | backlog Figma URL for this task |
| Contact Actions (the top bar itself) | `0:8435` | `.doc/product-definition.md` Screen 2 + `.claude/rules/ui-and-styling.md` |

---

## Assumptions

1. The `Conversation` object already carries everything the bar needs — `name` and
   `avatar_url` (`frontend/src/types/index.ts`). No new data is fetched.
2. The subtitle is the literal string `tap here for contact info`, rendered as static
   text in v1 — matching the product definition wording exactly.
3. The call buttons and the subtitle are **visual only** in v1, consistent with how the
   product definition treats the call buttons ("calling is out of scope").
4. Icons remain inline `<svg>` with `currentColor`, following the search icon precedent
   in `App.tsx`; no library is added.
5. The light bar uses dark foreground glyphs/text (the WhatsApp Contact Actions bar is
   light with dark controls), not the white-on-green treatment being removed.
6. This is a visual refactor: no change to how messages load, send, search, or to the
   typing indicator.

---

## Open Questions

**Q1 — Figma frames could not be inspected (server timed out). Proceed from the written
spec?**
The PRD Screen 2 description and `ui-and-styling.md` both describe this bar concretely
(light `#F6F6F6`, back chevron, avatar, name, `tap here for contact info` subtitle,
video + voice buttons). Exact spacing, icon shapes, and font sizes are not measured.
*Recommended:* **Yes — build to the written spec**, keeping spacing/sizing consistent
with the existing header, and have the presenter eyeball it against Figma node `0:8257`
at the approval gate. If the Figma server is back before approval, the orchestrator can
re-inspect and tighten the values before the Frontend Agent starts.

**Q2 — Is the `tap here for contact info` subtitle (or the avatar) tappable in this task?**
WhatsApp opens a Contact Info screen on tap, but that screen is a separate backlog item
(`contact info page`, node `0:9486`, marked `stack:full`).
*Recommended:* **No — static text in v1.** Wiring navigation needs the Contact Info
screen, which does not exist yet and is out of this frontend-only task's scope. Recorded
as a follow-up below.

**Q3 — Keep the back chevron, or drop it since the phone-frame shell has no OS back?**
*Recommended:* **Keep it.** `onBack` is the only way back to the chat list in this
single-column shell (`App.tsx` toggles on `active`), so the chevron must stay and stay
wired.

**Q4 — Any hover/pressed affordance on the call buttons given they do nothing?**
*Recommended:* a light `hover:opacity`/`active` cue only, with a real `<button>` element
and `aria-label`, so they read as controls to assistive tech without implying a working
call. No `onClick`.

### Follow-up (not this task)

- A `stack:full` task should make the subtitle/avatar open the **Contact Info** page
  (backlog: `contact info page`, node `0:9486`). That is where presence/contact detail
  data and routing would live; this frontend-only task deliberately stops at static text.

---

## Steps

### Phase 1 — Frontend implementation (Frontend Agent)

1. Create `frontend/src/components/ConversationTopBar.tsx`: a presentational component
   taking `{ name, avatarUrl, onBack }`, rendering the light `#F6F6F6` bar with back
   chevron, avatar, name, `tap here for contact info` subtitle, and the two
   `aria-label`led call buttons (inline `<svg>`, no handlers).
2. In `frontend/src/components/ChatConversation.tsx`, replace the existing
   `bg-[#075E54]` header block (and its "online" dot) with
   `<ConversationTopBar name={conversation.name} avatarUrl={conversation.avatar_url} onBack={onBack} />`.
3. Keep every other element of `ChatConversation` unchanged.
4. Follow `.claude/rules/code-style.md` (no trailing semicolons) and
   `ui-and-styling.md` (Tailwind utilities only, no new `.css`, no inline styles, no new
   deps).

### Phase 2 — Tests (Frontend Agent, `writing-tests` skill)

1. Unit: `frontend/tests/unit/ConversationTopBar.test.tsx` —
   - renders the contact name and the `tap here for contact info` subtitle,
   - renders the avatar with the passed `avatarUrl`,
   - clicking the back control calls `onBack`,
   - the video-call and voice-call controls are present and labelled,
   - the removed "online" text is **not** present.
2. e2e: extend `frontend/tests/e2e/chat.spec.ts` (or a sibling spec) to assert that,
   after opening a conversation, the light top bar shows the contact name and the
   subtitle and that Back returns to the chat list.

### Phase 3 — QA (QA Agent)

Run the Validation checklist against this plan and the acceptance criteria in
`.doc/product-definition.md`.

---

## Validation

Each item is provable by a test or a command.

- [ ] `ConversationTopBar` renders the contact `name` and the exact subtitle
      `tap here for contact info` — unit test.
- [ ] The avatar renders with `src` equal to the passed `avatarUrl` — unit test.
- [ ] Clicking Back invokes `onBack` — unit test.
- [ ] Video-call and voice-call controls exist with `aria-label`s and have no click
      handler wired — unit test.
- [ ] The old "online" presence text/dot no longer renders in the conversation header —
      unit test asserting its absence.
- [ ] The conversation bar background is the light `#F6F6F6` surface, not `#075E54`;
      the **chat-list** header in `App.tsx` is still `#075E54` — code assertion / review.
- [ ] No new `.css` file, no inline `style`, and no new npm dependency were added —
      `git diff` review + `frontend/package.json` unchanged.
- [ ] Opening a conversation shows the top bar with name + subtitle, and Back returns to
      the list — Playwright e2e (AC-2 path, no reload → AC-3 unaffected).
- [ ] `cd frontend && npm test` passes (AC-8).
- [ ] `cd frontend && npm run build` is clean.
- [ ] `cd frontend && npm run test:e2e` passes (existing specs still green).
- [ ] Bar looks correct at 375px and 1280px widths (AC-8 / F8) — manual check in the
      phone-frame shell.
- [ ] `node verify-guardrails.mjs` passes — standing boundary check; this task changes
      no hook.

---

## Risks

| Risk | Mitigation |
|------|-----------|
| Figma not inspected live, so spacing/icons may drift from the real frame | Build to the documented spec, match the existing header's sizing, presenter verifies against node `0:8257` at the approval gate; re-inspect if the Figma server recovers first |
| Someone "fixes" the chat-list header to match the new light bar | Scope section and a Validation item both state the chat-list header stays `#075E54`; the Figma exception is this surface only |
| Dark icons on a light bar lose the WhatsApp feel | Reuse the existing palette and the inline-svg icon style; keep the avatar and layout proportions identical to today's header |
| Removing the "online" dot looks like lost functionality | It is intentional per the product definition — the subtitle replaces decorative presence; noted in Scope and Assumptions |
| Subtitle implies a tap target that does nothing | Rendered as plain text in v1; the tappable Contact Info behaviour is a recorded `stack:full` follow-up (node `0:9486`) |
| Frontend Agent strays outside `frontend/**` | `.claude/hooks/enforce-agent-boundaries.js` blocks writes outside the role's paths via `AGENT_ROLE` |

---

## Rollout Order

1. **Q1–Q4 answered** at the approval gate (all have recommended defaults; none block a
   start if the defaults are accepted).
2. **Frontend**: `ConversationTopBar.tsx`, swap it into `ChatConversation.tsx`.
3. **Frontend**: unit + e2e tests.
4. **QA**: full Validation checklist.

Frontend-only task — no Backend Agent runs (no `stack:full` marker).

---

## Rollback

1. Delete `frontend/src/components/ConversationTopBar.tsx` and its test.
2. Restore the previous `bg-[#075E54]` header block (with the back chevron, avatar,
   name, and "online" dot) inside `frontend/src/components/ChatConversation.tsx`.
3. Revert the e2e spec additions.

No data, schema, or socket changes were made, so there is nothing else to undo.

---

## Approval Gate

**Please review this plan. Type APPROVED to proceed, or provide feedback to revise.**
Q1 (build to the written spec because the Figma server was unreachable) and Q2 (static
subtitle vs. a tap target) are the two worth a glance before the Frontend Agent starts;
both have recommended defaults.
