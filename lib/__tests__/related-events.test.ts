import { describe, it, expect } from "vitest";
import { pickRelatedEvents } from "@/lib/related-events";
import type { EventListItem } from "@/components/event-card";

// 2026-12-19 12:00 JST
const now = new Date("2026-12-19T03:00:00Z");

function ev(id: string, over: Partial<EventListItem> = {}): EventListItem {
  return {
    id,
    title: id,
    starts_at: "2026-12-25T03:00:00Z",
    ends_at: null,
    venue_name: null,
    area: "千代田",
    category: "seasonal_illumi",
    cover_image_url: null,
    has_food_stalls: null,
    is_permanent: false,
    ...over,
  };
}

const current = ev("current");
const ids = (list: EventListItem[]) => list.map((e) => e.id);

describe("pickRelatedEvents", () => {
  it("既に始まっている会期ものも候補に入れ、これからのものより先に出す", () => {
    const ongoing = ev("ongoing", {
      starts_at: "2026-11-12T07:00:00Z",
      ends_at: "2027-02-28T14:00:00Z",
    });
    const { genre } = pickRelatedEvents(current, [ev("future"), ongoing], [], { now });
    expect(ids(genre)).toEqual(["ongoing", "future"]);
  });

  it("開催中どうしは、終わりが近いものを先に出す", () => {
    const open = { starts_at: "2026-11-01T00:00:00Z" };
    const { genre } = pickRelatedEvents(
      current,
      [
        ev("permanent", { starts_at: null, is_permanent: true }),
        ev("feb", { ...open, ends_at: "2027-02-28T14:00:00Z" }),
        ev("xmas", { ...open, ends_at: "2026-12-25T14:00:00Z" }),
      ],
      [],
      { now }
    );
    expect(ids(genre)).toEqual(["xmas", "feb", "permanent"]);
  });

  it("同カテゴリ×同エリア → 同カテゴリ → 親だけ同じ、の順に並べる", () => {
    const { genre } = pickRelatedEvents(
      current,
      [
        ev("parent-far", { category: "seasonal_xmas", area: "港" }),
        ev("parent-near", { category: "seasonal_xmas" }),
        ev("same-far", { area: "港" }),
        ev("same-near"),
      ],
      [],
      { now }
    );
    expect(ids(genre)).toEqual(["same-near", "same-far", "parent-near", "parent-far"]);
  });

  it("自分自身・終了済み・日程未定は出さない", () => {
    const { genre } = pickRelatedEvents(
      current,
      [
        ev("current"),
        ev("yesterday", { starts_at: "2026-12-18T03:00:00Z" }),
        ev("tbd", { starts_at: null }),
        ev("today", { starts_at: "2026-12-19T01:00:00Z" }),
      ],
      [],
      { now }
    );
    expect(ids(genre)).toEqual(["today"]);
  });

  it("ジャンルの組に出したものは、エリアの組には重ねて出さない", () => {
    const both = ev("both");
    const { genre, area } = pickRelatedEvents(
      current,
      [both],
      [both, ev("sanga", { category: "seasonal" })],
      { now }
    );
    expect(ids(genre)).toEqual(["both"]);
    expect(ids(area)).toEqual(["sanga"]);
  });

  it("件数の上限を守る", () => {
    const many = Array.from({ length: 10 }, (_, i) => ev(`e${i}`));
    expect(pickRelatedEvents(current, many, [], { now, limit: 4 }).genre).toHaveLength(4);
  });
});
