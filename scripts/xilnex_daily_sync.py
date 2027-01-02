#!/usr/bin/env python3
"""
Xilnex Daily Sales Export & Direct PMG Sales Hub Sync.

Features:
- Strict secret hygiene: reads XILNEX_USER, XILNEX_PASS, PMG_SYNC_TOKEN, and
  optional Drive backup XILNEX_GAS_URL / XILNEX_GAS_TOKEN strictly from env vars.
- Eliminates timezone/midnight date drift by locking Chromium to Asia/Kuching
  and explicitly filling DateFrom / DateTo on all 3 Xilnex reports.
- Parses daily_sales.csv, prev_year_mtd_sales.csv, and teammate_customers.csv
  with parenthesized negative return handling, continuation-row folding, and
  cross-cashier reconciliation matching app.js.
- Uploads directly to PMG Sales Hub (uploadDailySales) with optional
  non-destructive auto PMG App count (random 0-3 when missing).
- Supports offline replay (--from-dir, --ly-csv, --dry-run) for testing & backfill.
"""

from __future__ import annotations

import argparse
import base64
import calendar
import csv
from datetime import date, datetime
import io
import json
import os
from pathlib import Path
import random
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

DEFAULT_PMG_API_URL = (
    "https://script.google.com/macros/s/"
    "AKfycbwhxfd5OQrDJw3bYPuzCd8DQqhWfOmtkQpQUTu7ke9s2bE_egFmvWeubaEtjMvBzADS/exec"
)
DEFAULT_BRANCH = "Kota Sentosa"
BRANCH_CHECKBOX_SELECTOR = (
    "#ctl00_ContentPlaceHolder1_ctl02_BranchChkBoxList1_DropDownEdit_"
    "DDD_DDTC_listBoxBranch_04b767c1959944fb992a5a09dd325998_D"
)
DAILY_SALES_REPORT_URL = (
    "https://reportapp.xilnex.com/Retail/GenerateReport.aspx"
    "?type=GeneralSales_DailySales&ReportName=Sales+-+Daily+Sales+reporting&id=900169"
)
ITEMS_REPORT_LINK_NAME = "Sales - SALES PERFORMANCE BY TEAMMATE PER STORE (ITEMS)"
DEFAULT_FS002_ITEM_CODE = "FS002"
DEFAULT_FS002_UOM = "EACH"
MONTHS_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
MYT_TZ = ZoneInfo("Asia/Kuching")
TEMP_DOWNLOAD_DIR = Path(tempfile.gettempdir()) / "xilnex-bot-downloads"


def write_github_outputs(values: dict[str, str | int | float | bool]) -> None:
    output_path = os.environ.get("GITHUB_OUTPUT", "").strip()
    if not output_path:
        return
    with open(output_path, "a", encoding="utf-8") as fh:
        for key, val in values.items():
            clean = str(val).replace("\r", " ").replace("\n", " ")
            fh.write(f"{key}={clean}\n")


def parse_target_date(raw: str | None) -> date:
    if not raw or not raw.strip():
        return datetime.now(MYT_TZ).date()
    s = raw.strip()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        y, m, d = s.split("-")
        return date(int(y), int(m), int(d))
    if re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}", s):
        d, m, y = s.split("/")
        return date(int(y), int(m), int(d))
    m_abbr = re.fullmatch(r"(\d{1,2})-([A-Za-z]{3})-(\d{4})", s)
    if m_abbr:
        day_val = int(m_abbr.group(1))
        mon_idx = [x.lower() for x in MONTHS_ABBR].index(m_abbr.group(2).lower()) + 1
        year_val = int(m_abbr.group(3))
        return date(year_val, mon_idx, day_val)
    raise ValueError(f"Unsupported target date format '{raw}'. Use DD/MM/YYYY or YYYY-MM-DD.")


def get_prev_year_mtd_dates(target: date) -> tuple[str, str]:
    prev_year = target.year - 1
    max_day = calendar.monthrange(prev_year, target.month)[1]
    safe_day = min(target.day, max_day)
    return f"1/{target.month}/{prev_year}", f"{safe_day}/{target.month}/{prev_year}"


def normalize_pos_staff_name(pos_name: str) -> str:
    if not pos_name:
        return ""
    s = str(pos_name).strip()
    lower = s.lower()
    if "chai yee sian" in lower or "william" in lower:
        return "Chai Yee Sian"
    if "fiona" in lower or "fiena" in lower:
        return "Fiona Fiena"
    if "jong pei choo" in lower or "penny" in lower:
        return "Jong Pei Choo"
    if "kenix" in lower:
        return "Kenix Ling"
    if "farizin" in lower or "muhammad nur" in lower:
        return "Muhammad Nur Farizin"
    if "ting kwang yu" in lower or "ting" in lower:
        return "Ting Kwang Yu"
    if "christina" in lower or "lee ying ying" in lower:
        return "Christina Lee Ying Ying"
    if "louna" in lower or "haniesha" in lower:
        return "Haniesha Louna"
    if "nurhafizah" in lower or "pauli" in lower:
        return "Nurhafizah Pauli"
    return s


def clean_money(val: str | None) -> float:
    if not val:
        return 0.0
    raw = str(val).strip()
    if not raw:
        return 0.0
    is_neg = (raw.startswith("(") and raw.endswith(")")) or raw.startswith("-")
    cleaned = re.sub(r"[()RM$,\s\-]", "", raw, flags=re.I)
    if not cleaned:
        return 0.0
    try:
        num = round(float(cleaned), 2)
    except ValueError:
        return 0.0
    return -num if is_neg else num


