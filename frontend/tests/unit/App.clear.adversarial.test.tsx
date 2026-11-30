import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import App from "../../src/App"

// Adversarial coverage for the chat-list search clear button (CHA-132).
// These try to break the affordance: whitespace-only input, rapid repeat
// cycles, long/malformed input, and the accessibility contract.

function mockFetch() {
  const fn = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve([]),
  })
  vi.stubGlobal("fetch", fn)
  return fn
}

describe("App search clear button — adversarial", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows the × for a whitespace-only box and clearing empties it (plan Q1)", () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    // A box holding only spaces is visibly non-empty, so the × must offer to clear it.
    fireEvent.change(input, { target: { value: "   " } })
    expect(input.value).toBe("   ")
    expect(screen.getByTestId("search-clear")).toBeTruthy()

    fireEvent.click(screen.getByTestId("search-clear"))
    expect(input.value).toBe("")
    expect(screen.queryByTestId("search-clear")).toBeNull()
  })

  it("survives rapid type → clear → retype → clear cycles without stale buttons", () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement

    for (let i = 0; i < 5; i++) {
      fireEvent.change(input, { target: { value: `term${i}` } })
      expect(screen.getByTestId("search-clear")).toBeTruthy()
      fireEvent.click(screen.getByTestId("search-clear"))
      expect(input.value).toBe("")
      // The button must disappear after every clear — no stale duplicate left behind.
      expect(screen.queryByTestId("search-clear")).toBeNull()
      expect(document.activeElement).toBe(input)
    }
  })

  it("clears a long, malformed/unicode query in one click", () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    const nasty = "  <script>alert(1)</script> 💬🙂 " + "a".repeat(500)
    fireEvent.change(input, { target: { value: nasty } })
    expect(input.value).toBe(nasty)
    expect(screen.getByTestId("search-clear")).toBeTruthy()

    fireEvent.click(screen.getByTestId("search-clear"))
    expect(input.value).toBe("")
    expect(screen.queryByTestId("search-clear")).toBeNull()
  })

  it("exposes an accessible, non-submitting clear control", () => {
    mockFetch()
    render(<App />)

    const input = screen.getByTestId("search-input") as HTMLInputElement
    fireEvent.change(input, { target: { value: "x" } })

    const clear = screen.getByTestId("search-clear") as HTMLButtonElement
    // type="button" so it never submits a surrounding form; labelled for screen readers.
    expect(clear.getAttribute("type")).toBe("button")
    expect(clear.getAttribute("aria-label")).toBe("Clear search")
  })
})
