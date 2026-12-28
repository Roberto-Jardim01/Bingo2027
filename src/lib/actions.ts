import { supabase } from "@/integrations/supabase/client";
import type { CellStatus } from "@/lib/queries";

export type CardAction =
  | { kind: "mark"; cellId: string; status: "pending" | "done" }
  | { kind: "setStatus"; cellId: string; status: CellStatus }
  | { kind: "freezeCell"; cellId: string; frozen: boolean }
  | { kind: "freezeCard"; cardId: string; frozen: boolean };

const DENIED = "Não tem permissão para fazer esta alteração.";

/** Participants mark through mark_cell; the other actions only succeed for administrators. */
export async function runCardAction(action: CardAction): Promise<void> {
  if (action.kind === "mark") {
    const { error } = await supabase.rpc("mark_cell", {
      _cell_id: action.cellId,
      _status: action.status,
    });
    if (error) throw new Error(error.message);
    return;
  }
  if (action.kind === "freezeCard") {
    const { data, error } = await supabase
      .from("cards")
      .update({ frozen: action.frozen })
      .eq("id", action.cardId)
      .select("id");
    if (error) throw new Error(error.message);
    if (data.length === 0) throw new Error(DENIED);
    return;
  }
  const patch =
    action.kind === "setStatus" ? { status: action.status } : { frozen: action.frozen };
  const { data, error } = await supabase
    .from("card_cells")
    .update(patch)
    .eq("id", action.cellId)
    .select("id");
  if (error) throw new Error(error.message);
  if (data.length === 0) throw new Error(DENIED);
}

/** The signed-in holder of a valid invite link joins the bingo; returns their card. */
export async function acceptInvite(token: string): Promise<string> {
  const { data, error } = await supabase.rpc("accept_invite", { _token: token });
  if (error) throw new Error(error.message);
  return data;
}

/** Administrators only: one active link per bingo. */
export async function createInvite(bingoId: string): Promise<void> {
  const { error } = await supabase.from("bingo_invites").insert({ bingo_id: bingoId });
  if (error) throw new Error(error.message);
}

export async function revokeInvite(bingoId: string): Promise<void> {
  const { data, error } = await supabase
    .from("bingo_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("bingo_id", bingoId)
    .is("revoked_at", null)
    .select("id");
  if (error) throw new Error(error.message);
  if (data.length === 0) throw new Error(DENIED);
}

/** Administrators only: promote or remove an administrator by email. */
export async function setAdminRole(email: string, isAdmin: boolean): Promise<void> {
  const { error } = await (supabase.rpc as unknown as (
    fn: string,
    args: { _email: string; _is_admin: boolean },
  ) => Promise<{ error: { message: string } | null }>)("set_admin_role", {
    _email: email.trim(),
    _is_admin: isAdmin,
  });
  if (error) throw new Error(error.message);
}

/** Updates the signed-in user's own profile fields. */
export async function updateOwnProfile(
  userId: string,
  patch: { display_name?: string; bio?: string; emoji?: string; avatar_url?: string | null },
): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update(patch as Record<string, unknown>)
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

/** Uploads a compressed avatar blob to Supabase Storage and returns its public URL. */
export async function uploadAvatar(userId: string, blob: Blob): Promise<string> {
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/avatar.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, blob, { upsert: true, contentType: blob.type });
  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const url = `${data.publicUrl}?t=${Date.now()}`;
  await updateOwnProfile(userId, { avatar_url: url });
  return url;
}

/** Removes the signed-in user's avatar URL from their profile. */
export async function removeAvatar(userId: string): Promise<void> {
  await supabase.storage
    .from("avatars")
    .remove([`${userId}/avatar.webp`, `${userId}/avatar.jpg`]);
  await updateOwnProfile(userId, { avatar_url: null });
}

/** Calls the delete_own_account RPC to delete the current user's account. */
export async function deleteOwnAccount(): Promise<void> {
  const { error } = await (supabase.rpc as unknown as (
    fn: string,
  ) => Promise<{ error: { message: string } | null }>)("delete_own_account");
  if (error) throw new Error(error.message);
}
