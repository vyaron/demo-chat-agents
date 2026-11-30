import type { Message } from "../types"

export interface MessageGroup {
  key: string
  label: string
  messages: Message[]
}

// The stable local-calendar key (year-month-day) a timestamp falls on. Group
// boundaries are decided on this, matching MessageBubble's local formatTime.
function localDayKey(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// "Today" / "Yesterday" / zero-padded "DD/MM/YYYY" (day-first) for an ISO
// timestamp, decided against the local calendar date of `now` (default: real
// now). Across a midnight boundary the label is whatever `now` says at call
// time — the thread re-renders on every message, so no timer is needed.
export function formatDaySeparator(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const dateKey = localDayKey(date)

  if (dateKey === localDayKey(now)) return "Today"

  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (dateKey === localDayKey(yesterday)) return "Yesterday"

  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

// Turn an ordered (oldest->newest) message array into per-day groups, inserting
// a boundary each time the local calendar date changes. Input order is
// preserved exactly — the helper never sorts, only splits. An empty array
// yields no groups.
export function groupMessagesByDay(messages: Message[], now: Date = new Date()): MessageGroup[] {
  const groups: MessageGroup[] = []

  for (const message of messages) {
    const key = localDayKey(new Date(message.created_at))
    const last = groups[groups.length - 1]

    if (last && last.key === key) {
      last.messages.push(message)
    } else {
      groups.push({ key, label: formatDaySeparator(message.created_at, now), messages: [message] })
    }
  }

  return groups
}
