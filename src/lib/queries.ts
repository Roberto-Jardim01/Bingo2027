import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CellStatus = Database["public"]["Enums"]["cell_status"];

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function tally(cells: { status: CellStatus }[] | null | undefined) {
  const list = cells ?? [];
  return {
    total: list.length,
    done: list.filter((c) => c.status === "done").length,
    pending: list.filter((c) => c.status === "pending").length,
  };
}

/* ---------- session ---------- */

export interface AuthUser {
  id: string;
  email: string;
  isAdmin: boolean;
}

export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async (): Promise<AuthUser | null> => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    return {
      id: user.id,
      email: user.email ?? "",
      isAdmin: (roles ?? []).some((r) => r.role === "admin"),
    };
  },
  staleTime: 60_000,
});

/* ---------- leaderboard ---------- */

export interface LeaderboardRow {
  userId: string;
  displayName: string;
  done: number;
  lines: number;
  score: number;
  pending: number;
  cardsCount: number;
}

async function fetchLeaderboard(limit: number | null): Promise<LeaderboardRow[]> {
  let query = supabase
    .from("leaderboard")
    .select("user_id, display_name, done, lines, score, pending, cards_count")
    .order("score", { ascending: false })
    .order("display_name")
    .order("user_id");
  if (limit !== null) query = query.limit(limit);
  const { data, error } = await query;
  fail(error);
  return (data ?? []).flatMap((r) =>
    r.user_id
      ? [
          {
            userId: r.user_id,
            displayName: r.display_name ?? "Participante",
            done: r.done ?? 0,
            lines: r.lines ?? 0,
            score: r.score ?? 0,
            pending: r.pending ?? 0,
            cardsCount: r.cards_count ?? 0,
          },
        ]
      : [],
  );
}

export const topFiveQuery = queryOptions({
  queryKey: ["leaderboard", "top5"],
  queryFn: () => fetchLeaderboard(5),
});

export interface ParticipantRow extends LeaderboardRow {
  cards: { id: string; bingoName: string }[];
}

export const participantsQuery = queryOptions({
  queryKey: ["leaderboard", "all"],
  queryFn: async (): Promise<ParticipantRow[]> => {
    const [rows, cardsResult] = await Promise.all([
      fetchLeaderboard(null),
      supabase.from("cards").select("id, user_id, bingos(name)").order("created_at"),
    ]);
    fail(cardsResult.error);
    const byUser = new Map<string, { id: string; bingoName: string }[]>();
    for (const card of cardsResult.data ?? []) {
      const list = byUser.get(card.user_id) ?? [];
      list.push({ id: card.id, bingoName: one(card.bingos)?.name ?? "Bingo" });
      byUser.set(card.user_id, list);
    }
    return rows.map((row) => ({ ...row, cards: byUser.get(row.userId) ?? [] }));
  },
});

/* ---------- invite link ---------- */

export interface InviteInfo {
  bingoName: string;
  bingoDescription: string;
  size: number;
}

export const inviteQuery = (token: string) =>
  queryOptions({
    queryKey: ["invite", token],
    queryFn: async (): Promise<InviteInfo | null> => {
      const { data, error } = await supabase.rpc("invite_info", { _token: token });
      fail(error);
      const row = (data ?? [])[0];
      if (!row) return null;
      return { bingoName: row.bingo_name, bingoDescription: row.bingo_description, size: row.size };
    },
  });

/* ---------- one card ---------- */

export interface CardCell {
  id: string;
  position: number;
  status: CellStatus;
  frozen: boolean;
  markedAt: string | null;
  title: string;
}

export interface CardData {
  id: string;
  userId: string;
  frozen: boolean;
  participant: string;
  bingoId: string;
  bingoName: string;
  bingoDescription: string;
  size: number;
  cells: CardCell[];
}

