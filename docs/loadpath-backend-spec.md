
---

## 1. The problem

Structural engineers make dozens of small, consequential decisions a day — resize a beam because an architect moved a column, change a joist spec because a fabricator flagged a bearing conflict, adjust a foundation load because MEP added new equipment. Right now none of that reasoning gets captured anywhere. The engineer reads an email, opens Bluebeam to mark up a drawing, opens RISA to re-check the member, does a hand calc, and moves on. The *decision* — what changed, why, what the alternative was — lives only in that engineer's head.

The closest things firms have today are a loose "thought process" doc in Bluebeam, or a timesheet that logs hours with zero context. Neither answers "why did we do it this way" for a senior engineer reviewing the work, or for whoever inherits the project two years later.

**The core risk to this whole project is adoption, not features.** Documentation that's bolted on as a separate step will lose to deadline pressure every time — this is a well-documented failure mode (in both academic design-rationale-capture research going back to the 1970s, and in this team's own past experience trying to change file-naming conventions at a prior company). The backend has to be built around that constraint from day one, not patched to address it later.

## 2. What already exists

A frontend prototype ("Loadpath") is built and working. It assumes this object model, which the backend needs to match:

- **Project** — a job. `id, number, name, client, status`
- **Task** — a unit of work inside a project, assigned to one person. `id, title, description, date, assignee, status (not-started | in-progress | complete), timeSpentHrs`
- **Step** — a single logged touchpoint within a task, tied to one tool. This is the atomic unit of the whole product. `id, tool (email | bluebeam | risa | handcalc | excel | call | site | pdf), timestamp, title, filePath, summary, reasoning, timeSpentHrs, thingsChanged, similarProjects (list of project numbers), correspondence, screenshot`

A task's steps render as a connected chain in the UI (the "load path" metaphor — literally the path a decision traveled). The `reasoning` field on a step is the single most important field in the product; everything else exists to make capturing that field as cheap as possible.

The frontend currently runs on local mock state. It needs a real backend behind it: persistence, auth, multi-user/multi-project sync, and — the hard part — a way to generate step drafts automatically instead of relying on an engineer to open the app and type.

## 3. Product principles that constrain the technical design

These came directly out of thinking through why the old naming-convention rollout failed, and they should override "cleaner" technical choices where they conflict:

1. **The marginal cost of logging a step must approach zero.** A form with six fields loses to deadline pressure. A pre-filled draft that just needs one sentence of confirmation does not. This is why passive capture is the actual product, not a nice-to-have on top of the manual UI.
2. **Don't ask engineers to change where or how they work.** No new place to save files. Loadpath links to files where they already live (local disk, network drive, whatever the firm already uses) rather than requiring upload into the app. RISA, Bluebeam, Excel stay exactly as they are.
3. **The payoff has to land on the person doing the logging, not just on some future reader.** The "similar past project" reasoning-reuse feature and the eventual timesheet replacement both exist because they give the *logger* a same-week reason to bother, not just a someday-someone-will-thank-you reason.
4. **It must not feel like surveillance.** Managers being able to see "what everyone did" is a real feature, but a background process that watches an engineer's machine has to be transparent, scoped, pausable, and reviewable by that engineer — or it'll get worked around, same as the naming convention did.

## 4. System overview

Four pieces:

1. **API + database** — the source of truth for Projects, Tasks, Steps, Users, Orgs. Standard REST/JSON (or GraphQL if preferred) behind auth. This is what the existing frontend talks to.
2. **Local capture agent** — a lightweight background process running on the engineer's machine. Watches for signals (a file saved in a project folder, a new email matching a project reference, an app coming into focus) and turns them into **draft steps**, not confirmed ones.
3. **Draft review / inbox** — a small, low-friction UI surface (could be a notification, a tray-app popup, or a strip inside the main app) where an engineer sees "Loadpath noticed you saved `220869.rsm` at 10:02 AM — want to log this?" and either dismisses it, or adds one line of reasoning and confirms. Confirming a draft is what actually creates a Step via the API.
4. **Integrations layer** (later phase) — email (Outlook/Gmail API) and eventually direct parsers for tool-specific files, feeding the same draft pipeline as the file watcher.

```
[File system watcher] ─┐
[Email watcher]        ├─► [Local capture agent] ─► [Draft queue, local] ─► [Draft review UI] ─► confirm ─► [API] ─► [DB]
[Active window watcher]┘                                                         │
                                                                              dismiss (never leaves device)
```

Important: drafts should be assembled and held **locally** until the engineer confirms them. Nothing gets sent to the backend, and nothing is visible to anyone else, until the engineer actively confirms it. That's the concrete answer to the surveillance concern — the agent watches, but the *product* only records what a human signed off on.

## 5. Data model

```
Organization
  id, name, plan

User
  id, org_id, name, email, initials, role (engineer | reviewer | admin)

Project
  id, org_id, number, name, client, status (active | reference | archived)

Task
  id, project_id, title, description, date, assignee_id, status, time_spent_hrs

Step
  id, task_id, tool, timestamp, title,
  file_path (string, just a reference — not a copy of the file),
  summary, reasoning, time_spent_hrs, things_changed,
  correspondence, screenshot_url (nullable, points to object storage),
  created_via (manual | draft_confirmed)

StepSimilarProject   -- join table
  step_id, project_id

DraftStep   -- lives client-side on the capture agent until confirmed; only synced to
              the backend once a user confirms it and it becomes a real Step
  id, detected_tool, detected_file_path, detected_timestamp,
  suggested_title, suggested_project_id (best guess), status (pending | dismissed | confirmed)
```

