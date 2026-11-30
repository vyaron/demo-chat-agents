import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { ContactInfo } from "../../src/components/ContactInfo"
import type { Conversation } from "../../src/types"

// Adversarial pass (QA): try to break the Contact Info page with a 404 from the
// enrichment fetch, a malformed created_at, a hostile name, and rapid Back clicks.
// The extra fields are display-only chrome, so the page must degrade gracefully —
// name + avatar always render and nothing throws.
const base: Conversation = {
  id: "c1",
  name: "Martha Craig",
  avatar_url: "https://example.com/martha.png",
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("ContactInfo — adversarial", () => {
  it("renders name + avatar and omits the extra lines when the fetch 404s", async () => {
    // r.ok is false, so json() is never read and no extra line is populated.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 404, json: () => Promise.reject(new Error("no body")) })
    )
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    await waitFor(() => expect(screen.getByText("Martha Craig")).toBeTruthy())
    expect(screen.getByAltText("Martha Craig")).toBeTruthy()
    expect(screen.queryByTestId("contact-phone")).toBeNull()
    expect(screen.queryByTestId("contact-about")).toBeNull()
    expect(screen.queryByTestId("contact-start-date")).toBeNull()
  })

  it("does not render a start-date node for a malformed created_at", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            id: "c1",
            name: "Martha Craig",
            avatar_url: "https://example.com/martha.png",
            phone: "+1 202 555 0181",
            about: null,
            created_at: "not-a-real-date",
          }),
      })
    )
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    // The phone line proves the fetch resolved; the bad date must be dropped silently.
    await screen.findByTestId("contact-phone")
    expect(screen.queryByTestId("contact-start-date")).toBeNull()
  })

  it("escapes a hostile name and keeps a single avatar img", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})))
    const hostile = "<img src=x onerror=alert(1)>Martha"
    render(<ContactInfo conversation={{ ...base, name: hostile }} onBack={() => {}} />)

    expect(screen.getByText(hostile)).toBeTruthy()
    // Only the avatar img exists — the name is inert text, not parsed markup.
    expect(document.querySelectorAll("img").length).toBe(1)
  })

  it("fires onBack once per click under rapid repeated clicking", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})))
    const onBack = vi.fn()
    render(<ContactInfo conversation={base} onBack={onBack} />)

    const back = screen.getByLabelText("Back")
    for (let i = 0; i < 10; i++) fireEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(10)
  })
})
