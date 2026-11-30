interface Props {
  label: string
}

// A WhatsApp-style centered date chip between day groups. Static (no sticky /
// floating behaviour) and text-only — reuses the light-bubble treatment already
// used for the typing indicator over the #ECE5DD message backdrop.
export function DateSeparator({ label }: Props) {
  return (
    <div className="flex justify-center my-2">
      <span
        data-testid="date-separator"
        className="bg-white/90 text-gray-500 text-xs px-3 py-1 rounded-lg shadow-sm"
      >
        {label}
      </span>
    </div>
  )
}
