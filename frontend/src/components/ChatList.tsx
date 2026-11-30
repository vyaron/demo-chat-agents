import { useEffect, useState } from "react";
import type { Conversation } from "../types";

const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:3001" : "")

interface Props {
  onSelect: (conversation: Conversation) => void;
  query?: string;
}

export function ChatList({ onSelect, query = "" }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [debounced, setDebounced] = useState("");

  // Debounce the raw query so we fetch at most once per pause in typing.
  // A blank query collapses to "", which fetches the plain, unfiltered route.
  useEffect(() => {
    const trimmed = query.trim();
    const id = setTimeout(() => setDebounced(trimmed), 250);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const url = debounced
      ? `${API}/api/conversations?q=${encodeURIComponent(debounced)}`
      : `${API}/api/conversations`;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load conversations");
        return r.json();
      })
      .then((data) => { if (!cancelled) setConversations(data); })
      .catch((e) => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [debounced]);

  if (loading) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      Loading chats...
    </div>
  );
  if (error) return (
    <div className="flex items-center justify-center h-full text-red-400">
      {error}
    </div>
  );
  if (conversations.length === 0) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      {debounced ? "No conversations found" : "No conversations yet"}
    </div>
  );

  return (
    <ul data-testid="conversation-list">
      {conversations.map((c) => (
        <li
          key={c.id}
          data-testid="conversation-item"
          onClick={() => onSelect(c)}
          className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 border-b border-gray-100 last:border-0"
        >
          <img
            src={c.avatar_url}
            alt={c.name}
            className="w-12 h-12 rounded-full object-cover flex-shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-baseline">
              <span className="font-semibold text-gray-900 truncate">{c.name}</span>
              {c.last_message_at && (
                <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                  {formatTime(c.last_message_at)}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500 truncate">{c.last_message ?? "No messages yet"}</p>
          </div>
          {(c.unread_count ?? 0) > 0 && (
            <span className="bg-green-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0">
              {c.unread_count}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
