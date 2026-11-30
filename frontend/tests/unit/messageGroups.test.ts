import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { formatDaySeparator, groupMessagesByDay } from "../../src/lib/messageGroups"
import type { Message } from "../../src/types"

// A fixed "now" so Today/Yesterday are deterministic. Local noon avoids any
// day flipping from a timezone offset around midnight.
const NOW = new Date(2026, 10, 30, 12, 0, 0) // 2026-11-30 local

// Build a message whose created_at is a local wall-clock time on the given day.
function msg(id: string, year: number, month: number, day: number, hour = 9): Message {
  return {
    id,
    conversation_id: "conv-1",
    sender_id: "alice",
    sender_name: "Alice",
    content: `message ${id}`,
    created_at: new Date(year, month - 1, day, hour).toISOString(),
  }
}

describe("formatDaySeparator", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("returns 'Today' for a message dated today", () => {
    const iso = new Date(2026, 10, 30, 8).toISOString()
    expect(formatDaySeparator(iso)).toBe("Today")
  })

  it("returns 'Yesterday' for a message dated the previous local day", () => {
    const iso = new Date(2026, 10, 29, 23).toISOString()
    expect(formatDaySeparator(iso)).toBe("Yesterday")
  })

  it("returns a zero-padded DD/MM/YYYY (day-first) for an earlier date", () => {
    const iso = new Date(2026, 2, 7, 10).toISOString() // 7 March 2026
    expect(formatDaySeparator(iso)).toBe("07/03/2026")
  })

  it("honours an explicit `now` over the system clock", () => {
    const iso = new Date(2026, 0, 1, 10).toISOString()
    expect(formatDaySeparator(iso, new Date(2026, 0, 1, 18))).toBe("Today")
  })
})

describe("groupMessagesByDay", () => {
  it("splits a thread spanning three local days into three labelled groups", () => {
    const messages = [
      msg("a", 2026, 11, 28), // two days ago -> dated
      msg("b", 2026, 11, 28),
      msg("c", 2026, 11, 29), // yesterday
      msg("d", 2026, 11, 30), // today
    ]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups).toHaveLength(3)
    expect(groups.map((g) => g.label)).toEqual(["28/11/2026", "Yesterday", "Today"])
  })

  it("preserves each group's message order and membership", () => {
    const messages = [
      msg("a", 2026, 11, 28),
      msg("b", 2026, 11, 28),
      msg("c", 2026, 11, 29),
      msg("d", 2026, 11, 30),
    ]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups[0].messages.map((m) => m.id)).toEqual(["a", "b"])
    expect(groups[1].messages.map((m) => m.id)).toEqual(["c"])
    expect(groups[2].messages.map((m) => m.id)).toEqual(["d"])
  })

  it("yields exactly one group for a single-day thread", () => {
    const messages = [msg("a", 2026, 11, 30, 9), msg("b", 2026, 11, 30, 10)]

    const groups = groupMessagesByDay(messages, NOW)

    expect(groups).toHaveLength(1)
    expect(groups[0].label).toBe("Today")
    expect(groups[0].messages.map((m) => m.id)).toEqual(["a", "b"])
  })

  it("yields no groups for an empty array", () => {
    expect(groupMessagesByDay([], NOW)).toEqual([])
  })
})
