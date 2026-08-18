import { describe, expect, it } from "vitest";
import { createMockApi } from "../api/mock";
import { SEED_PROJECTS } from "../data/seed";
import { DANA_ID, JAMES_ID, MARCUS_ID, PRIYA_ID } from "../data/users";

describe("mock api mutations", () => {
  it("creates a task on a project", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const task = await api.createTask({
      projectId: "p-220869",
      title: "New calc",
      description: "Check something",
      date: "2026-08-21",
      assigneeId: JAMES_ID,
    });
    const project = await api.getProject("p-220869");
    expect(project.tasks[0].id).toBe(task.id);
    expect(project.tasks[0].status).toBe("not-started");
  });

  it("reassigns a task", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await api.updateTask("t1", { assigneeId: DANA_ID });
    const project = await api.getProject("p-220869");
    expect(project.tasks.find((t) => t.id === "t1")?.assigneeId).toBe(DANA_ID);
  });

  it("appends a step and marks an empty task complete", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const step = await api.createStep("t8", {
      taskId: "t8",
      tool: "RISA",
      title: "First look",
      reasoning: "Checking Priya's sizes.",
    });
    const project = await api.getProject("p-250817");
    const task = project.tasks.find((t) => t.id === "t8")!;
    expect(task.steps.at(-1)?.id).toBe(step.id);
    expect(task.steps.at(-1)?.completedAt).toBeTruthy();
    expect(task.status).toBe("complete");
  });

  it("creates a gravity-design task from the built-in template", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const templates = await api.listTemplates();
    const gravity = templates.find((t) => t.name === "Gravity design");
    expect(gravity?.steps.map((s) => s.tool)).toEqual(["Bluebeam", "RISA", "Excel", "Bluebeam"]);
    const task = await api.createTask({
      projectId: "p-220869",
      title: "",
      description: "",
      date: "2026-08-21",
      assigneeId: JAMES_ID,
      templateId: gravity!.id,
    });
    expect(task.title).toBe("Gravity design");
    expect(task.steps).toHaveLength(0);
    expect(task.subtasks).toHaveLength(4);
    expect(task.subtasks!.every((s) => s.steps.length === 0)).toBe(true);
    expect(task.subtasks!.map((s) => s.title)).toEqual([
      "Determine worst case beams",
      "Build the analysis model",
      "Run Excel checks",
      "Markup Bluebeam file",
    ]);
    expect(task.status).toBe("not-started");

    const firstChild = task.subtasks![0];
    await api.createStep(firstChild.id, {
      taskId: firstChild.id,
      tool: "Bluebeam",
      title: "Picked governing beams",
    });
    let project = await api.getProject("p-220869");
    let saved = project.tasks.find((t) => t.id === task.id)!;
    expect(saved.status).toBe("in-progress");

    for (const child of saved.subtasks ?? []) {
      if (child.steps.length === 0) {
        await api.createStep(child.id, { taskId: child.id, tool: "Excel", title: "Done" });
      }
    }
    project = await api.getProject("p-220869");
    saved = project.tasks.find((t) => t.id === task.id)!;
    expect(saved.status).toBe("complete");
    expect(saved.subtasks!.every((s) => s.status === "complete")).toBe(true);
  });

  it("edits an existing step including reasoning", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await api.updateStep("s1-bluebeam", {
      title: "Markup on S-201, shaft clash",
      reasoning: "Marked the shaft so drafting sees the new gridline before they start.",
      timeSpentHrs: 2,
    });
    const project = await api.getProject("p-220869");
    const step = project.tasks.find((t) => t.id === "t1")!.steps.find((s) => s.id === "s1-bluebeam")!;
    expect(step.title).toBe("Markup on S-201, shaft clash");
    expect(step.reasoning).toContain("drafting");
    expect(step.timeSpentHrs).toBe(2);
    expect(step.tool).toBe("Bluebeam");
  });

  it("deletes a step and saves a custom template", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await api.deleteStep("s1-email");
    const project = await api.getProject("p-220869");
    const t1 = project.tasks.find((t) => t.id === "t1")!;
    expect(t1.steps.some((s) => s.id === "s1-email")).toBe(false);

    const created = await api.createTemplate({
      name: "Footings",
      taskTitle: "Footing design",
      taskDescription: "Size spread footings",
      steps: [{ tool: "Excel", title: "Soil bearing check" }],
    });
    const list = await api.listTemplates();
    expect(list.some((t) => t.id === created.id)).toBe(true);
  });

  it("reorders subtasks", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const templates = await api.listTemplates();
    const gravity = templates.find((t) => t.name === "Gravity design")!;
    const task = await api.createTask({
      projectId: "p-220869",
      title: "",
      description: "",
      date: "2026-08-21",
      assigneeId: JAMES_ID,
      templateId: gravity.id,
    });
    const ids = task.subtasks!.map((s) => s.id);
    const moved = await api.reorderSubtasks(task.id, [ids[3], ids[0], ids[1], ids[2]]);
    expect(moved.subtasks!.map((s) => s.id)).toEqual([ids[3], ids[0], ids[1], ids[2]]);
    const project = await api.getProject("p-220869");
    const saved = project.tasks.find((t) => t.id === task.id)!;
    expect(saved.subtasks!.map((s) => s.title)[0]).toBe("Markup Bluebeam file");
  });

  it("reorders steps on a leaf task", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const project = await api.getProject("p-220869");
    const t1 = project.tasks.find((t) => t.id === "t1")!;
    const ids = t1.steps.map((s) => s.id);
    const last = ids[ids.length - 1];
    const moved = await api.reorderSteps("t1", [last, ...ids.slice(0, -1)]);
    expect(moved.steps[0].id).toBe(last);
  });

  it("requests review only when the task is complete", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await expect(api.requestReview("t8", PRIYA_ID)).rejects.toThrow(/complete/);
    await api.createStep("t8", { taskId: "t8", tool: "RISA", title: "First look" });
    const pending = await api.requestReview("t8", PRIYA_ID);
    expect(pending.reviewStatus).toBe("pending");
    expect(pending.reviewerId).toBe(PRIYA_ID);
  });

  it("approves a container and cascades to subtasks", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const templates = await api.listTemplates();
    const gravity = templates.find((t) => t.name === "Gravity design")!;
    const task = await api.createTask({
      projectId: "p-220869",
      title: "",
      description: "",
      date: "2026-08-21",
      assigneeId: JAMES_ID,
      templateId: gravity.id,
    });
    for (const child of task.subtasks ?? []) {
      await api.createStep(child.id, { taskId: child.id, tool: "Excel", title: "Done" });
    }
    await api.requestReview(task.id, PRIYA_ID);
    await expect(api.decideReview(task.id, "changes_requested")).rejects.toThrow(/note/);
    const approved = await api.decideReview(task.id, "approved", "Looks good");
    expect(approved.reviewStatus).toBe("approved");
    expect(approved.subtasks!.every((s) => s.reviewStatus === "approved")).toBe(true);
    expect(approved.subtasks!.every((s) => !s.reviewerId)).toBe(true);

    const child = approved.subtasks![0];
    await api.updateStep(child.steps[0].id, { title: "Done, revised" });
    const project = await api.getProject("p-220869");
    const saved = project.tasks.find((t) => t.id === task.id)!;
    expect(saved.reviewStatus).toBe("none");
    expect(saved.reviewerId).toBe(PRIYA_ID);
    expect(saved.subtasks![0].reviewStatus).toBe("none");
    const events = await api.listReviewEvents(task.id);
    expect(events.map((e) => e.eventType)).toEqual(["requested", "approved", "reset"]);
  });

  it("cancels a pending review and lists the queue", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await api.createStep("t8", { taskId: "t8", tool: "RISA", title: "First look" });
    await api.requestReview("t8", JAMES_ID);
    const queue = await api.listMyReviews();
    expect(queue.some((g) => g.tasks.some((t) => t.id === "t8"))).toBe(true);
    const cancelled = await api.cancelReview("t8");
    expect(cancelled.reviewStatus).toBe("none");
    expect(cancelled.reviewerId).toBe(JAMES_ID);
    const leftover = await api.listMyReviews();
    expect(leftover.some((g) => g.tasks.some((t) => t.id === "t8"))).toBe(false);
  });

  it("re-requests review after changes are requested", async () => {
    const api = createMockApi(SEED_PROJECTS);
    await api.createStep("t8", { taskId: "t8", tool: "RISA", title: "First look" });
    await api.requestReview("t8", PRIYA_ID);
    const decided = await api.decideReview("t8", "changes_requested", "Missing trib width");
    expect(decided.reviewStatus).toBe("changes_requested");
    const again = await api.requestReview("t8", MARCUS_ID);
    expect(again.reviewStatus).toBe("pending");
    expect(again.reviewerId).toBe(MARCUS_ID);
  });

  it("adds a subtask and refuses mixing with steps", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const child = await api.createTask({
      projectId: "p-250817",
      title: "Build the analysis model",
      description: "",
      date: "2026-08-21",
      assigneeId: JAMES_ID,
      parentTaskId: "t8",
    });
    const hotel = await api.getProject("p-250817");
    const parent = hotel.tasks.find((t) => t.id === "t8")!;
    expect(parent.subtasks?.some((s) => s.id === child.id)).toBe(true);
    await expect(
      api.createStep("t8", { taskId: "t8", tool: "RISA", title: "Nope" }),
    ).rejects.toThrow(/container/);
    await expect(
      api.createTask({
        projectId: "p-220869",
        title: "Should fail",
        description: "",
        date: "2026-08-21",
        assigneeId: JAMES_ID,
        parentTaskId: "t1",
      }),
    ).rejects.toThrow(/steps/);
  });

  it("exports one timesheet row per task on a date", async () => {
    const api = createMockApi(SEED_PROJECTS);
    const rows = await api.exportTimesheet({ date: "2026-08-12" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.date === "2026-08-12")).toBe(true);
    const gravity = rows.find((r) => r.project === "220869");
    expect(gravity).toBeTruthy();
    expect(gravity!.description.toLowerCase()).toContain("resize");
    expect(gravity!.timeHrs).toBeGreaterThan(0);
  });
});
