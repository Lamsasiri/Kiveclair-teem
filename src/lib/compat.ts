import type { PostgrestError } from "@supabase/supabase-js";

export const SYSTEM_IDEA_STATUS = "system_idea";
export const SYSTEM_IDEA_RESPONSIBLE = "__kiveclair_idea__";
export const SYSTEM_COMMENT_STATUS = "system_comment";

export function isMissingTableError(error: PostgrestError | null, tableName: string) {
  if (!error) return false;
  return error.code === "PGRST205" && error.message.includes(`public.${tableName}`);
}

export function getCommentFallbackKey(entityType: "proposition" | "task", entityId: string) {
  return `comment:${entityType}:${entityId}`;
}
