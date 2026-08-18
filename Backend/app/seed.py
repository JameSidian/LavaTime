import json
from datetime import date, datetime

from sqlalchemy.orm import Session, selectinload

from .config import settings
from . import models
from .task_status import sync_task_status

GRAVITY_TEMPLATE_ID = "tpl-gravity-design"
GRAVITY_TEMPLATE_STEPS = [
    {"tool": "Bluebeam", "title": "Determine worst case beams"},
    {"tool": "RISA", "title": "Build the analysis model"},
    {"tool": "Excel", "title": "Run Excel checks"},
    {"tool": "Bluebeam", "title": "Markup Bluebeam file"},
]

USERS = [
    ("u-james", "James Hinsperger", "james.hinsperger@example.com", "JH", "#5d5294", "Structural EIT"),
    ("u-priya", "Priya Anand", "priya.anand@example.com", "PA", "#4a6b8a", "Structural Engineer"),
    ("u-marcus", "Marcus Cole", "marcus.cole@example.com", "MC", "#7a5b46", "Structural Engineer"),
    ("u-dana", "Dana Whitfield", "dana.whitfield@example.com", "DW", "#4f6f5c", "CAD / Detailing"),
]


def _step(**kwargs) -> models.Step:
    kwargs.setdefault("created_via", "manual")
    if "completed_at" not in kwargs and kwargs.get("timestamp") is not None:
        kwargs["completed_at"] = kwargs["timestamp"]
    return models.Step(**kwargs)


