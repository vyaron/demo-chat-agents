import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { ConversationTopBar } from "../../src/components/ConversationTopBar"

// Adversarial pass (QA): try to break the bar with empty/missing data, hostile
// input, rapid interaction, and a very long name. The bar is presentational, so
// it must degrade gracefully rather than throw.
describe("ConversationTopBar — adversarial", () => {
  it("renders without throwing when name and avatarUrl are empty strings", () => {
    const onBack = vi.fn()
    const { container } = render(
      <ConversationTopBar name="" avatarUrl="" onBack={onBack} />
    )
    // Back control still present and operable even with empty data.
    const back = screen.getByLabelText("Back")
    fireEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(1)
    // The light surface still renders.
    expect(container.querySelector(".bg-\\[\\#F6F6F6\\]")).toBeTruthy()
  })

  it("does not break HTML/script-like names (React escapes them, no injection)", () => {
    const hostile = "<img src=x onerror=alert(1)>Eve"
    render(<ConversationTopBar name={hostile} avatarUrl="x" onBack={() => {}} />)
    // The hostile string is rendered as inert text, not parsed as markup.
    expect(screen.getByText(hostile)).toBeTruthy()
    // No injected <img> from the name — the only <img> is the avatar.
    expect(document.querySelectorAll("img").length).toBe(1)
  })

  it("fires onBack once per click under rapid repeated clicking", () => {
    const onBack = vi.fn()
    render(<ConversationTopBar name="Ann" avatarUrl="a.png" onBack={onBack} />)
    const back = screen.getByLabelText("Back")
    for (let i = 0; i < 10; i++) fireEvent.click(back)
    expect(onBack).toHaveBeenCalledTimes(10)
  })

  it("keeps the subtitle and call controls present with a very long name", () => {
    const longName = "A".repeat(500)
    render(<ConversationTopBar name={longName} avatarUrl="a.png" onBack={() => {}} />)
    expect(screen.getByText("tap here for contact info")).toBeTruthy()
    expect(screen.getByLabelText("Video call")).toBeTruthy()
    expect(screen.getByLabelText("Voice call")).toBeTruthy()
    // Name node carries the truncate utility so an overlong name can't overflow.
    const nameNode = screen.getByText(longName)
    expect(nameNode.className).toContain("truncate")
  })
})
