def _content(exercise_id, sets):
    return {"exercises": [{
        "exercise_id": exercise_id,
        "name": "Bench",
        "tracking_type": "weight_reps",
        "notes": "",
        "sets": [{"weight": w, "reps": r, "done": True} for (w, r) in sets],
    }]}


def _finished(client, headers, exercise_id, sets):
    w = client.post("/api/workouts", headers=headers).json()
    client.put("/api/workouts/active", headers=headers,
               json={"content": _content(exercise_id, sets)})
    assert client.post("/api/workouts/active/finish", headers=headers).status_code == 200
    return w["id"]


def test_edit_finished_workout_updates_history_and_stats(client, headers, a_weight_exercise):
    wid = _finished(client, headers, a_weight_exercise, [(100, 5)])

    r = client.put(f"/api/workouts/{wid}", headers=headers,
                   json={"content": _content(a_weight_exercise, [(120, 5), (120, 4)])})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "finished"

    sets = client.get(f"/api/workouts/{wid}", headers=headers).json()["content"]["exercises"][0]["sets"]
    assert [(s["weight"], s["reps"]) for s in sets] == [(120, 5), (120, 4)]

    row = client.get("/api/workouts", headers=headers).json()[0]
    assert (row["set_count"], row["volume"]) == (2, 120 * 5 + 120 * 4)

    stats = client.get(f"/api/exercises/{a_weight_exercise}/stats", headers=headers).json()
    assert stats["heaviest_weight"] == 120
    assert stats["total_volume"] == 120 * 5 + 120 * 4


def test_edit_active_workout_here_is_rejected(client, headers, a_weight_exercise):
    w = client.post("/api/workouts", headers=headers).json()
    r = client.put(f"/api/workouts/{w['id']}", headers=headers,
                   json={"content": _content(a_weight_exercise, [(100, 5)])})
    assert r.status_code == 409


def test_edit_someone_elses_workout_is_404(client, make_user, a_weight_exercise):
    alice = make_user(email="alice@example.com")
    bob = make_user(email="bob@example.com")
    wid = _finished(client, alice, a_weight_exercise, [(100, 5)])
    r = client.put(f"/api/workouts/{wid}", headers=bob,
                   json={"content": _content(a_weight_exercise, [(1, 1)])})
    assert r.status_code == 404


def test_edit_deleted_workout_is_404(client, headers, a_weight_exercise):
    wid = _finished(client, headers, a_weight_exercise, [(100, 5)])
    assert client.delete(f"/api/workouts/{wid}", headers=headers).status_code == 204
    r = client.put(f"/api/workouts/{wid}", headers=headers,
                   json={"content": _content(a_weight_exercise, [(1, 1)])})
    assert r.status_code == 404
