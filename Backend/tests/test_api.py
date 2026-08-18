def test_lists_seed_projects(client):
    res = client.get("/api/projects")
    assert res.status_code == 200
    data = res.json()
    assert [p["number"] for p in data] == ["220869", "250817", "241203"]
    risa = next(s for t in data[0]["tasks"] if t["id"] == "t1" for s in t["steps"] if s["id"] == "s1-risa")
    assert "W16x26" in risa["reasoning"]
    assert risa["similarProjects"] == ["241203"]
    assert risa["completedAt"] is not None


def test_create_task_from_gravity_template(client):
    templates = client.get("/api/templates")
    assert templates.status_code == 200
    gravity = next(t for t in templates.json() if t["name"] == "Gravity design")
    assert [s["tool"] for s in gravity["steps"]] == ["Bluebeam", "RISA", "Excel", "Bluebeam"]

    created = client.post(
        "/api/projects/p-220869/tasks",
        json={
            "title": "",
            "description": "",
            "date": "2026-08-21",
            "assigneeId": "u-james",
            "templateId": gravity["id"],
        },
    )
    assert created.status_code == 200, created.text
    task = created.json()
    assert task["title"] == "Gravity design"
    assert task["steps"] == []
    assert [s["title"] for s in task["subtasks"]] == [
        "Determine worst case beams",
        "Build the analysis model",
        "Run Excel checks",
        "Markup Bluebeam file",
    ]
    assert all(s["completedAt"] is None for child in task["subtasks"] for s in child["steps"])

    assert task["status"] == "not-started"
    child_id = task["subtasks"][0]["id"]
    logged = client.post(
        f"/api/tasks/{child_id}/steps",
        json={"tool": "Bluebeam", "title": "Picked governing beams"},
    )
    assert logged.status_code == 200, logged.text

    project = client.get("/api/projects/p-220869").json()
    saved = next(t for t in project["tasks"] if t["id"] == task["id"])
    assert saved["status"] == "in-progress"

    for child in saved["subtasks"]:
        if not child["steps"]:
            client.post(
                f"/api/tasks/{child['id']}/steps",
                json={"tool": "Excel", "title": "Done"},
            )
    project = client.get("/api/projects/p-220869").json()
    saved = next(t for t in project["tasks"] if t["id"] == task["id"])
    assert saved["status"] == "complete"

    deleted = client.delete(f"/api/steps/{saved['subtasks'][0]['steps'][0]['id']}")
    assert deleted.status_code == 204
    project = client.get("/api/projects/p-220869").json()
    saved = next(t for t in project["tasks"] if t["id"] == task["id"])
    assert saved["status"] == "in-progress"


def test_reorder_subtasks(client):
    templates = client.get("/api/templates").json()
    gravity = next(t for t in templates if t["name"] == "Gravity design")
    created = client.post(
        "/api/projects/p-220869/tasks",
        json={
            "title": "",
            "description": "",
            "date": "2026-08-21",
            "assigneeId": "u-james",
            "templateId": gravity["id"],
        },
    )
    assert created.status_code == 200, created.text
    task = created.json()
    ids = [s["id"] for s in task["subtasks"]]
    reordered = client.post(
        f"/api/tasks/{task['id']}/subtasks/reorder",
        json={"orderedIds": [ids[3], ids[0], ids[1], ids[2]]},
    )
    assert reordered.status_code == 200, reordered.text
    titles = [s["title"] for s in reordered.json()["subtasks"]]
    assert titles[0] == "Markup Bluebeam file"
    assert titles[1] == "Determine worst case beams"

    project = client.get("/api/projects/p-220869").json()
    saved = next(t for t in project["tasks"] if t["id"] == task["id"])
    assert [s["title"] for s in saved["subtasks"]] == titles


