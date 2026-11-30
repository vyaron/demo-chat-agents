import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { ContactInfo } from "../../src/components/ContactInfo"
import type { Conversation } from "../../src/types"

const base: Conversation = {
  id: "c1",
  name: "Martha Craig",
  avatar_url: "https://example.com/martha.png",
}

// Resolve the GET /api/conversations/:id fetch with the given JSON body.
function mockFetchOnce(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve(body) })
  )
}

describe("ContactInfo", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("renders the name and avatar from props before the fetch resolves", () => {
    // A pending fetch never settles, so only the prop-seeded content is on screen.
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})))
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    expect(screen.getByText("Martha Craig")).toBeTruthy()
    const avatar = screen.getByAltText("Martha Craig") as HTMLImageElement
    expect(avatar.src).toBe("https://example.com/martha.png")
    // No extra lines yet — nothing to flash.
    expect(screen.queryByTestId("contact-phone")).toBeNull()
    expect(screen.queryByTestId("contact-about")).toBeNull()
  })

  it("renders phone, about, and the formatted start date after the fetch", async () => {
    const iso = "2018-12-18T12:00:00.000Z"
    mockFetchOnce({
      id: "c1",
      name: "Martha Craig",
      avatar_url: "https://example.com/martha.png",
      phone: "+1 202 555 0181",
      about: "Design adds value faster, than it adds cost",
      created_at: iso,
    })
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    expect(await screen.findByText("+1 202 555 0181")).toBeTruthy()
    expect(screen.getByText("Design adds value faster, than it adds cost")).toBeTruthy()

    const expectedDate = new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
    const dateNode = screen.getByTestId("contact-start-date")
    expect(dateNode.textContent).toBe(expectedDate)
    // MMM D, YYYY shape (e.g. "Dec 18, 2018").
    expect(dateNode.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/)
  })

  it("omits the phone and about lines when the fetch returns them null", async () => {
    mockFetchOnce({
      id: "c1",
      name: "Martha Craig",
      avatar_url: "https://example.com/martha.png",
      phone: null,
      about: null,
      created_at: "2018-12-18T12:00:00.000Z",
    })
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    // The start date still arrives, so the fetch has resolved by the time we assert.
    await screen.findByTestId("contact-start-date")
    expect(screen.queryByTestId("contact-phone")).toBeNull()
    expect(screen.queryByTestId("contact-about")).toBeNull()
  })

  it("still renders name and avatar when the fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")))
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    await waitFor(() => expect(screen.getByText("Martha Craig")).toBeTruthy())
    expect(screen.queryByTestId("contact-phone")).toBeNull()
  })

  it("calls onBack when the Back control is clicked", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})))
    const onBack = vi.fn()
    render(<ContactInfo conversation={base} onBack={onBack} />)

    fireEvent.click(screen.getByLabelText("Back"))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it("renders the Contact Info title and the settings rows as visual-only chrome", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})))
    render(<ContactInfo conversation={base} onBack={() => {}} />)

    expect(screen.getByText("Contact Info")).toBeTruthy()
    expect(screen.getByText("Media, Links, and Docs")).toBeTruthy()
    expect(screen.getByText("Chat Search")).toBeTruthy()
    expect(screen.getByText("Encryption")).toBeTruthy()
    // Action buttons exist but carry no click handler — they are labelled chrome.
    expect(screen.getByLabelText("Audio call")).toBeTruthy()
    expect(screen.getByLabelText("Video call")).toBeTruthy()
  })
})
