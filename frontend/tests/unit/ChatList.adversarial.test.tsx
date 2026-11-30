import { render, screen, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { ChatList } from "../../src/components/ChatList"
import type { Conversation } from "../../src/types"

// QA adversarial pass for the conversations-search filter (plan 006). These try to
// break the new debounced ?q= fetch path, not just re-run the happy path.

const martin: Conversation = {
  id: "c1",
  name: "Martin Randolph",
  avatar_url: "https://example.com/martin.png",
  last_message: "See you soon",
}

const andrew: Conversation = {
  id: "c2",
  name: "Andrew Parker",
  avatar_url: "https://example.com/andrew.png",
  last_message: "On my way",
}

function lastUrl(fn: ReturnType<typeof vi.fn>) {
  return String(fn.mock.calls[fn.mock.calls.length - 1][0])
}

// A fetch mock whose responses are resolved by hand, so a test can force them to
// settle OUT OF ORDER — the classic search race where a slow early request lands
// after a fast later one and would clobber the newer, correct result.
function deferredFetch() {
  const pending: { url: string; resolve: (rows: Conversation[]) => void }[] = []
  const fn = vi.fn((url: unknown) =>
    new Promise((resolve) => {
      pending.push({
        url: String(url),
        resolve: (rows) => resolve({ ok: true, json: () => Promise.resolve(rows) }),
      })
    })
  )
  vi.stubGlobal("fetch", fn)
  function settle(match: string, rows: Conversation[]) {
    // Resolve the most recent pending request whose URL contains `match`.
    const entry = [...pending].reverse().find((p) => p.url.includes(match))
    if (!entry) throw new Error(`no pending fetch matching ${match}; saw ${pending.map((p) => p.url)}`)
    entry.resolve(rows)
  }
  return { fn, settle }
}

describe("ChatList — adversarial", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("a whitespace-only query hits the plain route, not ?q=%20", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([martin, andrew]) })
    vi.stubGlobal("fetch", fetchFn)
    const { rerender } = render(<ChatList query="" onSelect={vi.fn()} />)
    await screen.findByText("Martin Randolph")

    rerender(<ChatList query="    " onSelect={vi.fn()} />)

    // Give the debounce time to fire; it must resolve the trimmed-blank query to
    // the plain route rather than requesting a query of encoded spaces.
    await new Promise((r) => setTimeout(r, 350))
    expect(lastUrl(fetchFn)).not.toContain("?q=")
    expect(screen.getAllByTestId("conversation-item")).toHaveLength(2)
  })

  it("URL-encodes reserved characters in the term (& # % and space)", async () => {
    const fetchFn = vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve([]) })
    vi.stubGlobal("fetch", fetchFn)
    const { rerender } = render(<ChatList query="" onSelect={vi.fn()} />)
    await screen.findByText("No conversations yet")

    rerender(<ChatList query="a&b #c%d" onSelect={vi.fn()} />)

    await waitFor(() => expect(lastUrl(fetchFn)).toContain("?q="))
    const url = lastUrl(fetchFn)
    // Reserved characters must be percent-encoded, never passed raw into the URL.
    expect(url).toContain("?q=a%26b%20%23c%25d")
    expect(url).not.toContain("a&b")
    expect(url).not.toContain("#c")
  })

  it("a slow earlier response does not clobber a newer one (stale-response race)", async () => {
    const { settle } = deferredFetch()
    const { rerender } = render(<ChatList query="" onSelect={vi.fn()} />)

    // Resolve the mount fetch with the full list.
    await waitFor(() => expect(screen.getByText(/Loading chats/i)).toBeTruthy())
    settle("/api/conversations", [martin, andrew])
    await screen.findByText("Martin Randolph")

    // Type "mar"; let its debounce elapse so the "mar" request actually goes out
    // (and is left hanging). Then refine to "andr" after its own debounce window,
    // so BOTH requests are genuinely in flight at once.
    rerender(<ChatList query="mar" onSelect={vi.fn()} />)
    await waitFor(() => expect((globalThis.fetch as any).mock.calls.some((c: any[]) => String(c[0]).includes("q=mar"))).toBe(true))

    rerender(<ChatList query="andr" onSelect={vi.fn()} />)

    // The later request ("andr") settles FIRST with Andrew...
    await waitFor(() => expect((globalThis.fetch as any).mock.calls.some((c: any[]) => String(c[0]).includes("q=andr"))).toBe(true))
    settle("q=andr", [andrew])
    await screen.findByText("Andrew Parker")

    // ...then the stale earlier "mar" request lands late with Martin. A correct
    // implementation ignores it (its effect was cancelled on cleanup).
    settle("q=mar", [martin])

    // Give any erroneous setState a tick to flush, then assert the newer result held.
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByText("Andrew Parker")).toBeTruthy()
    expect(screen.queryByText("Martin Randolph")).toBeNull()
  })
})
