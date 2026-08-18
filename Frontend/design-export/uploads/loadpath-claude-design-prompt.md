# Prompt for Claude Design

Copy everything below the line into Claude Design as your starting prompt. It's written so Claude Design has enough context to make good judgment calls on its own — you don't need to explain anything else first.

---

Build a working, high-fidelity interactive prototype (not a static mockup — filters, tabs, and modals should actually function) for a product called **Loadpath**.

## The problem this solves

Loadpath is an internal tool for structural engineering firms. Here's the real workflow it's built around: an engineer reads an email from an architect saying a column moved, which means a beam needs to be resized. The engineer opens Bluebeam to mark up the drawing, opens RISA (structural analysis software) to re-check the beam, maybe does a hand calc to confirm bearing length. Right now, none of that gets documented — the engineer just does the work. Nobody records *what* was decided, *why*, or *how* they got there. The only things engineers have today are a rough "thought process" doc in Bluebeam, or a timesheet that just logs hours with no context.

That's a real liability: when a senior engineer reviews the work, or a project comes back two years later for a forensic question, or a new hire inherits a project, there's no trail. Loadpath's job is to make capturing that trail nearly effortless — something that happens *as a byproduct* of the work, not a separate report someone has to remember to write.

## Who uses it

Structural engineers at a mid-size firm, working across many active projects at once, each project with a small team. A senior engineer or PM needs to see what's happening on a project without interrupting the team to ask. An individual engineer needs to see their own open work across every project they're touching.

## The core model

Everything is organized as: **Project → Task → Steps**.

- A **Project** is a job (e.g. "220869 — Riverside Logistics Warehouse"), with a client name and a status (active / reference-only / etc).
- A **Task** is a unit of work within a project (e.g. "Resize gridline beam per architect RFI"), assigned to one person, with a status (not started / in progress / complete).
- A **Step** is a single logged touchpoint within a task — literally one thing the engineer did, tied to one tool (Email, Bluebeam, RISA, Excel, Hand Calc, PDF Markup, Call, Site Visit). A task is really a *chain* of these steps in the order they happened. This chain **is** the product's signature visual idea — like a structural load path, it's the literal path a decision traveled from trigger (the email) to resolution (the final calc). Render each task's steps as a row of small connected nodes (icon + tool name), in sequence, that you can click through — not a plain bulleted list.

Each step can carry (all optional except the tool and a short title):
- A file path (e.g. `/Users/jhinsperger/Desktop/220869/220869.rsm`)
- A short summary of what happened
- A screenshot attachment
- **Critical decision & reasoning** — this is the single most important field in the whole product. It's a free-text note on *why* the engineer made the call they made, what the alternative was, and what tradeoff they weighed. Give this field visual weight — it shouldn't look like just another form field.
- Time spent (hours)
- What changed as a result (e.g. "beam size at gridline C only")
- Links to similar past projects, for when a firm does the same kind of job repeatedly (e.g. lots of joist projects) and doesn't want to re-explain the same reasoning from scratch every time — they should be able to reference a past project's step and just describe what's different this time.
- A correspondence note (e.g. what was said on a call)

## Required screens

1. **My Work** — the default, personal view. Shows the logged-in engineer's own tasks, grouped by project, each with a small progress indicator per project (e.g. "2/3 tasks complete"). This is "what am I working on, everywhere."

2. **Projects — grid view** — a card per project: number, name, client, status badge, progress bar, and small overlapping avatars of whoever's touched it. Clicking a card drills into:

3. **Projects — single project view ("Project History")** — every task on this project, from every team member, with each task card showing who it's assigned to (avatar + name, clickable to reassign on the spot). This is "where does this project actually stand, and who's doing what." This is the view a senior engineer or PM would live in.

4. **Step detail** — clicking any step in a chain opens the full record for that step: everything listed under "the core model" above, cleanly laid out, with the reasoning field visually called out as the most important thing on the screen.

5. **Add task** — a simple form: title, description, project, assignee, date.

6. **Log a step** — the core data-entry moment. Pick a tool (icon grid), then a form appears: title, file path, what happened, an actual screenshot upload with image preview, the critical-decision/reasoning field, time spent, what changed, and a way to tag a similar past project — with a "reuse that project's reasoning as a starting point" shortcut that pulls in the old reasoning text so the engineer only has to edit the parts that are different this time.

7. A **filter bar** across Date, Project, Tool, and (in project view) Person, plus a simple search across task titles/descriptions/project names.

## Visual direction

This is a professional daily-use tool for engineers, not a marketing site — favor clarity and information density over flourish, but it should still feel considered and specific to structural engineering, not like generic SaaS. Some starting points, feel free to refine:

- Background: a very light, cool off-white with a faint dot grid (like graph/drafting paper) — this nods to how engineers already sketch and to the dot-grid wireframes this brief came from.

## A concrete example to build with (use this as real sample content, not placeholder lorem ipsum)

**Project 220869 — Riverside Logistics Warehouse**, client Alder Development, status active.

**Task 1: "Resize gridline beam per architect RFI"** — assigned to James Hinsperger, status complete, logged Aug 12, 2026, 3.75 hours total. The chain of steps:

1. **Email**, 8:41 AM — "RFI-014 from architect." Architect moved gridline C two feet east to clear a new mechanical shaft, and asked the team to confirm the beam still works at the wider bay.
2. **Bluebeam**, 9:15 AM — "Markup on S-201." File: `S201_markup.pdf`. Redlined the new gridline location on the structural plan for the drafting team.
3. **RISA**, 10:02 AM — "RISA re-check, gridline C." File: `220869.rsm`. Summary: reran the beam at the new bay width to confirm capacity and deflection. **Reasoning: "Upsized the beam from W16x26 to W18x35. Wanted to keep the depth reasonable at the wider span and hold deflection under L/360 without adding a midspan brace, which the architect wanted to avoid."** Time spent: 1.25h. Things changed: "Beam size at gridline C only, bearing seats unaffected." Similar past project: 241203. Correspondence: "Called the architect to understand why the move was needed — turns out they need to fit a transport truck through the wider bay."
4. **Hand Calc**, 11:40 AM — "Hand check, bearing length." File: `bearing_check.pdf`. Quick hand calc confirming bearing length still clears the code minimum at the new reaction. 0.5h.

Include at least one other project ("250817 — Maple Street Office Addition") with a couple of in-progress and not-started tasks assigned to other team members (Priya Anand, Marcus Cole, Dana Whitfield), and a third, older "reference" project (241203) with one complete task, so the "reuse reasoning from a similar project" flow has something real to point to.

## What "done" looks like

Someone should be able to open this prototype, land on My Work, click into a step to see the reasoning behind it, switch to Projects, drill into a project to see the whole team's work on it, reassign a task, and open "Log a step" to see the full data-entry form including a real screenshot upload. It should feel like a tool an engineer would actually want to use under deadline pressure — fast, unobtrusive, and clearly valuable the moment they see the reasoning trail laid out.

---
