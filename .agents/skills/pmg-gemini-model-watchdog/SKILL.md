---
name: pmg-gemini-model-watchdog
description: Runbook and automated verification workflow to check Google's latest Gemini API models, block retired model 404 loops, and match the best-fit Gemini model per workload (Audio vs Clinical Evaluation vs Multilingual Text) on every pmgareasales update.
---

# PMG Gemini Model Watchdog & Best-Fit Optimizer Skill

Use this skill whenever modifying `dpos.js`, `app.js`, `backend/Code.gs`, investigating AI latency/quota errors, or performing a routine update on `pmgareasales` to verify that the app is using the latest, fastest, and best-fitting Gemini models.

## Key Files
- `scripts/check_gemini_models.js` — Zero-dependency Node audit & live `/v1beta/models` discovery CLI.
- `.github/workflows/check_gemini_models.yml` — Automated CI check triggered on every AI code update and every Monday (`00:30 UTC`).
- `dpos.js` (`dposGenerate`, `handleRecordedAudio`, `evaluateRolePlay`, `translateQuiz`) — DPOS Academy voice role-play, Rx evaluation, and multilingual quiz translation.
- `app.js` (Store Action Plan generator, Gemini API Key verifier, Daily Briefing AI translator) — Sales Hub AI helpers.
- `backend/Code.gs` (`geminiProxy`) — Apps Script multi-key & model failover proxy.

## Workload-to-Model Best-Fit Rules
1. **Multimodal Voice Role-Play (`dpos.js` `handleRecordedAudio`)**:
   - **Primary**: `gemini-3.1-flash-lite` (lowest audio-input latency in Gemini 3.x + 15 RPM / 500 RPD quota).
   - **Cascade**: `gemini-3.1-flash-lite` ➡️ `gemini-3.5-flash-lite` ➡️ `gemini-3.6-flash` ➡️ `gemini-3.8-flash`.
   - **Config**: Native compressed audio (`audio/webm` / `audio/mp4`), `thinkingConfig: { thinkingLevel: "MINIMAL" }`, default temperature (`1.0` — do not force `0.3`).
2. **Clinical Rubric & Written Rx Evaluation (`dpos.js` `evaluateRolePlay`)**:
   - **Primary**: `gemini-3.5-flash-lite` (strongest JSON schema + persona/rubric reasoning at Flash-Lite speed).
   - **Cascade**: `gemini-3.5-flash-lite` ➡️ `gemini-3.1-flash-lite` ➡️ `gemini-3.6-flash` ➡️ `gemini-3.8-flash`.
   - **Config**: `thinkingConfig: { thinkingLevel: "LOW" }`, `responseMimeType: "application/json"`.
3. **Fast Text Translation & Store Strategy (`app.js` & `dpos.js` `translateQuiz`)**:
   - **Primary**: `gemini-3.5-flash-lite` ➡️ `gemini-3.1-flash-lite` ➡️ `gemini-3.6-flash` ➡️ `gemini-3.8-flash`.
   - **Config**: `thinkingConfig: { thinkingLevel: "MINIMAL" }`.

## How to Audit & Check for Newer Gemini Models
1. **Run the static repo audit** (mandatory before committing AI changes):
   ```bash
   node scripts/check_gemini_models.js
   ```
   Confirms zero retired models (`1.5`, `2.0`, `2.5`, deprecated non-lite `3.5-flash`), zero deprecated `thinkingBudget` params, and consistent cascades across `app.js`, `dpos.js`, and `backend/Code.gs`.
2. **Check Google's latest Gemini releases**:
   - Search or browse `https://ai.google.dev/gemini-api/docs/models` and `https://ai.google.dev/gemini-api/docs/changelog` (or run `GEMINI_API_KEY=... node scripts/check_gemini_models.js --live`).
   - Only promote a newly released model to Primary after confirming:
     - GA / stable availability on `v1beta/models/{model}:generateContent`
     - Audio input support & lower/equal audio token latency (for `handleRecordedAudio`)
     - High free/Tier-1 RPM & RPD quota (`>= 15 RPM`) so concurrent store staff are never rate-limited.
3. **Sync Frontend + Backend**:
   - Update `dpos.js`, `app.js`, and `backend/Code.gs` together, bump `sw.js` `CACHE_NAME` + `index.html` `?v=`, and remind the PIC if `backend/Code.gs` needs Apps Script redeployment.
