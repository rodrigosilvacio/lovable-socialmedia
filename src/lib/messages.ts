import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const messageSchema = z.string().trim().min(1, "Escreva uma mensagem").max(2000, "A mensagem pode ter no máximo 2000 caracteres");
const conversationSelect = "id, job_id, job_title, author_id, candidate_id, last_message, last_message_at, author:profiles!conversations_author_id_fkey(id, full_name, avatar_path), candidate:profiles!conversations_candidate_id_fkey(id, full_name, avatar_path)";
export const conversationsQuery = (userId: string) => infiniteQueryOptions({
  queryKey: ["conversations", "list", userId],
  initialPageParam: 0,
  queryFn: async ({ pageParam }) => {
    const { data, error } = await supabase.from("conversations").select(conversationSelect).or(`author_id.eq.${userId},candidate_id.eq.${userId}`).order("last_message_at", { ascending: false }).order("id", { ascending: false }).range(pageParam, pageParam + 29);
    if (error) throw error;
    return data;
  },
  getNextPageParam: (last, pages) => last.length ? pages.reduce((total, page) => total + page.length, 0) : undefined,
});
export const conversationQuery = (id: string) => queryOptions({
  queryKey: ["conversations", "detail", id],
  queryFn: async () => {
    const { data, error } = await supabase.from("conversations").select(conversationSelect).eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  },
});
export type MessageCursor = { created_at: string; id: string } | null;
export const messagesQuery = (conversationId: string) => infiniteQueryOptions({
  queryKey: ["messages", conversationId],
  initialPageParam: null as MessageCursor,
  queryFn: async ({ pageParam }) => {
    let query = supabase.from("direct_messages").select("id, body, sender_id, recipient_id, created_at, read_at").eq("conversation_id", conversationId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(30);
    if (pageParam) query = query.or(`created_at.lt.${pageParam.created_at},and(created_at.eq.${pageParam.created_at},id.lt.${pageParam.id})`);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  },
  getNextPageParam: (last): MessageCursor | undefined => last.length ? last.at(-1) : undefined,
});
export const unreadMessagesQuery = (userId: string) => queryOptions({
  queryKey: ["messages-unread", userId],
  queryFn: async () => {
    const { count, error } = await supabase.from("direct_messages").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null);
    if (error) throw error;
    return count ?? 0;
  },
});
export async function startConversation(jobId: string, candidateId: string) {
  const { data, error } = await supabase.rpc("start_match_conversation", { _job_id: jobId, _candidate_id: candidateId });
  if (error) throw error;
  return data;
}
export async function sendMessage(conversationId: string, body: string) {
  const { error } = await supabase.from("direct_messages").insert({ conversation_id: conversationId, body: messageSchema.parse(body) });
  if (error) throw error;
}
export async function markConversationRead(conversationId: string, userId: string) {
  const readAt = new Date().toISOString();
  const [messages, notifications] = await Promise.all([
    supabase.from("direct_messages").update({ read_at: readAt }).eq("conversation_id", conversationId).eq("recipient_id", userId).is("read_at", null),
    supabase.from("notifications").update({ read_at: readAt }).eq("conversation_id", conversationId).eq("user_id", userId).is("read_at", null),
  ]);
  if (messages.error) throw messages.error;
  if (notifications.error) throw notifications.error;
}