def clean_qty(val: str | None) -> float:
    if not val:
        return 0.0
    raw = str(val).strip()
    if not raw:
        return 0.0
    is_neg = (raw.startswith("(") and raw.endswith(")")) or raw.startswith("-")
    cleaned = re.sub(r"[(),\s\-]", "", raw)
    if not cleaned:
        return 0.0
    try:
        num = float(cleaned)
    except ValueError:
        return 0.0
    return -num if is_neg else num


def parse_csv_rows(file_path: Path) -> list[list[str]]:
    raw_bytes = file_path.read_bytes()
    text = raw_bytes.decode("utf-8-sig", errors="replace")
    reader = csv.reader(io.StringIO(text))
    return [[cell.strip() for cell in row] for row in reader if any(cell.strip() for cell in row)]


def extract_location_and_date(rows: list[list[str]]) -> tuple[str, date | None]:
    location = ""
    parsed_date: date | None = None
    for row in rows[:20]:
        first = row[0].strip() if row else ""
        if not location and first.lower().startswith("location:"):
            location = first.split(":", 1)[1].strip()
        if parsed_date is None and first.lower().startswith("date:"):
            date_range = first.split(":", 1)[1].strip()
            start_token = date_range.split("-", 1)[0].strip()
            parts = start_token.split("/")
            if len(parts) == 3:
                try:
                    parsed_date = date(int(parts[2]), int(parts[1]), int(parts[0]))
                except ValueError:
                    pass
    return location, parsed_date


def resolve_branch_name(location: str, fallback: str) -> str:
    loc_upper = (location or "").upper()
    if "SENTOSA" in loc_upper:
        return "Kota Sentosa"
    if "METROCITY" in loc_upper:
        return "Metrocity"
    if "MEDAN" in loc_upper:
        return "Medan Universiti"
    if "MALIHAH" in loc_upper:
        return "Malihah"
    if "MOYAN" in loc_upper:
        return "Sungai Moyan"
    if "ASTANA" in loc_upper:
        return "Astana"
    if "SAMARIANG" in loc_upper or "SEMARIANG" in loc_upper:
        return "Bandar Baru Samariang"
    return fallback or DEFAULT_BRANCH


def find_header_index(rows: list[list[str]], required_terms: tuple[str, ...]) -> int:
    for idx, row in enumerate(rows):
        joined = ",".join(row).lower()
        if all(term in joined for term in required_terms):
            return idx
    return -1


def parse_daily_sales_csv(file_path: Path) -> dict:
    rows = parse_csv_rows(file_path)
    location, parsed_date = extract_location_and_date(rows)
    h_idx = find_header_index(rows, ("sales item person", "grand total"))
    if h_idx == -1:
        raise ValueError(f"Could not find header row in Daily Sales CSV: {file_path.name}")

    header = [h.lower().strip() for h in rows[h_idx]]
    p_col = next((i for i, h in enumerate(header) if "sales item person" in h or "person" in h), -1)
    ehm_col = header.index("ehm") if "ehm" in header else -1
    hb_col = header.index("hb") if "hb" in header else -1
    hm_col = header.index("hm") if "hm" in header else -1
    tot_col = next((i for i, h in enumerate(header) if "grand total" in h), -1)

    def col_val(row: list[str], idx: int) -> str:
        return row[idx] if 0 <= idx < len(row) else ""

    staff: dict[str, dict] = {}
    store_total = {"ts": 0.0, "hb": 0.0, "hm": 0.0, "ehm": 0.0}

    for row in rows[h_idx + 1 :]:
        p_name = col_val(row, p_col)
        s_name = col_val(row, 1)
        if "total" in s_name.lower() or "total" in p_name.lower():
            store_total["ehm"] = clean_money(col_val(row, ehm_col))
            store_total["hb"] = clean_money(col_val(row, hb_col))
            store_total["hm"] = clean_money(col_val(row, hm_col))
            store_total["ts"] = clean_money(col_val(row, tot_col))
            continue

        if not p_name:
            continue
        canonical = normalize_pos_staff_name(p_name)
        ehm = clean_money(col_val(row, ehm_col))
        hm = clean_money(col_val(row, hm_col))
        hb = clean_money(col_val(row, hb_col))
        ts = clean_money(col_val(row, tot_col))
        if canonical in staff:
            staff[canonical]["ehm"] = round(staff[canonical]["ehm"] + ehm, 2)
            staff[canonical]["hb"] = round(staff[canonical]["hb"] + hb, 2)
            staff[canonical]["hm"] = round(staff[canonical]["hm"] + ehm + hm, 2)
            staff[canonical]["ts"] = round(staff[canonical]["ts"] + ts, 2)
        else:
            staff[canonical] = {
                "name": canonical,
                "ehm": ehm,
                "hm": round(ehm + hm, 2),
                "hb": hb,
                "ts": ts,
            }

    return {
        "location": location,
        "date": parsed_date,
        "staff": staff,
        "store_total": store_total,
    }