export const cardQuery = (cardId: string) =>
  queryOptions({
    queryKey: ["card", cardId],
    queryFn: async (): Promise<CardData | null> => {
      const [cardResult, cellsResult] = await Promise.all([
        supabase
          .from("cards")
          .select("id, user_id, frozen, bingos(id, name, description, size), profiles(display_name)")
          .eq("id", cardId)
          .maybeSingle(),
        supabase
          .from("card_cells")
          .select("id, position, status, frozen, marked_at, bingo_activities(title)")
          .eq("card_id", cardId)
          .order("position"),
      ]);
      fail(cardResult.error);
      fail(cellsResult.error);
      const card = cardResult.data;
      const bingo = one(card?.bingos);
      if (!card || !bingo) return null;
      return {
        id: card.id,
        userId: card.user_id,
        frozen: card.frozen,
        participant: one(card.profiles)?.display_name ?? "Participante",
        bingoId: bingo.id,
        bingoName: bingo.name,
        bingoDescription: bingo.description,
        size: bingo.size,
        cells: (cellsResult.data ?? []).map((c) => ({
          id: c.id,
          position: c.position,
          status: c.status,
          frozen: c.frozen,
          markedAt: c.marked_at,
          title: one(c.bingo_activities)?.title ?? "",
        })),
      };
    },
  });

/* ---------- my cards ---------- */

export interface MyCard {
  id: string;
  frozen: boolean;
  bingoName: string;
  description: string;
  size: number;
  done: number;
  pending: number;
  total: number;
}

export const myCardsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-cards", userId],
    queryFn: async (): Promise<MyCard[]> => {
      const { data, error } = await supabase
        .from("cards")
        .select("id, frozen, bingos(name, description, size), card_cells(status)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      fail(error);
      return (data ?? []).map((card) => {
        const bingo = one(card.bingos);
        return {
          id: card.id,
          frozen: card.frozen,
          bingoName: bingo?.name ?? "Bingo",
          description: bingo?.description ?? "",
          size: bingo?.size ?? 5,
          ...tally(card.card_cells),
        };
      });
    },
  });

/* ---------- history ---------- */

export interface HistoryRow {
  id: string;
  markedAt: string | null;
  activity: string;
  participant: string;
  bingoName: string;
  cardId: string | null;
}

export const HISTORY_PAGE = 50;

export const historyQuery = infiniteQueryOptions({
  queryKey: ["history"],
  initialPageParam: 0,
  queryFn: async ({ pageParam }): Promise<HistoryRow[]> => {
    const { data, error } = await supabase
      .from("card_cells")
      .select(
        "id, marked_at, bingo_activities(title), cards(id, bingos(name), profiles(display_name))",
      )
      .eq("status", "done")
      .order("marked_at", { ascending: false })
      .order("id")
      .range(pageParam, pageParam + HISTORY_PAGE - 1);
    fail(error);
    return (data ?? []).map((row) => {
      const card = one(row.cards);
      return {
        id: row.id,
        markedAt: row.marked_at,
        activity: one(row.bingo_activities)?.title ?? "",
        participant: one(card?.profiles)?.display_name ?? "Participante",
        bingoName: one(card?.bingos)?.name ?? "Bingo",
        cardId: card?.id ?? null,
      };
    });
  },
  getNextPageParam: (lastPage, allPages) =>
    lastPage.length < HISTORY_PAGE ? undefined : allPages.reduce((n, p) => n + p.length, 0),
});

/* ---------- admin ---------- */

export interface PendingRow {
  cellId: string;
  cardId: string | null;
  activity: string;
  participant: string;
  bingoName: string;
}

export const pendingQuery = queryOptions({
  queryKey: ["admin", "pending"],
  queryFn: async (): Promise<PendingRow[]> => {
    const { data, error } = await supabase
      .from("card_cells")
      .select("id, bingo_activities(title), cards(id, bingos(name), profiles(display_name))")
      .eq("status", "pending")
      .order("id")
      .limit(200);
    fail(error);
    return (data ?? []).map((row) => {
      const card = one(row.cards);
      return {
        cellId: row.id,
        cardId: card?.id ?? null,
        activity: one(row.bingo_activities)?.title ?? "",
        participant: one(card?.profiles)?.display_name ?? "Participante",
        bingoName: one(card?.bingos)?.name ?? "Bingo",
      };
    });
  },
});

export interface AdminBingoSummary {
  id: string;
  name: string;
  description: string;
  size: number;
  participants: number;
}

export const adminBingosQuery = queryOptions({
  queryKey: ["admin", "bingos"],
  queryFn: async (): Promise<AdminBingoSummary[]> => {
    const { data, error } = await supabase
      .from("bingos")
      .select("id, name, description, size, cards(id)")
      .order("created_at", { ascending: false });
    fail(error);
    return (data ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      description: b.description,
      size: b.size,
      participants: (b.cards ?? []).length,
    }));
  },
});