Notes:
- `file_path` is intentionally just a string reference, per principle #2 — Loadpath never takes ownership of the engineer's files.
- `screenshot_url` is the one thing that does need real storage (S3-compatible object storage), since a screenshot is pasted directly into the app.
- `DraftStep` is deliberately not part of the main synced schema — it's local-first, and only crosses into the backend's world at the moment of confirmation. Whether that ends up being a local SQLite table on the agent or an in-memory queue is an implementation detail; the important constraint is it doesn't touch the server unmoderated.

## 6. How passive capture should work, in more detail

**Signal sources, roughly in order of build priority:**

1. **File system watcher.** Watch a configured set of project folders (or infer them from a project-number-in-path convention, e.g. `.../220869/...`) for file saves in extensions the firm cares about (`.rsm` for RISA, `.xlsx`, `.pdf`, Bluebeam session files, etc.). A save event becomes a draft: tool inferred from extension, file path, timestamp, and project guessed from the path.
2. **Active window / app-in-focus tracking** (lighter-weight, optional, and the one most likely to feel invasive — make this the first thing a user can disable). Used mainly to help guess *which* task a file save belongs to, not to log time spent in an app generally.
3. **Email.** Via the Outlook/Gmail API, watch for incoming mail referencing a known project number or from known architect/client contacts, and draft an "Email" step from it. This is the trigger event in the beam-resize example from the product brief, so it matters a lot for demonstrating value — but it also touches other people's correspondence, so scope it carefully (e.g. only mail sent *to* the engineer, never anything broader) and make it opt-in per user.
4. **Tool-specific parsers** (later phase, high value but high effort) — e.g. reading a RISA output file to auto-suggest what the reasoning field's structural summary might contain (member size, governing load case), rather than just noting that the file changed.

**The confirm step is not optional to build well.** A draft step should show up somewhere low-friction — a small tray notification, a sidebar strip, whatever fits the platform — with the inferred fields pre-filled, and just ask for the one field the machine can't infer: the reasoning. If confirming a draft takes more than about 10 seconds, this whole approach fails for the same reason the manual form does.

## 7. API surface the frontend needs

The existing frontend does these operations against mock state today; the backend needs to support the equivalent:

- `GET /projects` (scoped to org)
- `GET /projects/:id` with nested tasks
- `POST /projects/:id/tasks`
- `PATCH /tasks/:id` (status changes, reassignment)
- `POST /tasks/:id/steps`
- `GET /users` (for assignee pickers)
- `GET /me/tasks?date_range=&project=&tool=` (powers "My Work" with server-side filtering once data volume matters)
- `POST /drafts/:id/confirm` → creates a real Step
- `POST /drafts/:id/dismiss`
- Auth: standard session or JWT, scoped to `org_id` on every query — this is a multi-tenant product from day one, since it's meant to sell to multiple firms.

## 8. Suggested stack (adjust freely — this is a starting point, not a constraint)

- **API**: Node/TypeScript (Express or Fastify) or Python (FastAPI) — either is fine; pick whichever the person building this is faster in.
- **Database**: Postgres. The data is clearly relational (Project → Task → Step, plus join tables), and you'll want real querying for filters (date ranges, tool, person) as data grows.
- **Object storage**: S3-compatible bucket for screenshots.
- **Capture agent**: a small local process — Electron background service (easiest given the frontend is already React) or a lightweight native watcher (Node with `chokidar` for file watching is a reasonable starting point) that talks to the API over HTTPS with a device-scoped token.
- **Auth**: standard email/password or SSO (Google/Microsoft — likely relevant since Outlook integration is already in scope) with org-level tenancy.

## 9. Phased build plan

**Phase 0 — Make the existing frontend real.** Stand up the API + Postgres, wire the frontend to it instead of mock state. No passive capture yet — this validates the data model and gets a team actually using manual logging.

**Phase 1 — File watcher + draft/confirm loop.** The highest-leverage piece. Build the local agent watching a configured folder set, generating drafts, and the low-friction confirm UI. This is the point where the "feels like more work" problem starts actually getting solved.

**Phase 2 — Email integration.** Wire up the trigger-event side of the workflow (architect email → draft step), scoped narrowly per the privacy note above.

**Phase 3 — Timesheet convergence.** If `time_spent_hrs` roll-ups from Steps can become the firm's actual timesheet, this removes a second piece of duplicate work instead of just adding a new one — this is probably the single highest-leverage adoption lever available, and worth prioritizing once the core loop is solid.

**Phase 4 — Tool-specific parsers** (RISA/Bluebeam file content, not just file-save events) for richer auto-drafted summaries.

## 10. Open decisions to make before/while building

- **Platform for the capture agent**: Windows first is likely correct, since RISA and most structural analysis tools are Windows-only in most firms — confirm this against the actual target customer's environment.
- **IT/deployment friction**: a background agent that watches the file system is exactly the kind of thing a firm's IT department will (rightly) want to vet before letting it onto employee machines. Worth scoping what data leaves the device, and being ready to document it, before this becomes a blocker.
- **Where the line is between "helpful inference" and "creepy tracking.**" Recommend defaulting every new signal source to off, with a clear per-source toggle, rather than opting people in and asking them to turn things off.
- **Data ownership and security**: engineering firms are handling client IP (drawings, calcs); expect security questionnaires from any real customer. Worth deciding early whether file *content* ever touches Loadpath's servers (recommendation: no, only paths and explicitly-attached screenshots, per principle #2) since that materially simplifies the security story.
