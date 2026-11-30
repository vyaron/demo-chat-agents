import { useCallback, useEffect, useRef, useState } from "react";
import type { Conversation, Message } from "../types";
import { MessageBubble } from "./MessageBubble";
import { DateSeparator } from "./DateSeparator";
import { ChatInput } from "./ChatInput";
import { SearchInput } from "./SearchInput";
import { ConversationTopBar } from "./ConversationTopBar";
import { ContactInfo } from "./ContactInfo";
import { getSocket, joinRoom, leaveRoom, sendSocketMessage, emitTyping } from "../lib/socket";
import { groupMessagesByDay } from "../lib/messageGroups";

const API = import.meta.env.VITE_API_URL || "http://localhost:3001"
const MY_ID = "demo-user";
const MY_NAME = "You";
const AI_ID = "ai"
// Claude takes seconds, not the two a human keystroke burst does. This is only
// a safety net for a reply that never arrives at all.
const AI_TYPING_TIMEOUT_MS = 60_000
// About one bubble height: a small nudge up from the bottom does not flash the button.
const SCROLL_BUTTON_THRESHOLD_PX = 120

interface Props {
  conversation: Conversation;
  onBack: () => void;
}

export function ChatConversation({ conversation, onBack }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const [disconnected, setDisconnected] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredMessages, setFilteredMessages] = useState<Message[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null)
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch(`${API}/api/conversations/${conversation.id}/messages`)
      .then((r) => r.json())
      .then(setMessages)
      .finally(() => setLoading(false));

    joinRoom(conversation.id);
    const socket = getSocket();

    const clearTyping = () => {
      if (typingTimer.current) clearTimeout(typingTimer.current)
      setTypingUser(null)
    }

    socket.on("new_message", (msg: Message) => {
      setMessages((prev) => [...prev, msg]);
      // The AI's reply ends its turn, so the indicator goes with it.
      if (msg.sender_id === AI_ID) clearTyping()
    });

    socket.on("user_typing", ({ senderName }: { senderName: string }) => {
      if (senderName === MY_NAME) return;
      setTypingUser(senderName);
      if (typingTimer.current) clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTypingUser(null), 2000);
    });

    socket.on("ai_typing", ({ senderName }: { senderName: string }) => {
      setTypingUser(senderName)
      if (typingTimer.current) clearTimeout(typingTimer.current)
      typingTimer.current = setTimeout(() => setTypingUser(null), AI_TYPING_TIMEOUT_MS)
    })

    // No message is persisted for a failure, so there is nothing to render —
    // just stop pretending the AI is still composing.
    socket.on("ai_error", () => clearTyping())

    socket.on("disconnect", () => setDisconnected(true));
    socket.on("connect", () => setDisconnected(false));

    return () => {
      leaveRoom(conversation.id);
      socket.off("new_message");
      socket.off("user_typing");
      socket.off("ai_typing")
      socket.off("ai_error")
      socket.off("disconnect");
      socket.off("connect");
    };
  }, [conversation.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [filteredMessages, typingUser]);

  const updateScrollButton = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const distance = list.scrollHeight - list.scrollTop - list.clientHeight
    setShowScrollButton(distance > SCROLL_BUTTON_THRESHOLD_PX)
  }, [])

  // New content grows scrollHeight without firing a scroll event, so re-check
  // here to keep the button state fresh. Read-only: this never scrolls.
  useEffect(() => {
    updateScrollButton()
  }, [messages, typingUser, updateScrollButton])

  function scrollToBottom() {
    const list = listRef.current
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" })
  }

  const handleSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setFilteredMessages([]);
      setSearchQuery("");
      return;
    }

    setSearchQuery(query);
    setSearchLoading(true);

    const url = `${API}/api/conversations/${conversation.id}/messages/search?q=${encodeURIComponent(
      query
    )}`;

    try {
      const response = await fetch(url);
      if (response.ok) {
        const results = await response.json();
        setFilteredMessages(results);
      } else {
        setFilteredMessages([]);
      }
    } catch (error) {
      console.error("Search error:", error);
      setFilteredMessages([]);
    } finally {
      setSearchLoading(false);
    }
  }, [conversation.id]);

  function handleSend(text: string) {
    const optimistic: Message = {
      id: crypto.randomUUID(),
      conversation_id: conversation.id,
      sender_id: MY_ID,
      sender_name: MY_NAME,
      content: text,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    sendSocketMessage(conversation.id, MY_ID, MY_NAME, text);
  }

  function handleTyping() {
    emitTyping(conversation.id, MY_NAME);
  }

  const isSearchActive = searchQuery.length > 0;
  const displayedMessages = isSearchActive ? filteredMessages : messages;

  if (showContactInfo) {
    return (
      <ContactInfo
        conversation={conversation}
        onBack={() => setShowContactInfo(false)}
      />
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <ConversationTopBar
        name={conversation.name}
        avatarUrl={conversation.avatar_url}
        onBack={onBack}
        onOpenInfo={() => setShowContactInfo(true)}
      />

      {disconnected && (
        <div className="bg-yellow-400 text-yellow-900 text-xs text-center py-1 px-3">
          Reconnecting...
        </div>
      )}

      {/* Search Bar */}
      <SearchInput
        onSearch={handleSearch}
        isLoading={searchLoading}
        resultCount={isSearchActive ? filteredMessages.length : undefined}
      />

      {/* Messages */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={listRef}
          onScroll={updateScrollButton}
          data-testid="message-list"
          className="flex-1 overflow-y-auto px-4 py-3"
          style={{ background: "#ECE5DD url(\"data:image/svg+xml,%3Csvg...%3E\") repeat" }}
        >
          {loading && !isSearchActive && (
            <p className="text-center text-gray-400 text-sm mt-8">Loading messages...</p>
          )}
          {!loading && messages.length === 0 && !isSearchActive && (
            <p className="text-center text-gray-400 text-sm mt-8">No messages yet. Say hi!</p>
          )}
          {isSearchActive && displayedMessages.length === 0 && !searchLoading && (
            <p className="text-center text-gray-400 text-sm mt-8">No messages match your search.</p>
          )}
          {isSearchActive
            ? displayedMessages.map((m) => (
                <MessageBubble
                  key={m.id}
                  message={m}
                  isOwn={m.sender_id === MY_ID}
                  highlightQuery={searchQuery}
                />
              ))
            : groupMessagesByDay(messages).map((group) => (
                <div key={group.key}>
                  <DateSeparator label={group.label} />
                  {group.messages.map((m) => (
                    <MessageBubble
                      key={m.id}
                      message={m}
                      isOwn={m.sender_id === MY_ID}
                    />
                  ))}
                </div>
              ))}
          {typingUser && !isSearchActive && (
            <div data-testid="typing-indicator" className="flex justify-start mb-1">
              <div className="bg-white rounded-2xl rounded-bl-sm px-4 py-2 shadow-sm">
                <p className="text-xs text-gray-400 italic">{typingUser} is typing...</p>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        {showScrollButton && !isSearchActive && (
          <button
            type="button"
            aria-label="Scroll to bottom"
            data-testid="scroll-to-bottom"
            onClick={scrollToBottom}
            className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-white shadow-md flex items-center justify-center text-gray-600 hover:text-gray-800"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        )}
      </div>

      {!isSearchActive && <ChatInput onSend={handleSend} onTyping={handleTyping} />}
    </div>
  );
}