def test_reorder_steps(client):
    project = client.get("/api/projects/p-220869").json()
    t1 = next(t for t in project["tasks"] if t["id"] == "t1")
    ids = [s["id"] for s in t1["steps"]]
    last = ids[-1]
    reordered = client.post(
        f"/api/tasks/t1/steps/reorder",
        json={"orderedIds": [last, *ids[:-1]]},
    )
    assert reordered.status_code == 200, reordered.text
    assert reordered.json()["steps"][0]["id"] == last
    saved = next(t for t in client.get("/api/projects/p-220869").json()["tasks"] if t["id"] == "t1")
    assert saved["steps"][0]["id"] == last


def test_user_template_crud(client):
    created = client.post(
        "/api/templates",
        json={
            "name": "Footings",
            "taskTitle": "Footing design",
            "taskDescription": "Size spread footings",
            "steps": [{"tool": "Excel", "title": "Soil bearing check"}],
        },
    )
    assert created.status_code == 200, created.text
    tpl_id = created.json()["id"]
    listed = client.get("/api/templates").json()
    assert any(t["id"] == tpl_id for t in listed)

    builtin = next(t for t in listed if t["builtIn"])
    assert client.delete(f"/api/templates/{builtin['id']}").status_code == 400
    assert client.delete(f"/api/templates/{tpl_id}").status_code == 204
    leftover = client.get("/api/templates").json()
    assert all(t["id"] != tpl_id for t in leftover)


