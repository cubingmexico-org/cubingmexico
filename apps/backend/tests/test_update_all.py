from unittest.mock import Mock

import pytest

from routes.admin import update_all


@pytest.fixture
def pipeline(monkeypatch):
    for name in ("record_steps", "finish_run"):
        monkeypatch.setattr(update_all.job_runs, name, Mock())
    monkeypatch.setattr(update_all, "revalidate_web_tags", Mock())
    log = Mock()
    monkeypatch.setattr(update_all, "log", log)

    def run(cubing_contests_result):
        steps_config = [(name, lambda: {}, required) for name, _, required in update_all.UPDATE_ALL_STEPS]
        index = update_all._step_names().index("update_cubing_contests")
        name, _, required = steps_config[index]
        steps_config[index] = (name, cubing_contests_result, required)
        monkeypatch.setattr(update_all, "UPDATE_ALL_STEPS", steps_config)
        steps = [{"name": name, "status": "pending"} for name, _, _ in steps_config]
        body, status = update_all._execute("run-1", steps)
        return body, status, steps[index]

    return run, log


def test_upstream_outage_fails_step_without_reporting(pipeline, monkeypatch):
    run, log = pipeline
    monkeypatch.setattr(
        update_all,
        "run_update_cubing_contests",
        lambda: ({"success": False, "upstream": True, "message": "Failed to read export: 500"}, 502),
    )

    body, status, step = run(update_all._run_cubing_contests)

    assert status == 200
    assert body["success"] is True
    assert step["status"] == "failed"
    assert step["error"] == "Failed to read export: 500"
    log.exception.assert_not_called()
    log.warning.assert_called_once()


def test_other_cubing_contests_failure_is_reported(pipeline, monkeypatch):
    run, log = pipeline
    monkeypatch.setattr(
        update_all,
        "run_update_cubing_contests",
        lambda: ({"success": False, "message": "boom"}, 500),
    )

    _body, _status, step = run(update_all._run_cubing_contests)

    assert step["status"] == "failed"
    log.exception.assert_called_once()
