from datetime import date

from scripts.backfill_ranking_snapshots import month_end_dates


def test_month_end_dates_orders_chronologically():
    dates = month_end_dates(4, reference=date(2026, 3, 15))
    assert dates == [
        date(2025, 12, 1),
        date(2026, 1, 1),
        date(2026, 2, 1),
        date(2026, 3, 1),
    ]