def seed(db: Session) -> None:
    if db.get(models.Organization, settings.org_id):
        return

    db.add(models.Organization(id=settings.org_id, name="Sidian", plan="prototype"))
    for uid, name, email, initials, color, title in USERS:
        db.add(
            models.User(
                id=uid,
                org_id=settings.org_id,
                name=name,
                email=email,
                initials=initials,
                color=color,
                role="engineer",
                title=title,
            )
        )

    riverside = models.Project(
        id="p-220869",
        org_id=settings.org_id,
        number="220869",
        name="Riverside Logistics Warehouse",
        client="Alder Development",
        status="active",
        tasks=[
            models.Task(
                id="t1",
                project_id="p-220869",
                title="Resize gridline beam per architect RFI",
                description="Architect moved gridline C two feet east for a mechanical shaft. Confirm the beam works at the wider bay.",
                assignee_id="u-james",
                status="complete",
                date=date(2026, 8, 12),
                steps=[
                    _step(
                        id="s1-email",
                        task_id="t1",
                        tool="Email",
                        timestamp=datetime(2026, 8, 12, 8, 41),
                        title="RFI-014 from architect",
                        summary="Architect moved gridline C two feet east to clear a new mechanical shaft, and asked us to confirm the beam still works at the wider bay.",
                        time_spent_hrs=0.25,
                    ),
                    _step(
                        id="s1-bluebeam",
                        task_id="t1",
                        tool="Bluebeam",
                        timestamp=datetime(2026, 8, 12, 9, 15),
                        title="Markup on S-201",
                        file_path="S201_markup.pdf",
                        summary="Redlined the new gridline location on the structural plan for the drafting team.",
                        time_spent_hrs=1.75,
                        screenshot_url="S201_markup_p2.png",
                    ),
                    _step(
                        id="s1-risa",
                        task_id="t1",
                        tool="RISA",
                        timestamp=datetime(2026, 8, 12, 10, 2),
                        title="RISA re-check, gridline C",
                        file_path="/Users/jhinsperger/Desktop/220869/220869.rsm",
                        summary="Reran the beam at the new bay width to confirm capacity and deflection.",
                        reasoning="Upsized the beam from W16x26 to W18x35. Wanted to keep the depth reasonable at the wider span and hold deflection under L/360 without adding a midspan brace, which the architect wanted to avoid.",
                        time_spent_hrs=1.25,
                        things_changed="Beam size at gridline C only, bearing seats unaffected.",
                        correspondence="Called the architect to understand why the move was needed — turns out they need to fit a transport truck through the wider bay.",
                        screenshot_url="risa_deflection_check.png",
                    ),
                    _step(
                        id="s1-handcalc",
                        task_id="t1",
                        tool="Hand Calc",
                        timestamp=datetime(2026, 8, 12, 11, 40),
                        title="Hand check, bearing length",
                        file_path="bearing_check.pdf",
                        summary="Quick hand calc confirming bearing length still clears the code minimum at the new reaction.",
                        time_spent_hrs=0.5,
                    ),
                ],
            ),
            models.Task(
                id="t2",
                project_id="p-220869",
                title="Check joist bearing at north wall",
                description="Contractor RFI on the joist seat detail at the north masonry wall.",
                assignee_id="u-james",
                status="complete",
                date=date(2026, 8, 10),
                steps=[
                    _step(
                        id="s2-email",
                        task_id="t2",
                        tool="Email",
                        timestamp=datetime(2026, 8, 10, 8, 2),
                        title="Contractor RFI on joist seat",
                        summary="Contractor found the seat angle conflicts with the bond beam course.",
                    ),
                    _step(
                        id="s2-excel",
                        task_id="t2",
                        tool="Excel",
                        timestamp=datetime(2026, 8, 10, 9, 30),
                        title="Joist reaction takeoff",
                        file_path="joist_reactions.xlsx",
                        reasoning="Kept the existing seat depth and moved the anchor down one course rather than deepening the seat — the seat change would have driven a new shop drawing cycle on joists already in fabrication.",
                        time_spent_hrs=0.75,
                        things_changed="Anchor elevation at north wall only.",
                    ),
                ],
            ),
            models.Task(
                id="t3",
                project_id="p-220869",
                title="Confirm deck diaphragm at shaft opening",
                description="New shaft penetrates the roof deck; check diaphragm transfer around the opening.",
                assignee_id="u-james",
                status="in-progress",
                date=date(2026, 8, 14),
                steps=[
                    _step(
                        id="s3-bluebeam",
                        task_id="t3",
                        tool="Bluebeam",
                        timestamp=datetime(2026, 8, 14, 13, 20),
                        title="Locate opening on S-301",
                        file_path="S301_shaft.pdf",
                        time_spent_hrs=0.25,
                    )
                ],
            ),
            models.Task(
                id="t4",
                project_id="p-220869",
                title="Update S-201 for revised bay",
                description="Issue the revised plan sheet with the new gridline and beam call-out.",
                assignee_id="u-dana",
                status="not-started",
                date=date(2026, 8, 18),
            ),
        ],
    )
    maple = models.Project(
        id="p-250817",
        org_id=settings.org_id,
        number="250817",
        name="Maple Street Office Addition",
        client="Corbin & Vale Partners",
        status="active",
        tasks=[
            models.Task(
                id="t5",
                project_id="p-250817",
                title="Size transfer girder at grid 4",
                description="Two columns land off-grid at level 2; a transfer girder carries them to grid 4.",
                assignee_id="u-priya",
                status="in-progress",
                date=date(2026, 8, 13),
                steps=[
                    _step(
                        id="s5-email",
                        task_id="t5",
                        tool="Email",
                        timestamp=datetime(2026, 8, 13, 9, 5),
                        title="Column offsets from architect",
                        summary="Confirmed the two column offsets at level 2 are final.",
                    ),
                    _step(
                        id="s5-risa",
                        task_id="t5",
                        tool="RISA",
                        timestamp=datetime(2026, 8, 13, 11, 15),
                        title="Transfer girder trial sizes",
                        file_path="250817_transfer.rsm",
                        reasoning="Running a built-up plate girder against a W40 rolled section. Leaning rolled for fabrication cost even at the depth penalty, pending ceiling clearance from the mechanical consultant.",
                        time_spent_hrs=2.0,
                        things_changed="Nothing issued yet — still trial sizing.",
                    ),
                ],
            ),
            models.Task(
                id="t6",
                project_id="p-250817",
                title="Foundation check for new elevator pit",
                description="Verify bearing and pit wall reinforcing against the geotech report.",
                assignee_id="u-marcus",
                status="not-started",
                date=date(2026, 8, 20),
            ),
            models.Task(
                id="t7",
                project_id="p-250817",
                title="Coordinate roof screen framing",
                description="Mechanical screen posts need framing support at the roof.",
                assignee_id="u-dana",
                status="in-progress",
                date=date(2026, 8, 11),
                steps=[
                    _step(
                        id="s7-call",
                        task_id="t7",
                        tool="Call",
                        timestamp=datetime(2026, 8, 11, 10, 40),
                        title="Mechanical coordination call",
                        correspondence="Mechanical confirmed the screen height drops from 8 ft to 6 ft, so the post uplift reactions come down.",
                        time_spent_hrs=0.5,
                    ),
                    _step(
                        id="s7-bluebeam",
                        task_id="t7",
                        tool="Bluebeam",
                        timestamp=datetime(2026, 8, 11, 14, 10),
                        title="Mark screen post locations",
                        file_path="S401_screen.pdf",
                        time_spent_hrs=0.5,
                    ),
                ],
            ),
            models.Task(
                id="t8",
                project_id="p-250817",
                title="Review Priya's girder calc",
                description="Second set of eyes on the transfer girder before it goes to the PM.",
                assignee_id="u-james",
                status="not-started",
                date=date(2026, 8, 19),
            ),
        ],
    )
    northfield = models.Project(
        id="p-241203",
        org_id=settings.org_id,
        number="241203",
        name="Northfield Joist Retrofit",
        client="Halden Industrial",
        status="reference",
        tasks=[
            models.Task(
                id="t9",
                project_id="p-241203",
                title="Joist reinforcement scheme for added rooftop units",
                description="Existing bar joists reinforced for three new rooftop units.",
                assignee_id="u-james",
                status="complete",
                date=date(2024, 11, 14),
                steps=[
                    _step(
                        id="s9-risa",
                        task_id="t9",
                        tool="RISA",
                        timestamp=datetime(2024, 11, 14, 15, 15),
                        title="Joist reinforcement, bays 4-7",
                        file_path="241203_joists.rsm",
                        summary="Checked existing joists against new unit loads and sized reinforcement.",
                        reasoning="Reinforced the existing joists with a bottom-chord angle rather than replacing them. Replacement meant taking the roof out of service for a week, which the owner could not accept, and the added chord area got us the capacity with the units placed near panel points.",
                        time_spent_hrs=3.0,
                        things_changed="Bottom chord reinforcement at bays 4 through 7.",
                    )
                ],
            )
        ],
    )
    db.add_all([riverside, maple, northfield])
    db.flush()
    db.add(models.StepSimilarProject(step_id="s1-risa", project_id="p-241203"))
    db.commit()


def seed_templates(db: Session) -> None:
    if db.get(models.TaskTemplate, GRAVITY_TEMPLATE_ID):
        return
    if not db.get(models.Organization, settings.org_id):
        return
    db.add(
        models.TaskTemplate(
            id=GRAVITY_TEMPLATE_ID,
            org_id=settings.org_id,
            name="Gravity design",
            task_title="Gravity design",
            task_description=(
                "Determine governing beams, build the analysis model, "
                "run spreadsheet checks, and mark up the drawings."
            ),
            steps_json=json.dumps(GRAVITY_TEMPLATE_STEPS),
            built_in=True,
        )
    )
    db.commit()


def heal_task_statuses(db: Session) -> None:
    tasks = (
        db.query(models.Task)
        .options(selectinload(models.Task.steps), selectinload(models.Task.subtasks))
        .all()
    )
    for task in tasks:
        if task.parent_id:
            sync_task_status(task)
    for task in tasks:
        if not task.parent_id:
            sync_task_status(task)
    db.commit()
