import { describe, it, expect } from "vitest"
import { formatDaySeparator, groupMessagesByDay } from "../../src/lib/messageGroups"
import type { Message } from "../../src/types"

// QA adversarial pass for plan 008. These probe the helper's stated contract —
// "assume chronological input, insert boundaries only, never sort or merge" —
// and the calendar edges (local midnight, month/year rollover) the happy-path
// suite does not exercise.

const NOW = new Date(2026, 10, 30, 12, 0, 0) // 2026-11-30 local noon

function at(id: string, d: Date): Message {
  return {
    id,
    conversation_id: "conv-1",
    sender_id: "alice",
    sender_name: "Alice",
    content: `message ${id}`,
    created_at: d.toISOString(),
  }
}

describe("groupMessagesByDay — adversarial", () => {
  it("never sorts: out-of-order input splits at every day change, so a day can repeat", () => {
    // today, then yesterday, then today again — a regression that silently sorted
    // or merged non-adjacent same-day runs would collapse this to 2 groups.
    const messages = [
      at("a", new Date(2026, 10, 30, 9)), // today
      at("b", new Date(2026, 10, 29, 9)), // yesterday
      at("c", new Date(2026, 10, 30, 10)), // today again
    ]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups.map((g) => g.label)).toEqual(["Today", "Yesterday", "Today"])
    expect(groups.map((g) => g.messages.map((m) => m.id))).toEqual([["a"], ["b"], ["c"]])
  })

  it("keeps a full local day (00:00 and 23:59) in one group and splits at midnight", () => {
    const messages = [
      at("prev", new Date(2026, 10, 28, 23, 59)), // 28th, late
      at("open", new Date(2026, 10, 29, 0, 0)), // 29th, local midnight
      at("close", new Date(2026, 10, 29, 23, 59)), // 29th, one minute to midnight
    ]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups).toHaveLength(2)
    expect(groups[0].messages.map((m) => m.id)).toEqual(["prev"])
    expect(groups[1].messages.map((m) => m.id)).toEqual(["open", "close"])
    expect(groups[1].label).toBe("Yesterday")
  })

  it("splits across a year boundary with correctly formatted dated chips", () => {
    const messages = [
      at("nye", new Date(2025, 11, 31, 22)), // 31 Dec 2025
      at("nyd", new Date(2026, 0, 1, 1)), // 01 Jan 2026
    ]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups.map((g) => g.label)).toEqual(["31/12/2025", "01/01/2026"])
  })
})

describe("formatDaySeparator — adversarial", () => {
  it("zero-pads single-digit day and month", () => {
    const iso = new Date(2026, 0, 3, 8).toISOString() // 3 Jan 2026
    expect(formatDaySeparator(iso, NOW)).toBe("03/01/2026")
  })

  it("does not treat tomorrow as Today or Yesterday", () => {
    const iso = new Date(2026, 11, 1, 8).toISOString() // 1 Dec 2026, day after NOW
    expect(formatDaySeparator(iso, NOW)).toBe("01/12/2026")
  })
})
