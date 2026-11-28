"""Unit tests for SEMANA cover story and slide planning (no DB)."""

from social.poster.weekly_digest import build_weekly_digest_caption
from social.weekly_digest.story import (
    _has_destacados,
    _plan_ids,
    plan_weekly_digest_slides,
    weekly_cover_story,
)


def _base(**overrides):
    payload = {
        "week_key": "2026-W48",
        "competition_week_label": "9–15 nov 2026",
        "is_empty": False,
        "is_thin": False,
        "primary_comps": [
            {
                "id": "Chiconcuac2026",
                "name": "Chiconcuac 2026",
                "has_results": True,
                "city_name": "Chiconcuac",
                "state_name": "Estado de México",
                "start_date": "2026-11-14",
                "end_date": "2026-11-15",
            }
        ],
        "late_comps": [],
        "upcoming_comps": [{"id": "SenderoTijuana2026", "name": "Sendero Tijuana 2026"}],
        "record_counts": {"wr": 0, "nar": 0, "nr": 0},
        "record_highlights": [],
        "sr_total": 3,
        "sr_breakers": [],
        "sr_by_state": [],
        "podium_count": 24,
        "debut_count": 9,
        "debuts": [{"person_name": "Ada", "state_name": "Puebla"}],
    }
    payload.update(overrides)
    return payload


def test_sr_cover_threshold_is_two():
    payload = _base(
        debut_count=0,
        debuts=[],
        sr_breakers=[{"person_name": "Ana", "state_name": "Puebla", "count": 2}],
    )
    story = weekly_cover_story(payload)
    assert story is not None
    assert story["kind"] == "sr"
    assert "2 RÉCORDS ESTATALES" in story["kicker"]
    caption = build_weekly_digest_caption(payload, include_link=False)
    assert "Destacados:" not in caption
    assert "rompió 2 récords estatales" in caption


def test_single_nr_without_breakers_skips_destacados():
    payload = _base(
        record_counts={"wr": 0, "nar": 0, "nr": 1},
        record_highlights=[
            {
                "level": "NR",
                "event_name": "Clock",
                "kind": "average",
                "person_name": "Ian",
                "competition_name": "Chiconcuac 2026",
            }
        ],
        sr_breakers=[],
    )
    story = weekly_cover_story(payload)
    assert story is not None
    assert story["kind"] == "record"
    assert _has_destacados(payload) is False
    ids, _ = _plan_ids(payload)
    assert "destacados" not in ids
    assert "competencias" not in ids  # single comp stays on cover


def test_record_cover_with_sr_breakers_keeps_destacados():
    payload = _base(
        record_counts={"wr": 0, "nar": 0, "nr": 1},
        record_highlights=[
            {
                "level": "NR",
                "event_name": "Clock",
                "kind": "average",
                "person_name": "Ian",
                "competition_name": "Coralito 2026",
            }
        ],
        sr_breakers=[{"person_name": "Luis", "state_name": "Hidalgo", "count": 4}],
    )
    assert _has_destacados(payload) is True
    ids, footer = _plan_ids(payload)
    assert "destacados" in ids
    assert footer in {"numeros", "debutantes", "destacados"}


def test_thin_week_is_cover_only():
    payload = _base(
        is_thin=True,
        primary_comps=[],
        late_comps=[],
        debut_count=0,
        debuts=[],
        podium_count=0,
        sr_total=0,
    )
    assert plan_weekly_digest_slides(payload) == [{"id": "cover", "title": "Portada"}]
    caption = build_weekly_digest_caption(payload, include_link=False)
    assert "Semana tranquila en Cubing México" in caption
    assert "Competencias:" not in caption
    assert "Sendero Tijuana 2026" in caption


def test_single_comp_caption_omits_competencias_list():
    payload = _base(
        record_highlights=[
            {
                "level": "NR",
                "event_name": "Clock",
                "kind": "average",
                "person_name": "Ian",
                "competition_name": "Chiconcuac 2026",
            }
        ],
        record_counts={"wr": 0, "nar": 0, "nr": 1},
        sr_breakers=[{"person_name": "Luis", "state_name": "Hidalgo", "count": 4}],
    )
    caption = build_weekly_digest_caption(payload, include_link=False)
    assert "Competencias:" not in caption
    assert "¡NR en Clock promedio para Ian!" in caption
    assert "• NR Clock — Ian" not in caption  # cover lead omitted from Destacados
    assert "• 4 SR — Luis (Hidalgo)" in caption
