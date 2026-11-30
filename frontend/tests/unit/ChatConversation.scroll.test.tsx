import { render, screen, waitFor, fireEvent } from "@testing-library/react"
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { ChatConversation } from "../../src/components/ChatConversation"
import type { Conversation, Message } from "../../src/types"

// Stub the socket module so mounting the thread does not open a real connection.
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

const conversation: Conversation = {
  id: "c1",
  name: "Martin Randolph",
  avatar_url: "https://example.com/martin.png",
}

const history: Message[] = Array.from({ length: 5 }, (_, i) => ({
  id: `m${i}`,
  conversation_id: "c1",
  sender_id: "alice",
  sender_name: "Alice",
  content: `message ${i}`,
  created_at: new Date(2026, 10, 30, 9, i).toISOString(),
}))

// jsdom has no layout, so pin the scroll metrics the component reads.
function setScrollMetrics(el: HTMLElement, m: { scrollHeight: number; clientHeight: number; scrollTop: number }) {
  Object.defineProperty(el, "scrollHeight", { configurable: true, value: m.scrollHeight })
  Object.defineProperty(el, "clientHeight", { configurable: true, value: m.clientHeight })
  Object.defineProperty(el, "scrollTop", { configurable: true, writable: true, value: m.scrollTop })
}

async function renderLoaded() {
  render(<ChatConversation conversation={conversation} onBack={() => {}} />)
  await waitFor(() => expect(screen.getAllByTestId("message-bubble")).toHaveLength(5))
  return screen.getByTestId("message-list")
}

describe("ChatConversation scroll-to-bottom button", () => {
  beforeEach(() => {
    // jsdom has no scrollIntoView; the thread's bottomRef effect calls it.
    Element.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(history) })
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("is absent on mount while the list is at the bottom", async () => {
    await renderLoaded()
    expect(screen.queryByTestId("scroll-to-bottom")).toBeNull()
  })

  it("appears when scrolled up past the threshold and is a labelled button", async () => {
    const list = await renderLoaded()
    setScrollMetrics(list, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 })
    fireEvent.scroll(list)

    const button = await screen.findByTestId("scroll-to-bottom")
    expect(button.tagName).toBe("BUTTON")
    expect(button.getAttribute("type")).toBe("button")
    expect(button.getAttribute("aria-label")).toBe("Scroll to bottom")
  })

  it("stays hidden for a small nudge within the threshold", async () => {
    const list = await renderLoaded()
    // distance = 1000 - 500 - 400 = 100, under 120
    setScrollMetrics(list, { scrollHeight: 1000, clientHeight: 400, scrollTop: 500 })
    fireEvent.scroll(list)
    expect(screen.queryByTestId("scroll-to-bottom")).toBeNull()
  })

  it("smooth-scrolls to the bottom on click, then hides once back at the bottom", async () => {
    const list = await renderLoaded()
    const scrollTo = vi.fn()
    list.scrollTo = scrollTo as unknown as typeof list.scrollTo
    setScrollMetrics(list, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 })
    fireEvent.scroll(list)

    fireEvent.click(await screen.findByTestId("scroll-to-bottom"))
    expect(scrollTo).toHaveBeenCalledWith({ top: 1000, behavior: "smooth" })

    // The smooth scroll lands at the bottom and fires scroll events.
    setScrollMetrics(list, { scrollHeight: 1000, clientHeight: 400, scrollTop: 600 })
    fireEvent.scroll(list)
    await waitFor(() => expect(screen.queryByTestId("scroll-to-bottom")).toBeNull())
  })

  it("is not rendered while search is active, even when scrolled up", async () => {
    const list = await renderLoaded()
    fireEvent.change(screen.getByTestId("search-input"), { target: { value: "message" } })
    // Wait for the 300ms debounce to activate search mode (the input box hides).
    await waitFor(() => expect(screen.queryByTestId("message-input")).toBeNull())

    setScrollMetrics(list, { scrollHeight: 1000, clientHeight: 400, scrollTop: 0 })
    fireEvent.scroll(list)
    expect(screen.queryByTestId("scroll-to-bottom")).toBeNull()
  })
})
