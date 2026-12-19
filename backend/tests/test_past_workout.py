from datetime import datetime, timedelta, timezone


def _ago(days):
    return (datetime.now(timezone.utc) - timedelta(days=days)).replace(microsecond=0)


def _routine(client, headers, exercise_id):
    r = client.post("/api/routines", headers=headers, json={
        "name": "Push", "content": {"exercises": [{
            "exercise_id": exercise_id, "name": "Bench", "tracking_type": "weight_reps",
            "sets": [{"weight": 100, "reps": 5}, {"weight": 100, "reps": 5}],
        }]},
    })
    assert r.status_code == 201, r.text
    return r.json()["id"]


def test_blank_past_workout_is_finished_on_that_day(client, headers):
    start = _ago(3)
    r = client.post("/api/workouts/past", headers=headers, json={
        "started_at": start.isoformat(), "duration_minutes": 45,
    })
    assert r.status_code == 201, r.text
    w = r.json()
    assert w["status"] == "finished"
    assert w["content"] == {"exercises": []}
    assert datetime.fromisoformat(w["started_at"]) == start
    assert datetime.fromisoformat(w["finished_at"]) == start + timedelta(minutes=45)

    assert [h["id"] for h in client.get("/api/workouts", headers=headers).json()] == [w["id"]]
    cal = client.get("/api/workouts/calendar", headers=headers).json()
    assert [c["id"] for c in cal] == [w["id"]]


def test_past_workout_from_routine_has_done_sets_and_counts_in_stats(
    client, headers, a_weight_exercise,
):
    rid = _routine(client, headers, a_weight_exercise)
    r = client.post("/api/workouts/past", headers=headers, json={
        "started_at": _ago(1).isoformat(), "routine_id": rid,
    })
    assert r.status_code == 201, r.text
    sets = r.json()["content"]["exercises"][0]["sets"]
    assert len(sets) == 2 and all(s["done"] for s in sets)

    stats = client.get(f"/api/exercises/{a_weight_exercise}/stats", headers=headers).json()
    assert stats["performed_count"] == 1
    assert stats["total_volume"] == 2 * 100 * 5


def test_future_start_is_rejected(client, headers):
    future = datetime.now(timezone.utc) + timedelta(days=1)
    r = client.post("/api/workouts/past", headers=headers, json={"started_at": future.isoformat()})
    assert r.status_code == 422


def test_someone_elses_routine_is_404(client, make_user, a_weight_exercise):
    alice = make_user(email="alice@example.com")
    bob = make_user(email="bob@example.com")
    rid = _routine(client, alice, a_weight_exercise)
    r = client.post("/api/workouts/past", headers=bob, json={
        "started_at": _ago(1).isoformat(), "routine_id": rid,
    })
    assert r.status_code == 404


def test_logging_past_workout_leaves_active_workout_alone(client, headers):
    active = client.post("/api/workouts", headers=headers).json()
    r = client.post("/api/workouts/past", headers=headers, json={"started_at": _ago(2).isoformat()})
    assert r.status_code == 201
    assert r.json()["id"] != active["id"]
    assert client.get("/api/workouts/active", headers=headers).json()["id"] == active["id"]


def test_past_workout_with_content_and_details_is_stored_as_sent(
    client, headers, a_weight_exercise,
):
    content = {"exercises": [{
        "exercise_id": a_weight_exercise, "name": "Bench", "tracking_type": "weight_reps",
        "notes": "", "sets": [
            {"weight": 80, "reps": 10, "done": True, "set_type": "warmup"},
            {"weight": 100, "reps": 5, "done": True},
            {"weight": 100, "reps": 5, "done": False},
        ],
    }]}
    r = client.post("/api/workouts/past", headers=headers, json={
        "started_at": _ago(2).isoformat(), "content": content,
        "avg_hr": 140, "calories": 450,
    })
    assert r.status_code == 201, r.text
    w = r.json()
    assert (w["avg_hr"], w["calories"]) == (140, 450)
    sets = w["content"]["exercises"][0]["sets"]
    assert [s["done"] for s in sets] == [True, True, False]
    assert sets[0]["set_type"] == "warmup"

    row = client.get("/api/workouts", headers=headers).json()[0]
    assert row["volume"] == 80 * 10 + 100 * 5
    assert (row["avg_hr"], row["calories"]) == (140, 450)
