import {
  GoalStatusBadge,
  goalStatus,
} from "@/app/(root)/goals/_components/goal-status-badge";
import type { PublicGoalYear } from "../_lib/actions";

export function PersonPublicGoalsTab({ years }: { years: PublicGoalYear[] }) {
  return (
    <div className="flex flex-col gap-8">
      {years.map(({ year, closed, goals }) => {
        const achieved = goals.filter((goal) => goal.achieved).length;
        return (
          <section key={year} className="space-y-3">
            <div className="space-y-1 text-center">
              <h2 className="text-lg font-semibold">Metas {year}</h2>
              <p className="text-sm text-muted-foreground">
                {achieved} de {goals.length}{" "}
                {goals.length === 1 ? "meta cumplida" : "metas cumplidas"}
                {closed ? "." : " hasta ahora."}
              </p>
            </div>
            <ul className="space-y-2">
              {goals.map((goal) => (
                <li
                  key={goal.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3"
                >
                  <div className="space-y-1">
                    <p className="font-medium">{goal.label}</p>
                    {goal.progress && (
                      <p className="text-sm text-muted-foreground">
                        {goal.progress}
                      </p>
                    )}
                  </div>
                  <GoalStatusBadge status={goalStatus(goal.achieved, closed)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