def test_create_task_and_step_and_reassign(client):
    created = client.post(
        "/api/projects/p-220869/tasks",
        json={"title": "New check", "description": "desc", "date": "2026-08-21", "assigneeId": "u-james"},
    )
    assert created.status_code == 200, created.text
    task_id = created.json()["id"]

    step = client.post(
        f"/api/tasks/{task_id}/steps",
        json={"tool": "Excel", "title": "Takeoff", "reasoning": "Because."},
    )
    assert step.status_code == 200, step.text
    assert step.json()["tool"] == "Excel"

    patched = client.patch(f"/api/tasks/{task_id}", json={"assigneeId": "u-dana"})
    assert patched.status_code == 200
    assert patched.json()["assigneeId"] == "u-dana"

    edited = client.patch(
        f"/api/steps/{step.json()['id']}",
        json={"title": "Takeoff, revised", "reasoning": "Architect moved the shaft.", "timeSpentHrs": 1.5},
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["title"] == "Takeoff, revised"
    assert "shaft" in edited.json()["reasoning"]
    assert edited.json()["timeSpentHrs"] == 1.5


def test_drafts_are_stubbed(client):
    res = client.post("/api/drafts/d1/confirm")
    assert res.status_code == 501


def test_export_timesheet_fallback(client, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "openai_api_key", "")
    cfg = client.get("/api/export/config")
    assert cfg.status_code == 200
    assert "timesheetPath" in cfg.json()

    res = client.post("/api/export/timesheet", json={"date": "2026-08-12"})
    assert res.status_code == 200, res.text
    rows = res.json()
    assert len(rows) >= 1
    first = next(r for r in rows if r["project"] == "220869")
    assert first["date"] == "2026-08-12"
    assert first["timeHrs"] > 0
    assert "Resize" in first["description"] or "resize" in first["description"].lower()


def _complete_gravity(client):
    templates = client.get("/api/templates").json()
    gravity = next(t for t in templates if t["name"] == "Gravity design")
    created = client.post(
        "/api/projects/p-220869/tasks",
        json={
            "title": "",
            "description": "",
            "date": "2026-08-21",
            "assigneeId": "u-james",
            "templateId": gravity["id"],
        },
    )
    assert created.status_code == 200, created.text
    task = created.json()
    for child in task["subtasks"]:
        logged = client.post(
            f"/api/tasks/{child['id']}/steps",
            json={"tool": "Excel", "title": "Done"},
        )
        assert logged.status_code == 200, logged.text
    saved = next(t for t in client.get("/api/projects/p-220869").json()["tasks"] if t["id"] == task["id"])
    assert saved["status"] == "complete"
    return saved


def test_review_request_requires_complete(client):
    created = client.post(
        "/api/projects/p-220869/tasks",
        json={"title": "New check", "description": "", "date": "2026-08-21", "assigneeId": "u-james"},
    )
    task_id = created.json()["id"]
    blocked = client.post(f"/api/tasks/{task_id}/review/request", json={"reviewerId": "u-priya"})
    assert blocked.status_code == 400

    logged = client.post(f"/api/tasks/{task_id}/steps", json={"tool": "Excel", "title": "Done"})
    assert logged.status_code == 200
    ok = client.post(f"/api/tasks/{task_id}/review/request", json={"reviewerId": "u-priya"})
    assert ok.status_code == 200, ok.text
    body = ok.json()
    assert body["reviewStatus"] == "pending"
    assert body["reviewerId"] == "u-priya"
    assert body["reviewRequestedAt"] is not None


def test_review_decision_cascade_and_auto_reset(client):
    task = _complete_gravity(client)
    requested = client.post(f"/api/tasks/{task['id']}/review/request", json={"reviewerId": "u-priya"})
    assert requested.status_code == 200, requested.text

    missing_note = client.post(
        f"/api/tasks/{task['id']}/review/decision",
        json={"decision": "changes_requested"},
    )
    assert missing_note.status_code == 400

    approved = client.post(
        f"/api/tasks/{task['id']}/review/decision",
        json={"decision": "approved", "note": "Looks good"},
    )
    assert approved.status_code == 200, approved.text
    body = approved.json()
    assert body["reviewStatus"] == "approved"
    assert all(c["reviewStatus"] == "approved" for c in body["subtasks"])
    assert all(c["reviewerId"] is None for c in body["subtasks"])

    child = body["subtasks"][0]
    edited = client.patch(
        f"/api/steps/{child['steps'][0]['id']}",
        json={"title": "Done, revised"},
    )
    assert edited.status_code == 200, edited.text
    saved = next(t for t in client.get("/api/projects/p-220869").json()["tasks"] if t["id"] == task["id"])
    assert saved["reviewStatus"] == "none"
    assert saved["reviewerId"] == "u-priya"
    assert saved["subtasks"][0]["reviewStatus"] == "none"

    events = client.get(f"/api/tasks/{task['id']}/review/events").json()
    types = [e["eventType"] for e in events]
    assert types == ["requested", "approved", "reset"]


def test_review_cancel_and_me_reviews(client):
    task = _complete_gravity(client)
    requested = client.post(f"/api/tasks/{task['id']}/review/request", json={"reviewerId": "u-james"})
    assert requested.status_code == 200, requested.text

    mine = client.get("/api/me/reviews").json()
    ids = [t["id"] for g in mine for t in g["tasks"]]
    assert task["id"] in ids

    cancelled = client.post(f"/api/tasks/{task['id']}/review/cancel")
    assert cancelled.status_code == 200, cancelled.text
    assert cancelled.json()["reviewStatus"] == "none"
    assert cancelled.json()["reviewerId"] == "u-james"

    leftover = client.get("/api/me/reviews").json()
    leftover_ids = [t["id"] for g in leftover for t in g["tasks"]]
    assert task["id"] not in leftover_ids

    events = client.get(f"/api/tasks/{task['id']}/review/events").json()
    assert [e["eventType"] for e in events] == ["requested", "cancelled"]


def test_review_changes_requested_then_rerequest(client):
    created = client.post(
        "/api/projects/p-220869/tasks",
        json={"title": "Leaf check", "description": "", "date": "2026-08-21", "assigneeId": "u-james"},
    )
    task_id = created.json()["id"]
    client.post(f"/api/tasks/{task_id}/steps", json={"tool": "Excel", "title": "Done"})
    client.post(f"/api/tasks/{task_id}/review/request", json={"reviewerId": "u-priya"})
    decided = client.post(
        f"/api/tasks/{task_id}/review/decision",
        json={"decision": "changes_requested", "note": "Missing trib width"},
    )
    assert decided.status_code == 200, decided.text
    assert decided.json()["reviewStatus"] == "changes_requested"

    again = client.post(f"/api/tasks/{task_id}/review/request", json={"reviewerId": "u-marcus"})
    assert again.status_code == 200, again.text
    assert again.json()["reviewStatus"] == "pending"
    assert again.json()["reviewerId"] == "u-marcus"
