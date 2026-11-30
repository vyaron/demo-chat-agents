import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { ChatList } from "../../src/components/ChatList"
import type { Conversation } from "../../src/types"

const martin: Conversation = {
  id: "c1",
  name: "Martin Randolph",
  avatar_url: "https://example.com/martin.png",
  last_message: "See you soon",
  last_message_at: "2026-10-26T12:00:00.000Z",
}

const andrew: Conversation = {
  id: "c2",
  name: "Andrew Parker",
  avatar_url: "https://example.com/andrew.png",
  last_message: "On my way",
}

// Stub fetch to resolve each call with the next queued body, in order.
// This lets a test assert the mount (plain) fetch then the debounced (?q=) fetch.
function mockFetchSequence(...bodies: unknown[]) {
  let call = 0
  const fn = vi.fn().mockImplementation(() => {
    const body = bodies[Math.min(call, bodies.length - 1)]
    call += 1
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
  })
  vi.stubGlobal("fetch", fn)
  return fn
}

// The URL string passed to the most recent fetch call.
function lastUrl(fn: ReturnType<typeof vi.fn>) {
  return String(fn.mock.calls[fn.mock.calls.length - 1][0])
}

describe("ChatList", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("fetches the plain route with no q when the query is blank", async () => {
    const fetchFn = mockFetchSequence([martin, andrew])
    render(<ChatList query="" onSelect={vi.fn()} />)

    await screen.findByText("Martin Randolph")
    expect(lastUrl(fetchFn)).toContain("/api/conversations")
    expect(lastUrl(fetchFn)).not.toContain("?q=")
    expect(screen.getAllByTestId("conversation-item")).toHaveLength(2)
  })

  it("requests ?q= with the debounced, encoded term and renders the returned rows", async () => {
    // Mount fetch returns both; the debounced ?q= fetch returns only the match.
    const fetchFn = mockFetchSequence([martin, andrew], [martin])
    const { rerender } = render(<ChatList query="" onSelect={vi.fn()} />)
    await screen.findByText("Martin Randolph")

    // Typing is a new query prop from the controlled input in App.
    rerender(<ChatList query="mar tin" onSelect={vi.fn()} />)

    await waitFor(() => expect(lastUrl(fetchFn)).toContain("/api/conversations?q=mar%20tin"))
    await waitFor(() => expect(screen.getAllByTestId("conversation-item")).toHaveLength(1))
    expect(screen.getByText("Martin Randolph")).toBeTruthy()
    expect(screen.queryByText("Andrew Parker")).toBeNull()
  })

  it("renders 'No conversations found' when a non-blank query returns zero rows", async () => {
    const fetchFn = mockFetchSequence([martin, andrew], [])
    const { rerender } = render(<ChatList query="" onSelect={vi.fn()} />)
    await screen.findByText("Martin Randolph")

    rerender(<ChatList query="zzz" onSelect={vi.fn()} />)

    await waitFor(() => expect(lastUrl(fetchFn)).toContain("?q=zzz"))
    expect(await screen.findByText("No conversations found")).toBeTruthy()
    expect(screen.queryByText("No conversations yet")).toBeNull()
  })

  it("renders 'No conversations yet' when a blank query returns zero rows", async () => {
    mockFetchSequence([])
    render(<ChatList query="" onSelect={vi.fn()} />)

    expect(await screen.findByText("No conversations yet")).toBeTruthy()
    expect(screen.queryByText("No conversations found")).toBeNull()
  })

  it("calls onSelect with the conversation when a row is clicked", async () => {
    mockFetchSequence([martin, andrew])
    const onSelect = vi.fn()
    render(<ChatList query="" onSelect={onSelect} />)

    const rows = await screen.findAllByTestId("conversation-item")
    fireEvent.click(rows[0])
    expect(onSelect).toHaveBeenCalledWith(martin)
  })

  it("shows the error state when the fetch response is not ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, json: () => Promise.resolve({}) })
    )
    render(<ChatList query="" onSelect={vi.fn()} />)

    expect(await screen.findByText("Failed to load conversations")).toBeTruthy()
  })
})
