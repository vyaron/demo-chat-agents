import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import App from "../../src/App"
import type { Conversation } from "../../src/types"

const martin: Conversation = {
  id: "c1",
  name: "Martin Randolph",
  avatar_url: "https://example.com/martin.png",
}

function mockFetch() {
  const fn = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve([martin]),
  })
  vi.stubGlobal("fetch", fn)
  return fn
}

function lastUrl(fn: ReturnType<typeof vi.fn>) {
  return String(fn.mock.calls[fn.mock.calls.length - 1][0])
}

describe("App search input", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("is controlled — typing updates its value and drives the ?q= request", async () => {
    const fetchFn = mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    await waitFor(() => expect(input).toBeTruthy())

    fireEvent.change(input, { target: { value: "martin" } })
    // Controlled: the DOM value reflects the state immediately.
    expect(input.value).toBe("martin")

    // After the debounce, the list fetches the filtered route with the term.
    await waitFor(() => expect(lastUrl(fetchFn)).toContain("/api/conversations?q=martin"))
  })
})
