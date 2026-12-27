// scripts/send_daily_briefing_cron.js
// Automated 11:00 PM Daily Briefing Push Alert for PMG Sales Hub

const API_URL = process.env.PMG_API_URL || "https://script.google.com/macros/s/AKfycbwhxfd5OQrDJw3bYPuzCd8DQqhWfOmtkQpQUTu7ke9s2bE_egFmvWeubaEtjMvBzADS/exec";
const BRANCH = process.argv[2] || process.env.PMG_BRANCH || "Kota Sentosa";

async function runCronPush() {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] Initiating 11:00 PM Daily Briefing Push for ${BRANCH}...`);

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'getDailyBriefing', branch: BRANCH })
    });
    
    if (!res.ok) {
      throw new Error(`Failed to fetch daily briefing: HTTP ${res.status}`);
    }

    const briefing = await res.json();
    console.log(`Briefing retrieved for date: ${briefing ? (briefing.dateDisplay || briefing.dateIsoKey || 'Active') : 'None'}`);

    let topPerformerText = '';
    if (briefing && briefing.sec5 && typeof briefing.sec5 === 'string') {
      const m = briefing.sec5.match(/1st Place:\s*\*?([^*()\n]+)\*?\s*\(HB\s*RM\s*([0-9.,]+)\)/i);
      if (m) {
        topPerformerText = `🏆 Top HB: ${m[1].trim()} (RM ${m[2].trim()}). `;
      }
    }

    let priorityText = '';
    if (briefing && briefing.sec2 && typeof briefing.sec2 === 'string') {
      const lines = briefing.sec2.split('\n').map(l => l.replace(/[*#_•-]/g, '').trim()).filter(Boolean);
      if (lines.length > 0) {
        priorityText = `🎯 Focus: ${lines[0].substring(0, 75)}... `;
      }
    }

    let basketSummaryLog = '';
    if (briefing && briefing.sec1 && typeof briefing.sec1 === 'string') {
      const bm = briefing.sec1.match(/Average Basket Size:\s*RM\s*([0-9.,]+)/i);
      if (bm) {
        basketSummaryLog = `Basket Size RM ${bm[1].trim()} (FY27 Target RM 50-60)`;
      }
      const alm = briefing.sec1.match(/Active Leave Adjustment:[^\n]+/i);
      if (alm) {
        basketSummaryLog += (basketSummaryLog ? ' | ' : '') + alm[0].trim();
      }
    }
    if (basketSummaryLog) {
      console.log(`FY27 Metrics Snapshot: ${basketSummaryLog}`);
    }

    // Title & message for native W3C Web Push
    const pushTitle = `📢 PMG ${BRANCH}: Daily Briefing Ready!`;
    const pushMsg = `${topPerformerText}${priorityText}Read daily sales report (FY27 RM50-60 Basket & AL Targets). Complete DPOS ASAP.`;
    const pushUrl = "https://williamchai1.github.io/pmgareasales/?tab=briefing";

    console.log(`Title: ${pushTitle}`);
    console.log(`Message: ${pushMsg}`);

    // 1. Primary: Native W3C VAPID Web Push when secrets are configured
    if (process.env.VAPID_PRIVATE_KEY && process.env.PMG_SYNC_TOKEN) {
      const { sendWebPush } = require("./send_web_push");
      const summary = await sendWebPush({
        apiUrl: API_URL,
        branch: BRANCH,
        title: pushTitle,
        body: pushMsg,
        url: pushUrl
      });
      console.log("✅ Native W3C Web Push summary:", summary);
    } else {
      // 2. Fallback: Trigger GAS sendBackendNativePush (dispatches send_web_push.yml)
      console.log("VAPID_PRIVATE_KEY or PMG_SYNC_TOKEN not set; falling back to Apps Script dispatch...");
      const pushRes = await fetch(API_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'sendBackendNativePush',
          branch: BRANCH,
          title: pushTitle,
          message: pushMsg,
          url: pushUrl
        })
      });
      const pushData = await pushRes.json();
      console.log("Apps Script push response:", pushData);
      if (!pushData || !pushData.success) {
        console.warn("Fallback backend push dispatch was not successful.");
      }
    }

    console.log("✅ 11:00 PM Briefing Push Alert completed!");
  } catch (err) {
    console.error("❌ Cron Push Error:", err);
    process.exit(1);
  }
}

runCronPush();