def parse_prev_year_mtd_csv(file_path: Path) -> dict:
    rows = parse_csv_rows(file_path)
    h_idx = find_header_index(rows, ("sales item person", "grand total"))
    if h_idx == -1:
        raise ValueError(f"Could not find header row in Previous Year MTD CSV: {file_path.name}")

    header = [h.lower().strip() for h in rows[h_idx]]
    ehm_col = header.index("ehm") if "ehm" in header else -1
    hb_col = header.index("hb") if "hb" in header else -1
    hm_col = header.index("hm") if "hm" in header else -1
    tot_col = next((i for i, h in enumerate(header) if "grand total" in h), -1)

    def col_val(row: list[str], idx: int) -> str:
        return row[idx] if 0 <= idx < len(row) else ""

    for row in rows[h_idx + 1 :]:
        s_name = col_val(row, 1)
        p_name = col_val(row, 0)
        if "total" in s_name.lower() or "total" in p_name.lower():
            ly_ehm = clean_money(col_val(row, ehm_col))
            ly_hm = clean_money(col_val(row, hm_col))
            return {
                "mtdTs": clean_money(col_val(row, tot_col)),
                "mtdHb": clean_money(col_val(row, hb_col)),
                "mtdHm": round(ly_ehm + ly_hm, 2),
            }
    return {"mtdTs": 0.0, "mtdHb": 0.0, "mtdHm": 0.0}


def parse_teammate_customers_csv(file_path: Path) -> dict:
    rows = parse_csv_rows(file_path)
    location, parsed_date = extract_location_and_date(rows)
    h_idx = find_header_index(rows, ("sales person", "sales no"))
    if h_idx == -1:
        raise ValueError(f"Could not find header row in Teammate Customers CSV: {file_path.name}")

    header = [h.lower().strip() for h in rows[h_idx]]
    p_col = next((i for i, h in enumerate(header) if "sales person" in h), -1)
    count_col = next((i for i, h in enumerate(header) if "sales no" in h or "count" in h), -1)
    price_col = next((i for i, h in enumerate(header) if "net sold" in h or "price" in h), -1)

    def col_val(row: list[str], idx: int) -> str:
        return row[idx] if 0 <= idx < len(row) else ""

    staff: dict[str, dict] = {}
    grand_total = {"cust": 0, "netSold": 0.0}
    last_canonical = ""

    for row in rows[h_idx + 1 :]:
        p_name = col_val(row, p_col)
        if "grand total" in p_name.lower() or "total" in p_name.lower():
            try:
                grand_total["cust"] = int(float(col_val(row, count_col) or 0))
            except ValueError:
                grand_total["cust"] = 0
            grand_total["netSold"] = clean_money(col_val(row, price_col))
            last_canonical = ""
            continue

        try:
            cust = int(float(col_val(row, count_col) or 0))
        except ValueError:
            cust = 0
        net_sold = clean_money(col_val(row, price_col))

        if not p_name:
            # Fold continuation return rows like ",Retail,1,(RM 211.80)" into preceding staff
            if last_canonical and last_canonical in staff and (cust != 0 or net_sold != 0.0):
                staff[last_canonical]["cust"] += cust
                staff[last_canonical]["netSold"] = round(staff[last_canonical]["netSold"] + net_sold, 2)
            continue

        canonical = normalize_pos_staff_name(p_name)
        last_canonical = canonical
        if canonical in staff:
            staff[canonical]["cust"] += cust
            staff[canonical]["netSold"] = round(staff[canonical]["netSold"] + net_sold, 2)
        else:
            staff[canonical] = {"name": canonical, "cust": cust, "netSold": net_sold}

    return {
        "location": location,
        "date": parsed_date,
        "staff": staff,
        "grand_total": grand_total,
    }


def parse_fs002_sales_csv(
    file_path: Path,
    item_code: str = DEFAULT_FS002_ITEM_CODE,
    uom: str = DEFAULT_FS002_UOM,
    branch_filter: str = "",
) -> dict:
    rows = parse_csv_rows(file_path)
    location, parsed_date = extract_location_and_date(rows)
    h_idx = find_header_index(rows, ("item code", "qty"))
    if h_idx == -1:
        return {"location": location, "date": parsed_date, "qty": None, "matched_rows": 0, "has_item_code_col": False}

    header = [h.lower().strip() for h in rows[h_idx]]
    super_header = [h.lower().strip() for h in rows[h_idx - 1]] if h_idx > 0 else []

    store_col = next((i for i, h in enumerate(header) if h == "store" or "store" in h or "location" in h), -1)
    item_col = next((i for i, h in enumerate(header) if "item code" in h), -1)
    uom_col = next((i for i, h in enumerate(header) if h == "uom" or "unit" in h), -1)

    qty_indices = [i for i, h in enumerate(header) if h == "qty" or h.startswith("qty ") or "sales qty" in h or "sold qty" in h]
    if not qty_indices:
        qty_indices = [i for i, h in enumerate(header) if "qty" in h]

    qty_col = -1
    if qty_indices:
        # Prefer the Qty column whose super-header row marks it as Grand Total / Total
        gt_candidates = [
            i for i in qty_indices
            if i < len(super_header) and "grand total" in super_header[i]
        ]
        if gt_candidates:
            qty_col = gt_candidates[-1]
        else:
            tot_candidates = [
                i for i in qty_indices
                if i < len(super_header) and "total" in super_header[i]
            ]
            qty_col = tot_candidates[-1] if tot_candidates else qty_indices[-1]

    if item_col == -1 or qty_col == -1:
        return {"location": location, "date": parsed_date, "qty": None, "matched_rows": 0, "has_item_code_col": False}

    def col_val(row: list[str], idx: int) -> str:
        return row[idx] if 0 <= idx < len(row) else ""

    code_u = item_code.strip().upper()
    uom_u = uom.strip().upper()
    combined_pat = re.compile(rf"^{re.escape(code_u)}\s*[-–]\s*{re.escape(uom_u)}$")
    branch_target = resolve_branch_name(branch_filter, branch_filter) if branch_filter else ""

    current_store = ""
    total_qty = 0.0
    matched_rows = 0

    for row in rows[h_idx + 1 :]:
        raw_store = col_val(row, store_col).strip()
        raw_item = col_val(row, item_col).strip()
        raw_uom = col_val(row, uom_col).strip()

        if "total" in raw_store.lower() or "total" in raw_item.lower():
            continue

        if raw_store:
            current_store = raw_store

        if not raw_item:
            continue

        if branch_target and current_store:
            row_branch = resolve_branch_name(current_store, "")
            if row_branch and row_branch != branch_target:
                continue

        norm_item = re.sub(r"\s+", " ", raw_item.upper())
        is_match = bool(combined_pat.fullmatch(norm_item)) or (
            uom_col != -1 and norm_item == code_u and raw_uom.upper() == uom_u
        )
        if not is_match:
            continue

        total_qty += clean_qty(col_val(row, qty_col))
        matched_rows += 1

    return {
        "location": location,
        "date": parsed_date,
        "qty": max(0, int(round(total_qty))),
        "matched_rows": matched_rows,
        "has_item_code_col": True,
    }


