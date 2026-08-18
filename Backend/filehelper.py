#!/usr/bin/env python3
"""
Loadpath Local File Helper
Tiny FastAPI server (port 3701) that opens the OS file picker dialog
and launches files in their default application.

Run once alongside the dev server:
  python filehelper.py

The Loadpath frontend (localhost:5173) calls this to get real local paths.
"""

import os
import platform
import subprocess
import threading
import tkinter
from tkinter import filedialog

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

PORT = 3701

app = FastAPI(title="Loadpath File Helper", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:4173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_tk_lock = threading.Lock()

ENGINEERING_FILETYPES = [
    ("Engineering files", "*.rsm *.rsa *.xlsx *.xls *.pdf *.dwg *.dxf *.rvt *.ifc"),
    ("RISA files", "*.rsm *.rsa"),
    ("Excel files", "*.xlsx *.xls *.xlsm"),
    ("PDF / markup", "*.pdf"),
    ("CAD files", "*.dwg *.dxf"),
    ("All files", "*.*"),
]


def _open_picker(*, multiple: bool, title: str) -> list[str]:
    """Must be called from a thread; acquires the tkinter lock."""
    with _tk_lock:
        root = tkinter.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        root.lift()
        root.focus_force()
        try:
            if multiple:
                raw = filedialog.askopenfilenames(
                    title=title,
                    filetypes=ENGINEERING_FILETYPES,
                    parent=root,
                )
                paths = list(raw) if raw else []
            else:
                raw = filedialog.askopenfilename(
                    title=title,
                    filetypes=ENGINEERING_FILETYPES,
                    parent=root,
                )
                paths = [raw] if raw else []
        finally:
            root.destroy()
    return paths


@app.get("/health")
def health():
    return {"ok": True, "platform": platform.system(), "port": PORT}


@app.get("/pick")
def pick_file(title: str = "Select file"):
    """Open the OS file picker dialog; return the chosen path."""
    result: list[str] = []
    error: list[str] = []

    def run():
        try:
            result.extend(_open_picker(multiple=False, title=title))
        except Exception as exc:  # noqa: BLE001
            error.append(str(exc))

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(timeout=120)

    if error:
        return {"cancelled": True, "path": None, "error": error[0]}
    if not result or not result[0]:
        return {"cancelled": True, "path": None}
    return {"cancelled": False, "path": result[0]}


@app.get("/pick-multiple")
def pick_multiple(title: str = "Select files"):
    """Open the OS file picker dialog allowing multiple selection."""
    result: list[str] = []
    error: list[str] = []

    def run():
        try:
            result.extend(_open_picker(multiple=True, title=title))
        except Exception as exc:  # noqa: BLE001
            error.append(str(exc))

    t = threading.Thread(target=run, daemon=True)
    t.start()
    t.join(timeout=120)

    if error:
        return {"cancelled": True, "paths": [], "error": error[0]}
    return {"cancelled": len(result) == 0, "paths": result}


class OpenRequest(BaseModel):
    path: str


class TimesheetRow(BaseModel):
    project: str
    date: str
    time_hrs: float
    description: str


class WriteTimesheetRequest(BaseModel):
    path: str
    rows: list[TimesheetRow]


HEADERS = ("Project", "Date", "Time", "Description")


def _col_map(ws) -> dict[str, int]:
    mapping: dict[str, int] = {}
    for cell in ws[1]:
        if cell.value is None:
            continue
        key = str(cell.value).strip().lower()
        mapping[key] = cell.column
    return mapping


@app.post("/open")
def open_file(body: OpenRequest):
    """Open a file (or folder) using the OS default application."""
    path = body.path.strip()
    if not path:
        return {"ok": False, "error": "No path given"}
    if not os.path.exists(path):
        return {"ok": False, "error": f"Path not found: {path}"}
    try:
        system = platform.system()
        if system == "Windows":
            os.startfile(path)  # type: ignore[attr-defined]
        elif system == "Darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
        return {"ok": True}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


@app.post("/write-timesheet")
def write_timesheet(body: WriteTimesheetRequest):
    """Append timesheet rows to an existing (or new) Excel file."""
    try:
        from datetime import date as date_cls

        from openpyxl import Workbook, load_workbook
    except ImportError:
        return {"ok": False, "error": "openpyxl is not installed. Run: pip install openpyxl"}

    path = body.path.strip()
    if not path:
        return {"ok": False, "error": "No path given"}
    if not body.rows:
        return {"ok": False, "error": "No rows to write"}

    try:
        if os.path.exists(path):
            wb = load_workbook(path)
            ws = wb.active
        else:
            os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
            wb = Workbook()
            ws = wb.active
            ws.title = "Timesheet"
            for col, header in enumerate(HEADERS, start=1):
                ws.cell(1, col, header)

        mapping = _col_map(ws)
        if "project" not in mapping:
            for col, header in enumerate(HEADERS, start=1):
                ws.cell(1, col, header)
            mapping = _col_map(ws)

        project_col = mapping.get("project", 1)
        date_col = mapping.get("date", 2)
        time_col = mapping.get("time", 3)
        desc_col = mapping.get("description", 4)

        next_row = 2
        while ws.cell(next_row, project_col).value not in (None, ""):
            next_row += 1

        written = 0
        for i, row in enumerate(body.rows):
            r = next_row + i
            parsed_date: date_cls | str
            try:
                y, m, d = (int(p) for p in row.date[:10].split("-"))
                parsed_date = date_cls(y, m, d)
            except ValueError:
                parsed_date = row.date
            ws.cell(r, project_col, row.project)
            ws.cell(r, date_col, parsed_date)
            ws.cell(r, time_col, float(row.time_hrs))
            ws.cell(r, desc_col, row.description)
            written += 1

        wb.save(path)
        return {"ok": True, "rowsWritten": written, "nextRow": next_row}
    except PermissionError:
        return {
            "ok": False,
            "error": "Excel has the timesheet open. Close Timesheet.xlsx and try again.",
        }
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": str(exc)}


if __name__ == "__main__":
    print(f"\n  Loadpath File Helper  →  http://localhost:{PORT}")
    print("  Keep this window open while using the file picker in Loadpath.\n")
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
