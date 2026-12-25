import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ReportReason = Database["public"]["Enums"]["report_reason"];
export type ModerationAction = Database["public"]["Enums"]["moderation_action"];

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "fake_or_scam", label: "Vaga falsa ou golpe" },
  { value: "charges_candidate", label: "Cobra do candidato" },
  { value: "offensive", label: "Conteúdo ofensivo ou discriminatório" },
  { value: "spam", label: "Spam ou repetida" },
  { value: "other", label: "Outro" },
];
export const reasonLabel = (reason: ReportReason) =>
  REPORT_REASONS.find((item) => item.value === reason)?.label ?? "Outro";

export const publicProfileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, job_title, city, avatar_path")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const isFollowingQuery = (me: string, other: string) =>
  queryOptions({
    queryKey: ["follows", "is-following", me, other],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("follows")
        .select("followed_id")
        .eq("follower_id", me)
        .eq("followed_id", other)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  });

export const followCountsQuery = (me: string) =>
  queryOptions({
    queryKey: ["follows", "counts", me],
    queryFn: async () => {
      const [followers, following] = await Promise.all([
        supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followed_id", me),
        supabase.from("follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", me),
      ]);
      if (followers.error) throw followers.error;
      if (following.error) throw following.error;
      return { followers: followers.count ?? 0, following: following.count ?? 0 };
    },
  });

export async function setFollow(me: string, other: string, follow: boolean) {
  const { error } = follow
    ? await supabase.from("follows").insert({ followed_id: other })
    : await supabase.from("follows").delete().eq("follower_id", me).eq("followed_id", other);
  if (error) throw error;
}

export const notificationsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", "list", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select(
          "id, type, message, read_at, created_at, job_id, conversation_id, actor:profiles!notifications_actor_id_fkey(id, full_name, avatar_path), job:jobs(id, title)",
        )
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
export type AppNotification = Awaited<
  ReturnType<NonNullable<ReturnType<typeof notificationsQuery>["queryFn"]>>
>[number];

export const unreadCountQuery = (userId: string) =>
  queryOptions({
    queryKey: ["notifications", "unread", userId],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
  });

export async function markAllRead(userId: string) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  if (error) throw error;
}

/** Whether the account has a warning or is suspended. */
export const standingQuery = (userId: string) =>
  queryOptions({
    queryKey: ["standing", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_moderation")
        .select("removals_count, warned_at, suspended_at, suspended_reason")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export type ReportTarget = { kind: "job"; id: string } | { kind: "comment"; id: string };

/** Returns "duplicate" when this person already reported the item. */
export async function sendReport(target: ReportTarget, reason: ReportReason, details: string) {
  const text = details.trim();
  const { error } = await supabase.from("reports").insert({
    ...(target.kind === "job" ? { job_id: target.id } : { comment_id: target.id }),
    reason,
    details: text ? text.slice(0, 500) : null,
  });
  if (error?.code === "23505") return "duplicate" as const;
  if (error) throw error;
  return "sent" as const;
}

export const reportQueueQuery = () =>
  queryOptions({
    queryKey: ["moderation", "queue"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .select(
          "id, reason, details, created_at, job:jobs(id, title, company, description, moderation_status, author:profiles!jobs_author_id_fkey(id, full_name)), comment:job_comments(id, body, job_id, moderation_status, author:profiles!job_comments_author_id_fkey(id, full_name))",
        )
        .is("resolved_at", null)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
type ReportRow = Awaited<ReturnType<NonNullable<ReturnType<typeof reportQueueQuery>["queryFn"]>>>[number];

export type QueueItem = {
  kind: "job" | "comment";
  id: string;
  jobId: string;
  title: string;
  text: string;
  authorId: string | null;
  authorName: string;
  underReview: boolean;
  total: number;
  reasons: { reason: ReportReason; count: number }[];
  details: string[];
};

/** One queue entry per reported job or comment, most reported first. */
export function groupReports(rows: ReportRow[]): QueueItem[] {
  const items = new Map<string, QueueItem>();
  for (const row of rows) {
    const base: QueueItem | null = row.job
      ? {
          kind: "job",
          id: row.job.id,
          jobId: row.job.id,
          title: `${row.job.title} · ${row.job.company}`,
          text: row.job.description,
          authorId: row.job.author?.id ?? null,
          authorName: row.job.author?.full_name ?? "Autor removido",
          underReview: row.job.moderation_status === "under_review",
          total: 0,
          reasons: [],
          details: [],
        }
      : row.comment
        ? {
            kind: "comment",
            id: row.comment.id,
            jobId: row.comment.job_id,
            title: "Comentário",
            text: row.comment.body,
            authorId: row.comment.author?.id ?? null,
            authorName: row.comment.author?.full_name ?? "Autor removido",
            underReview: false,
            total: 0,
            reasons: [],
            details: [],
          }
        : null;
    if (!base) continue;
    const key = `${base.kind}:${base.id}`;
    const item = items.get(key) ?? base;
    item.total += 1;
    const existing = item.reasons.find((entry) => entry.reason === row.reason);
    if (existing) existing.count += 1;
    else item.reasons.push({ reason: row.reason, count: 1 });
    if (row.details) item.details.push(row.details);
    items.set(key, item);
  }
  return [...items.values()].sort((a, b) => b.total - a.total);
}

export const moderationHistoryQuery = () =>
  queryOptions({
    queryKey: ["moderation", "history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("moderation_actions")
        .select(
          "id, target_type, target_summary, action, reason, created_at, moderator:profiles!moderation_actions_moderator_id_fkey(id, full_name), author:profiles!moderation_actions_target_author_id_fkey(id, full_name)",
        )
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

export async function moderate(kind: "job" | "comment", id: string, action: ModerationAction, reason: string) {
  const { error } = await supabase.rpc("moderate_item", {
    _target_type: kind,
    _target_id: id,
    _action: action,
    _reason: reason,
  });
  if (error) throw error;
}

/** Whether I blocked this person. A block made by the other person is never revealed. */
export const isBlockedQuery = (me: string, other: string) =>
  queryOptions({
    queryKey: ["blocks", "is-blocked", me, other],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", me).eq("blocked_id", other).maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  });

export const blockedPeopleQuery = (me: string) =>
  queryOptions({
    queryKey: ["blocks", "list", me],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_blocks")
        .select("blocked_id, created_at, person:profiles!user_blocks_blocked_id_fkey(id, full_name, job_title, avatar_path)")
        .eq("blocker_id", me)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

export async function setBlock(me: string, other: string, block: boolean) {
  const { error } = block
    ? await supabase.from("user_blocks").insert({ blocked_id: other })
    : await supabase.from("user_blocks").delete().eq("blocker_id", me).eq("blocked_id", other);
  if (error && error.code !== "23505") throw error;
}

/** Accounts with a warning or a suspension. Only the administrator receives rows. */
export const accountsStandingQuery = () =>
  queryOptions({
    queryKey: ["moderation", "accounts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_moderation")
        .select("user_id, removals_count, warned_at, suspended_at, suspended_reason, person:profiles(id, full_name)")
        .or("warned_at.not.is.null,suspended_at.not.is.null")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

export async function reviewAccount(userId: string, action: "reinstate" | "clear_warning", reason: string) {
  const { error } = await supabase.rpc("review_account", { _user_id: userId, _action: action, _reason: reason });
  if (error) throw error;
}