def build_upload_payload(
    daily_csv: Path,
    cust_csv: Path,
    ly_csv: Path | None,
    branch_fallback: str,
    target_date_override: date | None,
    sync_token: str,
    force_automated: bool,
    auto_pmg_count: int | None = None,
    items_csv: Path | None = None,
    fs002_qty_override: int | None = None,
) -> dict:
    f1 = parse_daily_sales_csv(daily_csv)
    f2 = parse_teammate_customers_csv(cust_csv)
    ly = parse_prev_year_mtd_csv(ly_csv) if ly_csv and ly_csv.exists() else {"mtdTs": 0.0, "mtdHb": 0.0, "mtdHm": 0.0}

    f1_staff = f1["staff"]
    f2_staff = f2["staff"]
    f1_total = f1["store_total"]
    f2_total = f2["grand_total"]

    totals_match = (
        f1_total["ts"] > 0
        and f2_total["netSold"] > 0
        and abs(f1_total["ts"] - f2_total["netSold"]) < 0.05
    )

    staff_names = sorted(set(f1_staff.keys()) | set(f2_staff.keys()))
    merged_staff = []
    total_ts = 0.0
    total_hb = 0.0
    total_hm = 0.0
    total_cust = 0

    for name in staff_names:
        s1 = f1_staff.get(name, {})
        s2 = f2_staff.get(name, {})
        if totals_match:
            ts = s1["ts"] if "ts" in s1 else s2.get("netSold", 0.0)
        else:
            ts = s2["netSold"] if "netSold" in s2 else s1.get("ts", 0.0)
        hb = s1.get("hb", 0.0)
        hm = s1.get("hm", 0.0)
        cust = s2.get("cust", 0)
        hb_pct = f"{(hb / ts) * 100:.1f}" if ts > 0 else "0.0"

        total_ts += ts
        total_hb += hb
        total_hm += hm
        total_cust += cust

        merged_staff.append(
            {
                "name": name,
                "ts": round(ts, 2),
                "hb": round(hb, 2),
                "hm": round(hm, 2),
                "cust": int(cust),
                "hbPct": hb_pct,
            }
        )

    if f2_total["netSold"] > 0:
        total_ts = f2_total["netSold"]
    if f1_total["hb"] > 0:
        total_hb = f1_total["hb"]
    if f1_total["hm"] > 0 or f1_total["ehm"] > 0:
        total_hm = round(f1_total["hm"] + f1_total["ehm"], 2)
    if f2_total["cust"] > 0:
        total_cust = f2_total["cust"]

    total_ts = round(total_ts, 2)
    total_hb = round(total_hb, 2)
    total_hm = round(total_hm, 2)

    resolved_date = target_date_override or f1["date"] or f2["date"] or datetime.now(MYT_TZ).date()
    date_display = f"{resolved_date.day:02d}-{MONTHS_ABBR[resolved_date.month - 1]}-{resolved_date.year}"
    date_key = resolved_date.isoformat()
    resolved_branch = resolve_branch_name(f1["location"] or f2["location"], branch_fallback)

    payload: dict = {
        "action": "uploadDailySales",
        "branch": resolved_branch,
        "date": date_display,
        "dateKey": date_key,
        "staffSales": merged_staff,
        "storeTotals": {
            "ts": total_ts,
            "hb": total_hb,
            "hm": total_hm,
            "cust": int(total_cust),
        },
        "lastYear": ly,
    }
    if fs002_qty_override is not None:
        payload["fs002Qty"] = max(0, int(fs002_qty_override))
    elif items_csv and items_csv.exists():
        fs002_res = parse_fs002_sales_csv(items_csv, branch_filter=resolved_branch)
        if fs002_res["qty"] is not None:
            payload["fs002Qty"] = fs002_res["qty"]
        else:
            print(
                "Warning: item_sales.csv does not contain an 'Item Code' column "
                "(Xilnex report layout lacks Item Code / FS002 filter); "
                "omitting fs002Qty to avoid overwriting with 0."
            )
    if auto_pmg_count is not None:
        payload["pmgCount"] = int(auto_pmg_count)
        payload["pmgCountIfMissing"] = True
    if force_automated or sync_token:
        payload["automated"] = True
    if sync_token:
        payload["syncToken"] = sync_token
    return payload


