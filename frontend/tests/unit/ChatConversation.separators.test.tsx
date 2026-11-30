import { render, screen, waitFor } from "@testing-library/react"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { ChatConversation } from "../../src/components/ChatConversation"
import type { Conversation, Message } from "../../src/types"

// The socket is an unstable external dependency here — stub the whole module so
// mounting the thread does not open a real connection. The handlers registered
// via `on` are never fired in this test; we only exercise the fetched history.
vi.mock("../../src/lib/socket", () => {
  const socket = { on: vi.fn(), off: vi.fn(), emit: vi.fn() }
  return {
    getSocket: () => socket,
    joinRoom: vi.fn(),
    leaveRoom: vi.fn(),
    sendSocketMessage: vi.fn(),
    emitTyping: vi.fn(),
  }
})

const NOW = new Date(2026, 10, 30, 12, 0, 0) // 2026-11-30 local noon

const conversation: Conversation = {
  id: "c1",
  name: "Martin Randolph",
  avatar_url: "https://example.com/martin.png",
}

function msg(id: string, day: number, content: string): Message {
  return {
    id,
    conversation_id: "c1",
    sender_id: "alice",
    sender_name: "Alice",
    content,
    created_at: new Date(2026, 10, day, 9).toISOString(),
  }
}

// Messages spanning yesterday (29th) and today (30th), in chronological order.
const history: Message[] = [
  msg("m1", 29, "yesterday first"),
  msg("m2", 29, "yesterday second"),
  msg("m3", 30, "today only"),
]

describe("ChatConversation date separators", () => {
  beforeEach(() => {
    // jsdom has no scrollIntoView; the thread's bottomRef effect calls it.
    Element.prototype.scrollIntoView = vi.fn()
    // Pin only Date so "Today"/"Yesterday" are deterministic; leave real timers
    // so waitFor and the fetch microtasks still resolve.
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(NOW)
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(history) })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it("renders one 'Yesterday' and one 'Today' chip, each above its day's bubbles", async () => {
    render(<ChatConversation conversation={conversation} onBack={() => {}} />)

    await waitFor(() => expect(screen.getAllByTestId("date-separator")).toHaveLength(2))

    const separators = screen.getAllByTestId("date-separator")
    expect(separators.map((s) => s.textContent)).toEqual(["Yesterday", "Today"])

    // The bubbles themselves are unchanged — all three render, in order.
    const bubbles = screen.getAllByTestId("message-bubble")
    expect(bubbles).toHaveLength(3)
    expect(screen.getByText("yesterday first")).toBeTruthy()
    expect(screen.getByText("today only")).toBeTruthy()

    // DOM order: Yesterday chip, its two bubbles, Today chip, its one bubble.
    const list = screen.getByTestId("message-list")
    const rows = Array.from(
      list.querySelectorAll("[data-testid='date-separator'], [data-testid='message-bubble']")
    ).map((el) => el.textContent)
    expect(rows).toEqual([
      "Yesterday",
      expect.stringContaining("yesterday first"),
      expect.stringContaining("yesterday second"),
      "Today",
      expect.stringContaining("today only"),
    ])
  })

  it("shows a single 'Today' chip for a same-day thread", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([msg("only", 30, "hi today")]),
      })
    )

    render(<ChatConversation conversation={conversation} onBack={() => {}} />)

    await waitFor(() => expect(screen.getAllByTestId("date-separator")).toHaveLength(1))
    expect(screen.getByTestId("date-separator").textContent).toBe("Today")
  })
})
