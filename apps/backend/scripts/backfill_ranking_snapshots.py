"""Backfill monthly historical ranking snapshots from existing WCA results.

Usage:
    uv run python scripts/backfill_ranking_snapshots.py --months 60
"""

from __future__ import annotations

import argparse
from datetime import date

from common import events_subquery, get_connection, log


def month_end_dates(months: int, reference: date | None = None) -> list[date]:
    """Return `months` first-of-month snapshot dates ending with the current month."""
    ref = reference or date.today()
    year, month = ref.year, ref.month
    dates: list[date] = []
    for _ in range(months):
        dates.append(date(year, month, 1))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    dates.reverse()
    return dates


def backfill_month(cur, snapshot_date: date, rank_type: str) -> int:
    value_col = "best" if rank_type == "single" else "average"
    scope_events = events_subquery("official")
    cur.execute(
        f"""
        WITH best_as_of AS (
            SELECT
                r.person_id,
                r.event_id,
                MIN(r.{value_col}) AS best_val
            FROM results r
            JOIN competitions c ON c.id = r.competition_id
            JOIN persons p ON p.wca_id = r.person_id
            WHERE c.end_date <= %s::date
              AND r.event_id IN {scope_events}
              AND r.{value_col} > 0
            GROUP BY r.person_id, r.event_id
        ),
        ranked AS (
            SELECT
                b.person_id,
                b.event_id,
                b.best_val,
                p.state_id,
                RANK() OVER (PARTITION BY b.event_id ORDER BY b.best_val ASC) AS national_rank,
                CASE
                    WHEN p.state_id IS NOT NULL
                    THEN RANK() OVER (PARTITION BY b.event_id, p.state_id ORDER BY b.best_val ASC)
                    ELSE NULL
                END AS state_rank
            FROM best_as_of b
            JOIN persons p ON p.wca_id = b.person_id
        )
        INSERT INTO ranking_snapshots (
            snapshot_date,
            event_id,
            rank_type,
            scope,
            person_id,
            national_rank,
            state_id,
            state_rank,
            value
        )
        SELECT
            %s::date,
            event_id,
            %s,
            'official',
            person_id,
            national_rank,
            state_id,
            state_rank,
            best_val::double precision
        FROM ranked
        ON CONFLICT (snapshot_date, event_id, rank_type, scope, person_id)
        DO UPDATE SET
            national_rank = EXCLUDED.national_rank,
            state_id = EXCLUDED.state_id,
            state_rank = EXCLUDED.state_rank,
            value = EXCLUDED.value
        """,
        (snapshot_date.isoformat(), snapshot_date.isoformat(), rank_type),
    )
    return cur.rowcount


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--months", type=int, default=60, help="Number of monthly snapshots to backfill")
    args = parser.parse_args()

    dates = month_end_dates(args.months)
    log.info("Backfilling %d monthly ranking snapshots (%s -> %s)", len(dates), dates[0], dates[-1])
    for d in dates:
        with get_connection() as conn:
            with conn.cursor() as cur:
                s_count = backfill_month(cur, d, "single")
                a_count = backfill_month(cur, d, "average")
        log.info("Backfilled %s: single=%d average=%d", d.isoformat(), s_count, a_count)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