def post_json(url: str, payload: dict, timeout: int = 90) -> dict:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "text/plain;charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
    return json.loads(raw)


def check_already_synced(pmg_api_url: str, branch: str, date_key: str) -> bool:
    try:
        res = post_json(
            pmg_api_url,
            {"action": "getSyncStatus", "branch": branch, "dateKey": date_key},
            timeout=30,
        )
        return bool(res.get("success") and res.get("alreadySynced"))
    except Exception as exc:
        print(f"Warning: getSyncStatus check failed ({exc}); proceeding with sync.")
        return False


def upload_file_to_drive(file_path: Path, gas_url: str, gas_token: str) -> None:
    if not gas_url or not gas_token:
        return
    encoded_content = base64.b64encode(file_path.read_bytes()).decode("ascii")
    body = json.dumps(
        {
            "token": gas_token,
            "filename": file_path.name,
            "mime_type": "text/csv",
            "content_base64": encoded_content,
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        gas_url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        result = json.loads(resp.read().decode("utf-8"))
    if not result.get("ok"):
        raise RuntimeError(f"Drive backup Apps Script error: {result.get('error')}")
    print(f"Backed up {result.get('fileName')} -> Drive folder '{result.get('folder')}'")


def click_if_present(locator, timeout_ms: int = 8000) -> bool:
    try:
        locator.first.wait_for(state="visible", timeout=timeout_ms)
        locator.first.click(timeout=timeout_ms)
        return True
    except Exception:
        return False


def handle_post_login_prompts(page) -> None:
    click_if_present(page.get_by_role("button", name=re.compile(r"^skip$", re.I)), timeout_ms=5000)
    confirm_btn = page.get_by_role("button", name=re.compile(r"^confirm$", re.I))
    if click_if_present(confirm_btn, timeout_ms=10000):
        print("Confirmed store selection.")
        page.wait_for_timeout(1000)


def is_any_loader_visible(page1) -> bool:
    loaders = page1.locator(
        ".loading, .blockUI, .dxppLoadingPanel, .dxlpLoadingPanel, "
        "[id*='UpdateProgress'], [id*='LoadingPanel']"
    )
    count = loaders.count()
    for i in range(count):
        try:
            if loaders.nth(i).is_visible():
                return True
        except Exception:
            pass
    return False


def has_no_data_error(page1) -> bool:
    alert = page1.get_by_text("Report data is not available. Run the report again.")
    try:
        return alert.count() > 0 and alert.first.is_visible()
    except Exception:
        return False


def has_report_rows(page1) -> bool:
    no_record = page1.get_by_text("No record", exact=False)
    try:
        if no_record.count() > 0 and no_record.first.is_visible():
            return False
    except Exception:
        pass
    data_cells = page1.locator(
        "[id*='PivotGrid'] td.dxpgDataCell, [id*='pivotGrid'] td.dxpgDataCell, "
        "table[id*='GridView'] tr:not(:first-child) td"
    )
    try:
        return data_cells.count() > 0
    except Exception:
        return False


def fill_report_dates(page1, date_from: str, date_to: str) -> None:
    txt_date_from = page1.locator(
        'input[name="ctl00$ContentPlaceHolder1$ctl02$DateFromAndToCom1$txtDateFrom"]'
    )
    txt_date_from.wait_for(state="visible", timeout=60000)
    txt_date_from.click()
    txt_date_from.fill(date_from)
    txt_date_from.press("Tab")

    txt_date_to = page1.locator(
        'input[name="ctl00$ContentPlaceHolder1$ctl02$DateFromAndToCom1$txtDateTo"]'
    )
    txt_date_to.click()
    txt_date_to.fill(date_to)
    txt_date_to.press("Tab")


def wait_for_report_ready(
    page1,
    extra_wait_ms: int = 2500,
    max_wait_seconds: int = 120,
    retry_query_if_unavailable: bool = False,
) -> None:
    try:
        page1.wait_for_load_state("networkidle", timeout=60000)
    except Exception:
        pass

    def wait_until_rendered(timeout_s: int) -> bool:
        deadline = time.monotonic() + timeout_s
        saw_loader_or_error = False
        while time.monotonic() < deadline:
            loading = is_any_loader_visible(page1)
            no_data = has_no_data_error(page1)
            if loading or no_data:
                saw_loader_or_error = True
            if not loading and not no_data and (has_report_rows(page1) or saw_loader_or_error):
                return True
            page1.wait_for_timeout(1500)
        return not is_any_loader_visible(page1) and not has_no_data_error(page1)

    ready = wait_until_rendered(max_wait_seconds)
    if not ready and retry_query_if_unavailable:
        print("Report still not ready after wait; re-clicking Query Report once...")
        page1.get_by_role("button", name="Query Report").click()
        try:
            page1.wait_for_load_state("networkidle", timeout=60000)
        except Exception:
            pass
        ready = wait_until_rendered(max_wait_seconds)

    if not ready:
        print("Warning: report readiness check timed out; proceeding to export check.")

    page1.wait_for_timeout(extra_wait_ms)

    export_to = page1.get_by_label("Export To:")
    export_to.wait_for(state="visible", timeout=60000)
    export_to.select_option("Csv")

    export_btn = page1.get_by_role("button", name="Export")
    export_btn.wait_for(state="visible", timeout=60000)
    page1.wait_for_timeout(1500)


def select_kota_sentosa_branch(page1) -> None:
    branch_dropdown = page1.locator("#ctl00_ContentPlaceHolder1_ctl02_BranchChkBoxList1_DropDownEdit")
    branch_dropdown.wait_for(state="visible", timeout=60000)
    page1.wait_for_timeout(1500)
    try:
        branch_dropdown.get_by_role("img", name="v").click(timeout=10000)
    except Exception:
        branch_dropdown.get_by_role("cell", name="v").click(timeout=10000)
    page1.wait_for_timeout(1000)

    branch_option = page1.locator(BRANCH_CHECKBOX_SELECTOR)
    branch_option.wait_for(state="visible", timeout=60000)
    branch_option.click()
    page1.wait_for_timeout(1000)


def download_reports_via_playwright(
    target_date: date,
    xilnex_user: str,
    xilnex_pass: str,
    headless: bool,
    download_dir: Path,
    drive_gas_url: str,
    drive_gas_token: str,
) -> tuple[Path, Path, Path, Path | None]:
    from playwright.sync_api import sync_playwright

    daily_date_str = f"{target_date.day}/{target_date.month}/{target_date.year}"
    ly_from, ly_to = get_prev_year_mtd_dates(target_date)
    download_dir.mkdir(parents=True, exist_ok=True)

    daily_path = download_dir / "daily_sales.csv"
    ly_path = download_dir / "prev_year_mtd_sales.csv"
    cust_path = download_dir / "teammate_customers.csv"
    item_sales_path: Path | None = download_dir / "item_sales.csv"

    print(
        f"Exporting Xilnex reports for MYT date {daily_date_str} "
        f"| LY MTD: {ly_from} to {ly_to} | headless={headless}"
    )

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=headless)
        context = browser.new_context(timezone_id="Asia/Kuching")
        page = context.new_page()

        print("Opening Xilnex login...")
        page.goto("https://portal.xilnex.com/Login")
        page.locator('input[name="username"]').click()
        page.locator('input[name="username"]').fill(xilnex_user)
        page.locator('input[name="username"]').press("Tab")
        page.locator('input[type="password"]').fill(xilnex_pass)
        page.get_by_role("button", name="Login").click()

        handle_post_login_prompts(page)

        print("Opening Reports tab...")
        with page.expect_popup() as page1_info:
            page.get_by_text("Reports").click()
        page1 = page1_info.value

        # 1. Daily Sales Reporting (explicit MYT target date)
        print(f"Downloading Daily Sales report ({daily_date_str})...")
        page1.get_by_role("link", name="Sales - Daily Sales reporting").click()
        page1.goto(DAILY_SALES_REPORT_URL)
        page1.locator("#ctl00_ContentPlaceHolder1_ctl02_BranchChkBoxList1_DropDownEdit").get_by_role(
            "cell", name="v"
        ).click()
        page1.locator(BRANCH_CHECKBOX_SELECTOR).click()
        fill_report_dates(page1, daily_date_str, daily_date_str)
        page1.get_by_role("button", name="Query Report").click()
        wait_for_report_ready(page1, extra_wait_ms=2500, max_wait_seconds=120, retry_query_if_unavailable=True)
        page1.get_by_text("Advance settings").click()
        page1.locator(
            "#uniform-ctl00_ContentPlaceHolder2_PivotTotalValuesCom1_chkBoxColumnGrandTotal > span"
        ).click()

        with page1.expect_download(timeout=120000) as download_info:
            page1.get_by_role("button", name="Export").click()
        download_info.value.save_as(str(daily_path))
        if drive_gas_url and drive_gas_token:
            try:
                upload_file_to_drive(daily_path, drive_gas_url, drive_gas_token)
            except Exception as exc:
                print(f"Warning: Drive backup skipped for daily_sales.csv: {exc}")

        # 2. Previous Year MTD Sales (1st of month to matching day, previous year)
        print(f"Downloading Previous Year MTD Sales report ({ly_from} to {ly_to})...")
        fill_report_dates(page1, ly_from, ly_to)
        page1.get_by_role("button", name="Query Report").click()
        wait_for_report_ready(page1, extra_wait_ms=4000, max_wait_seconds=180, retry_query_if_unavailable=True)

        with page1.expect_download(timeout=180000) as download1_info:
            page1.get_by_role("button", name="Export").click()
        download1_info.value.save_as(str(ly_path))
        if drive_gas_url and drive_gas_token:
            try:
                upload_file_to_drive(ly_path, drive_gas_url, drive_gas_token)
            except Exception as exc:
                print(f"Warning: Drive backup skipped for prev_year_mtd_sales.csv: {exc}")

        # 3. Sales Performance by Teammate Per Store (explicit MYT target date)
        print(f"Downloading Teammate Customer report ({daily_date_str})...")
        page1.get_by_role("link", name="Back To Main").click()
        page1.get_by_role(
            "link", name="Sales - SALES PERFORMANCE BY TEAMMATE PER STORE (TOTAL CUSTOMERS SERVED)"
        ).click()
        page1.wait_for_load_state("networkidle", timeout=60000)

        select_kota_sentosa_branch(page1)

        fill_report_dates(page1, daily_date_str, daily_date_str)
        page1.get_by_role("button", name="Query Report").click()
        wait_for_report_ready(page1, extra_wait_ms=4500, max_wait_seconds=180, retry_query_if_unavailable=True)

        with page1.expect_download(timeout=180000) as download2_info:
            page1.get_by_role("button", name="Export").click()
        download2_info.value.save_as(str(cust_path))
        if drive_gas_url and drive_gas_token:
            try:
                upload_file_to_drive(cust_path, drive_gas_url, drive_gas_token)
            except Exception as exc:
                print(f"Warning: Drive backup skipped for teammate_customers.csv: {exc}")

        # 4. Sales Performance by Teammate Per Store (ITEMS) — for FS002 Glucose Test Qty
        try:
            print(f"Downloading Item Sales report for FS002 ({daily_date_str})...")
            page1.get_by_role("link", name="Back To Main").click()
            page1.get_by_role("link", name=ITEMS_REPORT_LINK_NAME).click()
            page1.wait_for_load_state("networkidle", timeout=60000)

            select_kota_sentosa_branch(page1)

            fill_report_dates(page1, daily_date_str, daily_date_str)
            page1.get_by_role("button", name="Query Report").click()
            wait_for_report_ready(page1, extra_wait_ms=4500, max_wait_seconds=180, retry_query_if_unavailable=True)

            with page1.expect_download(timeout=180000) as download3_info:
                page1.get_by_role("button", name="Export").click()
            download3_info.value.save_as(str(item_sales_path))
            if drive_gas_url and drive_gas_token:
                try:
                    upload_file_to_drive(item_sales_path, drive_gas_url, drive_gas_token)
                except Exception as exc:
                    print(f"Warning: Drive backup skipped for item_sales.csv: {exc}")
        except Exception as exc:
            print(f"Warning: Step 4 Item Sales (FS002) export skipped due to error: {exc}")
            item_sales_path = None

        context.close()
        browser.close()

    return daily_path, ly_path, cust_path, item_sales_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Export Xilnex daily sales and sync to PMG Sales Hub.")
    parser.add_argument("--target-date", default=os.environ.get("TARGET_DATE", ""), help="DD/MM/YYYY or YYYY-MM-DD (MYT)")
    parser.add_argument("--branch", default=os.environ.get("PMG_BRANCH", DEFAULT_BRANCH), help="Branch name")
    parser.add_argument("--from-dir", default="", help="Offline directory containing daily_sales.csv, teammate_customers.csv, optional prev_year_mtd_sales.csv")
    parser.add_argument("--ly-csv", default="", help="Override path to prev_year_mtd_sales.csv")
    parser.add_argument("--items-csv", default="", help="Override path to item_sales.csv (ITEMS report for FS002)")
    parser.add_argument("--fs002-qty", type=int, default=None, help="Explicit FS002 Glucose Test daily qty override")
    parser.add_argument("--no-random-app", action="store_true", help="Disable auto random 0-3 PMG App estimate")
    parser.add_argument("--auto-pmg-app", action="store_true", help="Enable auto random 0-3 PMG App estimate even in --from-dir mode")
    parser.add_argument("--allow-empty", action="store_true", help="Allow uploading zero-sales/empty reports (disabled by default for safety)")
    parser.add_argument("--dry-run", action="store_true", help="Parse and print payload summary without uploading")
    args = parser.parse_args()

    pmg_api_url = os.environ.get("PMG_API_URL", "").strip() or DEFAULT_PMG_API_URL
    sync_token = os.environ.get("PMG_SYNC_TOKEN", "").strip()
    drive_gas_url = os.environ.get("XILNEX_GAS_URL", "").strip()
    drive_gas_token = os.environ.get("XILNEX_GAS_TOKEN", "").strip()
    skip_if_synced = os.environ.get("SKIP_IF_ALREADY_SYNCED", "false").lower() in ("1", "true", "yes")
    auto_random_env = os.environ.get("AUTO_RANDOM_PMG_APP", "true").lower() in ("1", "true", "yes")
    headless = os.environ.get("HEADLESS", "true").lower() in ("1", "true", "yes")
    branch = args.branch.strip() or DEFAULT_BRANCH

    explicit_date = parse_target_date(args.target_date) if args.target_date.strip() else None
    target_date = explicit_date or datetime.now(MYT_TZ).date()

    if not args.from_dir and skip_if_synced and not args.dry_run:
        if check_already_synced(pmg_api_url, branch, target_date.isoformat()):
            print(f"Already synced for {target_date.isoformat()} ({branch}); skipping fallback run.")
            write_github_outputs({"synced": "false", "skipped": "true"})
            return 0

    items_csv: Path | None = None
    if args.from_dir:
        src_dir = Path(args.from_dir)
        daily_csv = src_dir / "daily_sales.csv"
        cust_csv = src_dir / "teammate_customers.csv"
        ly_csv = Path(args.ly_csv) if args.ly_csv else (src_dir / "prev_year_mtd_sales.csv")
        if args.items_csv:
            items_csv = Path(args.items_csv)
        else:
            candidate_items = src_dir / "item_sales.csv"
            if candidate_items.exists():
                items_csv = candidate_items
            else:
                matches = sorted(p for p in src_dir.glob("*.csv") if "items" in p.name.lower())
                items_csv = matches[0] if matches else None
        if not daily_csv.exists():
            raise FileNotFoundError(f"Missing {daily_csv}")
        if not cust_csv.exists():
            raise FileNotFoundError(f"Missing {cust_csv}")
        if ly_csv and not ly_csv.exists():
            ly_csv = None
        if items_csv and not items_csv.exists():
            items_csv = None
        force_automated = False
    else:
        xilnex_user = os.environ.get("XILNEX_USER", "").strip()
        xilnex_pass = os.environ.get("XILNEX_PASS", "").strip()
        if not xilnex_user or not xilnex_pass:
            raise RuntimeError(
                "XILNEX_USER and XILNEX_PASS environment variables are required "
                "(configure them as GitHub Actions Secrets)."
            )
        daily_csv, ly_csv, cust_csv, items_csv = download_reports_via_playwright(
            target_date=target_date,
            xilnex_user=xilnex_user,
            xilnex_pass=xilnex_pass,
            headless=headless,
            download_dir=TEMP_DOWNLOAD_DIR,
            drive_gas_url=drive_gas_url,
            drive_gas_token=drive_gas_token,
        )
        if args.ly_csv:
            ly_csv = Path(args.ly_csv)
        if args.items_csv:
            items_csv = Path(args.items_csv)
        force_automated = True

    use_auto_app = (not args.no_random_app) and auto_random_env and ((not args.from_dir) or args.auto_pmg_app)
    auto_pmg_count: int | None = random.randint(0, 3) if use_auto_app else None
    if auto_pmg_count is not None:
        print(f"Auto PMG App estimate (if missing): {auto_pmg_count}")

    payload = build_upload_payload(
        daily_csv=daily_csv,
        cust_csv=cust_csv,
        ly_csv=ly_csv,
        branch_fallback=branch,
        target_date_override=explicit_date,
        sync_token=sync_token,
        force_automated=force_automated,
        auto_pmg_count=auto_pmg_count,
        items_csv=items_csv,
        fs002_qty_override=args.fs002_qty,
    )

    st = payload["storeTotals"]
    ly = payload["lastYear"]
    hb_pct = f"{(st['hb'] / st['ts']) * 100:.1f}" if st["ts"] > 0 else "0.0"

    print(f"=== Sync Summary: {payload['date']} ({payload['branch']}) ===")
    print(
        f"TS: RM {st['ts']:,.2f} | HB: RM {st['hb']:,.2f} ({hb_pct}%) "
        f"| HM: RM {st['hm']:,.2f} | Cust: {st['cust']}"
    )
    if "fs002Qty" in payload:
        print(f"FS002 Glucose Test (day): {payload['fs002Qty']}")
    else:
        print("FS002 Glucose Test (day): not included (item sales CSV unavailable)")
    print(
        f"LY MTD: TS RM {ly['mtdTs']:,.2f} | HB RM {ly['mtdHb']:,.2f} | HM RM {ly['mtdHm']:,.2f}"
    )
    for row in payload["staffSales"]:
        print(
            f"  - {row['name']}: TS RM {row['ts']:,.2f} | HB RM {row['hb']:,.2f} ({row['hbPct']}%) "
            f"| HM RM {row['hm']:,.2f} | Cust {row['cust']}"
        )

    if args.dry_run:
        print("DRY RUN: skipped uploadDailySales POST.")
        return 0

    if not args.allow_empty and (
        len(payload["staffSales"]) == 0 or (st["ts"] <= 0 and st["cust"] <= 0)
    ):
        write_github_outputs({"synced": "false", "skipped": "true"})
        raise RuntimeError(
            f"Refusing to upload empty/zero-sales export for {payload['date']} "
            f"(TS=RM {st['ts']:.2f}, Cust={st['cust']}, staff={len(payload['staffSales'])}). "
            "Pass --allow-empty to override."
        )

    result = post_json(pmg_api_url, payload, timeout=90)
    if not result.get("success"):
        raise RuntimeError(f"uploadDailySales failed: {result.get('message') or result}")

    effective_pmg = result.get("pmgCount")
    if effective_pmg is None:
        effective_pmg = auto_pmg_count if auto_pmg_count is not None else 0

    effective_fs002 = result.get("fs002Qty")
    if effective_fs002 is None:
        effective_fs002 = payload.get("fs002Qty")
    fs002_display = effective_fs002 if effective_fs002 is not None else "N/A"

    mtd = result.get("mtd") or {}
    mtd_fs002 = int(mtd.get("fs002", 0) or 0)
    print(f"Uploaded successfully: {result.get('message')}")
    print(
        f"Sheet MTD -> TS: RM {float(mtd.get('ts', 0)):,.2f} "
        f"| HB: RM {float(mtd.get('hb', 0)):,.2f} "
        f"| HM: RM {float(mtd.get('hm', 0)):,.2f} "
        f"| Cust: {mtd.get('cust', 0)} | PMG App (day): {effective_pmg} "
        f"| FS002 (day): {fs002_display} | FS002 (MTD): {mtd_fs002}"
    )

    write_github_outputs(
        {
            "synced": "true",
            "skipped": "false",
            "date_display": payload["date"],
            "branch": payload["branch"],
            "total_ts": f"{st['ts']:,.2f}",
            "total_hb": f"{st['hb']:,.2f}",
            "hb_pct": hb_pct,
            "total_cust": st["cust"],
            "pmg_app": effective_pmg,
            "fs002_qty": fs002_display,
            "mtd_fs002": mtd_fs002,
            "mtd_ts": f"{float(mtd.get('ts', 0)):,.2f}",
            "mtd_hb": f"{float(mtd.get('hb', 0)):,.2f}",
        }
    )

    if not args.from_dir:
        for p in (daily_csv, cust_csv, ly_csv, items_csv):
            if p:
                try:
                    p.unlink(missing_ok=True)
                except Exception:
                    pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
