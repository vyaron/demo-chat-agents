interface Props {
  name: string
  avatarUrl: string
  onBack: () => void
  // Optional so the bar stays backward-compatible. When provided, tapping the
  // avatar + name/subtitle region opens the Contact Info screen.
  onOpenInfo?: () => void
}

// The light "Contact Actions" bar from the Figma "WhatsApp Chat" frame
// (node 0:8435): #F6F6F6 surface with dark glyphs, a back chevron, the contact
// avatar, name + static "tap here for contact info" subtitle, and visual-only
// video-call and voice-call buttons. The avatar + name region opens Contact Info
// when onOpenInfo is wired; the call buttons stay presentational (calling is out
// of scope in v1).
export function ConversationTopBar({ name, avatarUrl, onBack, onOpenInfo }: Props) {
  const avatar = (
    <img
      src={avatarUrl}
      alt={name}
      className="w-9 h-9 rounded-full object-cover shrink-0"
    />
  )
  const label = (
    <div className="min-w-0 text-left">
      <p className="font-semibold text-base leading-tight truncate">{name}</p>
      <p className="text-xs text-gray-500 leading-tight truncate">
        tap here for contact info
      </p>
    </div>
  )

  return (
    <div className="flex items-center gap-3 px-3 py-3 bg-[#F6F6F6] border-b border-gray-200 text-gray-900 shadow-sm">
      <button
        onClick={onBack}
        aria-label="Back"
        className="text-gray-700 hover:opacity-60 shrink-0"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
          <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
        </svg>
      </button>

      {onOpenInfo ? (
        <button
          onClick={onOpenInfo}
          aria-label="Contact info"
          className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-70"
        >
          {avatar}
          {label}
        </button>
      ) : (
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {avatar}
          {label}
        </div>
      )}

      {/* Visual only: calling is out of scope in v1, so no click handler. */}
      <button
        aria-label="Video call"
        className="text-gray-700 hover:opacity-60 active:opacity-40 shrink-0"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
          <path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z" />
        </svg>
      </button>
      <button
        aria-label="Voice call"
        className="text-gray-700 hover:opacity-60 active:opacity-40 shrink-0"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
          <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
        </svg>
      </button>
    </div>
  )
}
