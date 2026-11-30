import { Router } from "express";
import { supabase } from "../lib/supabase";
import { sendNotFound, sendUpstreamError } from "../lib/error";

export const conversationsRouter = Router();

// A user's search term is interpolated into an ILIKE `%...%` pattern, so its own
// `%` and `_` would otherwise act as wildcards (a typed `%` would match everything).
// Escape the escape char first, then the two wildcards, so each is matched literally.
function escapeLike(term: string) {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

conversationsRouter.get("/", async (req, res) => {
  // Optional case-insensitive substring filter over `name`. Absent, empty, or
  // whitespace-only `q` leaves the list unchanged (full enriched list).
  const q = typeof req.query.q === "string" ? req.query.q.trim() : ""

  let query = supabase
    .from("conversations")
    .select(`
      id, name, avatar_url, created_at,
      messages(content, created_at)
    `)

  if (q) {
    query = query.ilike("name", `%${escapeLike(q)}%`)
  }

  const { data, error } = await query.order("created_at", { ascending: false })

  if (error) return sendUpstreamError(res, "conversation.list", error)

  const enriched = (data ?? []).map((c: any) => {
    const msgs: any[] = c.messages ?? [];
    const last = msgs.sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    return {
      id: c.id,
      name: c.name,
      avatar_url: c.avatar_url,
      last_message: last?.content ?? null,
      last_message_at: last?.created_at ?? c.created_at,
      unread_count: 0,
    };
  });

  res.json(enriched);
});

// The Contact Info page fetches one conversation on mount for the fields the list
// payload does not carry (`phone`, `about`, `created_at`). maybeSingle keeps the
// two failure paths apart: a transport/schema error surfaces via sendUpstreamError,
// while "no such id" comes back as data: null and becomes a standard 404.
conversationsRouter.get("/:id", async (req, res) => {
  const { id } = req.params;

  const { data, error } = await supabase
    .from("conversations")
    .select("id, name, avatar_url, phone, about, created_at")
    .eq("id", id)
    .maybeSingle();

  if (error) return sendUpstreamError(res, "conversation.get", error)
  if (!data) return sendNotFound(res, "not_found", "No conversation exists with that id.")

  res.json(data);
});
