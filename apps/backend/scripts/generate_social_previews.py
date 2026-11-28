#!/usr/bin/env python3
"""Generate example PNG previews for every social post type and visual variant.

Writes under <repo>/social-previews/ and an INDEX.md catalog.
Run from apps/backend:

  .venv/bin/python scripts/generate_social_previews.py
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path

from social.mollerz import BLD_FMC_MEANS_EVENTS, SPEEDSOLVING_AVERAGES_EVENTS, TIER_ORDER
from social.mollerz_image import generate_mollerz_png
from social.nemesis_image import generate_nemesis_png
from social.poster.weekly_digest import build_weekly_digest_caption
from social.poster.year_recap import build_year_recap_caption
from social.records_image import generate_record_png
from social.resultados_image import generate_resultados_png
from social.streaks_monthly_image import generate_streaks_monthly_png
from social.summary_unlock_image import generate_summary_unlock_png
from social.upcoming_image import generate_upcoming_png
from social.weekly_digest.story import plan_weekly_digest_slides, weekly_cover_story
from social.weekly_digest_image import generate_weekly_digest_slides
from social.year_recap_image import generate_year_recap_slides

ROOT = Path(__file__).resolve().parents[3] / "social-previews"


def _write(path: Path, png: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def _write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text.rstrip() + "\n", encoding="utf-8")


def _mollerz_conditions(*, tier: str) -> dict:
    """Tier-ish example conditions for checklist coloring."""
    done = {
        "Bronce": (12, 4, 0, False, False),
        "Plata": (12, 4, 5, False, False),
        "Oro": (12, 4, 10, False, False),
        "Platino": (12, 4, 17, False, False),
        "Ópalo": (12, 4, 17, True, False),
        "Diamante": (12, 4, 17, True, True),
    }.get(tier, (12, 4, 0, False, False))
    return {
        "speedsolving_averages": done[0],
        "bld_fmc_means": done[1],
        "events_won": done[2],
        "has_world_record": done[3],
        "has_world_championship_podium": done[4],
        # Kept for forward-compat if image code reads lengths elsewhere.
        "_avg_max": len(SPEEDSOLVING_AVERAGES_EVENTS),
        "_mean_max": len(BLD_FMC_MEANS_EVENTS),
    }


def _semana_base(**overrides) -> dict:
    payload = {
        "week_key": "2026-W48",
        "competition_week_label": "9–15 nov 2026",
        "publish_monday": date(2026, 11, 23),
        "is_empty": False,
        "is_thin": False,
        "primary_comps": [],
        "late_comps": [],
        "upcoming_comps": [],
        "record_counts": {"wr": 0, "nar": 0, "nr": 0},
        "record_highlights": [],
        "sr_total": 0,
        "sr_breakers": [],
        "sr_by_state": [],
        "podium_count": 0,
        "debut_count": 0,
        "debuts": [],
    }
    payload.update(overrides)
    return payload


def generate_all() -> list[dict]:
    catalog: list[dict] = []

    # --- RESULTADOS ---
    folder = ROOT / "01-resultados"
    _write(
        folder / "resultados.png",
        generate_resultados_png(
            competition_name="Puebla Open 2026",
            year="2026",
            city_name="Puebla",
            state_name="Puebla",
        ),
    )
    catalog.append(
        {
            "type": "RESULTADOS",
            "variant": "default",
            "path": "01-resultados/resultados.png",
            "notes": "Competition results available",
        }
    )

    # --- RÉCORDS ---
    folder = ROOT / "02-records"
    record_cases = [
        ("nr-single", "NR", "single", "333", "3x3x3", 512),
        ("nr-average", "NR", "average", "333", "3x3x3", 678),
        ("nar-single", "NAR", "single", "pyram", "Pyraminx", 123),
        ("nar-average", "NAR", "average", "333oh", "3x3x3 One-Handed", 1234),
        ("wr-single", "WR", "single", "clock", "Clock", 345),
        ("wr-average", "WR", "average", "222", "2x2x2", 98),
    ]
    for slug, level, kind, event_id, event_name, value in record_cases:
        _write(
            folder / f"{slug}.png",
            generate_record_png(
                person_name="Ana Pérez",
                event_name=event_name,
                event_id=event_id,
                kind=kind,
                level=level,
                value=value,
                state_name="Puebla",
                competition_name="Puebla Open 2026",
            ),
        )
        catalog.append(
            {
                "type": "RÉCORDS",
                "variant": f"{level} {kind}",
                "path": f"02-records/{slug}.png",
                "notes": f"{level} · {kind}",
            }
        )

    # --- PRÓXIMAS ---
    folder = ROOT / "03-proximas"
    _write(
        folder / "single-day.png",
        generate_upcoming_png(
            competition_name="Caminos de Guanajuato - SJI 2026",
            start_date=date(2026, 7, 25),
            end_date=date(2026, 7, 25),
            city_name="San José Iturbide",
            state_name="Guanajuato",
        ),
    )
    catalog.append(
        {
            "type": "PRÓXIMAS",
            "variant": "single-day",
            "path": "03-proximas/single-day.png",
            "notes": "One-day competition",
        }
    )
    _write(
        folder / "multi-day.png",
        generate_upcoming_png(
            competition_name="Oaxaca Open 2026",
            start_date=date(2026, 10, 10),
            end_date=date(2026, 10, 11),
            city_name="Oaxaca",
            state_name="Oaxaca",
        ),
    )
    catalog.append(
        {
            "type": "PRÓXIMAS",
            "variant": "multi-day",
            "path": "03-proximas/multi-day.png",
            "notes": "Multi-day competition",
        }
    )

    # --- RESUMEN ---
    folder = ROOT / "04-resumen"
    _write(folder / "resumen-2025.png", generate_summary_unlock_png(year=2025))
    catalog.append(
        {
            "type": "RESUMEN",
            "variant": "year-unlock",
            "path": "04-resumen/resumen-2025.png",
            "notes": "Annual summaries unlocked",
        }
    )

    # --- SEMANA (story / density variants) ---
    folder = ROOT / "05-semana"

    semana_variants: list[tuple[str, str, dict]] = []

    # Full multi-comp with national record lead
    semana_variants.append(
        (
            "full-record",
            "Cover leads with NR; multi-comp carousel",
            _semana_base(
                week_key="2026-W49",
                competition_week_label="16–22 nov 2026",
                publish_monday=date(2026, 11, 30),
                primary_comps=[
                    {
                        "id": "LosFuertesV3Puebla2026",
                        "name": "Los Fuertes V3 - Puebla 2026",
                        "has_results": True,
                        "city_name": "Puebla",
                        "state_name": "Puebla",
                        "start_date": date(2026, 11, 14),
                        "end_date": date(2026, 11, 16),
                    },
                    {
                        "id": "CoralitoBahiadeBanderas2026",
                        "name": "Coralito Bahía de Banderas 2026",
                        "has_results": True,
                        "city_name": "Bahía de Banderas",
                        "state_name": "Nayarit",
                        "start_date": date(2026, 11, 21),
                        "end_date": date(2026, 11, 22),
                    },
                ],
                upcoming_comps=[
                    {
                        "id": "SenderoTijuana2026",
                        "name": "Sendero Tijuana 2026",
                        "city_name": "Tijuana",
                        "state_name": "Baja California",
                        "start_date": date(2026, 12, 5),
                        "end_date": date(2026, 12, 6),
                        "has_results": False,
                    },
                    {
                        "id": "EnguasadosenNayarit2026",
                        "name": "Enguasados en Nayarit 2026",
                        "city_name": "Tepic",
                        "state_name": "Nayarit",
                        "start_date": date(2026, 12, 12),
                        "end_date": date(2026, 12, 13),
                        "has_results": False,
                    },
                ],
                record_counts={"wr": 0, "nar": 0, "nr": 1},
                record_highlights=[
                    {
                        "level": "NR",
                        "event_name": "Clock",
                        "kind": "average",
                        "person_name": "Ian Yazid Zavala",
                        "competition_name": "Coralito Bahía de Banderas 2026",
                    }
                ],
                sr_total=16,
                sr_breakers=[
                    {"person_name": "Luis Antelmo Perez Cabrera", "state_name": "Hidalgo", "count": 4},
                    {"person_name": "Ian Yazid Zavala", "state_name": "Baja California", "count": 3},
                ],
                sr_by_state=[
                    {"state_name": "Hidalgo", "count": 4},
                    {"state_name": "Baja California", "count": 3},
                ],
                podium_count=66,
                debut_count=10,
                debuts=[{"person_name": f"Debutante {i}", "state_name": "Puebla"} for i in range(1, 9)],
            ),
        )
    )

    # Single-comp SR lead (common quiet week)
    semana_variants.append(
        (
            "single-sr",
            "1 competition; cover leads with SR king",
            _semana_base(
                primary_comps=[
                    {
                        "id": "Chiconcuac2026",
                        "name": "Chiconcuac 2026",
                        "has_results": True,
                        "city_name": "Chiconcuac",
                        "state_name": "Estado de México",
                        "start_date": date(2026, 11, 14),
                        "end_date": date(2026, 11, 15),
                    }
                ],
                upcoming_comps=[
                    {
                        "id": "SenderoTijuana2026",
                        "name": "Sendero Tijuana 2026",
                        "city_name": "Tijuana",
                        "state_name": "Baja California",
                        "start_date": date(2026, 12, 5),
                        "end_date": date(2026, 12, 6),
                        "has_results": False,
                    }
                ],
                sr_total=3,
                sr_breakers=[
                    {"person_name": "Emiliano Aguirre Pimienta", "state_name": "Nayarit", "count": 2},
                ],
                sr_by_state=[
                    {"state_name": "Nayarit", "count": 2},
                    {"state_name": "Estado de México", "count": 1},
                ],
                podium_count=24,
                debut_count=9,
                debuts=[{"person_name": f"Persona {i}", "state_name": "Estado de México"} for i in range(1, 9)],
            ),
        )
    )

    # Single-comp debut lead (no records / weak SR)
    semana_variants.append(
        (
            "single-debut",
            "1 competition; cover leads with debuts",
            _semana_base(
                primary_comps=[
                    {
                        "id": "Chiconcuac2026",
                        "name": "Chiconcuac 2026",
                        "has_results": True,
                        "city_name": "Chiconcuac",
                        "state_name": "Estado de México",
                        "start_date": date(2026, 11, 14),
                        "end_date": date(2026, 11, 15),
                    }
                ],
                upcoming_comps=[],
                podium_count=18,
                debut_count=6,
                debuts=[{"person_name": f"Nuevo {i}", "state_name": "Puebla"} for i in range(1, 7)],
                sr_breakers=[{"person_name": "Solo Uno", "state_name": "Puebla", "count": 1}],
                sr_total=1,
            ),
        )
    )

    # Single-comp only (no stats story)
    semana_variants.append(
        (
            "single-comp",
            "1 competition; cover is the competition itself",
            _semana_base(
                primary_comps=[
                    {
                        "id": "MololoaOpen2026",
                        "name": "Mololoa Open 2026",
                        "has_results": True,
                        "city_name": "Tepic",
                        "state_name": "Nayarit",
                        "start_date": date(2026, 8, 29),
                        "end_date": date(2026, 8, 30),
                    }
                ],
                podium_count=0,
                debut_count=0,
                debuts=[],
                sr_total=0,
                sr_breakers=[],
            ),
        )
    )

    # Thin / quiet week
    semana_variants.append(
        (
            "thin",
            "0 results comps; cover-only quiet week + upcoming",
            _semana_base(
                week_key="2026-W50",
                competition_week_label="23–29 nov 2026",
                publish_monday=date(2026, 12, 7),
                is_thin=True,
                upcoming_comps=[
                    {
                        "id": "EnguasadosenNayarit2026",
                        "name": "Enguasados en Nayarit 2026",
                        "city_name": "Tepic",
                        "state_name": "Nayarit",
                        "start_date": date(2026, 12, 12),
                        "end_date": date(2026, 12, 13),
                        "has_results": False,
                    }
                ],
            ),
        )
    )

    for slug, notes, payload in semana_variants:
        out = folder / slug
        story = weekly_cover_story(payload)
        plan = plan_weekly_digest_slides(payload)
        caption = build_weekly_digest_caption(payload, include_link=True)
        _write_text(out / "caption.txt", caption)
        _write_text(
            out / "meta.json",
            json.dumps(
                {
                    "story_kind": None if story is None else story.get("kind"),
                    "slides": [s["id"] for s in plan],
                },
                indent=2,
            ),
        )
        slides = generate_weekly_digest_slides(payload=payload)
        for i, slide in enumerate(slides):
            _write(out / f"{i + 1:02d}-{slide['id']}.png", slide["png"])
        catalog.append(
            {
                "type": "SEMANA",
                "variant": slug,
                "path": f"05-semana/{slug}/",
                "notes": notes,
                "story_kind": None if story is None else story.get("kind"),
                "slides": [s["id"] for s in plan],
            }
        )

    # --- RACHAS ---
    folder = ROOT / "06-rachas"
    streaks_payload = {
        "month_key": "2026-09",
        "month_label": "septiembre 2026",
        "top_current": [
            {"person_name": "Ana Pérez", "state_name": "Puebla", "current_streak": 9},
            {"person_name": "Luis López", "state_name": "Jalisco", "current_streak": 7},
            {"person_name": "María García", "state_name": "CDMX", "current_streak": 5},
            {"person_name": "Carlos Ruiz", "state_name": "", "current_streak": 4},
            {"person_name": "Sofía Mendoza", "state_name": "Nuevo León", "current_streak": 3},
        ],
    }
    _write(folder / "rachas.png", generate_streaks_monthly_png(payload=streaks_payload))
    catalog.append(
        {
            "type": "RACHAS",
            "variant": "monthly",
            "path": "06-rachas/rachas.png",
            "notes": "Monthly PR streak leaderboard",
        }
    )

    # --- AÑO ---
    folder = ROOT / "07-ano"
    year_payload = {
        "year": 2025,
        "next_year": 2026,
        "comp_count": 63,
        "state_count": 17,
        "city_count": 37,
        "top_states": [
            {"state_name": "Baja California", "count": 21},
            {"state_name": "Estado de México", "count": 8},
            {"state_name": "Puebla", "count": 5},
            {"state_name": "Jalisco", "count": 4},
            {"state_name": "Guanajuato", "count": 3},
        ],
        "competitor_count": 1127,
        "debut_count": 419,
        "record_counts": {"wr": 0, "nar": 0, "nr": 28},
        "record_highlights": [
            {
                "person_name": "Joaquin Ruenes Hernández",
                "event_name": "Cubo 2x2x2",
                "level": "NR",
                "kind": "average",
                "competition_name": "Coacalcubo 2025",
            },
            {
                "person_name": "Alexis Rodrigo Cazu Mendoza",
                "event_name": "Cubo 5x5x5",
                "level": "NR",
                "kind": "average",
                "competition_name": "Mexican Championship 2025",
            },
            {
                "person_name": "Enrique Oviedo Espinoza de los Monteros",
                "event_name": "Cubo 6x6x6",
                "level": "NR",
                "kind": "single",
                "competition_name": "Mexican Championship 2025",
            },
        ],
        "sr_total": 577,
        "sr_breakers": [
            {
                "person_name": "Enrique Oviedo Espinoza de los Monteros",
                "state_name": "Coahuila",
                "count": 53,
            },
            {"person_name": "Ian Yazid Zavala", "state_name": "Baja California", "count": 32},
        ],
        "podium_count": 1313,
        "busiest_competitor": {
            "person_name": "Christofer Alejandro Aguirre Robledo",
            "state_name": "Baja California",
            "count": 35,
        },
        "mexican_championship": {
            "id": "MexicanChampionship2025",
            "name": "Mexican Championship 2025",
        },
        "prev_year": 2024,
        "prev_comp_count": 60,
        "prev_state_count": 17,
        "prev_competitor_count": 1265,
        "prev_debut_count": 634,
        "is_empty": False,
    }
    _write_text(folder / "caption.txt", build_year_recap_caption(year_payload, include_link=True))
    for i, slide in enumerate(generate_year_recap_slides(payload=year_payload)):
        _write(folder / f"{i + 1:02d}-{slide['id']}.png", slide["png"])
    catalog.append(
        {
            "type": "AÑO",
            "variant": "year-recap",
            "path": "07-ano/",
            "notes": "Year carousel with YoY + championship + mixed Destacados",
            "slides": ["cover", "numeros", "destacados", "estados", "feliz"],
        }
    )

    # --- MOLLERZ ---
    folder = ROOT / "08-mollerz"
    for tier in TIER_ORDER:
        slug = tier.lower().replace("ó", "o")
        _write(
            folder / f"new-{slug}.png",
            generate_mollerz_png(
                person_name="Ana Pérez",
                tier=tier,
                is_new_member=True,
                conditions=_mollerz_conditions(tier=tier),
                state_name="Puebla",
            ),
        )
        catalog.append(
            {
                "type": "MOLLERZ",
                "variant": f"new-{slug}",
                "path": f"08-mollerz/new-{slug}.png",
                "notes": f"New member · {tier}",
            }
        )
    for tier in ("Plata", "Oro", "Diamante"):
        slug = tier.lower()
        _write(
            folder / f"tier-up-{slug}.png",
            generate_mollerz_png(
                person_name="Ana Pérez",
                tier=tier,
                is_new_member=False,
                conditions=_mollerz_conditions(tier=tier),
                state_name="Puebla",
            ),
        )
        catalog.append(
            {
                "type": "MOLLERZ",
                "variant": f"tier-up-{slug}",
                "path": f"08-mollerz/tier-up-{slug}.png",
                "notes": f"Tier upgrade · {tier}",
            }
        )

    # --- NÉMESIS ---
    folder = ROOT / "09-nemesis"
    _write(
        folder / "full.png",
        generate_nemesis_png(
            person_name="Ana Pérez",
            event_count=17,
            nemesized_count=1234,
            state_name="Puebla",
        ),
    )
    catalog.append(
        {
            "type": "NÉMESIS",
            "variant": "full",
            "path": "09-nemesis/full.png",
            "notes": "Nemesis-free · many events + followers",
        }
    )
    _write(
        folder / "minimal.png",
        generate_nemesis_png(
            person_name="Ana Pérez",
            event_count=3,
            nemesized_count=1,
            state_name=None,
        ),
    )
    catalog.append(
        {
            "type": "NÉMESIS",
            "variant": "minimal",
            "path": "09-nemesis/minimal.png",
            "notes": "Nemesis-free · minimum events, no state",
        }
    )

    return catalog


def write_index(catalog: list[dict]) -> None:
    lines = [
        "# Social post example previews",
        "",
        "Generated by `apps/backend/scripts/generate_social_previews.py`.",
        "",
        "Regenerate:",
        "",
        "```bash",
        "cd apps/backend && PYTHONPATH=. .venv/bin/python scripts/generate_social_previews.py",
        "```",
        "",
        "| Type | Variant | Path | Notes |",
        "| --- | --- | --- | --- |",
    ]
    for row in catalog:
        extra = ""
        if row.get("slides"):
            extra = f" · slides: `{', '.join(row['slides'])}`"
        if row.get("story_kind"):
            extra = f" · story=`{row['story_kind']}`" + extra
        lines.append(
            f"| {row['type']} | `{row['variant']}` | `{row['path']}` | {row['notes']}{extra} |"
        )
    lines.append("")
    _write_text(ROOT / "INDEX.md", "\n".join(lines))
    _write_text(ROOT / "catalog.json", json.dumps(catalog, indent=2, ensure_ascii=False))


def main() -> None:
    if ROOT.exists():
        for child in ROOT.iterdir():
            if child.name.startswith("."):
                continue
            if child.is_file():
                child.unlink()
            else:
                for p in sorted(child.rglob("*"), reverse=True):
                    if p.is_file():
                        p.unlink()
                    elif p.is_dir():
                        p.rmdir()
                child.rmdir()
    ROOT.mkdir(parents=True, exist_ok=True)
    catalog = generate_all()
    write_index(catalog)
    print(f"Wrote {len(catalog)} preview entries under {ROOT}")


if __name__ == "__main__":
    main()
