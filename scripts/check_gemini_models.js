#!/usr/bin/env node
/**
 * PMG Sales Hub & DPOS Academy — Gemini Model Watchdog & Best-Fit Auditor
 *
 * Usage:
 *   node scripts/check_gemini_models.js            # Static audit across app.js, dpos.js, backend/Code.gs
 *   node scripts/check_gemini_models.js --live     # Static audit + live GET /v1beta/models discovery (uses GEMINI_API_KEY if set)
 */

'use strict';

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.join(__dirname, '..');

const TARGET_FILES = [
  { relPath: 'dpos.js', role: 'DPOS Voice Role-Play (Audio), Clinical Evaluation & Quiz Translation' },
  { relPath: 'app.js', role: 'Sales Hub Store Strategy, Key Verifier & Briefing Translator' },
  { relPath: 'backend/Code.gs', role: 'Apps Script Multi-Key & Model Failover Proxy' }
];

// Active approved Gemini 3.x best-fit stack (ordered by speed/quota efficiency)
const APPROVED_ACTIVE_MODELS = new Set([
  'gemini-3.1-flash-lite', // Best-fit Primary for Audio Input (0.08s/s audio latency, 15 RPM / 500 RPD)
  'gemini-3.5-flash-lite', // Best-fit Primary for Text & Clinical JSON Rubric (15 RPM / 500 RPD)
  'gemini-3.6-flash',      // Official GA replacement for deprecated gemini-3.5-flash
  'gemini-3.8-flash'       // High-intelligence Flash fallback tier
]);

// Retired / deprecated model patterns that cause HTTP 404s or unnecessary latency
const RETIRED_MODEL_RULES = [
  { regex: /^gemini-1\.[05]/i, reason: 'Retired Gemini 1.x model (returns HTTP 404)' },
  { regex: /^gemini-2\.0/i, reason: 'Retired Gemini 2.0 model (returns HTTP 404)' },
  { regex: /^gemini-2\.5/i, reason: 'Retired Gemini 2.5 model — migrate to gemini-3.1-flash-lite / gemini-3.5-flash-lite' },
  { regex: /^gemini-3\.5-flash$/i, reason: 'Deprecated gemini-3.5-flash — use gemini-3.6-flash or gemini-3.5-flash-lite' },
  { regex: /-exp\b/i, reason: 'Experimental preview tag — use stable GA model IDs in production' }
];

const MODEL_TOKEN_REGEX = /\bgemini-[a-z0-9.\-]+/gi;

function classifyModelId(modelId) {
  const id = String(modelId || '').trim().toLowerCase();
  for (const rule of RETIRED_MODEL_RULES) {
    if (rule.regex.test(id)) {
      return { status: 'retired', model: id, reason: rule.reason };
    }
  }
  if (APPROVED_ACTIVE_MODELS.has(id)) {
    return { status: 'approved', model: id, reason: 'Active verified Gemini 3.x tier' };
  }
  return {
    status: 'unverified_new',
    model: id,
    reason: 'New/unlisted Gemini model ID — verify quota (RPM/RPD), audio latency, and v1beta GA status before promoting'
  };
}

function auditSourceText(sourceText, label) {
  const text = String(sourceText || '');
  const lines = text.split(/\r?\n/);
  const foundModels = new Map();
  const retiredFindings = [];
  const unverifiedFindings = [];
  const paramWarnings = [];

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    // Ignore pure single-line comments when checking active code strings
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('#')) return;

    const matches = line.match(MODEL_TOKEN_REGEX) || [];
    matches.forEach(rawMatch => {
      // Exclude CSS/JS identifiers like gemini-status or trailing punctuation
      const clean = rawMatch.replace(/[^a-z0-9.\-]+$/i, '').toLowerCase();
      if (!/^gemini-\d/.test(clean)) return;

      if (!foundModels.has(clean)) foundModels.set(clean, []);
      foundModels.get(clean).push(lineNo);

      const res = classifyModelId(clean);
      if (res.status === 'retired') {
        retiredFindings.push({ file: label, line: lineNo, model: clean, reason: res.reason });
      } else if (res.status === 'unverified_new') {
        unverifiedFindings.push({ file: label, line: lineNo, model: clean, reason: res.reason });
      }
    });

    if (/\bthinkingBudget\b/.test(line)) {
      paramWarnings.push({
        file: label,
        line: lineNo,
        issue: 'Deprecated thinkingBudget parameter detected — use thinkingConfig: { thinkingLevel: "MINIMAL" | "LOW" }'
      });
    }
  });

  return {
    file: label,
    models: Array.from(foundModels.entries()).map(([model, lineNumbers]) => ({ model, lineNumbers })),
    retiredFindings,
    unverifiedFindings,
    paramWarnings
  };
}

