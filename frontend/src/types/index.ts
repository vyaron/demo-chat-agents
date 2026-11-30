export interface Conversation {
  id: string;
  name: string;
  avatar_url: string;
  last_message?: string;
  last_message_at?: string;
  unread_count?: number;
  // Contact Info fields — nullable/optional, mirroring the backend columns.
  // Only GET /api/conversations/:id carries these; the list payload stays lean.
  phone?: string;
  about?: string;
  created_at?: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  created_at: string;
}
