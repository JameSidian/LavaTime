import { describe, expect, it } from "vitest";
import { matchesDate, matchesTask, groupMyWork, taskStatusFromSteps, moveIdBefore } from "./filters";
import { SEED_PROJECTS } from "../data/seed";
import { JAMES_ID } from "../data/users";

const now = new Date(2026, 7, 17); // Aug 17, 2026

describe("matchesDate", () => {
  it("treats this-week as Mon-Sun of the given now", () => {
    expect(matchesDate("2026-08-18", "this-week", now)).toBe(true);
    expect(matchesDate("2026-08-12", "this-week", now)).toBe(false);
  });

  it("treats this-month as same calendar month", () => {
    expect(matchesDate("2026-08-10", "this-month", now)).toBe(true);
    expect(matchesDate("2024-11-14", "this-month", now)).toBe(false);
  });

  it("treats earlier as before this month", () => {
    expect(matchesDate("2024-11-14", "earlier", now)).toBe(true);
    expect(matchesDate("2026-08-10", "earlier", now)).toBe(false);
  });
});

describe("matchesTask", () => {
  const project = SEED_PROJECTS[0];
  const beam = project.tasks[0];

  it("matches search across title, description, and project", () => {
    expect(matchesTask(beam, project, { q: "gridline" }, now)).toBe(true);
    expect(matchesTask(beam, project, { q: "riverside" }, now)).toBe(true);
    expect(matchesTask(beam, project, { q: "nope" }, now)).toBe(false);
  });

  it("filters by tool used in any step", () => {
    expect(matchesTask(beam, project, { tool: "RISA" }, now)).toBe(true);
    expect(matchesTask(beam, project, { tool: "Call" }, now)).toBe(false);
  });
});

describe("taskStatusFromSteps", () => {
  it("derives status from how many steps are completed", () => {
    expect(taskStatusFromSteps([])).toBe("not-started");
    expect(taskStatusFromSteps([{ completedAt: null }, { completedAt: null }] as never)).toBe("not-started");
    expect(taskStatusFromSteps([{ completedAt: "2026-08-17T19:00:00" }, { completedAt: null }] as never)).toBe(
      "in-progress",
    );
    expect(
      taskStatusFromSteps([
        { completedAt: "2026-08-17T19:00:00" },
        { completedAt: "2026-08-17T19:31:00" },
      ] as never),
    ).toBe("complete");
  });
});

describe("moveIdBefore", () => {
  it("moves an id to the start, middle, or end", () => {
    const ids = ["a", "b", "c", "d"];
    expect(moveIdBefore(ids, "d", "a")).toEqual(["d", "a", "b", "c"]);
    expect(moveIdBefore(ids, "a", "c")).toEqual(["b", "a", "c", "d"]);
    expect(moveIdBefore(ids, "a", null)).toEqual(["b", "c", "d", "a"]);
    expect(moveIdBefore(ids, "b", "b")).toEqual(ids);
  });
});

describe("groupMyWork", () => {
  it("returns James's tasks grouped by project", () => {
    const groups = groupMyWork(SEED_PROJECTS, JAMES_ID, {});
    expect(groups.map((g) => g.project.number)).toEqual(["220869", "250817", "241203"]);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(["t1", "t2", "t3"]);
    expect(groups[1].tasks.map((t) => t.id)).toEqual(["t8"]);
  });
});
