import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { EventCover } from "@/components/event-cover";
import { eventScheduleLabel } from "@/lib/events";
import type { EventListItem } from "@/components/event-card";

// イベント詳細ページの下に並べる小さめのカード群。
// 一覧ページ用の EventGrid より密にして、スマホでも 2 列で見渡せるようにしている。
export function RelatedEvents({
  heading,
  events,
}: {
  heading: string;
  events: EventListItem[];
}) {
  if (events.length === 0) return null;
  return (
    <section>
      <h2 className="mb-4 text-lg font-semibold">{heading}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {events.map((e) => {
          const schedule = eventScheduleLabel(
            e.starts_at,
            e.ends_at,
            e.is_permanent ?? false
          );
          return (
            <li key={e.id}>
              <Link href={`/events/${e.id}`} className="group block h-full">
                <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md">
                  <EventCover
                    coverImageUrl={e.cover_image_url}
                    title={e.title}
                    category={e.category}
                    hasFoodStalls={e.has_food_stalls}
                    width={500}
                    className="h-28 w-full"
                  />
                  <CardContent className="flex flex-col gap-1 p-3">
                    <time
                      className={
                        "text-xs " +
                        (schedule.ongoing
                          ? "font-medium text-primary"
                          : "text-muted-foreground")
                      }
                    >
                      {schedule.text}
                    </time>
                    <p className="line-clamp-2 text-sm font-medium leading-snug">
                      {e.title}
                    </p>
                    {e.area && (
                      <span className="text-xs text-muted-foreground">
                        {e.area}
                      </span>
                    )}
                  </CardContent>
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
