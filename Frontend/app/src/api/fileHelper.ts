const HELPER = "http://localhost:3701";
const TIMEOUT_MS = 900;

let _status: "unknown" | "available" | "unavailable" = "unknown";

export function helperStatus(): "unknown" | "available" | "unavailable" {
  return _status;
}

export async function checkHelper(): Promise<boolean> {
  try {
    const res = await fetch(`${HELPER}/health`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    _status = res.ok ? "available" : "unavailable";
  } catch {
    _status = "unavailable";
  }
  return _status === "available";
}

export async function pickFile(title = "Select file"): Promise<string | null> {
  const url = new URL(`${HELPER}/pick`);
  url.searchParams.set("title", title);
  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(120_000) });
  const data = (await res.json()) as { cancelled: boolean; path: string | null };
  return data.cancelled || !data.path ? null : data.path;
}

export async function openFile(path: string): Promise<void> {
  const res = await fetch(`${HELPER}/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  const data = (await res.json()) as { ok: boolean; error?: string };
  if (!data.ok) throw new Error(data.error ?? "Could not open file");
}

export type TimesheetWriteRow = {
  project: string;
  date: string;
  time_hrs: number;
  description: string;
};

export async function writeTimesheet(path: string, rows: TimesheetWriteRow[]): Promise<number> {
  const res = await fetch(`${HELPER}/write-timesheet`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, rows }),
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json()) as { ok: boolean; rowsWritten?: number; error?: string };
  if (!data.ok) throw new Error(data.error ?? "Could not write timesheet");
  return data.rowsWritten ?? rows.length;
}
