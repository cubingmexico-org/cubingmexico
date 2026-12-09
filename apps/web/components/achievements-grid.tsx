import { Badge } from "@workspace/ui/components/badge";
import type { AchievementUnlock } from "@/lib/achievements";

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatUnlockDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;
  return dateFormat.format(d);
}

const CATEGORY_LABEL: Record<AchievementUnlock["category"], string> = {
  first: "Primeras veces",
  role: "Roles",
  milestone: "Hitos",
  return: "Regresos",
};

export function AchievementsGrid({
  unlocks,
  title = "Logros",
  description,
  emptyMessage,
}: {
  unlocks: AchievementUnlock[];
  title?: string;
  description?: string;
  emptyMessage?: string;
}) {
  if (unlocks.length === 0) {
    if (!emptyMessage) return null;
    return (
      <section className="space-y-3">
        {(title || description) && (
          <div>
            {title ? <h2 className="text-lg font-semibold">{title}</h2> : null}
            {description ? (
              <p className="text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
        )}
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </section>
    );
  }

  const byCategory = (
    ["first", "role", "milestone", "return"] as const
  ).flatMap((category) => {
    const items = unlocks.filter((u) => u.category === category);
    if (items.length === 0) return [];
    return [{ category, items }];
  });

  return (
    <section className="space-y-4">
      {(title || description) && (
        <div>
          {title ? <h2 className="text-lg font-semibold">{title}</h2> : null}
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      )}

      <div className="space-y-4">
        {byCategory.map(({ category, items }) => (
          <div key={category} className="space-y-2">
            {byCategory.length > 1 ? (
              <h3 className="text-sm font-medium text-muted-foreground">
                {CATEGORY_LABEL[category]}
              </h3>
            ) : null}
            <ul className="flex flex-wrap gap-2">
              {items.map((item) => {
                const dateLabel = formatUnlockDate(item.unlockedAt);
                return (
                  <li key={item.id}>
                    <Badge
                      variant="outline"
                      className="h-auto max-w-full whitespace-normal px-2.5 py-1 text-left font-normal"
                    >
                      <span className="font-medium">{item.label}</span>
                      {dateLabel ? (
                        <span className="ml-1.5 text-muted-foreground">
                          · {dateLabel}
                        </span>
                      ) : null}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