export interface AdminBingoDetail {
  id: string;
  name: string;
  description: string;
  size: number;
  activities: { id: string; title: string }[];
  cards: {
    id: string;
    userId: string;
    participant: string;
    frozen: boolean;
    done: number;
    pending: number;
    total: number;
  }[];
  profiles: { id: string; displayName: string }[];
  inviteToken: string | null;
}

export const adminBingoQuery = (bingoId: string) =>
  queryOptions({
    queryKey: ["admin", "bingo", bingoId],
    queryFn: async (): Promise<AdminBingoDetail | null> => {
      const [bingoResult, activitiesResult, cardsResult, profilesResult, inviteResult] = await Promise.all([
        supabase.from("bingos").select("id, name, description, size").eq("id", bingoId).maybeSingle(),
        supabase
          .from("bingo_activities")
          .select("id, title")
          .eq("bingo_id", bingoId)
          .order("created_at")
          .order("title"),
        supabase
          .from("cards")
          .select("id, user_id, frozen, profiles(display_name), card_cells(status)")
          .eq("bingo_id", bingoId),
        supabase.from("profiles").select("id, display_name").order("display_name").order("id"),
        supabase
          .from("bingo_invites")
          .select("token")
          .eq("bingo_id", bingoId)
          .is("revoked_at", null)
          .maybeSingle(),
      ]);
      fail(bingoResult.error);
      fail(activitiesResult.error);
      fail(cardsResult.error);
      fail(profilesResult.error);
      fail(inviteResult.error);
      const bingo = bingoResult.data;
      if (!bingo) return null;
      const cards = (cardsResult.data ?? [])
        .map((card) => ({
          id: card.id,
          userId: card.user_id,
          participant: one(card.profiles)?.display_name ?? "Participante",
          frozen: card.frozen,
          ...tally(card.card_cells),
        }))
        .sort((a, b) => a.participant.localeCompare(b.participant, "pt"));
      return {
        ...bingo,
        activities: activitiesResult.data ?? [],
        cards,
        profiles: (profilesResult.data ?? []).map((p) => ({
          id: p.id,
          displayName: p.display_name,
        })),
        inviteToken: inviteResult.data?.token ?? null,
      };
    },
  });

export interface AdminUser {
  userId: string;
  displayName: string;
  email: string;
}

export const adminsQuery = queryOptions({
  queryKey: ["admin", "admins"],
  queryFn: async (): Promise<AdminUser[]> => {
    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
    ) => Promise<{
      data: { user_id: string; display_name: string; email: string }[] | null;
      error: { message: string } | null;
    }>)("list_admins");
    fail(error);
    return (data ?? []).map((row) => ({
      userId: row.user_id,
      displayName: row.display_name,
      email: row.email,
    }));
  },
});

/* ---------- profile ---------- */

export interface ProfileData {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  emoji: string;
  createdAt: string | null;
  stats: {
    bingos: number;
    done: number;
    lines: number;
    score: number;
    pending: number;
  };
  cards: MyCard[];
}

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async (): Promise<ProfileData> => {
      const [profileResult, leaderboardResult, cardsResult, authResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase
          .from("leaderboard")
          .select("done, lines, score, pending, cards_count")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("cards")
          .select("id, frozen, bingos(name, description, size), card_cells(status)")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase.auth.getUser(),
      ]);
      fail(profileResult.error);
      fail(cardsResult.error);

      const raw = profileResult.data as Record<string, unknown> | null;
      const cards: MyCard[] = (cardsResult.data ?? []).map((card) => {
        const bingo = one(card.bingos);
        return {
          id: card.id,
          frozen: card.frozen,
          bingoName: bingo?.name ?? "Bingo",
          description: bingo?.description ?? "",
          size: bingo?.size ?? 5,
          ...tally(card.card_cells),
        };
      });

      const lb = leaderboardResult.data;
      return {
        id: userId,
        displayName: (raw?.display_name as string) ?? "",
        avatarUrl: (raw?.avatar_url as string | null) ?? null,
        bio: (raw?.bio as string) ?? "",
        emoji: (raw?.emoji as string) ?? "",
        createdAt: authResult.data.user?.created_at ?? null,
        stats: {
          bingos: lb?.cards_count ?? cards.length,
          done: lb?.done ?? cards.reduce((s, c) => s + c.done, 0),
          lines: lb?.lines ?? 0,
          score: lb?.score ?? 0,
          pending: lb?.pending ?? cards.reduce((s, c) => s + c.pending, 0),
        },
        cards,
      };
    },
  });
