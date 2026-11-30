import { render, screen, fireEvent } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"
import { ConversationTopBar } from "../../src/components/ConversationTopBar"

const base = {
  name: "Martha Craig",
  avatarUrl: "https://example.com/martha.png",
  onBack: () => {},
}

describe("ConversationTopBar", () => {
  it("renders the contact name", () => {
    render(<ConversationTopBar {...base} />)
    expect(screen.getByText("Martha Craig")).toBeTruthy()
  })

  it("renders the static 'tap here for contact info' subtitle", () => {
    render(<ConversationTopBar {...base} />)
    expect(screen.getByText("tap here for contact info")).toBeTruthy()
  })

  it("renders the avatar with the passed avatarUrl", () => {
    render(<ConversationTopBar {...base} />)
    const avatar = screen.getByAltText("Martha Craig") as HTMLImageElement
    expect(avatar.src).toBe("https://example.com/martha.png")
  })

  it("calls onBack when the back control is clicked", () => {
    const onBack = vi.fn()
    render(<ConversationTopBar {...base} onBack={onBack} />)
    fireEvent.click(screen.getByLabelText("Back"))
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it("renders labelled video-call and voice-call controls", () => {
    render(<ConversationTopBar {...base} />)
    expect(screen.getByLabelText("Video call")).toBeTruthy()
    expect(screen.getByLabelText("Voice call")).toBeTruthy()
  })

  it("does not wire a handler on the call buttons (clicking them is inert)", () => {
    const onBack = vi.fn()
    render(<ConversationTopBar {...base} onBack={onBack} />)
    fireEvent.click(screen.getByLabelText("Video call"))
    fireEvent.click(screen.getByLabelText("Voice call"))
    // The only wired action on the bar is onBack; the call buttons are visual.
    expect(onBack).not.toHaveBeenCalled()
  })

  it("does not render the removed 'online' presence text", () => {
    render(<ConversationTopBar {...base} />)
    expect(screen.queryByText("online")).toBeNull()
  })

  it("renders the light #F6F6F6 surface, not the app green", () => {
    const { container } = render(<ConversationTopBar {...base} />)
    expect(container.querySelector(".bg-\\[\\#F6F6F6\\]")).toBeTruthy()
    expect(container.querySelector(".bg-\\[\\#075E54\\]")).toBeNull()
  })

  it("invokes onOpenInfo when the name/subtitle region is tapped", () => {
    const onOpenInfo = vi.fn()
    render(<ConversationTopBar {...base} onOpenInfo={onOpenInfo} />)
    fireEvent.click(screen.getByLabelText("Contact info"))
    expect(onOpenInfo).toHaveBeenCalledTimes(1)
  })

  it("exposes the name inside the Contact info control", () => {
    const onOpenInfo = vi.fn()
    render(<ConversationTopBar {...base} onOpenInfo={onOpenInfo} />)
    // The avatar + name region is the single clickable that opens Contact Info.
    const control = screen.getByLabelText("Contact info")
    expect(control.textContent).toContain("Martha Craig")
    expect(screen.getByText("Martha Craig").className).toContain("truncate")
  })

  it("renders normally and exposes no Contact info control when onOpenInfo is omitted", () => {
    render(<ConversationTopBar {...base} />)
    expect(screen.queryByLabelText("Contact info")).toBeNull()
    // Existing behaviour is intact: name, subtitle and the single avatar still render.
    expect(screen.getByText("Martha Craig")).toBeTruthy()
    expect(screen.getByText("tap here for contact info")).toBeTruthy()
    expect(document.querySelectorAll("img").length).toBe(1)
  })
})