async function probeLiveGeminiCatalog(apiKey) {
  const cleanKey = String(apiKey || '').split(/[\s,;]+/).map(k => k.replace(/['"]/g, '').trim()).find(k => k.length >= 10);
  if (!cleanKey) {
    return { skipped: true, reason: 'No GEMINI_API_KEY environment variable set (skipping live endpoint probe).' };
  }

  const url = 'https://generativelanguage.googleapis.com/v1beta/models';
  const resp = await fetch(url, {
    method: 'GET',
    headers: { 'x-goog-api-key': cleanKey }
  });
  if (!resp.ok) {
    throw new Error(`Live /v1beta/models probe returned HTTP ${resp.status}`);
  }
  const data = await resp.json();
  const models = Array.isArray(data.models) ? data.models : [];

  const generateCapable = models
    .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map(m => ({
      id: String(m.name || '').replace(/^models\//, ''),
      displayName: m.displayName || '',
      inputTokenLimit: m.inputTokenLimit || 0,
      outputTokenLimit: m.outputTokenLimit || 0
    }))
    .filter(m => /^gemini-[3-9]/i.test(m.id) && /flash/i.test(m.id));

  const newerCandidates = generateCapable.filter(m => !APPROVED_ACTIVE_MODELS.has(m.id.toLowerCase()));
  return {
    skipped: false,
    totalFlashModels: generateCapable.length,
    activeVerifiedPresent: Array.from(APPROVED_ACTIVE_MODELS).filter(id =>
      generateCapable.some(m => m.id.toLowerCase() === id)
    ),
    newerCandidates
  };
}

async function main() {
  const wantLive = process.argv.includes('--live') || Boolean(process.env.GEMINI_API_KEY);
  const reports = [];
  let hasErrors = false;

  console.log('======================================================================');
  console.log('🤖 PMG Gemini Model Watchdog — Workload Fit & Lifecycle Audit');
  console.log('======================================================================\n');

  for (const target of TARGET_FILES) {
    const absPath = path.join(REPO_ROOT, target.relPath);
    if (!fs.existsSync(absPath)) {
      console.error(`❌ Missing target file: ${target.relPath}`);
      hasErrors = true;
      continue;
    }
    const content = fs.readFileSync(absPath, 'utf8');
    const report = auditSourceText(content, target.relPath);
    report.role = target.relPath === 'dpos.js'
      ? 'Audio Primary: gemini-3.1-flash-lite | Eval/Text Primary: gemini-3.5-flash-lite'
      : 'Text Primary: gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> 3.6/3.8-flash';
    reports.push(report);

    const modelSummary = report.models.map(m => `${m.model} (L${m.lineNumbers.join(',')})`).join(', ') || '(none)';
    console.log(`📄 ${target.relPath}`);
    console.log(`   Role   : ${target.role}`);
    console.log(`   Models : ${modelSummary}`);

    if (report.retiredFindings.length > 0) {
      hasErrors = true;
      report.retiredFindings.forEach(f => {
        console.error(`   ❌ [L${f.line}] RETIRED MODEL "${f.model}": ${f.reason}`);
      });
    }
    if (report.paramWarnings.length > 0) {
      hasErrors = true;
      report.paramWarnings.forEach(w => {
        console.error(`   ❌ [L${w.line}] PARAM ERROR: ${w.issue}`);
      });
    }
    if (report.unverifiedFindings.length > 0) {
      report.unverifiedFindings.forEach(u => {
        console.warn(`   ⚠️ [L${u.line}] UNVERIFIED MODEL "${u.model}": ${u.reason}`);
      });
    }
    if (report.retiredFindings.length === 0 && report.paramWarnings.length === 0) {
      console.log('   Status : ✅ Best-Fit Gemini 3.x Stack Verified\n');
    } else {
      console.log('');
    }
  }

  // Verify dpos.js routes handleRecordedAudio to gemini-3.1-flash-lite (3x faster audio input)
  const dposText = fs.readFileSync(path.join(REPO_ROOT, 'dpos.js'), 'utf8');
  if (!/dposGenerate\(\s*['"]gemini-3\.1-flash-lite['"]\s*,\s*contents/.test(dposText)) {
    console.error('❌ Workload Fit Warning: dpos.js handleRecordedAudio should route audio input to gemini-3.1-flash-lite for lowest latency.');
    hasErrors = true;
  }

  let liveSummaryMd = '';
  if (wantLive) {
    try {
      const live = await probeLiveGeminiCatalog(process.env.GEMINI_API_KEY);
      if (live.skipped) {
        console.log(`ℹ️  Live Catalog Probe: ${live.reason}`);
      } else {
        console.log(`🌐 Live Gemini v1beta Catalog Probe: ${live.totalFlashModels} Gemini 3+ Flash model(s) online.`);
        console.log(`   Verified Active Present: ${live.activeVerifiedPresent.join(', ') || '(none)'}`);
        if (live.newerCandidates.length > 0) {
          const listStr = live.newerCandidates.slice(0, 8).map(c => c.id).join(', ');
          console.log(`   🆕 Additional Flash/Lite Candidates Available to Benchmark: ${listStr}`);
          liveSummaryMd = `\n### 🆕 Live Gemini API Candidates Detected\n${live.newerCandidates.slice(0, 10).map(c => `- \`${c.id}\` (${c.displayName})`).join('\n')}\n`;
        }
      }
    } catch (err) {
      console.warn(`⚠️  Live catalog probe warning (non-blocking): ${err.message}`);
    }
  }

  // Write GitHub Actions Job Summary if running in CI
  if (process.env.GITHUB_STEP_SUMMARY) {
    const mdLines = [
      '## 🤖 PMG Gemini Model Watchdog Report',
      '',
      '| File | Active Models | Status |',
      '| :--- | :--- | :--- |',
      ...reports.map(r => {
        const ok = r.retiredFindings.length === 0 && r.paramWarnings.length === 0;
        return `| \`${r.file}\` | ${r.models.map(m => `\`${m.model}\``).join(', ')} | ${ok ? '✅ Verified' : '❌ Needs Fix'} |`;
      }),
      liveSummaryMd
    ];
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, mdLines.join('\n') + '\n');
  }

  if (hasErrors) {
    console.error('\n❌ Gemini Model Watchdog FAILED — fix retired models or deprecated parameters above.');
    process.exit(1);
  }

  console.log('\n✅ Gemini Model Watchdog PASSED — all workloads aligned to best-fit active Gemini 3.x models.');
}

if (require.main === module) {
  main().catch(err => {
    console.error('Fatal watchdog error:', err);
    process.exit(1);
  });
}

module.exports = {
  APPROVED_ACTIVE_MODELS,
  classifyModelId,
  auditSourceText,
  probeLiveGeminiCatalog
};
