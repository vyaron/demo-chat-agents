import { useEffect, useState } from "react"
import type { Conversation } from "../types"

const API = import.meta.env.VITE_API_URL || "http://localhost:3001"

interface Props {
  conversation: Conversation
  onBack: () => void
}

// Format the conversation start date as "MMM D, YYYY" (e.g. "Dec 18, 2018"),
// matching the Figma Bio start-date label (node 0:9511).
function formatStartDate(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

// The WhatsApp "Contact Info" screen (Figma node 0:9486): a light nav bar with a
// Back control and centered title, a large square avatar, the name + phone, an
// "about" block with the conversation start date, and the WhatsApp settings rows.
// name + avatar_url render immediately from the conversation already in hand;
// phone/about/created_at are filled in by the GET /api/conversations/:id fetch so
// there is no blank flash. The action buttons and settings rows are visual-only,
// non-interactive chrome (same precedent as the call buttons in ConversationTopBar) —
// calling, media, mute, custom tone and encryption are all out of scope in v1.
export function ContactInfo({ conversation, onBack }: Props) {
  const [phone, setPhone] = useState<string | undefined>(conversation.phone)
  const [about, setAbout] = useState<string | undefined>(conversation.about)
  const [createdAt, setCreatedAt] = useState<string | undefined>(conversation.created_at)

  useEffect(() => {
    let cancelled = false
    fetch(`${API}/api/conversations/${conversation.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Conversation | null) => {
        if (cancelled || !data) return
        setPhone(data.phone ?? undefined)
        setAbout(data.about ?? undefined)
        setCreatedAt(data.created_at ?? undefined)
      })
      .catch(() => {
        // The page still renders name + avatar from props; the extra lines just
        // stay hidden if the fetch fails. No user-facing error for display-only chrome.
      })
    return () => {
      cancelled = true
    }
  }, [conversation.id])

  const startDate = createdAt ? formatStartDate(createdAt) : null

  return (
    <div
      data-testid="contact-info"
      className="flex flex-col h-full bg-[#EFEFF4] overflow-y-auto"
    >
      {/* Navigation Bar (Figma node 0:9603): #F6F6F6 surface, Back + centered title. */}
      <div className="relative flex items-center px-3 py-3 bg-[#F6F6F6] border-b border-gray-200 shrink-0">
        <button
          onClick={onBack}
          aria-label="Back"
          className="flex items-center gap-1 text-[#007AFF] hover:opacity-60 shrink-0"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
            <path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
          </svg>
          <span className="text-base leading-none">Back</span>
        </button>
        <h2 className="absolute left-1/2 -translate-x-1/2 font-semibold text-base text-gray-900">
          Contact Info
        </h2>
      </div>

      {/* Large square avatar (Figma node 0:9602). */}
      <img
        src={conversation.avatar_url}
        alt={conversation.name}
        className="w-full aspect-square object-cover bg-gray-200 shrink-0"
      />

      {/* Name & phone + action buttons (Figma "Name & Actions" node 0:9490). */}
      <div className="bg-white px-4 pt-3 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-medium text-gray-900 leading-tight truncate">
              {conversation.name}
            </p>
            {phone && (
              <p data-testid="contact-phone" className="text-xs text-gray-500 mt-0.5">
                {phone}
              </p>
            )}
          </div>
          {/* Visual-only action buttons: message / audio / video. No handlers. */}
          <div className="flex items-center gap-4 text-[#007AFF] shrink-0 pt-1">
            <span aria-label="Message" className="opacity-80">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
              </svg>
            </span>
            <span aria-label="Audio call" className="opacity-80">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
              </svg>
            </span>
            <span aria-label="Video call" className="opacity-80">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
              </svg>
            </span>
          </div>
        </div>
      </div>

      {/* Bio block (Figma node 0:9509): about line + start date. */}
      {(about || startDate) && (
        <div className="bg-white px-4 py-3 mt-3 border-t border-gray-200">
          {about && (
            <p data-testid="contact-about" className="text-sm text-gray-900">
              {about}
            </p>
          )}
          {startDate && (
            <p data-testid="contact-start-date" className="text-xs text-gray-500 mt-1">
              {startDate}
            </p>
          )}
        </div>
      )}

      {/* Settings rows — visual-only chrome (Figma nodes 0:9513 and 0:9548). */}
      <SettingsRows />

      <div className="flex-1 bg-[#EFEFF4]" />
    </div>
  )
}

// Visual-only WhatsApp settings rows. Non-interactive: no handlers, no routes —
// every destination (media galleries, starred, mute, custom tone, camera roll,
// encryption verification) is out of scope in v1. Chat Search is visual-only too.
function SettingsRows() {
  const group1 = ["Media, Links, and Docs", "Starred Messages", "Chat Search"]
  const group2 = ["Mute", "Custom Tone", "Save to Camera Roll", "Encryption"]

  return (
    <>
      <RowGroup labels={group1} />
      <RowGroup labels={group2} />
    </>
  )
}

function RowGroup({ labels }: { labels: string[] }) {
  return (
    <div className="bg-white mt-3 border-t border-b border-gray-200">
      {labels.map((label, i) => (
        <div
          key={label}
          className={`flex items-center justify-between px-4 py-3 text-gray-900 ${
            i > 0 ? "border-t border-gray-100" : ""
          }`}
        >
          <span className="text-sm">{label}</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4 text-gray-300 shrink-0"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </div>
      ))}
    </div>
  )
}
