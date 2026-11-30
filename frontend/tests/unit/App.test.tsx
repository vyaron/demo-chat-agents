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

describe("App search clear button", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("is not rendered while the search box is empty", async () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    await waitFor(() => expect(input).toBeTruthy())

    expect(input.value).toBe("")
    expect(screen.queryByTestId("search-clear")).toBeNull()
  })

  it("appears once the box has text", async () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    fireEvent.change(input, { target: { value: "ali" } })

    expect(screen.getByTestId("search-clear")).toBeTruthy()
  })

  it("empties the input value when clicked", async () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    fireEvent.change(input, { target: { value: "ali" } })
    expect(input.value).toBe("ali")

    fireEvent.click(screen.getByTestId("search-clear"))
    expect(input.value).toBe("")
    // And the button disappears again now that the box is empty.
    expect(screen.queryByTestId("search-clear")).toBeNull()
  })

  it("returns focus to the input after clearing", async () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    fireEvent.change(input, { target: { value: "ali" } })

    fireEvent.click(screen.getByTestId("search-clear"))
    expect(document.activeElement).toBe(input)
  })
})
