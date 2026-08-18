const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function formatTime(isoDateTime: string): string {
  const time = isoDateTime.includes("T") ? isoDateTime.split("T")[1] : isoDateTime;
  const [hStr, mStr] = time.split(":");
  const hours = Number(hStr);
  const minutes = Number(mStr);
  const ampm = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 || 12;
  const mm = String(minutes).padStart(2, "0");
  return `${h12}:${mm} ${ampm}`;
}

export function formatHours(hours: number | undefined): string {
  if (!hours) return "—";
  return `${trimHours(hours)} h`;
}

export function trimHours(hours: number): string {
  return hours.toFixed(2).replace(/\.?0+$/, "");
}

export function taskHours(steps: { timeSpentHrs?: number }[]): number {
  return steps.reduce((sum, s) => sum + (s.timeSpentHrs || 0), 0);
}

export function fileName(path: string): string {
  return path.split(/[/\\]/).pop() || path;
}

export function formatDateTime(iso: string): string {
  const datePart = iso.slice(0, 10);
  return `${formatDate(datePart)} at ${formatTime(iso)}`;
}

export function nowIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function todayDateIso(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
