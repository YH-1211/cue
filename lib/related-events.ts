// イベント詳細ページの「ほかのイベント」欄の選び方。
//
// 以前は「これから始まる同カテゴリ」だけを候補にしていたため、イルミネーションや
// 展覧会のように会期が長く既に始まっているものが全部外れ、欄ごと消えるページが多かった。
// ここでは開催中も候補に含め、行きやすい順 (開催中 → 近日開始) に並べる。

import type { EventListItem } from "@/components/event-card";
import { isEventExpired } from "@/lib/datetime";

type Current = Pick<EventListItem, "id" | "category" | "area">;

// 次に行ける日時。開催中なら「今」、これからなら開始日時。
function nextTime(e: EventListItem, now: number): number {
  return Math.max(new Date(e.starts_at ?? now).getTime(), now);
}

// 会期が終わる日時。常設は終わらないので最後に回す。
function endTime(e: EventListItem): number {
  if (e.is_permanent) return Number.POSITIVE_INFINITY;
  return new Date(e.ends_at ?? e.starts_at ?? 0).getTime();
}

function pick(
  candidates: EventListItem[],
  exclude: Set<string>,
  rank: (e: EventListItem) => number,
  limit: number,
  now: Date
): EventListItem[] {
  const nowMs = now.getTime();
  return candidates
    .filter((e) => {
      if (exclude.has(e.id)) return false;
      if (e.is_permanent) return true;
      // 日程未定のものは行き先として勧められないので出さない
      return e.starts_at != null && !isEventExpired(e.ends_at ?? e.starts_at, now);
    })
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        nextTime(a, nowMs) - nextTime(b, nowMs) ||
        endTime(a) - endTime(b)
    )
    .slice(0, limit);
}

// 同じジャンル (同カテゴリ → 同じ親カテゴリの順、その中では同エリア優先) と、
// 同じエリアの別ジャンルの 2 組を返す。両方に同じイベントは出さない。
export function pickRelatedEvents(
  current: Current,
  sameGenre: EventListItem[],
  sameArea: EventListItem[],
  { limit = 6, now = new Date() }: { limit?: number; now?: Date } = {}
): { genre: EventListItem[]; area: EventListItem[] } {
  const exclude = new Set([current.id]);
  const genre = pick(
    sameGenre,
    exclude,
    (e) =>
      (e.category === current.category ? 0 : 2) +
      (current.area && e.area === current.area ? 0 : 1),
    limit,
    now
  );
  genre.forEach((e) => exclude.add(e.id));
  const area = pick(sameArea, exclude, () => 0, limit, now);
  return { genre, area };
}
