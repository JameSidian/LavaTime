import type { Project, Step, Task } from "../types/loadpath";
import { DANA_ID, JAMES_ID, MARCUS_ID, PRIYA_ID } from "./users";

function step(
  partial: Omit<Step, "similarProjects" | "createdVia" | "completedAt"> & {
    similarProjects?: string[];
    completedAt?: string | null;
  },
): Step {
  return {
    similarProjects: partial.similarProjects ?? [],
    createdVia: "manual",
    ...partial,
    completedAt: partial.completedAt === undefined ? partial.timestamp : partial.completedAt,
  };
}

function task(partial: Omit<Task, "reviewStatus"> & { reviewStatus?: Task["reviewStatus"] }): Task {
  return { reviewStatus: "none", ...partial };
}

export const SEED_PROJECTS: Project[] = [
  {
    id: "p-220869",
    number: "220869",
    name: "Riverside Logistics Warehouse",
    client: "Alder Development",
    status: "active",
    tasks: [
      task({
        id: "t1",
        projectId: "p-220869",
        title: "Resize gridline beam per architect RFI",
        description:
          "Architect moved gridline C two feet east for a mechanical shaft. Confirm the beam works at the wider bay.",
        assigneeId: JAMES_ID,
        status: "complete",
        date: "2026-08-12",
        steps: [
          step({
            id: "s1-email",
            taskId: "t1",
            tool: "Email",
            timestamp: "2026-08-12T08:41:00",
            title: "RFI-014 from architect",
            summary:
              "Architect moved gridline C two feet east to clear a new mechanical shaft, and asked us to confirm the beam still works at the wider bay.",
            timeSpentHrs: 0.25,
          }),
          step({
            id: "s1-bluebeam",
            taskId: "t1",
            tool: "Bluebeam",
            timestamp: "2026-08-12T09:15:00",
            title: "Markup on S-201",
            filePath: "S201_markup.pdf",
            summary:
              "Redlined the new gridline location on the structural plan for the drafting team.",
            timeSpentHrs: 1.75,
            screenshotName: "S201_markup_p2.png",
          }),
          step({
            id: "s1-risa",
            taskId: "t1",
            tool: "RISA",
            timestamp: "2026-08-12T10:02:00",
            title: "RISA re-check, gridline C",
            filePath: "/Users/jhinsperger/Desktop/220869/220869.rsm",
            summary:
              "Reran the beam at the new bay width to confirm capacity and deflection.",
            reasoning:
              "Upsized the beam from W16x26 to W18x35. Wanted to keep the depth reasonable at the wider span and hold deflection under L/360 without adding a midspan brace, which the architect wanted to avoid.",
            timeSpentHrs: 1.25,
            thingsChanged: "Beam size at gridline C only, bearing seats unaffected.",
            similarProjects: ["241203"],
            correspondence:
              "Called the architect to understand why the move was needed — turns out they need to fit a transport truck through the wider bay.",
            screenshotName: "risa_deflection_check.png",
          }),
          step({
            id: "s1-handcalc",
            taskId: "t1",
            tool: "Hand Calc",
            timestamp: "2026-08-12T11:40:00",
            title: "Hand check, bearing length",
            filePath: "bearing_check.pdf",
            summary:
              "Quick hand calc confirming bearing length still clears the code minimum at the new reaction.",
            timeSpentHrs: 0.5,
          }),
        ],
      }),
      task({
        id: "t2",
        projectId: "p-220869",
        title: "Check joist bearing at north wall",
        description: "Contractor RFI on the joist seat detail at the north masonry wall.",
        assigneeId: JAMES_ID,
        status: "complete",
        date: "2026-08-10",
        steps: [
          step({
            id: "s2-email",
            taskId: "t2",
            tool: "Email",
            timestamp: "2026-08-10T08:02:00",
            title: "Contractor RFI on joist seat",
            summary: "Contractor found the seat angle conflicts with the bond beam course.",
          }),
          step({
            id: "s2-excel",
            taskId: "t2",
            tool: "Excel",
            timestamp: "2026-08-10T09:30:00",
            title: "Joist reaction takeoff",
            filePath: "joist_reactions.xlsx",
            reasoning:
              "Kept the existing seat depth and moved the anchor down one course rather than deepening the seat — the seat change would have driven a new shop drawing cycle on joists already in fabrication.",
            timeSpentHrs: 0.75,
            thingsChanged: "Anchor elevation at north wall only.",
          }),
        ],
      }),
      task({
        id: "t3",
        projectId: "p-220869",
        title: "Confirm deck diaphragm at shaft opening",
        description:
          "New shaft penetrates the roof deck; check diaphragm transfer around the opening.",
        assigneeId: JAMES_ID,
        status: "in-progress",
        date: "2026-08-14",
        steps: [
          step({
            id: "s3-bluebeam",
            taskId: "t3",
            tool: "Bluebeam",
            timestamp: "2026-08-14T13:20:00",
            title: "Locate opening on S-301",
            filePath: "S301_shaft.pdf",
            timeSpentHrs: 0.25,
          }),
        ],
      }),
      task({
        id: "t4",
        projectId: "p-220869",
        title: "Update S-201 for revised bay",
        description: "Issue the revised plan sheet with the new gridline and beam call-out.",
        assigneeId: DANA_ID,
        status: "not-started",
        date: "2026-08-18",
        steps: [],
      }),
    ],
  },
  {
    id: "p-250817",
    number: "250817",
    name: "Maple Street Office Addition",
    client: "Corbin & Vale Partners",
    status: "active",
    tasks: [
      task({
        id: "t5",
        projectId: "p-250817",
        title: "Size transfer girder at grid 4",
        description:
          "Two columns land off-grid at level 2; a transfer girder carries them to grid 4.",
        assigneeId: PRIYA_ID,
        status: "in-progress",
        date: "2026-08-13",
        steps: [
          step({
            id: "s5-email",
            taskId: "t5",
            tool: "Email",
            timestamp: "2026-08-13T09:05:00",
            title: "Column offsets from architect",
            summary: "Confirmed the two column offsets at level 2 are final.",
          }),
          step({
            id: "s5-risa",
            taskId: "t5",
            tool: "RISA",
            timestamp: "2026-08-13T11:15:00",
            title: "Transfer girder trial sizes",
            filePath: "250817_transfer.rsm",
            reasoning:
              "Running a built-up plate girder against a W40 rolled section. Leaning rolled for fabrication cost even at the depth penalty, pending ceiling clearance from the mechanical consultant.",
            timeSpentHrs: 2.0,
            thingsChanged: "Nothing issued yet — still trial sizing.",
          }),
        ],
      }),
      task({
        id: "t6",
        projectId: "p-250817",
        title: "Foundation check for new elevator pit",
        description: "Verify bearing and pit wall reinforcing against the geotech report.",
        assigneeId: MARCUS_ID,
        status: "not-started",
        date: "2026-08-20",
        steps: [],
      }),
      task({
        id: "t7",
        projectId: "p-250817",
        title: "Coordinate roof screen framing",
        description: "Mechanical screen posts need framing support at the roof.",
        assigneeId: DANA_ID,
        status: "in-progress",
        date: "2026-08-11",
        steps: [
          step({
            id: "s7-call",
            taskId: "t7",
            tool: "Call",
            timestamp: "2026-08-11T10:40:00",
            title: "Mechanical coordination call",
            correspondence:
              "Mechanical confirmed the screen height drops from 8 ft to 6 ft, so the post uplift reactions come down.",
            timeSpentHrs: 0.5,
          }),
          step({
            id: "s7-bluebeam",
            taskId: "t7",
            tool: "Bluebeam",
            timestamp: "2026-08-11T14:10:00",
            title: "Mark screen post locations",
            filePath: "S401_screen.pdf",
            timeSpentHrs: 0.5,
          }),
        ],
      }),
      task({
        id: "t8",
        projectId: "p-250817",
        title: "Review Priya's girder calc",
        description: "Second set of eyes on the transfer girder before it goes to the PM.",
        assigneeId: JAMES_ID,
        status: "not-started",
        date: "2026-08-19",
        steps: [],
      }),
    ],
  },
  {
    id: "p-241203",
    number: "241203",
    name: "Northfield Joist Retrofit",
    client: "Halden Industrial",
    status: "reference",
    tasks: [
      task({
        id: "t9",
        projectId: "p-241203",
        title: "Joist reinforcement scheme for added rooftop units",
        description: "Existing bar joists reinforced for three new rooftop units.",
        assigneeId: JAMES_ID,
        status: "complete",
        date: "2024-11-14",
        steps: [
          step({
            id: "s9-risa",
            taskId: "t9",
            tool: "RISA",
            timestamp: "2024-11-14T15:15:00",
            title: "Joist reinforcement, bays 4-7",
            filePath: "241203_joists.rsm",
            summary: "Checked existing joists against new unit loads and sized reinforcement.",
            reasoning:
              "Reinforced the existing joists with a bottom-chord angle rather than replacing them. Replacement meant taking the roof out of service for a week, which the owner could not accept, and the added chord area got us the capacity with the units placed near panel points.",
            timeSpentHrs: 3.0,
            thingsChanged: "Bottom chord reinforcement at bays 4 through 7.",
          }),
        ],
      }),
    ],
  },
];
