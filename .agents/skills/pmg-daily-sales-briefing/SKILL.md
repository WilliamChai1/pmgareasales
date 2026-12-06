---
name: pmg-daily-sales-briefing
description: Workflow and calculation guide for PMG Sales Hub daily/MTD sales tracking, November 2026 Kota Sentosa targets, MTD progress markers, 5-point PIC briefings, EN/ZH/BM localization, and automated cron/push alerts.
---

# PMG Daily Sales Briefing & Target Pacing Skill

Use this skill whenever updating monthly outlet sales targets, editing the Daily Briefing UI/canvas report, formatting multilingual briefings, or troubleshooting daily briefing cron notifications.

## Key Files & Symbols
- Frontend logic: `app.js`
  - `normalizeNovemberTargets` — Enforces November 2026 Kota Sentosa targets (`t.ts = 350000`, `t.hb = 182200`, `t.t1 = 161900`, `t.t2 = 171700`, `t.t3 = 182200`).
  - `findBranchKey`, `loadDashboardData`, `renderDashboard` — Loads live branch data from `API_URL` and renders outlet Total Sales & House Brand progress bars.
  - `computeBriefingSec1Text`, `openDailyBriefingModal`, `reconcileBriefingFinancials` — Builds and reconciles Section 1 financial metrics and MTD pacing gaps (Ahead / Behind).
  - `openReportModal`, `renderReportCanvasNative` — Generates downloadable native PNG briefing reports.
  - `dispatchPushNotification`, `subscribeToNativePush` — Dispatches teammate web/native push alerts.
- Frontend markup: `index.html` (`#outletTsMarker`, `#outletHbMarker` MTD pacing markers).
- Cloud cron & workflow:
  - `scripts/send_daily_briefing_cron.js` — Fetches `getDailyBriefing` from `PMG_API_URL` (fallback: default Apps Script `API_URL`) for `PMG_BRANCH` / CLI arg (default: `"Kota Sentosa"`), broadcasts via `https://ntfy.sh/`, and records via `sendBackendNativePush`.
  - `.github/workflows/daily_briefing_cron.yml` — Scheduled daily at `15:00 UTC` (`23:00 MYT`).

## Standard S.M.A.R.T. + Recognition Daily Briefing Structure
Always organize briefings into these 4 concise numbered sections (Yesterday's financial review is omitted from the card since teammates view live TS/HB/Basket bars right below on the dashboard) and translate cleanly into **English**, **Simplified Chinese (简体中文)**, and **Bahasa Melayu**:
1. **Specific Direction (S)** (`sec2`) — Focused daily clinical, sales, and operational direction.
2. **Measurable Parameter (M)** (`sec3`) — Concrete daily/MTD numbers (TS/HB target, ≥40% HB ratio, FY27 RM 50–60 Basket, Tier 3 pacing, App/PeKa/DPOS KPIs).
3. **Time-Bound (T)** (`sec4`) — Explicit cutoff times & deadlines (e.g., 6S photos by 11:00 AM, FEFO/stock count before shift handover, DPOS before Sunday 6:00 PM).
4. **Recognition & Team Encouragement** (`sec5`) — Yesterday's House Brand Top Performers podium + featured clinical pairing.

## Cloud Verification Steps
- After editing `app.js` or `scripts/send_daily_briefing_cron.js`, run `node --check app.js` and `node --check scripts/send_daily_briefing_cron.js`.
- If `app.js` or `index.html` changed, bump the PWA version consistently in `sw.js` (`CACHE_NAME`) and `index.html` (`?v=...`).
