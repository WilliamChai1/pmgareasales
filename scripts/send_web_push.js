// scripts/send_web_push.js
// Native W3C VAPID Web Push dispatcher backed by Google Apps Script PushSubscriptions sheet.

const webpush = require("web-push");

const DEFAULT_API_URL =
  "https://script.google.com/macros/s/AKfycbwhxfd5OQrDJw3bYPuzCd8DQqhWfOmtkQpQUTu7ke9s2bE_egFmvWeubaEtjMvBzADS/exec";
const DEFAULT_VAPID_PUBLIC_KEY =
  "BHiabEwpOLUr8cWPsY7oaFFyMNyKtY5lZJZIqy321dKkU_tgIvOzlapZB-o07JCl9fQQiUQ2fHBOnR7vn2U_odM";
const DEFAULT_VAPID_SUBJECT = "mailto:pmg-hub@williamchai1.github.io";

async function postJson(url, bodyObj) {
  const res = await fetch(url, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(bodyObj)
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  return res.json();
}

async function sendWebPush(options = {}) {
  const apiUrl = (options.apiUrl || process.env.PMG_API_URL || "").trim() || DEFAULT_API_URL;
  const syncToken = (options.syncToken || process.env.PMG_SYNC_TOKEN || "").trim();
  const publicKey = (options.publicKey || process.env.VAPID_PUBLIC_KEY || "").trim() || DEFAULT_VAPID_PUBLIC_KEY;
  const privateKey = (options.privateKey || process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (options.subject || process.env.VAPID_SUBJECT || "").trim() || DEFAULT_VAPID_SUBJECT;
  const branch = (options.branch || process.env.PMG_BRANCH || "Kota Sentosa").trim();
  const title = (options.title || process.env.PUSH_TITLE || "⚡ PMG Performance Hub").trim();
  const body = (options.body || process.env.PUSH_MESSAGE || "New update in PMG Performance Hub.").trim();
  const url = (options.url || process.env.PUSH_URL || "https://williamchai1.github.io/pmgareasales/").trim();

  if (!privateKey) {
    throw new Error("VAPID_PRIVATE_KEY is not configured in environment / GitHub Secrets.");
  }
  if (!syncToken) {
    throw new Error("PMG_SYNC_TOKEN is not configured in environment / GitHub Secrets.");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const subRes = await postJson(apiUrl, {
    action: "getPushSubscriptions",
    branch,
    syncToken
  });

  if (!subRes || !subRes.success) {
    throw new Error(`Failed to fetch subscriptions: ${(subRes && subRes.message) || "Unknown error"}`);
  }

  const subscriptions = Array.isArray(subRes.subscriptions) ? subRes.subscriptions : [];
  const payload = JSON.stringify({
    title,
    body,
    url,
    tag: "pmg-" + Date.now()
  });

  let sent = 0;
  let failed = 0;
  const expiredEndpoints = [];

  for (const sub of subscriptions) {
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
      failed++;
      continue;
    }
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
        },
        payload,
        { TTL: 86400, urgency: "high" }
      );
      sent++;
    } catch (err) {
      failed++;
      const status = err && (err.statusCode || (err.response && err.response.statusCode));
      if (status === 404 || status === 410) {
        expiredEndpoints.push(sub.endpoint);
      } else {
        console.warn(`Push send warning (status=${status || "unknown"}): ${err.message || err}`);
      }
    }
  }

  let pruned = 0;
  if (expiredEndpoints.length > 0) {
    try {
      const pruneRes = await postJson(apiUrl, {
        action: "prunePushSubscriptions",
        endpoints: expiredEndpoints,
        syncToken
      });
      pruned = (pruneRes && pruneRes.pruned) || 0;
    } catch (err) {
      console.warn("Prune warning:", err.message || err);
    }
  }

  const summary = { total: subscriptions.length, sent, failed, pruned, branch };
  console.log("Web Push dispatch summary:", JSON.stringify(summary));
  return summary;
}

if (require.main === module) {
  sendWebPush().catch((err) => {
    console.error("Web Push error:", err.message || err);
    process.exit(1);
  });
}

module.exports = { sendWebPush };
