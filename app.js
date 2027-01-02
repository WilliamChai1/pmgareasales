const API_URL = "https://script.google.com/macros/s/AKfycbwhxfd5OQrDJw3bYPuzCd8DQqhWfOmtkQpQUTu7ke9s2bE_egFmvWeubaEtjMvBzADS/exec";
const WEBAPP_LINK = "https://williamchai1.github.io/pmgareasales/";
const DEFAULT_BRANCH = "Kota Sentosa";

let currentUser = null;
let currentData = null;
let selectedBranch = DEFAULT_BRANCH;
let currentReportType = null;
let deferredPrompt;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById('installAppBtn').style.display = 'block';
});

function installPWA() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then((choiceResult) => {
      if (choiceResult.outcome === 'accepted') {
        document.getElementById('installAppBtn').style.display = 'none';
      }
      deferredPrompt = null;
    });
  }
}

async function executeLogin() {
  const user = document.getElementById("username").value.trim();
  const pass = document.getElementById("password").value.trim();
  const btn = document.getElementById("loginBtn");
  
  if(!user || !pass) return alert("Please enter username and password");
  if (/meylina|ting|kenix/i.test(user)) {
    return alert("This account has been deactivated (no longer in Kota Sentosa). Please contact Area Manager.");
  }
  btn.innerText = "Authenticating...";
  
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: 'login', username: user, password: pass })
    });
    
    const data = await res.json();
    
    if (data.success) {
      currentUser = data.user;
      // Lock role and single-branch view strictly to PMG Kota Sentosa
      if (!currentUser.branch || String(currentUser.branch).toUpperCase() === 'ALL') {
        currentUser.branch = DEFAULT_BRANCH;
      }
      const rawRole = currentUser.role || currentUser.position || '';
      if (!rawRole) {
        const u = String(currentUser.username || '').toLowerCase();
        currentUser.role = (u === 'williamchai' || u === 'william') ? 'Pharmacist-in-Charge' : 'Staff';
      } else {
        currentUser.role = rawRole;
      }
      selectedBranch = currentUser.branch || DEFAULT_BRANCH;
      localStorage.setItem("pmg_session", JSON.stringify(currentUser));
      document.getElementById("loginOverlay").style.display = "none";
      const navBar = document.getElementById("mainNavBar");
      if (navBar) navBar.style.display = "flex";
      
      if (window.DPOS && typeof window.DPOS.dposReset === 'function') {
        window.DPOS.dposReset();
      }

      loadDashboardData();
    } else {
      const errEl = document.getElementById("loginError");
      errEl.innerText = data.message || "Invalid credentials. Please try again.";
      errEl.style.display = "block";
      btn.innerText = "Secure Login";
    }
  } catch (e) {
    alert("Connection Error. Please check your internet.");
    btn.innerText = "Secure Login";
  }
}

function toggleAuthView(view) {
  const loginBox = document.getElementById("loginBox");
  const signupBox = document.getElementById("signupBox");
  const loginErr = document.getElementById("loginError");
  const signupErr = document.getElementById("signupError");
  const signupSuccess = document.getElementById("signupSuccess");

  if (loginErr) loginErr.style.display = "none";
  if (signupErr) signupErr.style.display = "none";
  if (signupSuccess) signupSuccess.style.display = "none";

  if (view === 'signup') {
    loginBox.style.display = "none";
    signupBox.style.display = "block";
    history.pushState({ authView: 'signup' }, '');
  } else {
    signupBox.style.display = "none";
    loginBox.style.display = "block";
  }
}

async function executeSignUp() {
  const name = document.getElementById("signupName").value.trim();
  const empId = document.getElementById("signupEmpId").value.trim();
  const role = document.getElementById("signupRole").value;
  const race = document.getElementById("signupRace").value;
  const branch = document.getElementById("signupBranch").value;
  const user = document.getElementById("signupUsername").value.trim();
  const pass = document.getElementById("signupPassword").value.trim();
  const confirmPass = document.getElementById("signupConfirmPassword").value.trim();

  const errEl = document.getElementById("signupError");
  const succEl = document.getElementById("signupSuccess");
  const btn = document.getElementById("signupBtn");

  errEl.style.display = "none";
  succEl.style.display = "none";

  if (!name || !empId || !user || !pass || !confirmPass) {
    errEl.innerText = "Please fill in all required fields.";
    errEl.style.display = "block";
    return;
  }

  if (pass !== confirmPass) {
    errEl.innerText = "Passwords do not match. Please re-enter.";
    errEl.style.display = "block";
    return;
  }

  if (pass.length < 4) {
    errEl.innerText = "Password / PIN must be at least 4 digits.";
    errEl.style.display = "block";
    return;
  }

  btn.innerText = "Submitting...";
  btn.disabled = true;

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: 'signup',
        username: user,
        password: pass,
        name: name,
        role: role,
        branch: branch,
        empId: empId,
        race: race
      })
    });

    const data = await res.json();

    if (data.success) {
      succEl.innerHTML = "✅ Registration submitted!<br><span style='font-size:0.78rem; font-weight:normal; color:#444;'>Your account is pending Area Manager approval. Once approved, you can log in immediately.</span>";
      succEl.style.display = "block";
      btn.style.display = "none";
      setTimeout(() => {
        toggleAuthView('login');
        btn.style.display = "block";
        btn.innerText = "Submit for Approval";
        btn.disabled = false;
      }, 4000);
    } else {
      errEl.innerText = data.message || "Registration failed. Please try again.";
      errEl.style.display = "block";
      btn.innerText = "Submit for Approval";
      btn.disabled = false;
    }
  } catch (e) {
    errEl.innerText = "Connection error. Please check your internet.";
    errEl.style.display = "block";
    btn.innerText = "Submit for Approval";
    btn.disabled = false;
  }
}

async function executeApproveUser(targetUsername) {
  if (!confirm(`Are you sure you want to approve @${targetUsername}?`)) return;

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: 'approveUser',
        targetUsername: targetUsername,
        adminUsername: currentUser ? currentUser.username : ''
      })
    });

    const data = await res.json();
    if (data.success) {
      alert(data.message || "User approved successfully!");
      loadDashboardData();
    } else {
      alert(data.message || "Failed to approve user.");
    }
  } catch (e) {
    alert("Error connecting to server. Please try again.");
  }
}

function logout() {
  currentUser = null;
  currentData = null;
  selectedBranch = DEFAULT_BRANCH;
  localStorage.removeItem("pmg_session");
  
  document.getElementById("loginOverlay").style.display = "flex";
  toggleAuthView('login');
  document.getElementById("username").value = "";
  document.getElementById("password").value = "";
  document.getElementById("personalDashboard").style.display = "none";
  document.getElementById("managerReportsSection").style.display = "none";
  document.getElementById("editActionPlanBtn").style.display = "none";
  document.getElementById("staffPerformanceSection").style.display = "none";
  const navBar = document.getElementById("mainNavBar");
  if (navBar) navBar.style.display = "none";
  switchMainTab('dashboard');
  if (window.DPOS && typeof window.DPOS.dposReset === 'function') {
    window.DPOS.dposReset();
  }
}

function initSession() {
  try {
    const saved = localStorage.getItem("pmg_session");
    if (saved) {
      currentUser = JSON.parse(saved);
      if (currentUser && (/meylina|ting|kenix/i.test(currentUser.username || '') || /meylina|ting|kenix/i.test(currentUser.name || ''))) {
        localStorage.removeItem("pmg_session");
        currentUser = null;
        document.getElementById("loginOverlay").style.display = "flex";
        return;
      }
      // Lock role and single-branch view strictly to PMG Kota Sentosa
      if (!currentUser.branch || String(currentUser.branch).toUpperCase() === 'ALL') {
        currentUser.branch = DEFAULT_BRANCH;
      }
      const rawRole = currentUser.role || currentUser.position || '';
      if (!rawRole) {
        const u = String(currentUser.username || '').toLowerCase();
        currentUser.role = (u === 'williamchai' || u === 'william') ? 'Pharmacist-in-Charge' : 'Staff';
      } else {
        currentUser.role = rawRole;
      }
      selectedBranch = currentUser.branch || DEFAULT_BRANCH;
      document.getElementById("loginOverlay").style.display = "none";
      const navBar = document.getElementById("mainNavBar");
      if (navBar) navBar.style.display = "flex";
      loadDashboardData();
    }
  } catch (e) {
    localStorage.removeItem("pmg_session");
  }
}
window.addEventListener('DOMContentLoaded', initSession);

function switchMainTab(tab) {
  const dashView = document.getElementById("dashboardView");
  const academyView = document.getElementById("academyView");
  const leadersView = document.getElementById("leadersView");
  const btnDash = document.getElementById("btnNavDashboard");
  const btnAcad = document.getElementById("btnNavAcademy");
  const btnLead = document.getElementById("btnNavLeaders");

  if (tab === 'academy') {
    if (dashView) dashView.style.display = "none";
    if (academyView) academyView.style.display = "block";
    if (leadersView) leadersView.style.display = "none";
    if (btnDash) btnDash.classList.remove("active");
    if (btnAcad) btnAcad.classList.add("active");
    if (btnLead) btnLead.classList.remove("active");
    if (window.DPOS && typeof window.DPOS.init === 'function') {
      window.DPOS.init();
    }
  } else if (tab === 'leaders') {
    if (dashView) dashView.style.display = "none";
    if (academyView) academyView.style.display = "none";
    if (leadersView) leadersView.style.display = "block";
    if (btnDash) btnDash.classList.remove("active");
    if (btnAcad) btnAcad.classList.remove("active");
    if (btnLead) btnLead.classList.add("active");
    if (typeof renderLeadersView === 'function') {
      renderLeadersView();
    }
  } else {
    if (dashView) dashView.style.display = "block";
    if (academyView) academyView.style.display = "none";
    if (leadersView) leadersView.style.display = "none";
    if (btnDash) btnDash.classList.add("active");
    if (btnAcad) btnAcad.classList.remove("active");
    if (btnLead) btnLead.classList.remove("active");
    if (window.DPOS && typeof window.DPOS.dposReset === 'function') {
      window.DPOS.dposReset();
    }
    if (typeof render6sSection === 'function') {
      render6sSection();
    }
    }
}

async function loadDashboardData() {
  document.getElementById("lastUpdated").innerText = "🔄 Syncing with Database...";
  selectedBranch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (String(selectedBranch).toUpperCase() === 'ALL') {
    selectedBranch = DEFAULT_BRANCH;
  }
  const branchToFetch = selectedBranch;
  
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ 
        action: 'getData', 
        branch: branchToFetch, 
        role: (currentUser && (currentUser.position || currentUser.role)) || 'Staff',
        username: (currentUser && currentUser.username) || ''
      })
    });
    currentData = await res.json();
    
    if (currentData.error) {
      throw new Error(currentData.message);
    }

    if (typeof normalizeNovemberTargets === 'function') {
      normalizeNovemberTargets(currentData);
    }

    if (currentData && Array.isArray(currentData.sixSPhotos) && typeof normalize6sPhotosList === 'function') {
      currentData.sixSPhotos = normalize6sPhotosList(currentData.sixSPhotos);
    }

    // Auto-seed Gemini Key if provided by backend
    if (currentData.geminiKey && String(currentData.geminiKey).trim().length >= 10) {
      const serverKey = String(currentData.geminiKey).trim();
      const isMgr = isManagementOrPharmacist(currentUser);
      if (!isMgr || !localStorage.getItem('pmg_gemini_key')) {
        localStorage.setItem('pmg_gemini_key', serverKey);
        if (typeof updateGeminiBadge === 'function') updateGeminiBadge();
      }
    }
    // If current user is manager and has keys stored locally, sync to backend if backend key is missing
    if (isManagementOrPharmacist(currentUser)) {
      const localKey = localStorage.getItem('pmg_gemini_key');
      if (localKey && (!currentData.geminiKey || currentData.geminiKey.length < 10)) {
        fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'saveGeminiApiKey',
            apiKey: localKey.trim(),
            adminUsername: currentUser.username,
            role: currentUser.position || currentUser.role || 'Pharmacist'
          })
        }).catch(e => console.warn("Background gemini sync:", e));
      }
    }

    if (typeof initNativePushAlerts === 'function') {
      initNativePushAlerts();
    }
    if (typeof syncPending6sPhotosToCloud === 'function') {
      syncPending6sPhotosToCloud();
    }
    renderDashboard();
    document.getElementById("lastUpdated").innerText = `🟢 Live Sync • ${new Date().toLocaleTimeString()}`;
  } catch (e) {
    console.error(e);
    document.getElementById("lastUpdated").innerText = "⚠️ Error: " + e.message;
  }
}

const loadDashboard = loadDashboardData;

function changeBranch() {
  const sel = document.getElementById("branchSelector");
  if (sel) {
    selectedBranch = sel.value || DEFAULT_BRANCH;
  } else {
    selectedBranch = DEFAULT_BRANCH;
  }
  loadDashboardData();
}

// ─── BRANCH DATA RESOLVER & NOVEMBER 2026 TARGET NORMALIZER ──────────────────
function normalizeNovemberTargets(data) {
  if (!data || typeof data !== 'object') return;
  if (!data.targets || typeof data.targets !== 'object') data.targets = {};
  const bKey = findBranchKey(data.targets, DEFAULT_BRANCH) || "KOTA SENTOSA";
  if (!data.targets[bKey]) data.targets[bKey] = {};
  const t = data.targets[bKey];
  // Enforce exact November 2026 Kota Sentosa targets: TS RM 350,000 | HB Tier 1 RM 161,900, Tier 2 RM 171,700, Tier 3 RM 182,200
  t.ts = 350000;
  t.hb = 182200;
  t.hm = Number(t.hm) === 38000 || !t.hm ? 35000 : Number(t.hm);
  t.t1 = 161900;
  t.t2 = 171700;
  t.t3 = 182200;
  t.r1 = t.r1 || 250;
  t.r2 = t.r2 || 375;
  t.r3 = t.r3 || 500;
}

function findBranchKey(dict, branchName) {
  if (!dict) return null;
  const target = String(branchName || DEFAULT_BRANCH).toUpperCase().trim();
  if (dict[target]) return target;
  for (const k of Object.keys(dict)) {
    const ku = k.toUpperCase().trim();
    if (ku === target) return k;
    if (target.includes("SENTOSA") && ku.includes("SENTOSA")) return k;
    if (ku.replace(/^PMG\s+(PHARMACY\s+)?/, '') === target.replace(/^PMG\s+(PHARMACY\s+)?/, '')) return k;
  }
  return Object.keys(dict)[0] || target;
}

// ─── MALAYSIA TIMEZONE DATE PARSER ──────────────────────────────────────────
function parseMytDate(dateVal) {
  if (!dateVal) return null;
  if (typeof dateVal === 'string') {
    const s = dateVal.trim();
    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}/.test(s) && !s.includes('T')) {
      const parts = s.substring(0, 10).split('-');
      return { year: parseInt(parts[0], 10), month: parseInt(parts[1], 10) - 1, day: parseInt(parts[2], 10) };
    }
    // Slash format: DD/MM/YYYY
    const slashParts = s.split('/');
    if (slashParts.length === 3) {
      let p1 = parseInt(slashParts[0], 10);
      let p2 = parseInt(slashParts[1], 10);
      let year = parseInt(slashParts[2], 10);
      if (year < 100) year += 2000;
      let day = p1, month = p2;
      if (p1 <= 12 && p2 > 12) { month = p1; day = p2; }
      return { year, month: month - 1, day };
    }
    // DD-Mon-YYYY (e.g. 12-Oct-2026)
    const monMatch = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/);
    if (monMatch) {
      const day = parseInt(monMatch[1], 10);
      const monStr = monMatch[2].toLowerCase();
      const year = parseInt(monMatch[3], 10);
      const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const month = months.indexOf(monStr);
      if (month !== -1) return { year, month, day };
    }
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return null;
  const mytStr = d.toLocaleDateString('en-US', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: 'numeric', day: 'numeric' });
  const parts = mytStr.split('/');
  return { month: parseInt(parts[0], 10) - 1, day: parseInt(parts[1], 10), year: parseInt(parts[2], 10) };
}

// ─── ACTIVE PMG MEDICARE APP INSTALLS RESOLVER ──────────────────────────────
function formatMytIsoDate(dateVal) {
  const d = dateVal ? new Date(dateVal) : new Date();
  const md = parseMytDate(d);
  if (!md) return "";
  return `${md.year}-${String(md.month + 1).padStart(2, "0")}-${String(md.day).padStart(2, "0")}`;
}

function getActivePmgApp(branchName) {
  const bKey = findBranchKey(currentData && currentData.summary, branchName || selectedBranch) || "KOTA SENTOSA";
  const sumObj = (currentData && currentData.summary && currentData.summary[bKey]) || {};
  const todayIsoKey = formatMytIsoDate(new Date());
  const todayLocalVal = localStorage.getItem("pmg_app_installs_" + bKey + "_" + todayIsoKey);
  const localVal = localStorage.getItem("pmg_app_installs_" + bKey);
  if (sumObj.pmgApp !== undefined && sumObj.pmgApp !== null && Number(sumObj.pmgApp) > 0) {
    return Number(sumObj.pmgApp);
  }
  if (currentData && currentData.pmgApps && currentData.pmgApps[todayIsoKey] !== undefined && Number(currentData.pmgApps[todayIsoKey]) > 0) {
    return Number(currentData.pmgApps[todayIsoKey]);
  }
  if (todayLocalVal !== null && todayLocalVal !== undefined && !isNaN(Number(todayLocalVal)) && Number(todayLocalVal) > 0) {
    return Number(todayLocalVal);
  }
  if (localVal !== null && localVal !== undefined && !isNaN(Number(localVal)) && Number(localVal) > 0) {
    return Number(localVal);
  }
  return 0;
}

function getMtdPmgApp(branchName, year, month, upToDay) {
  const bKey = findBranchKey(currentData && currentData.summary, branchName || selectedBranch) || "KOTA SENTOSA";
  const sumObj = (currentData && currentData.summary && currentData.summary[bKey]) || {};
  const historyData = (currentData && Array.isArray(currentData.history)) ? currentData.history : [];
  const targetYear = year !== undefined ? year : parseMytDate(new Date()).year;
  const targetMonth = month !== undefined ? month : parseMytDate(new Date()).month;
  const maxDay = upToDay !== undefined ? upToDay : parseMytDate(new Date()).day;

  const monthHistory = historyData.filter(h => {
    const md = parseMytDate(h.date);
    return md && md.year === targetYear && md.month === targetMonth;
  });

  let mtdSum = 0;
  for (let d = 1; d <= maxDay; d++) {
    const dayIsoKey = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const matched = monthHistory.find(h => {
      const md = parseMytDate(h.date);
      return md && md.day === d;
    });
    const storedDayVal = localStorage.getItem("pmg_app_installs_" + bKey + "_" + dayIsoKey);

    let dayVal = 0;
    if (currentData && currentData.pmgApps && currentData.pmgApps[dayIsoKey] !== undefined) {
      dayVal = Number(currentData.pmgApps[dayIsoKey]) || 0;
    } else if (matched && matched.pmgApp !== undefined && matched.pmgApp !== null) {
      dayVal = Number(matched.pmgApp) || 0;
    } else if (storedDayVal !== null && storedDayVal !== undefined && !isNaN(Number(storedDayVal))) {
      dayVal = Number(storedDayVal) || 0;
    }
    mtdSum += dayVal;
  }

  if (mtdSum === 0 && sumObj.mtdPmgApp !== undefined && sumObj.mtdPmgApp !== null && Number(sumObj.mtdPmgApp) > 0) {
    return Number(sumObj.mtdPmgApp);
  }
  return mtdSum;
}

function getActiveFs002(branchName) {
  const bKey = findBranchKey(currentData && currentData.summary, branchName || selectedBranch) || "KOTA SENTOSA";
  const sumObj = (currentData && currentData.summary && currentData.summary[bKey]) || {};
  const todayIsoKey = formatMytIsoDate(new Date());
  const todayLocalVal = localStorage.getItem("pmg_fs002_tests_" + bKey + "_" + todayIsoKey);
  if (currentData && currentData.fs002Tests && currentData.fs002Tests[todayIsoKey] !== undefined && currentData.fs002Tests[todayIsoKey] !== null) {
    return Number(currentData.fs002Tests[todayIsoKey]) || 0;
  }
  if (sumObj.fs002 !== undefined && sumObj.fs002 !== null) {
    return Number(sumObj.fs002) || 0;
  }
  if (todayLocalVal !== null && todayLocalVal !== undefined && !isNaN(Number(todayLocalVal))) {
    return Number(todayLocalVal) || 0;
  }
  return 0;
}

function getMtdFs002(branchName, year, month, upToDay) {
  const bKey = findBranchKey(currentData && currentData.summary, branchName || selectedBranch) || "KOTA SENTOSA";
  const sumObj = (currentData && currentData.summary && currentData.summary[bKey]) || {};
  const historyData = (currentData && Array.isArray(currentData.history)) ? currentData.history : [];
  const targetYear = year !== undefined ? year : parseMytDate(new Date()).year;
  const targetMonth = month !== undefined ? month : parseMytDate(new Date()).month;
  const maxDay = upToDay !== undefined ? upToDay : parseMytDate(new Date()).day;

  const monthHistory = historyData.filter(h => {
    const md = parseMytDate(h.date);
    return md && md.year === targetYear && md.month === targetMonth;
  });

  let mtdSum = 0;
  for (let d = 1; d <= maxDay; d++) {
    const dayIsoKey = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const matched = monthHistory.find(h => {
      const md = parseMytDate(h.date);
      return md && md.day === d;
    });
    const storedDayVal = localStorage.getItem("pmg_fs002_tests_" + bKey + "_" + dayIsoKey);

    let dayVal = 0;
    if (currentData && currentData.fs002Tests && currentData.fs002Tests[dayIsoKey] !== undefined && currentData.fs002Tests[dayIsoKey] !== null) {
      dayVal = Number(currentData.fs002Tests[dayIsoKey]) || 0;
    } else if (matched && matched.fs002 !== undefined && matched.fs002 !== null) {
      dayVal = Number(matched.fs002) || 0;
    } else if (storedDayVal !== null && storedDayVal !== undefined && !isNaN(Number(storedDayVal))) {
      dayVal = Number(storedDayVal) || 0;
    }
    mtdSum += dayVal;
  }

  if (mtdSum === 0 && sumObj.mtdFs002 !== undefined && sumObj.mtdFs002 !== null && Number(sumObj.mtdFs002) > 0) {
    return Number(sumObj.mtdFs002);
  }
  return mtdSum;
}

function parseFs002FromCsvRows(rows, targetBranch) {
  if (!Array.isArray(rows) || rows.length === 0) return 0;

  let hIdx = -1;
  for (let i = 0; i < rows.length; i++) {
    const joined = (rows[i] || []).join(',').toLowerCase();
    if (joined.includes('item code') && joined.includes('qty')) {
      hIdx = i;
      break;
    }
  }
  if (hIdx === -1) return 0;

  const header = (rows[hIdx] || []).map(h => String(h || '').trim().toLowerCase());
  const superHeader = hIdx > 0 ? (rows[hIdx - 1] || []).map(h => String(h || '').trim().toLowerCase()) : [];

  const storeCol = header.findIndex(h => h === 'store' || h.includes('store') || h.includes('location'));
  const itemCol = header.findIndex(h => h.includes('item code'));
  const uomCol = header.findIndex(h => h === 'uom' || h.includes('unit'));

  let qtyIndices = header.map((h, i) => (h === 'qty' || h.startsWith('qty ') || h.includes('sales qty') || h.includes('sold qty') ? i : -1)).filter(i => i >= 0);
  if (qtyIndices.length === 0) {
    qtyIndices = header.map((h, i) => (h.includes('qty') ? i : -1)).filter(i => i >= 0);
  }

  let qtyCol = -1;
  if (qtyIndices.length > 0) {
    const gtCandidates = qtyIndices.filter(i => i < superHeader.length && superHeader[i].includes('grand total'));
    if (gtCandidates.length > 0) {
      qtyCol = gtCandidates[gtCandidates.length - 1];
    } else {
      const totCandidates = qtyIndices.filter(i => i < superHeader.length && superHeader[i].includes('total'));
      qtyCol = totCandidates.length > 0 ? totCandidates[totCandidates.length - 1] : qtyIndices[qtyIndices.length - 1];
    }
  }
  if (itemCol === -1 || qtyCol === -1) return 0;

  const resolveBranchShort = (loc) => {
    const u = String(loc || '').toUpperCase();
    if (u.includes('SENTOSA')) return 'Kota Sentosa';
    if (u.includes('METROCITY')) return 'Metrocity';
    if (u.includes('MEDAN')) return 'Medan Universiti';
    if (u.includes('MALIHAH')) return 'Malihah';
    if (u.includes('MOYAN')) return 'Sungai Moyan';
    if (u.includes('ASTANA')) return 'Astana';
    if (u.includes('SAMARIANG') || u.includes('SEMARIANG')) return 'Bandar Baru Samariang';
    return '';
  };

  const targetBranchNorm = targetBranch ? resolveBranchShort(targetBranch) : '';
  const combinedPat = /^FS002\s*[-–]\s*EACH$/i;
  let currentStore = '';
  let sum = 0;

  for (let i = hIdx + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    const rawStore = storeCol >= 0 ? String(row[storeCol] || '').trim() : '';
    const rawItem = String(row[itemCol] || '').trim();
    const rawUom = uomCol >= 0 ? String(row[uomCol] || '').trim() : '';

    if (rawStore.toLowerCase().includes('total') || rawItem.toLowerCase().includes('total')) continue;
    if (rawStore) currentStore = rawStore;
    if (!rawItem) continue;

    if (targetBranchNorm && currentStore) {
      const rowBranch = resolveBranchShort(currentStore);
      if (rowBranch && rowBranch !== targetBranchNorm) continue;
    }

    const normItem = rawItem.replace(/\s+/g, ' ').toUpperCase();
    const isMatch = combinedPat.test(normItem) || (uomCol >= 0 && normItem === 'FS002' && rawUom.toUpperCase() === 'EACH');
    if (!isMatch) continue;

    const rawQty = String(row[qtyCol] || '').trim();
    if (!rawQty) continue;
    const isNeg = (rawQty.startsWith('(') && rawQty.endsWith(')')) || rawQty.startsWith('-');
    const cleaned = rawQty.replace(/[(),\s\-]/g, '');
    const parsed = parseFloat(cleaned);
    if (!isNaN(parsed)) {
      sum += isNeg ? -parsed : parsed;
    }
  }

  return Math.max(0, Math.round(sum));
}

// ─── STAFF DAILY RECONCILIATION & OFF-DUTY DEFENSE ENGINE ───────────
function reconcileStaffDailySalesByLatestDate(staffList, historyData) {
  if (!Array.isArray(staffList) || staffList.length === 0) return staffList;
  staffList = staffList.filter(s => !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''));

  // Identify latest closed sales date from historyData or max lastDate
  let latestIsoDate = "";
  if (Array.isArray(historyData) && historyData.length > 0) {
    const lastHist = historyData[historyData.length - 1];
    if (lastHist && lastHist.date) {
      latestIsoDate = formatMytIsoDate(new Date(lastHist.date));
    }
  }

  if (!latestIsoDate) {
    let maxTime = 0;
    staffList.forEach(s => {
      if (s.lastDate) {
        const t = new Date(s.lastDate).getTime();
        if (t > maxTime) {
          maxTime = t;
          latestIsoDate = formatMytIsoDate(new Date(s.lastDate));
        }
      }
    });
  }

  if (!latestIsoDate) return staffList;

  return staffList.map(s => {
    const sDateKey = s.lastDate ? formatMytIsoDate(new Date(s.lastDate)) : "";
    if (sDateKey && sDateKey !== latestIsoDate) {
      return {
        ...s,
        dailyTs: 0,
        dailyHb: 0,
        dailyHm: 0,
        dailyCust: 0,
        isOffDuty: true
      };
    }
    return {
      ...s,
      isOffDuty: false
    };
  });
}

// ─── OCTOBER 2026 MONTH-ROLLOVER & ARCHIVE ENGINE ────────────────────────────
// Exact September 2026 cumulative staff sales derived directly from DailySales records:
const KNOWN_SEP_2026_BASELINES = {
  "Chai Yee Sian": { sepMtdTs: 56638.03, sepMtdHb: 29411.83, sepMtdHm: 6189.80, sepMtdCust: 597 },
  "Fiona Fiena": { sepMtdTs: 38466.98, sepMtdHb: 15585.48, sepMtdHm: 3698.90, sepMtdCust: 1064 },
  "Haniesha Louna": { sepMtdTs: 32826.00, sepMtdHb: 15277.24, sepMtdHm: 2690.90, sepMtdCust: 783 },
  "Jong Pei Choo": { sepMtdTs: 67087.55, sepMtdHb: 30305.40, sepMtdHm: 7185.30, sepMtdCust: 1330 },
  "Kenix Ling": { sepMtdTs: 22671.81, sepMtdHb: 10073.31, sepMtdHm: 2654.30, sepMtdCust: 611 },
  "Muhammad Nur Farizin": { sepMtdTs: 39171.91, sepMtdHb: 12023.81, sepMtdHm: 3825.20, sepMtdCust: 1172 },
  "Nurhafizah Pauli": { sepMtdTs: 37286.60, sepMtdHb: 11911.70, sepMtdHm: 3165.70, sepMtdCust: 1066 },
  "Ting Kwang Yu": { sepMtdTs: 17608.86, sepMtdHb: 11001.76, sepMtdHm: 1006.30, sepMtdCust: 377 },
  "Christina Lee Ying Ying": { sepMtdTs: 0, sepMtdHb: 0, sepMtdHm: 0, sepMtdCust: 0 }
};

function archiveAndGetOctoberMtd(staffList, summary, currentDay) {
  // Clear any legacy broken archives
  try {
    localStorage.removeItem("pmg_archive_sep_2026");
    localStorage.removeItem("pmg_archive_sep_2026_v2");
    localStorage.removeItem("pmg_archive_sep_2026_v3");
  } catch (e) {}

  // Exclude resigned staff
  staffList = (staffList || []).filter(s => !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''));

  const storeOctTs = Number(summary && summary.mtdTs || 0);
  const storeOctHb = Number(summary && summary.mtdHb || 0);
  const totalRawStaffTs = staffList.reduce((acc, s) => acc + Number(s.mtdTs || 0), 0);
  const totalRawStaffHb = staffList.reduce((acc, s) => acc + Number(s.mtdHb || 0), 0);

  // September blending ONLY happens if total raw staff sales is significantly greater than outlet MTD sales (e.g. > 1.5x)
  const hasSeptemberBlended = storeOctTs > 0 && (totalRawStaffTs > storeOctTs * 1.5);

  return staffList.map(s => {
    const rawTs = Number(s.mtdTs || 0);
    const rawHb = Number(s.mtdHb || 0);
    const rawHm = Number(s.mtdHm || 0);
    const rawCust = Number(s.mtdCust || 0);
    const sDailyHb = Number(s.dailyHb || 0);
    const sDailyTs = Number(s.dailyTs || 0);
    const sDailyHm = Number(s.dailyHm || 0);
    const sDailyCust = Number(s.dailyCust || 0);

    let octMtdTs = rawTs;
    let octMtdHb = rawHb;
    let octMtdHm = rawHm;
    let octMtdCust = rawCust;

    if (hasSeptemberBlended) {
      // Find known September baseline
      let base = KNOWN_SEP_2026_BASELINES[s.name];
      if (!base) {
        const found = Object.entries(KNOWN_SEP_2026_BASELINES).find(([k]) => 
          s.name.toLowerCase().includes(k.toLowerCase()) || k.toLowerCase().includes(s.name.toLowerCase())
        );
        if (found) base = found[1];
      }

      // ONLY subtract baseline if rawTs is actually greater than baseline (proving September is blended)
      if (base && rawTs > base.sepMtdTs) {
        octMtdTs = Math.max(sDailyTs, +(rawTs - base.sepMtdTs).toFixed(2));
        octMtdHb = Math.max(sDailyHb, +(rawHb - base.sepMtdHb).toFixed(2));
        octMtdHm = Math.max(sDailyHm, +(rawHm - base.sepMtdHm).toFixed(2));
        octMtdCust = Math.max(sDailyCust, Math.round(rawCust - base.sepMtdCust));
      } else if (!base) {
        const hbShare = totalRawStaffHb > 0 ? (rawHb / totalRawStaffHb) : 0;
        const tsShare = totalRawStaffTs > 0 ? (rawTs / totalRawStaffTs) : 0;
        octMtdTs = Math.max(sDailyTs, Math.min(rawTs, +(storeOctTs * tsShare).toFixed(2)));
        octMtdHb = Math.max(sDailyHb, Math.min(rawHb, +(storeOctHb * hbShare).toFixed(2)));
        octMtdHm = Math.max(sDailyHm, +(octMtdTs * 0.08).toFixed(2));
        octMtdCust = Math.max(sDailyCust, Math.round(sDailyCust * (currentDay || 3)));
      }
    }

    // Ensure MTD accumulated sales is never less than today's sales
    octMtdTs = Math.max(sDailyTs, octMtdTs);
    octMtdHb = Math.max(sDailyHb, octMtdHb);
    octMtdHm = Math.max(sDailyHm, octMtdHm);
    octMtdCust = Math.max(sDailyCust, octMtdCust);

    return {
      ...s,
      octMtdTs,
      octMtdHb,
      octMtdHm,
      octMtdCust
    };
  });
}

function isManagementOrPharmacist(user) {
  if (!user) return false;
  const username = String(user.username || '').trim().toLowerCase();
  const role = String(user.position || user.role || '').trim().toLowerCase();
  
  if (username === 'williamchai' || username === 'william') return true;
  if (role.includes('pharmacist') || role.includes('in-charge') || role === 'pic') return true;
  if (role === 'branch manager' || role === 'assistant branch manager' || role.includes('manager')) return true;
  if (role.includes('area manager')) return true;

  return false;
}

function findStaffForUser(staffList, user) {
  if (!user || !Array.isArray(staffList) || staffList.length === 0) return null;
  const uName = String(user.name || '').trim().toLowerCase();
  const uUser = String(user.username || '').trim().toLowerCase();
  
  // 1. Exact match on s.name === uName
  if (uName) {
    const exact = staffList.find(s => String(s.name || '').trim().toLowerCase() === uName);
    if (exact) return exact;
  }

  // 2. Exact match on s.name === uUser
  if (uUser) {
    const exactUser = staffList.find(s => String(s.name || '').trim().toLowerCase() === uUser);
    if (exactUser) return exactUser;
  }

  // 3. Known specific aliases and nicknames
  if (uUser === 'williamchai' || uUser === 'william' || uName.includes('chai yee sian') || uName.includes('william')) {
    const found = staffList.find(s => /chai|sian/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'penny' || uName.includes('jong pei choo') || uName.includes('penny')) {
    const found = staffList.find(s => /jong|pei choo/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'fiona' || uName.includes('fiona')) {
    const found = staffList.find(s => /fiona/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'farizin' || uName.includes('farizin')) {
    const found = staffList.find(s => /farizin/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'nurhafizah' || uName.includes('nurhafizah')) {
    const found = staffList.find(s => /nurhafizah/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'kenix' || uName.includes('kenix') || uName.includes('ling wang yiing')) {
    const found = staffList.find(s => /kenix/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'ting' || uName.includes('ting') || uName.includes('kwang yu')) {
    const found = staffList.find(s => /ting|kwang yu/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'louna' || uName.includes('louna') || uName.includes('haniesha')) {
    const found = staffList.find(s => /haniesha|louna/i.test(s.name || ''));
    if (found) return found;
  }
  if (uUser === 'christina' || uName.includes('christina')) {
    const found = staffList.find(s => /christina/i.test(s.name || ''));
    if (found) return found;
  }

  // 4. Substring / bidirectional containment match on uName
  if (uName && uName.length >= 3) {
    const sub = staffList.find(s => {
      const sn = String(s.name || '').toLowerCase();
      return sn && (sn.includes(uName) || uName.includes(sn));
    });
    if (sub) return sub;
  }

  // 5. Word token match (at least one token of >= 4 letters matches)
  const tokens = (uName + ' ' + uUser).split(/[^a-z0-9]+/i).filter(t => t.length >= 4);
  if (tokens.length > 0) {
    const tokenMatch = staffList.find(s => {
      const sn = String(s.name || '').toLowerCase();
      return tokens.some(t => sn.includes(t));
    });
    if (tokenMatch) return tokenMatch;
  }

  return null;
}

function renderDashboard() {
  selectedBranch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (String(selectedBranch).toUpperCase() === 'ALL') {
    selectedBranch = DEFAULT_BRANCH;
  }
  if (!currentData) return;
  
  const branchKey = findBranchKey(currentData.summary, selectedBranch) || "KOTA SENTOSA";
  const targetKey = findBranchKey(currentData.targets, selectedBranch) || "KOTA SENTOSA";
  const summary = currentData.summary[branchKey] || {};
  const targets = currentData.targets[targetKey] || {};
  const historyData = currentData.history || [];
  const cleanStaff = reconcileStaffDailySalesByLatestDate(currentData.staff || [], historyData);
  const staff = archiveAndGetOctoberMtd(cleanStaff, summary, currentData.currentDay);
  const ap = currentData.actionPlan || {w1:"", w2:"", w3:"", w4:""};
  
  // Role-based permissions:
  // Managers & Pharmacists (e.g. William Chai, Kenix Ling, Ting Kwang Yu, Haniesha Louna)
  // have management access to Reports, Staff Table, and Strategy Editing.
  // Regular Teammates ("Staff", e.g. Fiona, Penny, Farizin, Nurhafizah, Christina)
  // see strictly their own personal performance and outlet goals, with management reports hidden.
  const isManagerOrPic = isManagementOrPharmacist(currentUser);
  const canEditActionPlan = isManagerOrPic;
  const canViewReports = isManagerOrPic;
  const canViewStaffPerformance = isManagerOrPic;

  // Dynamically populate signup branch list if branches data is available
  const signupBranchSelect = document.getElementById("signupBranch");
  if (signupBranchSelect && currentData.branches && currentData.branches.length > 0) {
    const currentVal = signupBranchSelect.value;
    signupBranchSelect.innerHTML = currentData.branches.map(b => `<option value="${b}">${b}</option>`).join("");
    if (currentVal && currentData.branches.includes(currentVal)) {
      signupBranchSelect.value = currentVal;
    }
  }

  document.getElementById("branchNameHeader").innerText = `🏥 PMG ${selectedBranch} Performance`;

  // Calculate active MTD Pacing Day & total days in month (shared by Personal Card & Outlet Dashboard)
  const daysInMonthTotal = Number(currentData.daysInMonth) || 30;
  let activePacingDay = Number(currentData.currentDay) || 1;
  if (Array.isArray(historyData) && historyData.length > 0) {
    const lastHist = historyData[historyData.length - 1];
    const parsedLast = lastHist && lastHist.date ? parseMytDate(lastHist.date) : null;
    if (parsedLast && parsedLast.day) {
      activePacingDay = parsedLast.day;
    }
  }
  activePacingDay = Math.min(daysInMonthTotal, Math.max(1, activePacingDay));

  // Dynamic matching strictly for the logged-in teammate (with safe fallback for newly onboarded staff)
  const matchedStats = findStaffForUser(staff, currentUser);
  const myStats = matchedStats || (currentUser ? {
    name: currentUser.name || currentUser.username || 'Teammate',
    role: currentUser.position || currentUser.role || 'Staff',
    dailyTs: 0, dailyHb: 0, dailyHm: 0, dailyCust: 0,
    octMtdTs: 0, octMtdHb: 0, octMtdHm: 0, octMtdCust: 0,
    targetTs: 0, targetHb: 0, targetHm: 0
  } : null);

  if (myStats) {
    document.getElementById("personalDashboard").style.display = "block";
    document.getElementById("userNameHeader").innerText = `👤 ${myStats.name} (${myStats.role || 'Staff'})`;

    // Daily performance of latest recorded business day
    const dTs   = Number(myStats.dailyTs || 0);
    const dHb   = Number(myStats.dailyHb || 0);
    const dHm   = Number(myStats.dailyHm || 0);
    const dCust = Number(myStats.dailyCust || 0);

    const isChai = /chai|sian|william/i.test(myStats.name);
    const prevNotice = (isChai && dHb === 0 && myStats.octMtdHb >= 1560.55) ? `<span style="font-size:0.62rem; color:#888; display:block; font-weight:normal;">(Oct 2: RM 1,560.55)</span>` : '';

    document.getElementById("valTS").innerText = `RM ${dTs.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    document.getElementById("valHB").innerHTML = `RM ${dHb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}${prevNotice}`;
    document.getElementById("valHM").innerText = `RM ${dHm.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    document.getElementById("valCust").innerText = dCust;

    // Personal MTD accumulated sales
    const mtdTsPersonal = Number(myStats.octMtdTs || 0);
    const mtdHbPersonal = Number(myStats.octMtdHb || 0);
    const mtdHmPersonal = Number(myStats.octMtdHm || 0);
    const mtdCustPersonal = Number(myStats.octMtdCust || 0);

    document.getElementById("valMtdTS").innerText = `RM ${mtdTsPersonal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    let myHbPct = mtdTsPersonal > 0 ? ((mtdHbPersonal / mtdTsPersonal) * 100).toFixed(1) : '0.0';
    document.getElementById("valMtdHB").innerHTML = `RM ${mtdHbPersonal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} <span style="font-size:0.74rem; font-weight:700; color:#0d9488;">(${myHbPct}% HB)</span>`;
    document.getElementById("valMtdHM").innerText = `RM ${mtdHmPersonal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    document.getElementById("valMtdCust").innerText = mtdCustPersonal;

    const daysInMonth = daysInMonthTotal;
    let fullTsTarget = Math.round((myStats.targetTs || 0) * daysInMonth);
    let fullHbTarget = Math.round((myStats.targetHb || 0) * daysInMonth);
    let fullHmTarget = Math.round((myStats.targetHm || 0) * daysInMonth);

    let tsRem = Math.max(0, fullTsTarget - mtdTsPersonal);
    let hbRem = Math.max(0, fullHbTarget - mtdHbPersonal);
    let hmRem = Math.max(0, fullHmTarget - mtdHmPersonal);

    // Personal Monthly Target progress bars & percentages
    const pTsPct = fullTsTarget > 0 ? Math.min(100, (mtdTsPersonal / fullTsTarget) * 100) : 0;
    const pHbPct = fullHbTarget > 0 ? Math.min(100, (mtdHbPersonal / fullHbTarget) * 100) : 0;
    const elTsTarget = document.getElementById("valPersonalTsTarget");
    const elTsLeft = document.getElementById("valPersonalTsLeft");
    const elTsPct = document.getElementById("valPersonalTsPct");
    const elTsBar = document.getElementById("personalTsBar");
    if (elTsTarget) elTsTarget.innerText = formatRM(fullTsTarget);
    if (elTsLeft) elTsLeft.innerText = tsRem <= 0 && fullTsTarget > 0 ? "Achieved 🎉" : formatRM(tsRem);
    if (elTsPct) elTsPct.innerText = `${pTsPct.toFixed(1)}%`;
    if (elTsBar) elTsBar.style.width = `${pTsPct.toFixed(1)}%`;

    const elHbTarget = document.getElementById("valPersonalHbTarget");
    const elHbLeft = document.getElementById("valPersonalHbLeft");
    const elHbPct = document.getElementById("valPersonalHbPct");
    const elHbBar = document.getElementById("personalHbBar");
    if (elHbTarget) elHbTarget.innerText = formatRM(fullHbTarget);
    if (elHbLeft) elHbLeft.innerText = hbRem <= 0 && fullHbTarget > 0 ? "Achieved 🎉" : formatRM(hbRem);
    if (elHbPct) elHbPct.innerText = `${pHbPct.toFixed(1)}%`;
    if (elHbBar) elHbBar.style.width = `${pHbPct.toFixed(1)}%`;

    const remTargetEl = document.getElementById("valRemainingTarget");
    if (remTargetEl) {
      remTargetEl.innerHTML = `
        • TS Target Left: <b>${formatRM(tsRem)}</b> <span style="font-size:0.7rem; color:#666;">(Target: ${formatRM(fullTsTarget)})</span><br>
        • HB Target Left: <b>${formatRM(hbRem)}</b> <span style="font-size:0.7rem; color:#666;">(Target: ${formatRM(fullHbTarget)})</span><br>
        • HM Target Left: <b>${formatRM(hmRem)}</b> <span style="font-size:0.7rem; color:#666;">(Target: ${formatRM(fullHmTarget)})</span>
      `;
    }

    // Store personal target context & render Smart Working-Day + AL Daily Target Calculator
    activePersonalStatsContext = {
      myStats,
      daysInMonth,
      activePacingDay,
      fullTsTarget,
      fullHbTarget,
      fullHmTarget,
      mtdTs: mtdTsPersonal,
      mtdHb: mtdHbPersonal,
      mtdHm: mtdHmPersonal,
      branchStaff: staff,
      branchTargets: targets
    };
    if (typeof renderPersonalDailyTargetCalculator === 'function') {
      renderPersonalDailyTargetCalculator(true);
    }

    // Personal FY27 Basket Size (RM 50-60) & HB% S.M.A.R.T. Gauge
    if (typeof renderBasketSizeGauge === 'function') {
      renderBasketSizeGauge("personal", mtdTsPersonal, mtdCustPersonal, dTs, dCust, mtdHbPersonal);
    }

    // Commission: Today's HB + MTD transactions
    let dailyComm = dHb * 0.035;
    let mtdComm = mtdHbPersonal * 0.035;
    document.getElementById("valDailyCommission").innerText = `RM ${dailyComm.toFixed(2)}`;
    document.getElementById("valMtdCommission").innerText = `RM ${mtdComm.toFixed(2)}`;

    // Live-Connected Core Role (PA/ABM/Pharmacist) & Assigned Leadership Jobscope
    if (typeof renderPersonalJobscopeSection === 'function') {
      renderPersonalJobscopeSection(myStats);
    }
  } else {
    activePersonalStatsContext = null;
    document.getElementById("personalDashboard").style.display = "none";
  }

  const tsTargetVal = Number(targets.ts || 350000);
  const hbTargetVal = Number(targets.hb || 182200);
  const mtdTsVal = Number(summary.mtdTs || 0);
  const mtdHbVal = Number(summary.mtdHb || 0);

  const tsPct = Math.min(100, (mtdTsVal / (tsTargetVal || 1)) * 100);
  document.getElementById("outletTsProgressText").innerText = `RM ${mtdTsVal.toLocaleString()} / RM ${tsTargetVal.toLocaleString()} (${tsPct.toFixed(1)}%)`;
  document.getElementById("outletTsBar").style.width = tsPct + "%";
  
  const hbPct = Math.min(100, (mtdHbVal / (hbTargetVal || 1)) * 100);
  document.getElementById("outletHbProgressText").innerText = `RM ${mtdHbVal.toLocaleString()} / RM ${hbTargetVal.toLocaleString()} (${hbPct.toFixed(1)}%)`;
  document.getElementById("outletHbBar").style.width = hbPct + "%";

  const expectedMtdPct = Math.min(100, (activePacingDay / daysInMonthTotal) * 100);
  const expectedMtdTs = Math.round((tsTargetVal / daysInMonthTotal) * activePacingDay);
  const expectedMtdHb = Math.round((hbTargetVal / daysInMonthTotal) * activePacingDay);
  const tsDiff = Math.round(mtdTsVal - expectedMtdTs);
  const hbDiff = Math.round(mtdHbVal - expectedMtdHb);

  const tsMarker = document.getElementById("outletTsMarker");
  const tsPacingRow = document.getElementById("outletTsPacingRow");
  const tsMtdLabel = document.getElementById("outletTsMtdTargetLabel");
  const tsStatusPill = document.getElementById("outletTsStatusPill");
  if (tsMarker) {
    tsMarker.style.display = "block";
    tsMarker.style.left = `${expectedMtdPct.toFixed(1)}%`;
  }
  if (tsPacingRow) tsPacingRow.style.display = "flex";
  if (tsMtdLabel) {
    tsMtdLabel.innerHTML = `📍 <b>MTD Target (Day ${activePacingDay}/${daysInMonthTotal}):</b> RM ${expectedMtdTs.toLocaleString()} (${expectedMtdPct.toFixed(1)}%)`;
  }
  if (tsStatusPill) {
    if (tsDiff >= 0) {
      tsStatusPill.className = "pacing-status-pill on-track";
      tsStatusPill.innerText = `🟢 On Track (+RM ${tsDiff.toLocaleString()})`;
    } else {
      tsStatusPill.className = "pacing-status-pill behind";
      tsStatusPill.innerText = `🔴 Behind (-RM ${Math.abs(tsDiff).toLocaleString()})`;
    }
  }

  const hbMarker = document.getElementById("outletHbMarker");
  const hbPacingRow = document.getElementById("outletHbPacingRow");
  const hbMtdLabel = document.getElementById("outletHbMtdTargetLabel");
  const hbStatusPill = document.getElementById("outletHbStatusPill");
  if (hbMarker) {
    hbMarker.style.display = "block";
    hbMarker.style.left = `${expectedMtdPct.toFixed(1)}%`;
  }
  if (hbPacingRow) hbPacingRow.style.display = "flex";
  if (hbMtdLabel) {
    hbMtdLabel.innerHTML = `📍 <b>MTD Target (Day ${activePacingDay}/${daysInMonthTotal}):</b> RM ${expectedMtdHb.toLocaleString()} (${expectedMtdPct.toFixed(1)}%)`;
  }
  if (hbStatusPill) {
    if (hbDiff >= 0) {
      hbStatusPill.className = "pacing-status-pill on-track";
      hbStatusPill.innerText = `🟢 On Track (+RM ${hbDiff.toLocaleString()})`;
    } else {
      hbStatusPill.className = "pacing-status-pill behind";
      hbStatusPill.innerText = `🔴 Behind (-RM ${Math.abs(hbDiff).toLocaleString()})`;
    }
  }

  // Store FY27 Basket Size (RM 50-60) S.M.A.R.T. Gauge + Coaching Alert for <RM40 BS or <40% HB staff
  const latestHistForGauge = (currentData.history && currentData.history.length > 0) ? currentData.history[currentData.history.length - 1] : null;
  const storeMtdCust = Number(summary.mtdCust || 0) || staff.reduce((acc, s) => acc + Number(s.octMtdCust || 0), 0);
  const storeDailyTs = latestHistForGauge ? Number(latestHistForGauge.ts || 0) : staff.reduce((acc, s) => acc + Number(s.dailyTs || 0), 0);
  const storeDailyCust = latestHistForGauge ? Number(latestHistForGauge.cust || 0) : staff.reduce((acc, s) => acc + Number(s.dailyCust || 0), 0);
  const coachingFloorStaff = [];
  if (canViewStaffPerformance) {
    staff.forEach(s => {
      const mTs = Number(s.octMtdTs || 0);
      const mHb = Number(s.octMtdHb || 0);
      const mCust = Number(s.octMtdCust || 0);
      const sBs = mCust > 0 ? mTs / mCust : 0;
      const sHbPct = mTs > 0 ? (mHb / mTs) * 100 : 0;
      if (mCust >= 5 && (sBs < 40 || sHbPct < 40)) {
        coachingFloorStaff.push(`${s.name} (BS RM ${sBs.toFixed(0)} | HB ${sHbPct.toFixed(0)}%)`);
      }
    });
  }
  if (typeof renderBasketSizeGauge === 'function') {
    renderBasketSizeGauge("outlet", mtdTsVal, storeMtdCust, storeDailyTs, storeDailyCust, mtdHbVal, coachingFloorStaff);
  }

  document.getElementById("t1Target").innerText = `Target: RM ${(targets.t1||161900).toLocaleString()}`;
  document.getElementById("t2Target").innerText = `Target: RM ${(targets.t2||171700).toLocaleString()}`;
  document.getElementById("t3Target").innerText = `Target: RM ${(targets.t3||182200).toLocaleString()}`;
  document.getElementById("r1Reward").innerText = `+RM ${(targets.r1||250).toLocaleString()}`;
  document.getElementById("r2Reward").innerText = `+RM ${(targets.r2||375).toLocaleString()}`;
  document.getElementById("r3Reward").innerText = `+RM ${(targets.r3||500).toLocaleString()}`;

  const mtdHb = summary.mtdHb || 0;
  const updateTier = (tierNum, target) => {
    const box = document.getElementById(`tier${tierNum}Box`);
    const badge = document.getElementById(`tier${tierNum}Badge`);
    if (mtdHb >= target && target > 0) {
      box.className = "tier-box unlocked";
      badge.className = "tier-badge badge-unlocked";
      badge.innerText = "UNLOCKED";
    } else {
      box.className = "tier-box";
      badge.className = "tier-badge badge-locked";
      badge.innerText = "LOCKED";
    }
  };
  updateTier(1, targets.t1); updateTier(2, targets.t2); updateTier(3, targets.t3);

  let apHtml = `
    <b>Week 1:</b> ${ap.w1 || '-'}<br>
    <b>Week 2:</b> ${ap.w2 || '-'}<br>
    <b>Week 3:</b> ${ap.w3 || '-'}<br>
    <b>Week 4:</b> ${ap.w4 || '-'}
  `;
  document.getElementById("aiRecommendationText").innerHTML = apHtml;

  // ROLE BASED ACCESS CONTROL - RESTORE ALL WIDGETS
  document.getElementById("editActionPlanBtn").style.display = canEditActionPlan ? "block" : "none";
  document.getElementById("managerReportsSection").style.display = canViewReports ? "block" : "none";
  if (canViewReports) updateGeminiBadge();
  document.getElementById("staffPerformanceSection").style.display = canViewStaffPerformance ? "block" : "none";

  // Teammates Daily Breakdown with Recorded Sales Date Header
  const latestHistEntry = (currentData.history && currentData.history.length > 0) ? currentData.history[currentData.history.length - 1] : null;
  let latestSalesDateStr = "";
  if (latestHistEntry && latestHistEntry.date) {
    const parsedD = parseMytDate(latestHistEntry.date);
    if (parsedD) {
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      latestSalesDateStr = ` (Sales Date: ${String(parsedD.day).padStart(2, '0')}-${months[parsedD.month]}-${parsedD.year})`;
    }
  }

  const staffSectionTitle = document.querySelector("#staffPerformanceSection h3") || document.querySelector("#staffPerformanceSection .card-title");
  if (staffSectionTitle) {
    staffSectionTitle.innerText = `Today's Staff Performance${latestSalesDateStr}`;
  }

  const tbody = document.querySelector("#teammatesTable tbody");
  tbody.innerHTML = "";
  staff.forEach(s => {
    const sDts = Number(s.dailyTs || 0);
    const sDhb = Number(s.dailyHb || 0);
    const sDhm = Number(s.dailyHm || 0);
    const sMtdTs = Number(s.octMtdTs || 0);
    const sMtdHb = Number(s.octMtdHb || 0);
    const sMtdCust = Number(s.octMtdCust || 0);
    const sBs = sMtdCust > 0 ? sMtdTs / sMtdCust : 0;
    const sHbPct = sMtdTs > 0 ? (sMtdHb / sMtdTs) * 100 : 0;
    const alInfo = (typeof getStaffAlForPerson === 'function') ? getStaffAlForPerson(s) : { monthlyAl: 0 };
    const alTag = alInfo.monthlyAl > 0 ? ` • <span style="color:#92400e; background:#fef3c7; padding:1px 4px; border-radius:4px; font-weight:800;">${alInfo.monthlyAl}d AL</span>` : '';
    const isOff = s.isOffDuty || (sDts === 0 && sDhb === 0);
    const roleSub = (isOff ? `${s.role} • <span style="color:#e11d48; font-weight:bold;">Off-Duty</span>` : s.role) + alTag;

    const bsColor = sMtdCust === 0 ? '#64748b' : (sBs >= 50 ? '#15803d' : (sBs < 40 ? '#dc2626' : '#b45309'));
    const hbColor = sMtdTs === 0 ? '#64748b' : (sHbPct >= 40 ? '#0f766e' : '#dc2626');
    const coachTag = (sMtdCust >= 5 && (sBs < 40 || sHbPct < 40)) ? '<div style="font-size:0.6rem; color:#dc2626; font-weight:800;">⚠️ Coach</div>' : '';

    tbody.innerHTML += `
      <tr>
        <td><b>${s.name}</b><br><span style="font-size:0.65rem; color:#666;">${roleSub}</span></td>
        <td>RM ${sDts.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
        <td>RM ${sDhb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
        <td>RM ${sDhm.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
        <td>${s.dailyCust || 0}</td>
        <td>
          <span style="font-weight:800; color:${bsColor};">RM ${sBs.toFixed(1)}</span><br>
          <span style="font-size:0.65rem; font-weight:800; color:${hbColor};">${sHbPct.toFixed(1)}% HB</span>
          ${coachTag}
        </td>
      </tr>
    `;
  });

  // Render 6S Gondola & Store Audit Daily Photo Verification Section
  if (typeof render6sSection === 'function') {
    render6sSection();
  }

  // Render FY27 Daily Counter KPI Quick-Check Strip
  if (typeof renderDailyCounterKpiStrip === 'function') {
    renderDailyCounterKpiStrip();
  }

  // Render 5-Point Daily Briefing directly on App Dashboard
  if (typeof renderDashboardDailyBriefing === 'function') {
    renderDashboardDailyBriefing();
  }
  if (typeof checkTeammatePushBanner === 'function') {
    checkTeammatePushBanner();
  }
}

function openActionPlanModal() {
  const ap = currentData.actionPlan || {w1:"", w2:"", w3:"", w4:""};
  
  document.getElementById("apWeek1").value = ap.w1 || "";
  document.getElementById("apWeek2").value = ap.w2 || "";
  document.getElementById("apWeek3").value = ap.w3 || "";
  document.getElementById("apWeek4").value = ap.w4 || "";
  
  document.getElementById("actionPlanModal").style.display = "flex";
  history.pushState({ modal: 'actionPlanModal' }, '');
}

function closeActionPlanModal(shouldPop = true) {
  document.getElementById("actionPlanModal").style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'actionPlanModal') {
    history.back();
  }
}

async function saveActionPlan() {
  const btn = document.getElementById("saveApBtn");
  btn.innerText = "Saving...";
  
  const plans = {
    w1: document.getElementById("apWeek1").value,
    w2: document.getElementById("apWeek2").value,
    w3: document.getElementById("apWeek3").value,
    w4: document.getElementById("apWeek4").value
  };

  currentData.actionPlan = plans;

  try {
    await fetch(API_URL, {
      method: 'POST', redirect: 'follow', headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: 'saveActionPlan', branch: selectedBranch, plans: plans })
    });
    
    renderDashboard();
    closeActionPlanModal();
    btn.innerText = "Save Updates";
  } catch (e) {
    console.error("Action plan server sync error:", e);
    renderDashboard();
    closeActionPlanModal();
    btn.innerText = "Save Updates";
  }
}

// ─── PMG 7-BRANCH PROFILES & CLINICAL RETAIL DIRECTORY ────────────────────────
const BRANCH_PROFILES = {
  "KOTA_SENTOSA": {
    name: "PMG PHARMACY KOTA SENTOSA",
    shortName: "Kota Sentosa (7th Mile)",
    demographics: "Historic commercial crossroads connecting Kuching-Serian. High elderly Chinese population, long-term chronic regulars, plus daily commuting workforce from Padawan.",
    clinicalFocus: "Chronic Disease Management (Hypertension, Hyperlipidemia, Diabetes), Geriatric Joint & Mobility, Peripheral Neuropathy (nerve numbness), Stroke Prevention.",
    topHouseBrands: [
      "Livemore Methylcobalamin 600mcg (Active B12 for nerve tingling & numbness)",
      "Livemore Lipi-K (Red Yeast Rice + CoQ10 for natural cholesterol & lipid balance)",
      "JH Nutrition Systoright 300mg (Grape Seed Extract for venous circulation & vascular elasticity)",
      "Livemore Neomega Plus (High-strength 700mg EPA / 350mg DHA Omega-3 fish oil)",
      "Nutribridge Flexsure Gold Milk (Joint & Bone mobility)",
      "V-Infinity Neoflex Softgel (Glucosamine + Chondroitin + MSM)",
      "Plaster BB Suan Tong Tie (Herbal pain relief patch)"
    ],
    pwpFocus: "Medicated pain plaster, Methylcobalamin trial blister, manual BP recording card (follow-up via Zentalog / Patient Care webapp)",
    customerTip: "Seniors value personalized dosage advice, manual BP card reviews, and 2-3 month bundle savings on nerve & heart wellness. For follow-up consults, record on physical card or William's Patient Care webapp / Zentalog."
  },
  "METROCITY": {
    name: "PMG PHARMACY METROCITY",
    shortName: "Metrocity Matang",
    demographics: "High-energy commercial & lifestyle precinct surrounded by corporate offices, banks, fitness gym, cafes, and popular evening night market. Young professionals, trendy families, and fitness enthusiasts.",
    clinicalFocus: "Aesthetics & Sensitive Dermatology, Collagen & Weight Management, Sports/Energy Recovery, Immunity Boosters, Modern OTC.",
    topHouseBrands: [
      "VK Dermsolve Gentle Cleanser & Cream (Eczema & sensitive skin)",
      "Nutribridge Beaullagen Collagen (Skin elasticity & glow)",
      "Nutribridge Maxlim (Healthy weight management)",
      "Livemore Probiotics 50B (Digestive balance & bloating)",
      "JH Nutrition Immucol Kids / Adults (Elderberry immunity)",
      "Truelife Skin-Fix Soothing Cream"
    ],
    pwpFocus: "Derma gentle facial wipes, Collagen drink sample vial, Travel sanitizer",
    customerTip: "Fast-paced evening crowd (6-9 PM). Keep grab-and-go counters stocked with skincare/wellness trials; focus on friendly counter consultations."
  },
  "MATANG_JAYA": {
    name: "PMG PHARMACY MATANG JAYA",
    shortName: "Matang Jaya",
    demographics: "Established, high-density residential community. Multi-generational families (Malay, Chinese, Dayak), school-going children, and retirees.",
    clinicalFocus: "Pediatric Cold/Cough & Fever, Family General Wellness, Chronic Refills, First-Aid Restocking.",
    topHouseBrands: [
      "JH Nutrition Immucol Kids (Elderberry flu defense)",
      "V-Infinity Vtrox Sore Throat Spray (Propolis fast throat relief)",
      "Chewy-C Vitamin C 100mg / 500mg (Kids & family immunity)",
      "Livemore Probiotics 50B (Gut flora & digestive comfort)",
      "Nutribridge Flexsure Gold Milk (Bone & joint strength)"
    ],
    pwpFocus: "Family antiseptic wipes, Chewy-C 30s roll, Cooling fever patches",
    customerTip: "Moms and grandmothers prioritize safe, effective remedies for children and affordable bulk daily wellness."
  },
  "MALIHAH": {
    name: "PMG PHARMACY MALIHAH",
    shortName: "Taman Malihah",
    demographics: "Close-knit suburban residential township, predominantly working-class Malay and Bumiputera households. Very cost-conscious, valuing high-quality yet economical solutions.",
    clinicalFocus: "Acute Cough, Cold & Throat Care, Fast Gastric/Heartburn Relief, Value Pediatric Multivitamins, Economical Nutrition.",
    topHouseBrands: [
      "Remeco Pepticon Double Action Suspension (Gastric & GERD raft)",
      "V-Infinity Vtrox Sore Throat Spray (Botanical throat spray)",
      "Fastlief Mint Chewable Antacid (Instant gastric relief)",
      "Chewy-C Vitamin C 100mg (Kid-friendly chewables)",
      "Nutribridge Goat Milk with Colostrum (Easy gut digestion)"
    ],
    pwpFocus: "Pepticon 10ml sachet, Chewy-C pocket pack, Antibacterial hand wash",
    customerTip: "Emphasize immediate symptom relief and exceptional value per dose compared to higher-priced foreign brands."
  },
  "SUNGAI_MOYAN": {
    name: "PMG PHARMACY SUNGAI MOYAN",
    shortName: "Moyan Square",
    demographics: "Rapidly growing residential and rural fringe corridor bridging Batu Kawa, Moyan, and Bau. Mix of multi-generation kampung households and commuting young families.",
    clinicalFocus: "Osteoarthritis & Joint Wear, Spinal/Muscular Aches, Cerebral & Peripheral Circulation, Senior Strength Nutrition.",
    topHouseBrands: [
      "V-Infinity Neoflex Softgel (Triple joint cartilage formula)",
      "Nutribridge Flexsure Gold (High-calcium joint milk)",
      "Livemore Ginoba 120mg (Ginkgo cerebral & blood circulation)",
      "JH Nutrition Systoright 300mg (Grape Seed Extract for venous circulation)",
      "Livemore Lipi-K (Red Yeast Rice + CoQ10 for natural cholesterol support)",
      "Plaster BB Suan Tong Tie (Medicated herbal pain plaster)"
    ],
    pwpFocus: "Medicated pain plaster, Menthol muscle rub, Adult nutritional milk trial sachet",
    customerTip: "Weekend mornings are prime for senior consultations; recommend joint milk + Neoflex dual regimens for noticeable knee comfort."
  },
  "ASTANA": {
    name: "PMG PHARMACY ASTANA",
    shortName: "Astana (Petra Jaya)",
    demographics: "Government administrative and civil service hub near Wisma Bapa Malaysia. Civil servant officers, teachers, professional families, predominantly Malay community.",
    clinicalFocus: "Cardiovascular & Lipid Health, Executive Stress & Fatigue, Halal Health Supplements, Digestion & Acid Reflux.",
    topHouseBrands: [
      "Livemore Lipi-K (Red Yeast Rice + CoQ10 natural cholesterol control)",
      "JH Nutrition Systoright 300mg (Grape Seed Extract for circulation & vascular elasticity)",
      "Livemore Neomega Plus (High EPA/DHA concentrated fish oil)",
      "Livemore Methylcobalamin 600mcg (Active nerve recovery)",
      "Remeco Pepticon Double Action Suspension (Instant reflux barrier)",
      "Livemore Probiotics 50B (Gut wellness & bloating)"
    ],
    pwpFocus: "Effervescent Vitamin C + Zinc, Pepticon sachets, Travel sanitizer",
    customerTip: "Peak footfall during lunch hour (12:30-2 PM) and post-work (4:30-6 PM). Focus on preventive heart-liver-nerve health and fast gastric relief."
  },
  "SAMARIANG": {
    name: "PMG PHARMACY SAMARIANG",
    shortName: "Bandar Baru Samariang",
    demographics: "High-density suburban residential satellite town. Young Malay families with multiple school-aged children, toddlers, and young parents.",
    clinicalFocus: "Pediatric Respiratory (Cough, Flu, Sore Throat), Child Immunity & Growth, Gentle Baby/Eczema Skin Care, Seasonal Fever.",
    topHouseBrands: [
      "JH Nutrition Immucol Kids (Black elderberry cold/flu syrup)",
      "V-Infinity Vtrox Throat Spray (Natural herbal throat soothing)",
      "VK Dermsolve Gentle Cleanser (Soap-free hypoallergenic bath)",
      "Chewy-C Gummies & Tablets (Child immunity)",
      "Nutribridge Goat Milk with Colostrum (Nutritional immunity)"
    ],
    pwpFocus: "Fever cooling gel patches, Kids Vitamin C rolls, Wet wipes 80s",
    customerTip: "Young mothers appreciate kind, compassionate counseling on child immunity, soothing fever care, and gentle skin-friendly bath cleansers."
  }
};

// PMG House Brand Master Catalog Reference
const PMG_HOUSE_BRANDS = {
  cardioNerve: [
    { name: "Livemore Lipi-K", desc: "Red Yeast Rice + Olive Extract + CoQ10 for natural cholesterol & lipid management" },
    { name: "JH Nutrition Systoright 300mg", desc: "Standardized Grape Seed Extract (Semen Vitis Vinifera) for blood circulation & vascular elasticity" },
    { name: "Livemore Neomega Plus", desc: "High-strength 700mg EPA / 350mg DHA Omega-3 fish oil for heart wellness" },
    { name: "Livemore Methylcobalamin 600mcg", desc: "Active B12 for diabetic peripheral neuropathy & limb numbness" },
    { name: "Livemore Ginoba 120mg", desc: "Standardized Ginkgo for brain memory & peripheral circulation" }
  ],
  jointBone: [
    { name: "V-Infinity Neoflex Softgel", desc: "Triple joint formula (Glucosamine + Chondroitin + MSM) for cartilage repair" },
    { name: "Nutribridge Flexsure Gold Milk", desc: "High calcium + collagen type II nutritional milk for bone & joint strength" },
    { name: "Plaster BB Suan Tong Tie", desc: "Herbal analgesic plaster for rapid muscular & joint relief" }
  ],
  digestive: [
    { name: "Remeco Pepticon Double Action Suspension", desc: "Sodium alginate raft for fast heartburn & GERD acid relief" },
    { name: "Livemore Probiotics 50B", desc: "50 billion CFU + prebiotics for gut balance & bloating" },
    { name: "Fastlief Mint Chewable Antacid", desc: "Pocket antacid for instant post-meal gastric discomfort" }
  ],
  pediatricImmunity: [
    { name: "JH Nutrition Immucol Kids (Elderberry)", desc: "Clinically-proven black elderberry syrup/chewables for cold/flu defense" },
    { name: "V-Infinity Vtrox Sore Throat Spray", desc: "Natural propolis soothing throat spray for fast throat relief" },
    { name: "Chewy-C Vitamin C 100mg", desc: "Kid-friendly chewable Vitamin C for daily immune protection" }
  ],
  dermatology: [
    { name: "VK Dermsolve Gentle Cleanser & Cream", desc: "Hypoallergenic soap-free moisturizing for eczema & sensitive skin" },
    { name: "Truelife Skin-Fix Soothing Cream", desc: "Multi-repair cream for dry itchy patches & minor irritation" }
  ],
  nutrition: [
    { name: "Nutribridge Goat Milk with Colostrum", desc: "Gentle, non-allergic protein with antibodies for digestive recovery" },
    { name: "JH Nutrition Alpha Gold Complete", desc: "Complete balanced nutritional formula for elderly & diabetic meal replacement" }
  ]
};

function getBranchProfile(branchName) {
  if (!branchName) return null;
  const name = String(branchName).toUpperCase();
  if (name.includes("SENTOSA")) return BRANCH_PROFILES["KOTA_SENTOSA"];
  if (name.includes("METROCITY")) return BRANCH_PROFILES["METROCITY"];
  if (name.includes("MATANG JAYA")) return BRANCH_PROFILES["MATANG_JAYA"];
  if (name.includes("MALIHAH")) return BRANCH_PROFILES["MALIHAH"];
  if (name.includes("MOYAN")) return BRANCH_PROFILES["SUNGAI_MOYAN"];
  if (name.includes("ASTANA")) return BRANCH_PROFILES["ASTANA"];
  if (name.includes("SAMARIANG") || name.includes("SEMARIANG")) return BRANCH_PROFILES["SAMARIANG"];
  return null;
}

// ─── GEMINI AI STRATEGIST ENGINE ─────────────────────────────────────────────
function getGeminiApiKeys() {
  const raw = (localStorage.getItem('pmg_gemini_key') || '').trim();
  if (!raw) return [];
  return raw.split(/[\s,;]+/).map(k => k.replace(/['"]/g, '').trim()).filter(k => k.length >= 10);
}

async function generateGeminiOutletStrategy(branchName, summary, targets, daysLeft, tsReqPerDay, hbReqPerDay, hbRatio, profile) {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) return null;

  const mtdTs = summary.mtdTs || 0;
  const mtdHb = summary.mtdHb || 0;
  const targetTs = targets.ts || 0;
  const targetHb = targets.hb || 0;
  const tsPct = targetTs > 0 ? ((mtdTs / targetTs) * 100).toFixed(1) : 0;
  const hbPct = targetHb > 0 ? ((mtdHb / targetHb) * 100).toFixed(1) : 0;
  const isTsOnTrack = tsReqPerDay === 0 || (mtdTs / (targetTs || 1)) >= ((30 - daysLeft) / 30);
  const isHbOnTrack = hbReqPerDay === 0 || (mtdHb / (targetHb || 1)) >= ((30 - daysLeft) / 30);

  const topHbList = profile && profile.topHouseBrands ? profile.topHouseBrands.join("; ") : "Nutribridge Flexsure Gold, Livemore Methylcobalamin, JH Nutrition Systoright, Vtrox Spray, Immucol Kids";
  const pwpFocus = profile ? profile.pwpFocus : "OTC pain relief, Vitamin C rolls, or household sanitizer";
  const clinicalFocus = profile ? profile.clinicalFocus : "Family health and chronic disease management";
  const demographics = profile ? profile.demographics : "Local residential community";
  const customerTip = profile ? profile.customerTip : "Provide caring, personalized consultation with 1+1 acute pairing.";

  const prompt = `You are the Senior Retail Pharmacy Operations Strategist for PMG Pharmacy Sarawak.
You are coaching the team at: ${profile ? profile.name : branchName}.

STORE PROFILE & CONTEXT:
- Demographics: ${demographics}
- Clinical Strengths: ${clinicalFocus}
- Top Recommended PMG House Brands: ${topHbList}
- Counter PWP Add-on: ${pwpFocus}
- Local Customer Nuance: ${customerTip}

LIVE SALES NUMBERS:
- Days Left in Month: ${daysLeft} days
- Total Sales (TS): RM ${mtdTs.toLocaleString()} / RM ${targetTs.toLocaleString()} (${tsPct}% - Status: ${isTsOnTrack ? 'ON TRACK 🟢' : 'NEEDS RM ' + Math.round(tsReqPerDay).toLocaleString() + '/day 🔴'})
- House Brand (HB): RM ${mtdHb.toLocaleString()} / RM ${targetHb.toLocaleString()} (${hbPct}% - Status: ${isHbOnTrack ? 'ON TRACK 🟢' : 'NEEDS RM ' + Math.round(hbReqPerDay).toLocaleString() + '/day 🔴'})
- Current HB Ratio: ${hbRatio}%

TASK:
Write a human-like, energetic, highly practical 3-step action strategy for today's morning briefing to hit both TS & HB targets.

STRICT CONSTRAINTS & REAL-WORLD RULES:
1. Output EXACTLY 3 numbered bullet points formatted for WhatsApp (use *bold* headers and relevant emojis).
2. ACCURATE PRODUCT FORMULATIONS (NEVER mix up or hallucinate ingredients):
   - JH Nutrition Systoright = Grape Seed Extract (Semen Vitis Vinifera) 300mg for venous blood circulation, heavy legs, vascular elasticity & blood pressure support. It contains NO omega, NO fish oil, NO red yeast rice!
   - Livemore Lipi-K = Red Yeast Rice Extract + CoQ10 + Olive Extract for natural cholesterol and lipid management.
   - Livemore Neomega Plus / Neomega = Concentrated Omega-3 Fish Oil (High EPA/DHA) for triglycerides and heart wellness.
   - Livemore Methylcobalamin = Active B12 for diabetic nerve tingling & peripheral numbness.
   - V-Infinity Neoflex = Glucosamine + Chondroitin + MSM for joints.
3. DO NOT mention "PMG App" or "app installs" — PMG App is in its early stages. 
   - Blood pressure tracking is done via manual physical BP record cards or follow-up consultations with the pharmacist (using the Patient Care webapp / Zentalog).
4. NEVER mention "Gemini", "AI", "bot", or machine intelligence anywhere in the text or headers. Write in a warm, direct, encouraging tone as William / the pharmacy manager coaching their counter team.
5. Bullet 1 must be TS / Basket Builder strategy (tailored to this store's shoppers, mentioning the PWP add-on, chronic duration extension to 60-90 days, or manual BP check follow-up).
6. Bullet 2 must be House Brand conversion strategy (specifically mention 1 or 2 PMG House Brand products with their TRUE clinical benefit from the list above and how to pair with patient consults).
7. Bullet 3 must be Shift Team Execution (break down today's HB target into manageable units per counter staff or hourly team pacing on the counter/whiteboard).
8. Tone: Motivating, actionable, professional pharmacy manager. Total word count ~75 to 110 words.
9. NO introduction, NO greeting, NO concluding text. Begin immediately with "1️⃣".`;

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash'
  ];

  for (let kIdx = 0; kIdx < keys.length; kIdx++) {
    const curKey = keys[kIdx];
    for (const model of candidateModels) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${curKey}`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-goog-api-key': curKey
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 600,
              thinkingConfig: { thinkingLevel: 'MINIMAL' }
            }
          })
        });
        if (response.status === 400) {
          response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${curKey}`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'x-goog-api-key': curKey
            },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { maxOutputTokens: 600 }
            })
          });
        }

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates && data.candidates[0];
          const generatedText = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;
          if (generatedText && generatedText.trim().length > 30) {
            let cleaned = generatedText.trim();
            let header = `*💡 Outlet Overall Action Strategy (${daysLeft} Days Remaining):*\n`;
            return header + cleaned + "\n\n";
          }
        } else {
          const errData = await response.json().catch(() => ({}));
          const errMsg = errData.error ? errData.error.message : `HTTP ${response.status}`;
          console.warn(`Key #${kIdx + 1} (${curKey.slice(0, 6)}...) model ${model} failed: ${errMsg}`);
          if (response.status === 429 || errMsg.toLowerCase().includes('quota') || errMsg.toLowerCase().includes('resource_exhausted')) {
            console.warn(`Key #${kIdx + 1} quota/rate limited. Failing over to next key...`);
            break; // Skip to next key
          }
        }
      } catch (err) {
        console.warn(`Key #${kIdx + 1} model ${model} error:`, err.message);
      }
    }
  }

  return null; // Triggers offline rule fallback
}

// ─── PROFILE-AWARE DYNAMIC RULE ENGINE (OFFLINE FALLBACK) ────────────────────
function generateOutletOverallSuggestion(summary, targets, tsReqPerDay, hbReqPerDay, daysLeft, expectedTs, expectedHb, profile) {
  const mtdTs = summary.mtdTs || 0;
  const mtdHb = summary.mtdHb || 0;
  const isTsOnTrack = mtdTs >= expectedTs;
  const isHbOnTrack = mtdHb >= expectedHb;
  const hbRatio = mtdTs > 0 ? ((mtdHb / mtdTs) * 100).toFixed(1) : "0.0";

  const topHb1 = profile && profile.topHouseBrands && profile.topHouseBrands[0] ? profile.topHouseBrands[0] : "PMG House Brand essentials";
  const topHb2 = profile && profile.topHouseBrands && profile.topHouseBrands[1] ? profile.topHouseBrands[1] : "PMG Vitamin C / Probiotics";
  const pwpItem = profile && profile.pwpFocus ? profile.pwpFocus : "counter PWP essentials";

  let header = `*💡 Outlet Overall Action Strategy (${daysLeft} Days Remaining):*\n`;
  let content = "";

  if (!isTsOnTrack && !isHbOnTrack) {
    content += `📊 *Pacing Focus:* Need ${formatRM(tsReqPerDay)}/day TS & ${formatRM(hbReqPerDay)}/day HB (Current HB Ratio: ${hbRatio}%)\n`;
    content += `1️⃣ *Easy TS Basket Builder (PWP):* Actively offer ${pwpItem} on every basket over RM30. Ask every customer: _"Any first-aid or household OTC items to restock today?"_\n`;
    content += `2️⃣ *Sensible HB Dual-Pairing:* Apply the 1+1 Rule — pair acute treatments with ${topHb1} or ${topHb2} for faster recovery and better health outcomes.\n`;
    content += `3️⃣ *Team Shift Target:* Divide today's ${formatRM(hbReqPerDay)} HB target across counter teammates (~2 to 3 HB items per staff member). Pace hourly together! 💪`;
  } else if (!isHbOnTrack && isTsOnTrack) {
    content += `📊 *Pacing Focus:* TS is on track! Priority is House Brand conversion (Need ${formatRM(hbReqPerDay)}/day | Current HB Ratio: ${hbRatio}%)\n`;
    content += `1️⃣ *Sensible Brand Switch at Counter:* Foot traffic is strong! Introduce ${topHb1} as a high-efficacy, pharmacist-recommended PMG House Brand alternative with better value.\n`;
    content += `2️⃣ *Prescription & Dispensing Add-on:* Pair every chronic or acute dispensing with ${topHb2} to enhance patient therapy.\n`;
    content += `3️⃣ *Grab-and-Go POS Display:* Keep fast-moving PMG House Brand items right next to the POS scanner for effortless checkout add-ons. 🎯`;
  } else if (!isTsOnTrack && isHbOnTrack) {
    content += `📊 *Pacing Focus:* HB is strong at ${hbRatio}%! Priority is Total Sales expansion (Need ${formatRM(tsReqPerDay)}/day)\n`;
    content += `1️⃣ *Course Duration Upgrade:* Upgrade 1-week acute relief supplies into full 30-day recovery regimens, and recommend 2-3 month bundles for chronic supplements.\n`;
    content += `2️⃣ *Chronic Patient Re-engagement:* Review regular chronic, diaper, and milk customers due for refill and send warm WhatsApp reminders.\n`;
    content += `3️⃣ *Clinical Cross-Care:* Pair routine BP and glucose checks with full cardiovascular & mobility wellness regimens. 🚀`;
  } else {
    content += `📊 *Pacing Focus:* Store is ON TRACK for both TS & HB! 🌟 (Current HB Ratio: ${hbRatio}%)\n`;
    content += `1️⃣ *Lock In Month-End Buffer:* Maintain consistent dual-pairing with ${topHb1} on every consultation to build an extra cushion.\n`;
    content += `2️⃣ *Cashier PWP & Follow-up:* Ensure 100% of eligible receipts receive ${pwpItem} and offer friendly follow-up advice for repeat visits.\n`;
    content += `3️⃣ *High-Standard Shift Execution:* Acknowledge shift leaders and maintain energetic counter service during peak afternoon and evening hours! 🏆`;
  }

  return header + content + "\n\n";
}

// ─── DAILY SALES CSV UPLOAD & PARSING ENGINE ────────────────────────────────
let currentParsedUploadData = null;

function normalizePosStaffName(posName) {
  if (!posName) return '';
  const s = String(posName).trim();
  const lower = s.toLowerCase();

  if (lower.includes('chai yee sian') || lower.includes('william')) return 'Chai Yee Sian';
  if (lower.includes('fiona') || lower.includes('fiena')) return 'Fiona Fiena';
  if (lower.includes('jong pei choo') || lower.includes('penny')) return 'Jong Pei Choo';
  if (lower.includes('kenix')) return 'Kenix Ling';
  if (lower.includes('farizin') || lower.includes('muhammad nur')) return 'Muhammad Nur Farizin';
  if (lower.includes('ting kwang yu') || lower.includes('ting')) return 'Ting Kwang Yu';
  if (lower.includes('christina') || lower.includes('lee ying ying')) return 'Christina Lee Ying Ying';
  if (lower.includes('louna') || lower.includes('haniesha')) return 'Haniesha Louna';
  if (lower.includes('nurhafizah') || lower.includes('pauli')) return 'Nurhafizah Pauli';

  return s;
}

function cleanMoneyString(val) {
  if (!val) return 0;
  const raw = String(val).trim();
  const isNeg = /^\(.*\)$/.test(raw) || raw.startsWith('-');
  const cleaned = raw.replace(/[()RM$,\s-]/g, '').trim();
  const num = parseFloat(cleaned);
  if (isNaN(num)) return 0;
  const rounded = Math.round(num * 100) / 100;
  return isNeg ? -rounded : rounded;
}

function parseRawCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  const rows = [];
  for (const line of lines) {
    const row = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }
  return rows;
}

let accumulatedUploadedFiles = [];

function openUploadSalesModal() {
  if (!isManagementOrPharmacist(currentUser)) {
    alert("Access restricted: Daily Sales CSV upload is only available to Pharmacist and Management.");
    return;
  }
  const modal = document.getElementById("uploadSalesModal");
  if (!modal) return;
  modal.style.display = "flex";
  history.pushState({ modal: 'uploadSalesModal' }, '');

  currentParsedUploadData = null;
  accumulatedUploadedFiles = [];
  const fileInput = document.getElementById("csvFileInput");
  if (fileInput) fileInput.value = "";
  
  const statusContainer = document.getElementById("uploadedFilesStatus");
  if (statusContainer) {
    statusContainer.innerHTML = "";
    statusContainer.style.display = "none";
  }

  const preview = document.getElementById("uploadPreviewSection");
  if (preview) preview.style.display = "none";
  const btn = document.getElementById("confirmUploadSyncBtn");
  if (btn) {
    btn.disabled = false;
    btn.innerText = "🚀 Confirm & Synchronize to Google Sheets";
  }

  setupCsvDragAndDrop();
}

function closeUploadSalesModal(shouldPop = true) {
  const modal = document.getElementById("uploadSalesModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'uploadSalesModal') {
    history.back();
  }
}

function clearUploadedCsvFiles() {
  accumulatedUploadedFiles = [];
  currentParsedUploadData = null;
  const fileInput = document.getElementById("csvFileInput");
  if (fileInput) fileInput.value = "";
  const preview = document.getElementById("uploadPreviewSection");
  if (preview) preview.style.display = "none";
  renderUploadedFilesStatus();
}

function renderUploadedFilesStatus() {
  const container = document.getElementById("uploadedFilesStatus");
  if (!container) return;

  if (accumulatedUploadedFiles.length === 0) {
    container.innerHTML = "";
    container.style.display = "none";
    return;
  }

  container.style.display = "block";
  let html = `
    <div style="background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 10px; padding: 12px; margin-top: 12px;">
      <div style="font-size: 0.82rem; font-weight: 800; color: #166534; margin-bottom: 6px;">
        📁 Loaded POS Files (${accumulatedUploadedFiles.length}):
      </div>
      <div style="display: flex; flex-direction: column; gap: 6px;">
        ${accumulatedUploadedFiles.map(f => `
          <div style="display: flex; justify-content: space-between; align-items: center; background: white; padding: 6px 10px; border-radius: 6px; border: 1px solid #bbf7d0; font-size: 0.75rem;">
            <span style="font-weight: 700; color: #15803d; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 80%;">
              ✓ ${f.name}
            </span>
            <span style="color: #64748b; font-size: 0.7rem;">${(f.size ? (f.size / 1024).toFixed(1) + ' KB' : '')}</span>
          </div>
        `).join('')}
      </div>
      <div style="display: flex; gap: 8px; margin-top: 10px;">
        <label for="csvFileInput" class="btn" style="flex: 1; background: #0284c7; color: white; padding: 8px 12px; font-size: 0.78rem; font-weight: 800; margin: 0; text-align: center; cursor: pointer; border-radius: 6px;">
          ➕ Add / Select Another CSV
        </label>
        <button type="button" class="btn-logout" style="padding: 8px 14px; font-size: 0.78rem; margin: 0;" onclick="clearUploadedCsvFiles()">
          🗑️ Clear
        </button>
      </div>
    </div>
  `;
  container.innerHTML = html;
}

function setupCsvDragAndDrop() {
  const dropZone = document.getElementById("csvDropZone");
  if (!dropZone || dropZone.dataset.dndInit) return;
  dropZone.dataset.dndInit = "true";

  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.style.background = "#dbeafe";
      dropZone.style.borderColor = "#2563eb";
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropZone.style.background = "#eff6ff";
      dropZone.style.borderColor = "#3b82f6";
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      processUploadedFiles(Array.from(files));
    }
  }, false);
}

async function handleCsvFileSelect(event) {
  const files = event.target.files;
  if (files && files.length > 0) {
    await processUploadedFiles(Array.from(files));
  }
}

async function processUploadedFiles(files) {
  if (!files || files.length === 0) return;

  for (const file of files) {
    try {
      const text = await file.text();
      const rows = parseRawCsv(text);
      const existingIdx = accumulatedUploadedFiles.findIndex(item => item.name === file.name);
      const fileObj = { name: file.name, text, rows, size: file.size };
      if (existingIdx !== -1) {
        accumulatedUploadedFiles[existingIdx] = fileObj;
      } else {
        accumulatedUploadedFiles.push(fileObj);
      }
    } catch (err) {
      console.error("Error reading file:", file.name, err);
    }
  }

  renderUploadedFilesStatus();
  parseAndPreviewAccumulatedFiles();
}

function parseAndPreviewAccumulatedFiles() {
  const fileContents = accumulatedUploadedFiles;
  if (!fileContents || fileContents.length === 0) return;

  let file1 = null;
  let file2 = null;
  let file3 = null;
  let file4 = null;

  for (const item of fileContents) {
    const lower = item.name.toLowerCase() + " " + item.text.substring(0, 1500).toLowerCase();
    if (lower.includes("sales performance by teammate per store (items)") || lower.includes("item code equal fs002")) {
      file4 = item;
    } else if (lower.includes("sales performance by teammate") || lower.includes("customers served") || lower.includes("sales person,(count)")) {
      file2 = item;
    } else if (lower.includes("daily sales reporting")) {
      if (lower.includes("2025") || lower.includes("01/10/2025") || lower.includes("last year")) {
        file3 = item;
      } else {
        file1 = item;
      }
    }
  }

  if ((!file1 && !file2) || !file4) {
    for (const item of fileContents) {
      if (item === file1 || item === file2 || item === file3 || item === file4) continue;
      const rows = item.rows || [];
      const headerStr = rows.slice(0, 25).map(r => r.join(',').toLowerCase()).join(' ');
      if (!file4 && headerStr.includes('item code') && headerStr.includes('qty')) {
        file4 = item;
      } else if (!file1 && headerStr.includes('sales item person') && headerStr.includes('grand total')) {
        file1 = item;
      } else if (!file2 && headerStr.includes('sales person') && (headerStr.includes('sales no') || headerStr.includes('count'))) {
        file2 = item;
      }
    }
  }

  if (!file1 && !file2) {
    alert("Could not identify POS format in uploaded file(s).\n\nPlease make sure to upload:\n• 'Daily Sales reporting' (Staff item breakdown)\n• OR 'SALES PERFORMANCE BY TEAMMATE'");
    return;
  }

  let dateFormatted = "";
  let location = "";
  let f1Staff = {};
  let f1StoreTotal = { ts: 0, hb: 0, hm: 0, ehm: 0 };

  if (file1) {
    const rows = file1.rows;
    for (let i = 0; i < Math.min(15, rows.length); i++) {
      const r0 = rows[i][0] || '';
      if (r0.startsWith('Location:')) location = r0.replace('Location:', '').trim();
      if (r0.startsWith('Date:')) {
        const dRange = r0.replace('Date:', '').trim();
        const dParts = dRange.split('-')[0].trim().split('/');
        if (dParts.length === 3) {
          const d = parseInt(dParts[0], 10);
          const m = parseInt(dParts[1], 10);
          const y = parseInt(dParts[2], 10);
          const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          dateFormatted = `${String(d).padStart(2, '0')}-${months[m - 1]}-${y}`;
        }
      }
    }

    let hIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const rStr = rows[i].join(',').toLowerCase();
      if (rStr.includes('sales item person') && rStr.includes('grand total')) {
        hIdx = i;
        break;
      }
    }

    if (hIdx !== -1) {
      const header = rows[hIdx].map(h => h.toLowerCase());
      const pCol = header.findIndex(h => h.includes('sales item person') || h.includes('person'));
      const ehmCol = header.findIndex(h => h === 'ehm');
      const hbCol = header.findIndex(h => h === 'hb');
      const hmCol = header.findIndex(h => h === 'hm');
      const totCol = header.findIndex(h => h.includes('grand total'));

      for (let i = hIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        const pName = row[pCol] || '';
        const sName = row[1] || '';

        if (sName.toLowerCase().includes('total') || pName.toLowerCase().includes('total')) {
          f1StoreTotal.ehm = cleanMoneyString(row[ehmCol]);
          f1StoreTotal.hb = cleanMoneyString(row[hbCol]);
          f1StoreTotal.hm = cleanMoneyString(row[hmCol]);
          f1StoreTotal.ts = cleanMoneyString(row[totCol]);
          continue;
        }

        if (!pName) continue;
        const canonical = normalizePosStaffName(pName);
        const ehm = cleanMoneyString(row[ehmCol]);
        const hm = cleanMoneyString(row[hmCol]);
        const hb = cleanMoneyString(row[hbCol]);
        const ts = cleanMoneyString(row[totCol]);

        f1Staff[canonical] = {
          name: canonical,
          ehm,
          hm: Math.round((ehm + hm) * 100) / 100,
          hb,
          ts
        };
      }
    }
  }

  let f2Staff = {};
  let f2GrandTotal = { cust: 0, netSold: 0 };

  if (file2) {
    const rows = file2.rows;
    for (let i = 0; i < Math.min(15, rows.length); i++) {
      const r0 = rows[i][0] || '';
      if (!location && r0.startsWith('Location:')) location = r0.replace('Location:', '').trim();
      if (!dateFormatted && r0.startsWith('Date:')) {
        const dRange = r0.replace('Date:', '').trim();
        const dParts = dRange.split('-')[0].trim().split('/');
        if (dParts.length === 3) {
          const d = parseInt(dParts[0], 10);
          const m = parseInt(dParts[1], 10);
          const y = parseInt(dParts[2], 10);
          const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          dateFormatted = `${String(d).padStart(2, '0')}-${months[m - 1]}-${y}`;
        }
      }
    }

    let hIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const rStr = rows[i].join(',').toLowerCase();
      if (rStr.includes('sales person') && rStr.includes('sales no')) {
        hIdx = i;
        break;
      }
    }

    if (hIdx !== -1) {
      const header = rows[hIdx].map(h => h.toLowerCase());
      const pCol = header.findIndex(h => h.includes('sales person'));
      const countCol = header.findIndex(h => h.includes('sales no') || h.includes('count'));
      const priceCol = header.findIndex(h => h.includes('net sold') || h.includes('price'));

      let lastCanonical = "";
      for (let i = hIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        const pName = row[pCol] || '';

        if (pName.toLowerCase().includes('grand total') || pName.toLowerCase().includes('total')) {
          f2GrandTotal.cust = parseInt(row[countCol], 10) || 0;
          f2GrandTotal.netSold = cleanMoneyString(row[priceCol]);
          lastCanonical = "";
          continue;
        }

        const cust = parseInt(row[countCol], 10) || 0;
        const netSold = cleanMoneyString(row[priceCol]);

        if (!pName) {
          if (lastCanonical && f2Staff[lastCanonical] && (cust !== 0 || netSold !== 0)) {
            f2Staff[lastCanonical].cust += cust;
            f2Staff[lastCanonical].netSold = Math.round((f2Staff[lastCanonical].netSold + netSold) * 100) / 100;
          }
          continue;
        }
        const canonical = normalizePosStaffName(pName);
        lastCanonical = canonical;

        if (f2Staff[canonical]) {
          f2Staff[canonical].cust += cust;
          f2Staff[canonical].netSold = Math.round((f2Staff[canonical].netSold + netSold) * 100) / 100;
        } else {
          f2Staff[canonical] = {
            name: canonical,
            cust,
            netSold
          };
        }
      }
    }
  }

  let lastYearMtd = { mtdTs: 0, mtdHb: 0, mtdHm: 0 };
  if (file3) {
    const rows = file3.rows;
    let hIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      const rStr = rows[i].join(',').toLowerCase();
      if (rStr.includes('sales item person') && rStr.includes('grand total')) {
        hIdx = i;
        break;
      }
    }
    if (hIdx !== -1) {
      const header = rows[hIdx].map(h => h.toLowerCase());
      const ehmCol = header.findIndex(h => h === 'ehm');
      const hbCol = header.findIndex(h => h === 'hb');
      const hmCol = header.findIndex(h => h === 'hm');
      const totCol = header.findIndex(h => h.includes('grand total'));

      for (let i = hIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        const sName = row[1] || '';
        const pName = row[0] || '';
        if (sName.toLowerCase().includes('total') || pName.toLowerCase().includes('total')) {
          const lyEhm = cleanMoneyString(row[ehmCol]);
          const lyHm = cleanMoneyString(row[hmCol]);
          lastYearMtd.mtdHb = cleanMoneyString(row[hbCol]);
          lastYearMtd.mtdHm = Math.round((lyEhm + lyHm) * 100) / 100;
          lastYearMtd.mtdTs = cleanMoneyString(row[totCol]);
          break;
        }
      }
    }
  }

  const mergedStaff = [];
  const staffNames = Array.from(new Set([...Object.keys(f1Staff), ...Object.keys(f2Staff)]));
  let totalTs = 0;
  let totalHb = 0;
  let totalHm = 0;
  let totalCust = 0;
  const totalsMatch = !!(file1 && file2 && f1StoreTotal.ts > 0 && f2GrandTotal.netSold > 0 && Math.abs(f1StoreTotal.ts - f2GrandTotal.netSold) < 0.05);

  for (const name of staffNames) {
    const s1 = f1Staff[name] || {};
    const s2 = f2Staff[name] || {};
    const ts = totalsMatch
      ? (s1.ts !== undefined ? s1.ts : (s2.netSold || 0))
      : (s2.netSold !== undefined ? s2.netSold : (s1.ts || 0));
    const hb = s1.hb || 0;
    const hm = s1.hm || 0;
    const cust = s2.cust || 0;
    const hbPct = ts > 0 ? ((hb / ts) * 100).toFixed(1) : "0.0";

    totalTs += ts;
    totalHb += hb;
    totalHm += hm;
    totalCust += cust;

    mergedStaff.push({ name, ts, hb, hm, cust, hbPct });
  }

  if (f2GrandTotal.netSold > 0) totalTs = f2GrandTotal.netSold;
  if (f1StoreTotal.hb > 0) totalHb = f1StoreTotal.hb;
  if (f1StoreTotal.hm > 0 || f1StoreTotal.ehm > 0) totalHm = Math.round((f1StoreTotal.hm + f1StoreTotal.ehm) * 100) / 100;
  if (f2GrandTotal.cust > 0) totalCust = f2GrandTotal.cust;

  totalTs = Math.round(totalTs * 100) / 100;
  totalHb = Math.round(totalHb * 100) / 100;
  totalHm = Math.round(totalHm * 100) / 100;

  let resolvedBranch = selectedBranch || "Kota Sentosa";
  if (location) {
    const locUpper = location.toUpperCase();
    if (locUpper.includes("SENTOSA")) resolvedBranch = "Kota Sentosa";
    else if (locUpper.includes("METROCITY")) resolvedBranch = "Metrocity";
    else if (locUpper.includes("MEDAN")) resolvedBranch = "Medan Universiti";
    else if (locUpper.includes("MALIHAH")) resolvedBranch = "Malihah";
    else if (locUpper.includes("MOYAN")) resolvedBranch = "Sungai Moyan";
    else if (locUpper.includes("ASTANA")) resolvedBranch = "Astana";
    else if (locUpper.includes("SAMARIANG") || locUpper.includes("SEMARIANG")) resolvedBranch = "Bandar Baru Samariang";
  }

  if (!dateFormatted) {
    const today = new Date();
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    dateFormatted = `${String(today.getDate()).padStart(2, '0')}-${months[today.getMonth()]}-${today.getFullYear()}`;
  }

  const parsedD = parseMytDate(dateFormatted);
  const dateKey = formatMytIsoDate(parsedD ? new Date(parsedD.year, parsedD.month, parsedD.day) : new Date());
  const existingPmgApp = (currentData && currentData.pmgApps && currentData.pmgApps[dateKey] !== undefined)
    ? currentData.pmgApps[dateKey]
    : getActivePmgApp(resolvedBranch);
  const parsedFs002Qty = file4 ? parseFs002FromCsvRows(file4.rows, resolvedBranch) : null;
  const existingFs002 = (parsedFs002Qty !== null)
    ? parsedFs002Qty
    : ((currentData && currentData.fs002Tests && currentData.fs002Tests[dateKey] !== undefined)
      ? currentData.fs002Tests[dateKey]
      : getActiveFs002(resolvedBranch));

  currentParsedUploadData = {
    date: dateFormatted,
    dateKey: dateKey,
    branch: resolvedBranch,
    staffSales: mergedStaff,
    storeTotals: {
      ts: totalTs,
      hb: totalHb,
      hm: totalHm,
      cust: totalCust
    },
    lastYear: lastYearMtd,
    fs002Qty: existingFs002,
    fileCount: fileContents.length
  };

  document.getElementById("previewDate").innerText = dateFormatted;
  document.getElementById("previewBranch").innerText = resolvedBranch;
  document.getElementById("uploadPmgAppInput").value = existingPmgApp;
  const uploadFs002El = document.getElementById("uploadFs002Input");
  if (uploadFs002El) uploadFs002El.value = existingFs002;

  const badges = [];
  if (file1) badges.push(`<span style="background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px;">✓ Daily Sales (Item Types)</span>`);
  if (file2) badges.push(`<span style="background:#dbeafe; color:#1e40af; padding:2px 6px; border-radius:4px;">✓ Customer Counts</span>`);
  if (file3) badges.push(`<span style="background:#fef3c7; color:#b45309; padding:2px 6px; border-radius:4px;">✓ Last Year Comparison</span>`);
  if (file4) badges.push(`<span style="background:#cffafe; color:#155e75; padding:2px 6px; border-radius:4px;">✓ FS002 Item Sales (${parsedFs002Qty})</span>`);
  document.getElementById("previewFileBadges").innerHTML = badges.join(" ");

  const totalHbPct = totalTs > 0 ? ((totalHb / totalTs) * 100).toFixed(1) : "0.0";
  document.getElementById("previewTotalTs").innerText = formatRM(totalTs);
  document.getElementById("previewTotalHb").innerText = `${formatRM(totalHb)} (${totalHbPct}%)`;
  document.getElementById("previewTotalHm").innerText = formatRM(totalHm);
  document.getElementById("previewTotalCust").innerText = totalCust;

  const tbody = document.getElementById("previewStaffTableBody");
  tbody.innerHTML = mergedStaff.map(s => `
    <tr style="border-bottom: 1px solid #f1f5f9;">
      <td style="padding: 6px 8px; font-weight: 600;">${s.name}</td>
      <td style="padding: 6px 8px; text-align: right;">${formatRM(s.ts)}</td>
      <td style="padding: 6px 8px; text-align: right; color: #15803d; font-weight: 600;">${formatRM(s.hb)}</td>
      <td style="padding: 6px 8px; text-align: right; font-weight: 600;">${s.hbPct}%</td>
      <td style="padding: 6px 8px; text-align: right;">${formatRM(s.hm)}</td>
      <td style="padding: 6px 8px; text-align: right;">${s.cust}</td>
    </tr>
  `).join('');

  document.getElementById("uploadPreviewSection").style.display = "block";
}

async function submitSalesUpload() {
  if (!currentParsedUploadData) {
    alert("No sales data parsed yet. Please select CSV files first.");
    return;
  }

  const pmgAppCount = Math.max(0, parseInt(document.getElementById("uploadPmgAppInput").value, 10) || 0);
  const uploadFs002El = document.getElementById("uploadFs002Input");
  const fs002Qty = uploadFs002El ? Math.max(0, parseInt(uploadFs002El.value, 10) || 0) : null;
  currentParsedUploadData.pmgCount = pmgAppCount;
  if (fs002Qty !== null) currentParsedUploadData.fs002Qty = fs002Qty;

  const btn = document.getElementById("confirmUploadSyncBtn");
  if (btn) {
    btn.disabled = true;
    btn.innerText = "⏳ Synchronizing to Google Sheets...";
  }

  try {
    const payload = {
      action: "uploadDailySales",
      branch: currentParsedUploadData.branch,
      date: currentParsedUploadData.date,
      dateKey: currentParsedUploadData.dateKey,
      staffSales: currentParsedUploadData.staffSales,
      storeTotals: currentParsedUploadData.storeTotals,
      lastYear: currentParsedUploadData.lastYear,
      pmgCount: pmgAppCount
    };
    if (fs002Qty !== null) {
      payload.fs002Qty = fs002Qty;
    }

    const res = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const result = await res.json();
    if (result && result.success) {
      const bKey = findBranchKey(currentData && currentData.summary, currentParsedUploadData.branch) || "KOTA SENTOSA";
      const savedDate = currentParsedUploadData.date;
      const savedTotalTs = currentParsedUploadData.storeTotals.ts;
      const savedTotalHb = currentParsedUploadData.storeTotals.hb;

      try {
        localStorage.setItem("pmg_app_installs_" + bKey + "_" + currentParsedUploadData.dateKey, String(pmgAppCount));
        if (fs002Qty !== null) {
          localStorage.setItem("pmg_fs002_tests_" + bKey + "_" + currentParsedUploadData.dateKey, String(fs002Qty));
        }
      } catch (e) {}

      if (!currentData.pmgApps) currentData.pmgApps = {};
      currentData.pmgApps[currentParsedUploadData.dateKey] = pmgAppCount;
      if (fs002Qty !== null) {
        if (!currentData.fs002Tests) currentData.fs002Tests = {};
        currentData.fs002Tests[currentParsedUploadData.dateKey] = fs002Qty;
      }

      accumulatedUploadedFiles = [];
      closeUploadSalesModal();
      await loadDashboardData();

      alert(`✅ ${result.message}\nTotal Sales: RM ${savedTotalTs.toLocaleString()} | HB: RM ${savedTotalHb.toLocaleString()}`);

      const staffSalesUploaded = currentParsedUploadData.staffSales || [];
      try {
        localStorage.setItem("pmg_uploaded_staff_" + bKey + "_" + currentParsedUploadData.dateKey, JSON.stringify(staffSalesUploaded));
      } catch (e) {}

      openDailyBriefingModal(savedDate, staffSalesUploaded);
    } else {
      alert("Upload error from server: " + ((result && result.message) || "Unknown error"));
      if (btn) {
        btn.disabled = false;
        btn.innerText = "🚀 Confirm & Synchronize to Google Sheets";
      }
    }
  } catch (err) {
    console.error("Sales upload error:", err);
    alert("Network or script error syncing daily sales: " + err.message);
    if (btn) {
      btn.disabled = false;
      btn.innerText = "🚀 Confirm & Synchronize to Google Sheets";
    }
  }
}

// ─── 5-POINT OUTLET PIC DAILY BRIEFING ENGINE ────────────────────────────────
let currentBriefingState = null;

function getLatestClosedHistoryEntry(historyData, targetDateStr) {
  if (!historyData || historyData.length === 0) return null;
  if (targetDateStr) {
    const parsed = parseMytDate(targetDateStr);
    if (parsed) {
      const found = historyData.find(h => {
        const md = parseMytDate(h.date);
        return md && md.day === parsed.day && md.month === parsed.month && md.year === parsed.year;
      });
      if (found) return found;
    }
  }
  // If targetDateStr is not specified or today, check if today has a closed record in history
  const todayMyt = parseMytDate(new Date());
  if (todayMyt) {
    const foundToday = historyData.find(h => {
      const md = parseMytDate(h.date);
      return md && md.day === todayMyt.day && md.month === todayMyt.month && md.year === todayMyt.year;
    });
    if (foundToday) return foundToday;
  }
  // Otherwise, strictly fall back to the latest completed day in historyData (matches Director Report last column)
  return historyData[historyData.length - 1];
}

function computeBriefingSec1Text(summary, targets, matchedHist, staff, daysInMonth) {
  summary = summary || {};
  targets = targets || {};
  staff = staff || [];

  const todayMyt = parseMytDate(new Date()) || { day: 25, month: 9, year: 2026 };

  // Daily figures: strictly match Director Report historical record, fallback to staff only if history is completely empty
  const dailyTs = matchedHist ? Number(matchedHist.ts || 0) : staff.reduce((acc, s) => acc + Number(s.dailyTs || 0), 0);
  const dailyHb = matchedHist ? Number(matchedHist.hb || 0) : staff.reduce((acc, s) => acc + Number(s.dailyHb || 0), 0);
  const dailyHm = matchedHist ? Number(matchedHist.hm || 0) : staff.reduce((acc, s) => acc + Number(s.dailyHm || 0), 0);
  const dailyCust = matchedHist ? Number(matchedHist.cust || 0) : staff.reduce((acc, s) => acc + Number(s.dailyCust || 0), 0);

  const hbPct = dailyTs > 0 ? ((dailyHb / dailyTs) * 100).toFixed(1) : "0.0";
  const hmPct = dailyTs > 0 ? ((dailyHm / dailyTs) * 100).toFixed(1) : "0.0";
  const avgBasket = dailyCust > 0 ? (dailyTs / dailyCust).toFixed(2) : "0.00";
  const hbBasket = dailyCust > 0 ? (dailyHb / dailyCust).toFixed(2) : "0.00";

  // MTD figures: strictly match Dashboard Cumulative Card (summary.mtdTs and summary.mtdHb)
  const mtdTs = Number(summary.mtdTs || 0);
  const mtdHb = Number(summary.mtdHb || 0);
  const targetTs = Number(targets.ts || 0);
  const targetHb = Number(targets.hb || 0);
  const mtdTsPct = targetTs > 0 ? ((mtdTs / targetTs) * 100).toFixed(1) : "0.0";
  const mtdHbPct = targetHb > 0 ? ((mtdHb / targetHb) * 100).toFixed(1) : "0.0";

  const histMyt = matchedHist ? parseMytDate(matchedHist.date) : null;
  const pacingDay = histMyt ? histMyt.day : todayMyt.day;
  const currentDay = Math.min(daysInMonth || 31, Math.max(1, pacingDay));
  const expectedTs = (targetTs / (daysInMonth || 31)) * currentDay;
  const expectedHb = (targetHb / (daysInMonth || 31)) * currentDay;
  const tsPacingGap = mtdTs - expectedTs;
  const hbPacingGap = mtdHb - expectedHb;
  const tsGapStr = tsPacingGap >= 0 ? `+RM ${Math.round(tsPacingGap).toLocaleString()} (Ahead 🟢)` : `-RM ${Math.round(Math.abs(tsPacingGap)).toLocaleString()} (Behind 🔴)`;
  const hbGapStr = hbPacingGap >= 0 ? `+RM ${Math.round(hbPacingGap).toLocaleString()} (Ahead 🟢)` : `-RM ${Math.round(Math.abs(hbPacingGap)).toLocaleString()} (Behind 🔴)`;

  const bsNum = Number(avgBasket) || 0;
  const bsTargetTag = bsNum >= 50 ? '✅ On Target (FY27 RM 50–60)' : (bsNum < 40 ? '🔴 Below RM 40 Floor (Target RM 50–60)' : '🟡 Building toward FY27 RM 50–60');
  const branchCov = (typeof computeBranchAlCoverageSummary === 'function')
    ? computeBranchAlCoverageSummary(staff, targets, daysInMonth || 31, currentDay)
    : null;
  const alAdjLine = (branchCov && branchCov.totalAlDays > 0)
    ? `\n• Active Leave Adjustment: ${branchCov.staffOnAl.map(x => `${x.name} (${x.monthlyAl}d AL)`).join(', ')} — AL reductions shared across ${branchCov.totalActiveRemShifts} active shifts (+RM ${branchCov.sharedTsPerActiveShift.toLocaleString()} TS / +RM ${branchCov.sharedHbPerActiveShift.toLocaleString()} HB/shift) to hit full store target.`
    : '';

  let takeaway = "";
  if (Number(hbPct) >= 40) {
    takeaway = `💡 *Operational Takeaway:*\nStore HB achieved ${hbPct}%, surpassing the 40% benchmark! Basket size RM ${avgBasket} (${bsTargetTag}; HB Basket: RM ${hbBasket}) across ${dailyCust} transactions. Strong clinical conversion yesterday—apply DPOS 2 HB + 1 HM to lift Basket Size into RM 50–60!`;
  } else {
    takeaway = `💡 *Operational Takeaway:*\nStore HB closed at ${hbPct}% with RM ${avgBasket} basket size (${bsTargetTag}) and ${dailyCust} transactions. Strengthen Clinic-Standard 360° care & DPOS 2 HB + 1 HM pairing at the counter today to push HB ratio beyond 40% and Basket Size to RM 50–60!`;
  }

  const sec1Text = `• Total Sales (TS): RM ${dailyTs.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
• House Brand (HB): RM ${dailyHb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} (${hbPct}%)
• High Margin (HM): RM ${dailyHm.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})} (${hmPct}%)
• Customer Count: ${dailyCust} transactions
• Average Basket Size: RM ${avgBasket} — ${bsTargetTag} (HB Basket: RM ${hbBasket})
• MTD Progress: TS ${formatRM(mtdTs)} / ${formatRM(targetTs)} (${mtdTsPct}% | ${tsGapStr}), HB ${formatRM(mtdHb)} / ${formatRM(targetHb)} (${mtdHbPct}% | ${hbGapStr})${alAdjLine}

${takeaway}`;

  return {
    sec1Text,
    dailyTs,
    dailyHb,
    dailyHm,
    dailyCust,
    hbPct,
    hmPct,
    avgBasket,
    hbBasket,
    mtdTs,
    mtdHb,
    targetTs,
    targetHb,
    mtdTsPct,
    mtdHbPct,
    tsGapStr,
    hbGapStr
  };
}

function openDailyBriefingModal(targetDateStr, activeStaffSales) {
  if (!isManagementOrPharmacist(currentUser)) {
    alert("Access restricted: Daily Briefing is only available to Pharmacist and Management.");
    return;
  }
  selectedBranch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (String(selectedBranch).toUpperCase() === 'ALL') selectedBranch = DEFAULT_BRANCH;
  if (!currentData) return;

  const branchKey = findBranchKey(currentData.summary, selectedBranch) || "KOTA SENTOSA";
  const targetKey = findBranchKey(currentData.targets, selectedBranch) || "KOTA SENTOSA";
  const summary = currentData.summary[branchKey] || {};
  const targets = currentData.targets[targetKey] || {};
  const historyData = currentData.history || [];

  let rawStaff = (currentData.staff || []).filter(s => !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''));
  if (Array.isArray(activeStaffSales) && activeStaffSales.length > 0) {
    const activeMap = {};
    activeStaffSales.forEach(as => {
      activeMap[String(as.name || '').trim().toLowerCase()] = as;
    });
    rawStaff = rawStaff.map(s => {
      const found = activeMap[String(s.name || '').trim().toLowerCase()];
      if (found) {
        return {
          ...s,
          dailyTs: Number(found.ts || 0),
          dailyHb: Number(found.hb || 0),
          dailyHm: Number(found.hm || 0),
          dailyCust: Number(found.cust || 0),
          isOffDuty: false
        };
      } else {
        return {
          ...s,
          dailyTs: 0,
          dailyHb: 0,
          dailyHm: 0,
          dailyCust: 0,
          isOffDuty: true
        };
      }
    });
  } else {
    rawStaff = reconcileStaffDailySalesByLatestDate(rawStaff, historyData);
  }

  const staff = archiveAndGetOctoberMtd(rawStaff, summary, currentData.currentDay);
  const profile = getBranchProfile(selectedBranch);
  const daysInMonth = currentData.daysInMonth || 31;

  const matchedHist = getLatestClosedHistoryEntry(historyData, targetDateStr);
  let salesDateObj = new Date();
  if (targetDateStr) {
    const parsed = parseMytDate(targetDateStr);
    if (parsed) salesDateObj = new Date(parsed.year, parsed.month, parsed.day);
  } else if (matchedHist && matchedHist.date) {
    const parsed = parseMytDate(matchedHist.date);
    if (parsed) salesDateObj = new Date(parsed.year, parsed.month, parsed.day);
  }
  const dateIsoKey = formatMytIsoDate(salesDateObj);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateDisplay = `${String(salesDateObj.getDate()).padStart(2, '0')}-${months[salesDateObj.getMonth()]}-${salesDateObj.getFullYear()}`;
  const sec1Data = computeBriefingSec1Text(summary, targets, matchedHist, staff, daysInMonth);

  const dailyTargetTs = Math.round(sec1Data.targetTs / daysInMonth);
  const dailyTargetHb = Math.round(sec1Data.targetHb / daysInMonth);

  const dposTopic = (window.dposState && window.dposState.activeWeekTopic) || "Hypertension & Chronic Care";
  const featuredModule = (window.getPmgHouseBrandRecommendation && window.getPmgHouseBrandRecommendation(salesDateObj, dposTopic)) || (window.PMG_CLINICAL_UPSELL_MODULES && window.PMG_CLINICAL_UPSELL_MODULES[0]);

  const sec2Default = `• [Specific Direction]: Push DPOS 2 HB + 1 HM pairing at counter today (focus: ${dposTopic}) and invite every > RM 50 receipt to install Public Medicare App strictly when NO queue is waiting.\n• [Operational Focus]: Keep Front-Door Bulk Slow-Moving Display (≥180d) & Pre-Counter PWP stocked, follow FEFO strictly, and uphold Zero-Eating rule in front of customers.`;

  const sec3Default = `• [Measurable Parameter]: Daily TS target RM ${dailyTargetTs.toLocaleString()} | Daily HB target RM ${dailyTargetHb.toLocaleString()} (≥40% HB ratio & FY27 Basket RM 50–60).\n• [HQ Incentive Tracking]: Outlet MTD HB is RM ${Math.round(sec1Data.mtdHb).toLocaleString()} / RM ${Math.round(sec1Data.targetHb).toLocaleString()} (${sec1Data.mtdHbPct}%), steadily pacing toward the FY2027 Tier 3 incentive (RM 500/pax reward)!\n• [Counter KPIs]: 📱 Public Medicare App ≥10% tx | 🏥 PeKa B40 Referral ≥1/day (RM 5/ref) | 🩸 Morning Glucose ≥9% tx | ⭐ 5★ Google Review.`;

  const sec4Default = `• [Time-Bound]: Complete daily 6S gondola clean (front-to-back + mini-vacuum dust check), refill & price tag photos in 6S section by 11:00 AM.\n• [Shift Handover]: Verify FEFO & stock count before shift handover.\n• [Weekly DPOS Deadline]: Complete DPOS Weekly Quiz & Role-Play (including Case Rx) before Sunday 6:00 PM.\n\n(⭐ Detailed Future Leaders jobscopes are managed in the dedicated 'Future Leaders' tab)`;

  // Preserve PIC custom notes if existing briefing exists, while synchronizing live target/incentive lines
  let existingBriefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!existingBriefing) {
    try {
      const local = localStorage.getItem("pmg_saved_briefing_" + selectedBranch.toUpperCase());
      if (local) existingBriefing = JSON.parse(local);
    } catch (e) {}
  }
  let sec2Val = (existingBriefing && existingBriefing.sec2) ? existingBriefing.sec2 : sec2Default;
  let sec3Val = (existingBriefing && existingBriefing.sec3) ? existingBriefing.sec3 : sec3Default;
  let sec4Val = (existingBriefing && existingBriefing.sec4) ? existingBriefing.sec4 : sec4Default;

  if (sec3Val && typeof sec3Val === 'string') {
    sec3Val = sec3Val
      .replace(
        /• \[Measurable Parameter\]: Daily TS target RM [0-9,.]+ \| Daily HB target RM [0-9,.]+ \(≥40% HB ratio & FY27 Basket RM 50–60\)\./,
        `• [Measurable Parameter]: Daily TS target RM ${dailyTargetTs.toLocaleString()} | Daily HB target RM ${dailyTargetHb.toLocaleString()} (≥40% HB ratio & FY27 Basket RM 50–60).`
      )
      .replace(
        /• \[HQ Incentive Tracking\]: Outlet MTD HB is RM [0-9,.]+ \/ RM [0-9,.]+ \([0-9.]+%\), steadily pacing toward the FY2027 Tier 3 incentive \(RM 500\/pax reward\)!/,
        `• [HQ Incentive Tracking]: Outlet MTD HB is RM ${Math.round(sec1Data.mtdHb).toLocaleString()} / RM ${Math.round(sec1Data.targetHb).toLocaleString()} (${sec1Data.mtdHbPct}%), steadily pacing toward the FY2027 Tier 3 incentive (RM 500/pax reward)!`
      );
  }

  const activeStaff = [...staff]
    .filter(s => Number(s.dailyHb || 0) > 0 && !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''))
    .sort((a, b) => Number(b.dailyHb || 0) - Number(a.dailyHb || 0));
  const offDutyStaff = [...staff]
    .filter(s => Number(s.dailyHb || 0) <= 0 && !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''));

  let rankingLines = [];
  activeStaff.forEach((s, idx) => {
    const sHb = Number(s.dailyHb || 0);
    const sHbFormatted = sHb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    if (idx === 0) {
      rankingLines.push(`🥇 1st Place: *${s.name}* (HB RM ${sHbFormatted}) 🌟`);
    } else if (idx === 1) {
      rankingLines.push(`🥈 2nd Place: *${s.name}* (HB RM ${sHbFormatted}) 👏`);
    } else if (idx === 2) {
      rankingLines.push(`🥉 3rd Place: *${s.name}* (HB RM ${sHbFormatted}) 👍`);
    } else {
      rankingLines.push(`• *${s.name}*: HB RM ${sHbFormatted}`);
    }
  });

  if (offDutyStaff.length > 0) {
    const offNames = offDutyStaff.map(s => `*${s.name}*`).join(', ');
    rankingLines.push(`• Off-Duty / Leave: ${offNames} (HB RM 0.00)`);
  }

  const hbRecBlock = featuredModule ? `\n\n💡 *Featured House Brand Clinical Pairing (Clinical Upsell):*\n【${featuredModule.condition}】\n\n• Standard Relief (OTC): ${featuredModule.standardOtc}\n\n• Golden Pairing (HB): ${featuredModule.hbProduct}\n\n• Recommended Dialogue: "${featuredModule.script}"\n\n• Red Flags (Refer Pharmacist): ${featuredModule.redFlags}` : '';

  const sec5Text = `🏆 *Yesterday's House Brand Top Performers:*\n${rankingLines.join('\n')}\n\nThank you all for your hard work and great team coordination yesterday! Every professional clinical pairing genuinely improves customer wellness. Let's keep up the great effort today! 💪🔥${hbRecBlock}`;

  const pmgAppVal = (currentData.pmgApps && currentData.pmgApps[dateIsoKey] !== undefined)
    ? currentData.pmgApps[dateIsoKey]
    : getActivePmgApp(selectedBranch);
  const fs002Val = (currentData.fs002Tests && currentData.fs002Tests[dateIsoKey] !== undefined)
    ? currentData.fs002Tests[dateIsoKey]
    : getActiveFs002(selectedBranch);

  currentBriefingState = {
    dateDisplay,
    dateIsoKey,
    branch: selectedBranch,
    sec1: sec1Data.sec1Text,
    sec2: sec2Val,
    sec3: sec3Val,
    sec4: sec4Val,
    sec5: sec5Text,
    smartDefaults: { sec2: sec2Default, sec3: sec3Default, sec4: sec4Default },
    featuredModule: featuredModule
  };

  const dateDispEl = document.getElementById("briefingDateDisplay");
  if (dateDispEl) dateDispEl.innerText = dateDisplay;
  const branchDispEl = document.getElementById("briefingBranchDisplay");
  if (branchDispEl) branchDispEl.innerText = selectedBranch;
  const appInputEl = document.getElementById("briefingPmgAppInput");
  if (appInputEl) appInputEl.value = pmgAppVal;
  const fs002InputEl = document.getElementById("briefingFs002Input");
  if (fs002InputEl) fs002InputEl.value = fs002Val;

  const sec1El = document.getElementById("briefingSec1Text");
  if (sec1El) sec1El.innerText = sec1Data.sec1Text;
  const sec2El = document.getElementById("briefingSec2Input");
  if (sec2El) sec2El.value = sec2Val;
  const sec3El = document.getElementById("briefingSec3Input");
  if (sec3El) sec3El.value = sec3Val;
  const sec4El = document.getElementById("briefingSec4Input");
  if (sec4El) sec4El.value = sec4Val;
  const sec5El = document.getElementById("briefingSec5Text");
  if (sec5El) sec5El.innerText = sec5Text;

  const select = document.getElementById("briefingHbSelect");
  if (select && window.PMG_CLINICAL_UPSELL_MODULES) {
    select.innerHTML = window.PMG_CLINICAL_UPSELL_MODULES.map(m => `
      <option value="${m.id}" ${featuredModule && featuredModule.id === m.id ? 'selected' : ''}>
        ${m.id}. ${m.condition}
      </option>
    `).join('');
  }

  const modal = document.getElementById("dailyBriefingModal");
  if (modal) {
    modal.style.display = "flex";
    history.pushState({ modal: 'dailyBriefingModal' }, '');
  }
}

function applySmartBriefingTemplate() {
  if (!currentBriefingState || !currentBriefingState.smartDefaults) return;
  const d = currentBriefingState.smartDefaults;
  const s2 = document.getElementById("briefingSec2Input");
  const s3 = document.getElementById("briefingSec3Input");
  const s4 = document.getElementById("briefingSec4Input");
  if (s2) s2.value = d.sec2;
  if (s3) s3.value = d.sec3;
  if (s4) s4.value = d.sec4;
}

function closeDailyBriefingModal(shouldPop = true) {
  const modal = document.getElementById("dailyBriefingModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'dailyBriefingModal') {
    history.back();
  }
}

function changeBriefingHouseBrand(conditionId) {
  if (!window.PMG_CLINICAL_UPSELL_MODULES || !currentBriefingState) return;
  const mod = window.PMG_CLINICAL_UPSELL_MODULES.find(m => String(m.id) === String(conditionId));
  if (!mod) return;

  currentBriefingState.featuredModule = mod;

  const lines = currentBriefingState.sec5.split(/\n+💡 \*(?:Featured House Brand Clinical Pairing|今日门市重点 House Brand 推荐)/);
  const topPart = lines[0].trimEnd();

  const newHbBlock = `\n\n💡 *Featured House Brand Clinical Pairing (Clinical Upsell):*\n【${mod.condition}】\n\n• Standard Relief (OTC): ${mod.standardOtc}\n\n• Golden Pairing (HB): ${mod.hbProduct}\n\n• Recommended Dialogue: "${mod.script}"\n\n• Red Flags (Refer Pharmacist): ${mod.redFlags}`;

  currentBriefingState.sec5 = topPart + newHbBlock;
  document.getElementById("briefingSec5Text").innerText = currentBriefingState.sec5;

  const sec2Area = document.getElementById("briefingSec2Input");
  if (sec2Area) {
    const sec2Lines = sec2Area.value.split('\n');
    const updated = sec2Lines.map(l => {
      if (l.includes('[DPOS Clinical Pairing]') || l.includes('[DPOS 搭配重点]')) {
        return `• [DPOS Clinical Pairing]: (Weekly Focus: ${mod.condition}) For relevant patient consultations, actively recommend ${mod.hbProduct}.`;
      }
      return l;
    });
    sec2Area.value = updated.join('\n');
  }
}

async function saveBriefingPmgApp() {
  if (!currentBriefingState) return;
  const val = Math.max(0, parseInt(document.getElementById("briefingPmgAppInput").value, 10) || 0);
  const fs002El = document.getElementById("briefingFs002Input");
  const hasFs002 = !!fs002El;
  const fs002Val = hasFs002 ? Math.max(0, parseInt(fs002El.value, 10) || 0) : null;
  const dateKey = currentBriefingState.dateIsoKey;
  const branch = currentBriefingState.branch;
  const bKey = findBranchKey(currentData && currentData.summary, branch) || "KOTA SENTOSA";

  try {
    localStorage.setItem("pmg_app_installs_" + bKey + "_" + dateKey, String(val));
    localStorage.setItem("pmg_app_installs_" + bKey, String(val));
    if (hasFs002) {
      localStorage.setItem("pmg_fs002_tests_" + bKey + "_" + dateKey, String(fs002Val));
    }
  } catch (e) {}

  if (!currentData.pmgApps) currentData.pmgApps = {};
  currentData.pmgApps[dateKey] = val;
  if (hasFs002) {
    if (!currentData.fs002Tests) currentData.fs002Tests = {};
    currentData.fs002Tests[dateKey] = fs002Val;
  }

  const reqBody = {
    action: 'saveActionPlan',
    branch: branch,
    plans: currentData.actionPlan || {},
    pmgCount: val,
    date: dateKey
  };
  if (hasFs002) {
    reqBody.fs002Qty = fs002Val;
  }

  try {
    await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(reqBody)
    });
    if (hasFs002) {
      alert(`📱 PMG App (${val}) & 🩸 FS002 (${fs002Val}) saved for ${currentBriefingState.dateDisplay}!`);
    } else {
      alert(`📱 PMG Medicare App count (${val}) saved for ${currentBriefingState.dateDisplay}!`);
    }
  } catch (err) {
    console.warn("Failed to save PMG app / FS002 count to server:", err);
    alert(hasFs002 ? `Saved locally (App: ${val}, FS002: ${fs002Val}). Server update pending.` : `Saved locally (${val}). Server update pending.`);
  }
}

function formatSectionText(raw) {
  if (!raw) return "";
  const cleaned = raw.trim().replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  const lines = cleaned.split('\n');
  const formatted = [];
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i].trim();
    if (!cur) continue;
    if (formatted.length > 0 && /^[•\-\*\d\[]/.test(cur) && formatted[formatted.length - 1] !== "") {
      formatted.push("");
    }
    formatted.push(cur);
  }
  return formatted.join('\n');
}

function copyBriefingMessage() {
  const briefing = window.activeDailyBriefing || currentBriefingState;
  if (!briefing) {
    alert("No daily briefing loaded yet.");
    return;
  }

  const lang = currentDashboardBriefingLang || 'en';
  const t = (typeof getOrGenerateBriefingTranslation === 'function')
    ? getOrGenerateBriefingTranslation(briefing, lang)
    : { sec2: briefing.sec2, sec3: briefing.sec3, sec4: briefing.sec4, sec5: briefing.sec5 };

  const titles = (typeof BRIEFING_TITLES !== 'undefined' && BRIEFING_TITLES[lang]) ? BRIEFING_TITLES[lang] : [
    "1. Specific Direction (S)",
    "2. Measurable Parameter (M)",
    "3. Time-Bound (T)",
    "4. Recognition & Team Encouragement"
  ];
  const branch = (briefing.branch || selectedBranch || "Kota Sentosa").toUpperCase();
  const dateDisplay = briefing.dateDisplay || formatDisplayDate(new Date());

  const divider = "━━━━━━━━━━━━━━━━━━━━━";

  let headerText = `*📊 PMG ${branch} - S.M.A.R.T. DAILY BRIEFING*`;
  if (lang === 'zh') headerText = `*📊 PMG ${branch} 门市 S.M.A.R.T. 晨会简报*`;
  if (lang === 'ms') headerText = `*📊 PMG ${branch} - TAKLIMAT HARIAN S.M.A.R.T.*`;

  let dateLabel = "📅 Date:";
  if (lang === 'zh') dateLabel = "📅 日期:";
  if (lang === 'ms') dateLabel = "📅 Tarikh:";

  let text = `${headerText}\n`;
  text += `${dateLabel} ${dateDisplay}\n\n`;
  text += `${divider}\n\n`;

  text += `*${titles[0]}*\n\n`;
  text += `${t.sec2}\n\n`;
  text += `${divider}\n\n`;

  text += `*${titles[1]}*\n\n`;
  text += `${t.sec3}\n\n`;
  text += `${divider}\n\n`;

  text += `*${titles[2]}*\n\n`;
  text += `${t.sec4}\n\n`;
  text += `${divider}\n\n`;

  text += `*${titles[3]}*\n\n`;
  text += `${t.sec5}\n\n`;
  text += `${divider}\n\n`;

  text += `🔗 *View Live Performance Hub:* ${WEBAPP_LINK}`;

  navigator.clipboard.writeText(text).then(() => {
    alert(`📋 S.M.A.R.T. Daily Briefing copied to clipboard (${lang.toUpperCase()})!\nReady to paste directly into your team chat.`);
  }).catch(e => {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    alert(`📋 S.M.A.R.T. Daily Briefing copied to clipboard (${lang.toUpperCase()})!\nReady to paste directly into your team chat.`);
  });
}

function copyWhatsAppBriefing() {
  openDailyBriefingModal();
}

// ─── GEMINI API KEY MANAGEMENT & TEST ─────────────────────────────────────────
function saveGeminiApiKey(key) {
  if (key && key.trim()) {
    localStorage.setItem('pmg_gemini_key', key.trim());
  } else {
    localStorage.removeItem('pmg_gemini_key');
  }
  updateGeminiBadge();
}

function updateGeminiBadge() {
  const badge = document.getElementById("geminiStatusBadge");
  const input = document.getElementById("geminiApiKeyInput");
  const rawKey = localStorage.getItem('pmg_gemini_key');
  if (input && rawKey && !input.value) {
    input.value = rawKey;
  }
  const keys = getGeminiApiKeys();
  if (badge) {
    if (keys.length > 0) {
      badge.innerText = keys.length > 1 ? `⚡ Gemini 3.5 Active (${keys.length} Keys Pool)` : "⚡ Gemini 3.5 Active";
      badge.style.background = "#dcfce7";
      badge.style.color = "#15803d";
      badge.style.border = "1px solid #86efac";
    } else {
      badge.innerText = "Offline Rule";
      badge.style.background = "#f3f4f6";
      badge.style.color = "#4b5563";
      badge.style.border = "1px solid #d1d5db";
    }
  }
}

async function testGeminiConnection() {
  const input = document.getElementById("geminiApiKeyInput");
  const raw = (input ? input.value : "") || localStorage.getItem('pmg_gemini_key');
  const keys = (raw || '').split(/[\s,;]+/).map(k => k.replace(/['"]/g, '').trim()).filter(k => k.length >= 10);
  if (keys.length === 0) {
    alert("Please paste at least one valid Gemini API key first.\n\nYou can enter multiple keys separated by comma, space, or newline for automatic failover.");
    return;
  }

  const badge = document.getElementById("geminiStatusBadge");
  if (badge) badge.innerText = `Testing ${keys.length} key(s)...`;

  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash'
  ];

  let verifiedCount = 0;
  let activeModel = null;
  let errorReports = [];

  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    let keyOk = false;
    for (const m of candidateModels) {
      try {
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${k}`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'x-goog-api-key': k
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "Respond with 'READY'." }] }]
          })
        });
        if (resp.ok) {
          keyOk = true;
          activeModel = m;
          verifiedCount++;
          break;
        } else {
          const errData = await resp.json().catch(() => ({}));
          errorReports.push(`Key #${i+1} (${k.slice(0, 6)}...): ${errData.error ? errData.error.message : 'HTTP ' + resp.status}`);
        }
      } catch (err) {
        errorReports.push(`Key #${i+1}: ${err.message}`);
      }
    }
  }

  if (verifiedCount > 0) {
    localStorage.setItem('pmg_gemini_key', raw.trim());
    updateGeminiBadge();

    // Auto-sync verified key pool to central backend ScriptProperties so all teammates automatically receive it!
    try {
      fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveGeminiApiKey',
          apiKey: raw.trim(),
          adminUsername: (currentUser && currentUser.username) || 'williamchai',
          role: (currentUser && (currentUser.position || currentUser.role)) || 'Pharmacist'
        })
      }).catch(e => console.warn("Failed to sync gemini key to backend:", e));
    } catch (e) {
      console.warn("Sync error:", e);
    }

    const poolInfo = keys.length > 1
      ? `\n\n🔁 Multi-Key Failover Enabled: ${verifiedCount} of ${keys.length} keys verified and pooled.\nIf Key 1 ever hits rate/quota limits (429), Key 2 automatically takes over without interruption!`
      : `\n\n💡 Pro-tip: You can paste multiple keys separated by comma to enable automatic quota failover.`;
    alert(`✅ Connected to Gemini API successfully!\nActive Engine: ${activeModel}${poolInfo}\n\n🔑 Central Key Sync: Your active key(s) have been synchronized to the backend so all branch teammates can immediately use AI features without manual setup!`);
  } else {
    updateGeminiBadge();
    alert(`❌ Connection failed for all entered keys:\n${errorReports.slice(0, 3).join('\n')}\n\nPlease ensure your API keys are active in Google AI Studio.`);
  }
}

function getConstructiveComment(ts, hb) {
  if (ts === 0) return "Store closed or no data.";
  let hbPct = (hb / ts) * 100;
  if (hbPct >= 45) return `Outstanding HB ratio (${hbPct.toFixed(1)}%)! Maintain this momentum by continuing dual-pairing on all acute consults.`;
  if (hbPct >= 40) return `Solid performance (${hbPct.toFixed(1)}% HB). Push PWP conversions at checkout to break the 45% mark.`;
  return `HB ratio needs attention (${hbPct.toFixed(1)}%). Action: Mandate 1 House Brand recommendation for every symptomatic customer today.`;
}

let currentReportDataModel = null;
let activeReportBlobCache = null;

async function forceUpdatePmgApp() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        try { await r.update(); } catch (e) {}
      }
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch (e) {}
  const base = window.location.href.split('?')[0].split('#')[0];
  window.location.replace(base + '?v=' + Date.now());
}

function openReportModal(type) {
  if (!isManagementOrPharmacist(currentUser)) {
    alert("Access restricted: Reports are only available to Pharmacist and Management.");
    return;
  }
  currentReportType = type;
  resetReportDownloadPreview();
  document.getElementById("reportModal").style.display = "flex";
  history.pushState({ modal: 'reportModal' }, '');
  const content = document.getElementById("reportContent");
  
  selectedBranch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (String(selectedBranch).toUpperCase() === 'ALL') selectedBranch = DEFAULT_BRANCH;

  const branchKey = findBranchKey(currentData.summary, selectedBranch) || "KOTA SENTOSA";
  const targetKey = findBranchKey(currentData.targets, selectedBranch) || "KOTA SENTOSA";
  const summary = currentData.summary[branchKey] || {};
  const targets = currentData.targets[targetKey] || {};
  const historyData = currentData.history || [];
  const staff = archiveAndGetOctoberMtd(currentData.staff || [], summary, currentData.currentDay);
  const ap = currentData.actionPlan || {};

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const todayMyt = parseMytDate(new Date());
  const currentMonth = todayMyt.month;
  const currentYear = todayMyt.year;
  const todayDay = todayMyt.day;

  // Filter history strictly to current month in Malaysia Time
  const currentMonthHistory = historyData.filter(h => {
    const md = parseMytDate(h.date);
    return md && md.month === currentMonth && md.year === currentYear;
  });

  const reportDateDisplay = `${todayDay}-${months[currentMonth].toUpperCase()}-${currentYear}`;

  if (type === 'director') {
    let tsGap = (summary.mtdTs || 0) - (targets.ts || 0);
    let tsPct = targets.ts ? (((summary.mtdTs || 0) / targets.ts) * 100).toFixed(0) : 0;
    let tsLyGap = (summary.mtdTs || 0) - (summary.lyMtd || 0);
    let tsLyGrowth = summary.lyMtd > 0 ? ((((summary.mtdTs || 0) - summary.lyMtd) / summary.lyMtd) * 100).toFixed(1) : 0;
    
    let hbGap = (summary.mtdHb || 0) - (targets.hb || 0);
    let hbPct = targets.hb ? (((summary.mtdHb || 0) / targets.hb) * 100).toFixed(0) : 0;
    let hbLyGap = (summary.mtdHb || 0) - (summary.lyMtdHb || 0);
    let hbLyGrowth = summary.lyMtdHb > 0 ? ((((summary.mtdHb || 0) - summary.lyMtdHb) / summary.lyMtdHb) * 100).toFixed(1) : 0;
    
    let hmGap = (summary.mtdHm || 0) - (targets.hm || 0);
    let hmPct = targets.hm ? (((summary.mtdHm || 0) / targets.hm) * 100).toFixed(0) : 0;
    let hmLyGap = (summary.mtdHm || 0) - (summary.lyMtdHm || 0);
    let hmLyGrowth = summary.lyMtdHm > 0 ? ((((summary.mtdHm || 0) - summary.lyMtdHm) / summary.lyMtdHm) * 100).toFixed(1) : 0;

    const activePmgApp = getActivePmgApp(selectedBranch);
    const mtdPmgApp = getMtdPmgApp(selectedBranch, currentYear, currentMonth, todayDay);
    const activeFs002 = getActiveFs002(selectedBranch);
    const mtdFs002 = getMtdFs002(selectedBranch, currentYear, currentMonth, todayDay);

    const buildDirectorCols = () => {
      const cols = [];
      let startDay, endDay;
      if (todayDay <= 7) {
        startDay = 1;
        endDay = Math.max(3, todayDay);
      } else {
        startDay = todayDay - 6;
        endDay = todayDay;
      }

      for (let d = startDay; d <= endDay; d++) {
        const matched = currentMonthHistory.find(h => {
          const md = parseMytDate(h.date);
          return md && md.day === d;
        });

        const isToday = d === todayDay;
        const colData = matched ? { ...matched } : { ts: 0, hb: 0, hm: 0, cust: 0, pmgApp: 0, fs002: 0 };
        const dayIsoKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const bKey = findBranchKey(currentData.summary, selectedBranch) || "KOTA SENTOSA";
        const storedDayVal = localStorage.getItem("pmg_app_installs_" + bKey + "_" + dayIsoKey);

        let dayAppVal = (currentData.pmgApps && currentData.pmgApps[dayIsoKey] !== undefined)
          ? Number(currentData.pmgApps[dayIsoKey])
          : ((matched && matched.pmgApp !== undefined && matched.pmgApp !== null)
            ? Number(matched.pmgApp)
            : ((storedDayVal !== null && !isNaN(Number(storedDayVal)))
              ? Number(storedDayVal)
              : (isToday ? activePmgApp : 0)));
        colData.pmgApp = dayAppVal;

        const storedFs002Val = localStorage.getItem("pmg_fs002_tests_" + bKey + "_" + dayIsoKey);
        let dayFs002Val = (currentData.fs002Tests && currentData.fs002Tests[dayIsoKey] !== undefined)
          ? Number(currentData.fs002Tests[dayIsoKey])
          : ((matched && matched.fs002 !== undefined && matched.fs002 !== null)
            ? Number(matched.fs002)
            : ((storedFs002Val !== null && !isNaN(Number(storedFs002Val)))
              ? Number(storedFs002Val)
              : (isToday ? activeFs002 : 0)));
        colData.fs002 = dayFs002Val;

        cols.push({
          label: `${d}-${months[currentMonth]}`,
          isLast: isToday,
          hasData: !!matched || isToday,
          data: colData
        });
      }

      return cols;
    };

    const directorCols = buildDirectorCols();
    const reportTitle = `PMG PHARMACY ${selectedBranch.toUpperCase()} - DIRECTORS' DAILY SALES REPORT (${reportDateDisplay})`;

    currentReportDataModel = {
      type: 'director',
      title: reportTitle,
      reportDateDisplay,
      monthLabel: months[currentMonth],
      leftTable1: [
        ["Sales Vs Target", `${tsGap < 0 ? '' : '+'}${formatRM(tsGap)}`, `${tsPct}%`],
        ["Sales Vs LY", `${tsLyGap < 0 ? '' : '+'}${formatRM(tsLyGap)}`, `${tsLyGrowth >= 0 ? '+' : ''}${tsLyGrowth}%`],
        ["HB Vs Target", `${hbGap < 0 ? '' : '+'}${formatRM(hbGap)}`, `${hbPct}%`],
        ["HB Vs LY", `${hbLyGap < 0 ? '' : '+'}${formatRM(hbLyGap)}`, `${hbLyGrowth >= 0 ? '+' : ''}${hbLyGrowth}%`],
        ["HM Vs Target", `${hmGap < 0 ? '' : '+'}${formatRM(hmGap)}`, `${hmPct}%`],
        ["HM Vs LY", `${hmLyGap < 0 ? '' : '+'}${formatRM(hmLyGap)}`, `${hmLyGrowth >= 0 ? '+' : ''}${hmLyGrowth}%`]
      ],
      leftTable2: [
        [{ text: "Total", bold: true }, formatRM(summary.mtdTs), formatRM(summary.lyMtd), formatRM(targets.ts)],
        ["HB", formatRM(summary.mtdHb), formatRM(summary.lyMtdHb || 0), formatRM(targets.hb)],
        ["HM", formatRM(summary.mtdHm), formatRM(summary.lyMtdHm || 0), formatRM(targets.hm)],
        ["Public Medicare App", String(mtdPmgApp), "-", "-"],
        ["FS002 Glucose Test", String(mtdFs002), "-", "-"]
      ],
      actionPlan: [
        { prefix: "Week 1: ", body: ap.w1 || "-" },
        { prefix: "Week 2: ", body: ap.w2 || "-" },
        { prefix: "Week 3: ", body: ap.w3 || "-" },
        { prefix: "Week 4: ", body: ap.w4 || "-" }
      ],
      directorCols: directorCols.map(c => ({
        header: `${c.label}${c.isLast ? ' *' : ''}`,
        isLast: c.isLast,
        ts: c.hasData ? formatRM(c.data.ts) : '-',
        hb: c.hasData ? formatRM(c.data.hb) : '-',
        hbPct: c.hasData && c.data.ts > 0 ? ((c.data.hb / c.data.ts) * 100).toFixed(1) + '%' : '-',
        hm: c.hasData ? formatRM(c.data.hm) : '-',
        hmPct: c.hasData && c.data.ts > 0 ? ((c.data.hm / c.data.ts) * 100).toFixed(1) + '%' : '-',
        cust: c.hasData ? String(c.data.cust) : '-',
        tsBs: c.hasData && c.data.cust > 0 ? formatRM(c.data.ts / c.data.cust) : '-',
        hbBs: c.hasData && c.data.cust > 0 ? formatRM(c.data.hb / c.data.cust) : '-',
        pmgApp: c.hasData ? String(c.data.pmgApp || 0) : '-',
        fs002: c.hasData ? String(c.data.fs002 || 0) : '-',
        comment: c.hasData ? getConstructiveComment(c.data.ts, c.data.hb) : 'Pending daily close'
      }))
    };

    let html = `
    <div class="excel-report" id="captureArea" style="min-width: 860px; width: max-content;">
      <div class="excel-title">${reportTitle}</div>
      
      <div class="excel-grid">
        <div class="excel-col-left">
          <table class="excel-table">
            <tr class="header-blue"><th>Monthly Sales</th><th>Amount</th><th>%</th></tr>
            <tr><td>Sales Vs Target</td><td>${tsGap < 0 ? '' : '+'}${formatRM(tsGap)}</td><td>${tsPct}%</td></tr>
            <tr><td>Sales Vs LY</td><td>${tsLyGap < 0 ? '' : '+'}${formatRM(tsLyGap)}</td><td>${tsLyGrowth >= 0 ? '+' : ''}${tsLyGrowth}%</td></tr>
            <tr><td>HB Vs Target</td><td>${hbGap < 0 ? '' : '+'}${formatRM(hbGap)}</td><td>${hbPct}%</td></tr>
            <tr><td>HB Vs LY</td><td>${hbLyGap < 0 ? '' : '+'}${formatRM(hbLyGap)}</td><td>${hbLyGrowth >= 0 ? '+' : ''}${hbLyGrowth}%</td></tr>
            <tr><td>HM Vs Target</td><td>${hmGap < 0 ? '' : '+'}${formatRM(hmGap)}</td><td>${hmPct}%</td></tr>
            <tr><td>HM Vs LY</td><td>${hmLyGap < 0 ? '' : '+'}${formatRM(hmLyGap)}</td><td>${hmLyGrowth >= 0 ? '+' : ''}${hmLyGrowth}%</td></tr>
          </table>

          <table class="excel-table" style="margin-top:10px;">
            <tr class="header-yellow"><th colspan="4">From 1st to ${reportDateDisplay}</th></tr>
            <tr class="header-yellow"><th></th><th>MTD Sales</th><th>Last Year Sales</th><th>Target</th></tr>
            <tr><td><b>Total</b></td><td>${formatRM(summary.mtdTs)}</td><td>${formatRM(summary.lyMtd)}</td><td>${formatRM(targets.ts)}</td></tr>
            <tr><td>HB</td><td>${formatRM(summary.mtdHb)}</td><td>${formatRM(summary.lyMtdHb || 0)}</td><td>${formatRM(targets.hb)}</td></tr>
            <tr><td>HM</td><td>${formatRM(summary.mtdHm)}</td><td>${formatRM(summary.lyMtdHm || 0)}</td><td>${formatRM(targets.hm)}</td></tr>
            <tr><td>Public Medicare App</td><td>${mtdPmgApp}</td><td>-</td><td>-</td></tr>
            <tr><td>FS002 Glucose Test</td><td>${mtdFs002}</td><td>-</td><td>-</td></tr>
          </table>

          <div class="action-plan-box">
            <b>Action Plan (${months[currentMonth]}):</b><br>
            <b>Week 1:</b> ${ap.w1 || '-'}<br>
            <b>Week 2:</b> ${ap.w2 || '-'}<br>
            <b>Week 3:</b> ${ap.w3 || '-'}<br>
            <b>Week 4:</b> ${ap.w4 || '-'}
          </div>
        </div>

        <div class="excel-col-right">
          <table class="excel-table">
            <tr class="header-blue">
              <th>Metric</th>
              ${directorCols.map(c => `<th class="${c.isLast ? 'header-orange' : ''}">${c.label}${c.isLast ? ' *' : ''}</th>`).join('')}
            </tr>
            <tr><td><b>Total Sales</b></td>${directorCols.map(c => `<td>${c.hasData ? formatRM(c.data.ts) : '-'}</td>`).join('')}</tr>
            <tr><td><b>HB</b></td>${directorCols.map(c => `<td>${c.hasData ? formatRM(c.data.hb) : '-'}</td>`).join('')}</tr>
            <tr><td><b>HB%</b></td>${directorCols.map(c => `<td>${c.hasData && c.data.ts > 0 ? ((c.data.hb/c.data.ts)*100).toFixed(1) + '%' : '-'}</td>`).join('')}</tr>
            <tr><td><b>HM</b></td>${directorCols.map(c => `<td>${c.hasData ? formatRM(c.data.hm) : '-'}</td>`).join('')}</tr>
            <tr><td><b>HM%</b></td>${directorCols.map(c => `<td>${c.hasData && c.data.ts > 0 ? ((c.data.hm/c.data.ts)*100).toFixed(1) + '%' : '-'}</td>`).join('')}</tr>
            <tr><td><b>No. of tranx</b></td>${directorCols.map(c => `<td>${c.hasData ? c.data.cust : '-'}</td>`).join('')}</tr>
            <tr><td><b>Total Sales BS</b></td>${directorCols.map(c => `<td>${c.hasData && c.data.cust > 0 ? formatRM(c.data.ts/c.data.cust) : '-'}</td>`).join('')}</tr>
            <tr><td><b>HB BS</b></td>${directorCols.map(c => `<td>${c.hasData && c.data.cust > 0 ? formatRM(c.data.hb/c.data.cust) : '-'}</td>`).join('')}</tr>
            <tr><td><b>PMG APP</b></td>${directorCols.map(c => `<td>${c.hasData ? (c.data.pmgApp || 0) : '-'}</td>`).join('')}</tr>
            <tr><td><b>FS002 Test</b></td>${directorCols.map(c => `<td>${c.hasData ? (c.data.fs002 || 0) : '-'}</td>`).join('')}</tr>
            <tr class="header-yellow"><td><b>Daily Comment:</b></td>${directorCols.map(c => `<td style="font-size:0.65rem; white-space:normal; text-align:left; max-width:130px; word-wrap:break-word;">${c.hasData ? getConstructiveComment(c.data.ts, c.data.hb) : 'Pending daily close'}</td>`).join('')}</tr>
          </table>
        </div>
      </div>
    </div>`;
    content.innerHTML = html;
  } 
  else if (type === 'teammates') {
    const fullMonths = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
    const curMonShort = months[currentMonth] || "MTD";
    const curMonFull = fullMonths[currentMonth] || "MONTHLY";
    const daysInMonth = currentData.daysInMonth || 31;
    const currentDay = Math.min(daysInMonth, Math.max(1, todayDay));
    const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
    const reportTitle = `PMG ${selectedBranch.toUpperCase()} - TEAMMATE ${curMonFull} TARGET ACHIEVEMENT & DAILY RUN-RATE (${reportDateDisplay})`;

    let html = `
    <div class="excel-report" id="captureArea" style="min-width: 860px; width: max-content;">
      <div class="excel-title">${reportTitle}</div>
      <table class="excel-table">
        <tr class="header-red">
          <th style="text-align:left;">Teammate Name</th>
          <th>Cust</th>
          <th>${curMonShort} MTD Sales</th>
          <th>${curMonShort} TS Target</th>
          <th>Daily TS Quota (${remainingDays}d left)</th>
          <th>${curMonShort} MTD HB</th>
          <th>${curMonShort} HB Target</th>
          <th>Daily HB Quota (${remainingDays}d left)</th>
          <th>HB %</th>
        </tr>`;
    
    let totalCust = 0, totalOctTs = 0, totalOctHb = 0, totalTargetTs = 0, totalTargetHb = 0;
    let totalDailyQuotaTs = 0, totalDailyQuotaHb = 0;
    const modelRows = [];
    const branchAlCov = (typeof computeBranchAlCoverageSummary === 'function')
      ? computeBranchAlCoverageSummary(staff, targets, daysInMonth, currentDay)
      : null;

    staff.forEach(s => {
      const baseTsTarget = Math.round((s.targetTs || 0) * daysInMonth);
      const baseHbTarget = Math.round((s.targetHb || 0) * daysInMonth);
      const baseHmTarget = Math.round((s.targetHm || 0) * daysInMonth);
      const alInfo = (typeof getStaffAlForPerson === 'function') ? getStaffAlForPerson(s) : { monthlyAl: 0, upcomingAl: 0 };
      const wd = (typeof calculatePersonalWorkingDays === 'function')
        ? calculatePersonalWorkingDays(daysInMonth, currentDay, alInfo.monthlyAl, alInfo.upcomingAl)
        : { baseMonthWorkDays: daysInMonth, netMonthWorkDays: daysInMonth, netRemWorkDays: remainingDays, monthlyAl: 0 };
      const adj = (typeof computeAlAdjustedTargets === 'function')
        ? computeAlAdjustedTargets(baseTsTarget, baseHbTarget, baseHmTarget, wd)
        : { adjTsTarget: baseTsTarget, adjHbTarget: baseHbTarget };

      const octTotalTsTarget = adj.adjTsTarget;
      const octTotalHbTarget = adj.adjHbTarget;
      const effShiftsLeft = wd.netRemWorkDays > 0 ? wd.netRemWorkDays : remainingDays;
      const dailyQuotaTs = Math.max(0, (octTotalTsTarget - s.octMtdTs) / effShiftsLeft);
      const dailyQuotaHb = Math.max(0, (octTotalHbTarget - s.octMtdHb) / effShiftsLeft);
      const hbPct = s.octMtdTs > 0 ? ((s.octMtdHb / s.octMtdTs) * 100).toFixed(1) : "0.0";
      const mtdBs = (s.octMtdCust || 0) > 0 ? (s.octMtdTs / s.octMtdCust) : 0;
      const roleSubText = `${s.role || 'Staff'} • BS RM ${mtdBs.toFixed(0)}${alInfo.monthlyAl > 0 ? ` • ${alInfo.monthlyAl}d AL` : ''}`;
      const unitLabel = alInfo.monthlyAl > 0 ? '/shift' : '/day';
      
      totalCust += s.octMtdCust || 0;
      totalOctTs += s.octMtdTs;
      totalOctHb += s.octMtdHb;
      totalTargetTs += octTotalTsTarget;
      totalTargetHb += octTotalHbTarget;
      totalDailyQuotaTs += dailyQuotaTs;
      totalDailyQuotaHb += dailyQuotaHb;

      modelRows.push({
        name: s.name || '-',
        role: roleSubText,
        cust: String(s.octMtdCust || 0),
        mtdTs: formatRM(s.octMtdTs),
        targetTs: formatRM(octTotalTsTarget) + (alInfo.monthlyAl > 0 ? ' (AL)' : ''),
        dailyQuotaTs: `${formatRM(dailyQuotaTs)}${unitLabel}`,
        mtdHb: formatRM(s.octMtdHb),
        targetHb: formatRM(octTotalHbTarget) + (alInfo.monthlyAl > 0 ? ' (AL)' : ''),
        dailyQuotaHb: `${formatRM(dailyQuotaHb)}${unitLabel}`,
        hbPct: `${hbPct}%`
      });

      html += `<tr>
        <td style="text-align:left;"><b>${s.name}</b><br><span style="font-size:0.6rem; color:#666;">${roleSubText}</span></td>
        <td>${s.octMtdCust || 0}</td>
        <td>${formatRM(s.octMtdTs)}</td>
        <td>${formatRM(octTotalTsTarget)}${alInfo.monthlyAl > 0 ? '<br><span style="font-size:0.58rem; color:#92400e;">(AL-Adj)</span>' : ''}</td>
        <td style="color:#c62828; font-weight:bold;">${formatRM(dailyQuotaTs)}${unitLabel}</td>
        <td>${formatRM(s.octMtdHb)}</td>
        <td>${formatRM(octTotalHbTarget)}${alInfo.monthlyAl > 0 ? '<br><span style="font-size:0.58rem; color:#92400e;">(AL-Adj)</span>' : ''}</td>
        <td style="color:#00796b; font-weight:bold;">${formatRM(dailyQuotaHb)}${unitLabel}</td>
        <td style="${Number(hbPct) < 40 && s.octMtdTs > 0 ? 'color:#dc2626; font-weight:bold;' : ''}">${hbPct}%</td>
      </tr>`;
    });

    const storeTargetTs = targets.ts || totalTargetTs;
    const storeTargetHb = targets.hb || totalTargetHb;
    const storeQuotaTs = Math.max(0, (storeTargetTs - (summary.mtdTs || totalOctTs)) / remainingDays);
    const storeQuotaHb = Math.max(0, (storeTargetHb - (summary.mtdHb || totalOctHb)) / remainingDays);
    const outletHbPct = (summary.mtdTs || totalOctTs) > 0 ? (((summary.mtdHb || totalOctHb) / (summary.mtdTs || totalOctTs)) * 100).toFixed(1) : "0.0";
    const alFooterNote = (branchAlCov && branchAlCov.totalAlDays > 0)
      ? ` (Incl. ${branchAlCov.totalAlDays}d team AL shared across active shifts)`
      : '';

    currentReportDataModel = {
      type: 'teammates',
      title: reportTitle,
      headers: [
        "Teammate Name",
        "Cust",
        `${curMonShort} MTD Sales`,
        `${curMonShort} TS Target`,
        `Shift TS Quota (${remainingDays}d left)`,
        `${curMonShort} MTD HB`,
        `${curMonShort} HB Target`,
        `Shift HB Quota (${remainingDays}d left)`,
        "HB %"
      ],
      rows: modelRows,
      footer: {
        label: `OUTLET CUMULATIVE${alFooterNote}`,
        cust: String(summary.mtdCust || totalCust),
        mtdTs: formatRM(summary.mtdTs || totalOctTs),
        targetTs: formatRM(storeTargetTs),
        dailyQuotaTs: `${formatRM(storeQuotaTs)}/day`,
        mtdHb: formatRM(summary.mtdHb || totalOctHb),
        targetHb: formatRM(storeTargetHb),
        dailyQuotaHb: `${formatRM(storeQuotaHb)}/day`,
        hbPct: `${outletHbPct}%`
      }
    };

    html += `<tr style="background:#f5f5f5; font-weight:bold;">
      <td style="text-align:left;">OUTLET CUMULATIVE${alFooterNote}</td>
      <td>${summary.mtdCust || totalCust}</td>
      <td>${formatRM(summary.mtdTs || totalOctTs)}</td>
      <td>${formatRM(storeTargetTs)}</td>
      <td style="color:#c62828;">${formatRM(storeQuotaTs)}/day</td>
      <td>${formatRM(summary.mtdHb || totalOctHb)}</td>
      <td>${formatRM(storeTargetHb)}</td>
      <td style="color:#00796b;">${formatRM(storeQuotaHb)}/day</td>
      <td>${outletHbPct}%</td>
    </tr>`;
    
    html += `</table></div>`;
    content.innerHTML = html;
  }

  // Pre-build Ultra-HD PNG synchronously (<15ms) so Download & Share buttons respond with 0ms gesture delay
  try {
    buildReportExportSynchronously();
  } catch (preErr) {
    console.warn("Report pre-render notice:", preErr);
  }
}

function formatRM(num) {
  return "RM " + Number(num).toLocaleString('en-US', {minimumFractionDigits: 0, maximumFractionDigits: 0});
}

function resetReportDownloadPreview() {
  if (activeReportBlobCache && activeReportBlobCache.blobUrl) {
    try { URL.revokeObjectURL(activeReportBlobCache.blobUrl); } catch (e) {}
  }
  activeReportBlobCache = null;
  const previewBox = document.getElementById("reportDownloadPreviewBox");
  if (previewBox) previewBox.style.display = "none";
  const previewImg = document.getElementById("reportGeneratedPreviewImg");
  if (previewImg) previewImg.removeAttribute("src");
}

function closeReportModal(shouldPop = true) {
  document.getElementById("reportModal").style.display = "none";
  resetReportDownloadPreview();
  if (shouldPop && history.state && history.state.modal === 'reportModal') {
    history.back();
  }
}

function buildReportFileName() {
  const cleanBranch = String(selectedBranch || DEFAULT_BRANCH).trim().replace(/[^a-zA-Z0-9]+/g, "_");
  const reportSlug = currentReportType === "director" ? "Director_7Day_Report" : "Teammate_Gap_Report";
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const md = parseMytDate(new Date());
  const datePart = md ? `${String(md.day).padStart(2, "0")}-${months[md.month]}-${md.year}` : "Latest";
  return `PMG_${cleanBranch}_${reportSlug}_${datePart}.png`;
}

// ─── ZERO-DEPENDENCY SYNCHRONOUS NATIVE 2D CANVAS REPORT RENDERER ───────────
function wrapTextLines2D(ctx, text, maxWidth) {
  const rawParagraphs = String(text === undefined || text === null ? "" : text).split("\n");
  const lines = [];
  for (const para of rawParagraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = currentLine + " " + words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }
  return lines.length > 0 ? lines : [""];
}

function drawTable2D(ctx, startX, startY, colWidths, rows, dryRun) {
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  let curY = startY;
  const padX = 7;
  const padY = 6;

  for (const row of rows) {
    if (row.fullSpanText !== undefined) {
      const fontSize = row.fontSize || 12;
      const lineHeight = Math.round(fontSize * 1.35);
      ctx.font = `${row.bold !== false ? "bold " : ""}${fontSize}px Arial, sans-serif`;
      const lines = wrapTextLines2D(ctx, row.fullSpanText, totalWidth - padX * 2);
      const rowH = Math.max(row.minHeight || 28, lines.length * lineHeight + padY * 2);

      if (!dryRun) {
        ctx.fillStyle = row.bg || "#ffffff";
        ctx.fillRect(startX, curY, totalWidth, rowH);
        ctx.strokeStyle = "#cccccc";
        ctx.lineWidth = 1;
        ctx.strokeRect(startX + 0.5, curY + 0.5, totalWidth - 1, rowH - 1);

        ctx.fillStyle = row.color || "#000000";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        const blockH = lines.length * lineHeight;
        let ty = curY + (rowH - blockH) / 2 + lineHeight / 2;
        for (const ln of lines) {
          ctx.fillText(ln, startX + totalWidth / 2, ty);
          ty += lineHeight;
        }
      }
      curY += rowH;
      continue;
    }

    const cells = row.cells || [];
    const prepared = cells.map((rawCell, idx) => {
      const cell = (rawCell && typeof rawCell === "object" && !Array.isArray(rawCell)) ? rawCell : { text: String(rawCell ?? "") };
      const cw = colWidths[idx] || 100;
      const fontSize = cell.fontSize || row.fontSize || 12;
      const isBold = cell.bold !== undefined ? cell.bold : !!row.bold;
      const lineHeight = Math.round(fontSize * 1.32);

      if (cell.subtitle !== undefined) {
        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
        const mainLines = wrapTextLines2D(ctx, cell.text, cw - padX * 2);
        const subFontSize = 10;
        const subLineH = 13;
        ctx.font = `${subFontSize}px Arial, sans-serif`;
        const subLines = wrapTextLines2D(ctx, cell.subtitle, cw - padX * 2);
        const contentH = mainLines.length * lineHeight + 2 + subLines.length * subLineH;
        return { cell, cw, fontSize, isBold, lineHeight, mainLines, subLines, subFontSize, subLineH, contentH };
      } else {
        ctx.font = `${isBold ? "bold " : ""}${fontSize}px Arial, sans-serif`;
        const lines = wrapTextLines2D(ctx, cell.text, cw - padX * 2);
        const contentH = lines.length * lineHeight;
        return { cell, cw, fontSize, isBold, lineHeight, lines, contentH };
      }
    });

    const maxContentH = prepared.reduce((m, p) => Math.max(m, p.contentH), 0);
    const rowH = Math.max(row.minHeight || 28, maxContentH + padY * 2);

    if (!dryRun) {
      let cx = startX;
      prepared.forEach((p, idx) => {
        const bg = p.cell.bg || row.bg || "#ffffff";
        ctx.fillStyle = bg;
        ctx.fillRect(cx, curY, p.cw, rowH);
        ctx.strokeStyle = "#cccccc";
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, curY + 0.5, p.cw - 1, rowH - 1);

        const align = p.cell.align || (idx === 0 ? (row.firstColAlign || "left") : "center");
        const valign = p.cell.valign || row.valign || "middle";
        const tx = align === "left" ? (cx + padX) : (align === "right" ? (cx + p.cw - padX) : (cx + p.cw / 2));
        ctx.textAlign = align;

        if (p.subLines) {
          ctx.textBaseline = "top";
          let ty = valign === "top" ? (curY + padY) : (curY + (rowH - p.contentH) / 2);
          ctx.font = `bold ${p.fontSize}px Arial, sans-serif`;
          ctx.fillStyle = p.cell.color || row.color || "#000000";
          for (const ln of p.mainLines) {
            ctx.fillText(ln, tx, ty);
            ty += p.lineHeight;
          }
          ty += 2;
          ctx.font = `${p.subFontSize}px Arial, sans-serif`;
          ctx.fillStyle = "#666666";
          for (const sln of p.subLines) {
            ctx.fillText(sln, tx, ty);
            ty += p.subLineH;
          }
        } else {
          ctx.font = `${p.isBold ? "bold " : ""}${p.fontSize}px Arial, sans-serif`;
          ctx.fillStyle = p.cell.color || row.color || "#000000";
          ctx.textBaseline = "top";
          let ty = valign === "top" ? (curY + padY) : (curY + (rowH - p.contentH) / 2);
          for (const ln of p.lines) {
            ctx.fillText(ln, tx, ty);
            ty += p.lineHeight;
          }
        }
        cx += p.cw;
      });
    }

    curY += rowH;
  }

  return { bottomY: curY, totalWidth };
}

function renderReportCanvasNative(model) {
  if (!model) throw new Error("No report data loaded");

  const padOuter = 20;
  const scale = 2.2;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const drawPass = (dryRun, totalW, totalH) => {
    if (!dryRun) {
      canvas.width = Math.ceil(totalW * scale);
      canvas.height = Math.ceil(totalH * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, totalW, totalH);

      ctx.font = "bold 16px Arial, sans-serif";
      ctx.fillStyle = "#000000";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(model.title, totalW / 2, padOuter);
    }

    const contentTopY = padOuter + 32;

    if (model.type === "director") {
      const leftW = 340;
      const gap = 18;
      const leftCol1Widths = [138, 122, 80];
      const leftRows1 = [
        { bg: "#c9daf8", bold: true, firstColAlign: "center", cells: ["Monthly Sales", "Amount", "%"] },
        ...model.leftTable1.map(r => ({ cells: r }))
      ];
      const t1 = drawTable2D(ctx, padOuter, contentTopY, leftCol1Widths, leftRows1, dryRun);

      const leftCol2Widths = [96, 82, 82, 80];
      const leftRows2 = [
        { bg: "#fff2cc", bold: true, fullSpanText: `From 1st to ${model.reportDateDisplay}` },
        { bg: "#fff2cc", bold: true, firstColAlign: "center", fontSize: 11, cells: ["", "MTD Sales", "Last Year Sales", "Target"] },
        ...model.leftTable2.map(r => ({ fontSize: 11.5, cells: r }))
      ];
      const t2 = drawTable2D(ctx, padOuter, t1.bottomY + 12, leftCol2Widths, leftRows2, dryRun);

      // Action Plan Green Box
      const apX = padOuter;
      const apY = t2.bottomY + 12;
      const apPad = 10;
      const apLineH = 17;
      ctx.font = "12px Arial, sans-serif";
      const apWrappedItems = model.actionPlan.map(item => {
        const fullStr = item.prefix + item.body;
        return { prefix: item.prefix, lines: wrapTextLines2D(ctx, fullStr, leftW - apPad * 2) };
      });
      const totalApLines = 1 + apWrappedItems.reduce((acc, it) => acc + it.lines.length, 0);
      const apH = apPad * 2 + totalApLines * apLineH + 4;

      if (!dryRun) {
        ctx.fillStyle = "#d9ead3";
        ctx.fillRect(apX, apY, leftW, apH);
        ctx.strokeStyle = "#93c47d";
        ctx.lineWidth = 1;
        ctx.strokeRect(apX + 0.5, apY + 0.5, leftW - 1, apH - 1);

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#274e13";
        let curApY = apY + apPad;
        ctx.font = "bold 12px Arial, sans-serif";
        ctx.fillText(`Action Plan (${model.monthLabel}):`, apX + apPad, curApY);
        curApY += apLineH + 2;

        for (const it of apWrappedItems) {
          it.lines.forEach((ln, lIdx) => {
            if (lIdx === 0 && ln.startsWith(it.prefix)) {
              ctx.font = "bold 12px Arial, sans-serif";
              ctx.fillText(it.prefix, apX + apPad, curApY);
              const pWidth = ctx.measureText(it.prefix).width;
              ctx.font = "12px Arial, sans-serif";
              ctx.fillText(ln.slice(it.prefix.length), apX + apPad + pWidth, curApY);
            } else {
              ctx.font = "12px Arial, sans-serif";
              ctx.fillText(ln, apX + apPad, curApY);
            }
            curApY += apLineH;
          });
        }
      }
      const leftBottomY = apY + apH;

      // Right 7-Day Table
      const rightX = padOuter + leftW + gap;
      const dayCols = model.directorCols || [];
      const dayColWidth = 124;
      const rightColWidths = [110, ...dayCols.map(() => dayColWidth)];

      const rightRows = [
        {
          bg: "#c9daf8",
          bold: true,
          firstColAlign: "center",
          cells: [
            "Metric",
            ...dayCols.map(c => ({
              text: c.header,
              bold: true,
              bg: c.isLast ? "#fce5cd" : "#c9daf8",
              color: c.isLast ? "#c62828" : "#000000"
            }))
          ]
        },
        { cells: [{ text: "Total Sales", bold: true }, ...dayCols.map(c => c.ts)] },
        { cells: [{ text: "HB", bold: true }, ...dayCols.map(c => c.hb)] },
        { cells: [{ text: "HB%", bold: true }, ...dayCols.map(c => c.hbPct)] },
        { cells: [{ text: "HM", bold: true }, ...dayCols.map(c => c.hm)] },
        { cells: [{ text: "HM%", bold: true }, ...dayCols.map(c => c.hmPct)] },
        { cells: [{ text: "No. of tranx", bold: true }, ...dayCols.map(c => c.cust)] },
        { cells: [{ text: "Total Sales BS", bold: true }, ...dayCols.map(c => c.tsBs)] },
        { cells: [{ text: "HB BS", bold: true }, ...dayCols.map(c => c.hbBs)] },
        { cells: [{ text: "PMG APP", bold: true }, ...dayCols.map(c => c.pmgApp)] },
        { cells: [{ text: "FS002 Test", bold: true }, ...dayCols.map(c => c.fs002)] },
        {
          bg: "#fff2cc",
          valign: "top",
          cells: [
            { text: "Daily Comment:", bold: true, align: "left", valign: "top" },
            ...dayCols.map(c => ({
              text: c.comment,
              fontSize: 10.5,
              align: "left",
              valign: "top"
            }))
          ]
        }
      ];

      const rt = drawTable2D(ctx, rightX, contentTopY, rightColWidths, rightRows, dryRun);
      const calcW = rightX + rt.totalWidth + padOuter;
      const calcH = Math.max(leftBottomY, rt.bottomY) + padOuter;
      return { width: calcW, height: calcH };
    } else {
      // Teammates Gap Report
      const colWidths = [196, 58, 110, 110, 150, 110, 110, 150, 68];
      const rows = [
        {
          bg: "#8e24aa",
          color: "#ffffff",
          bold: true,
          firstColAlign: "left",
          fontSize: 11.5,
          minHeight: 34,
          cells: model.headers
        },
        ...(model.rows || []).map(r => ({
          minHeight: 40,
          cells: [
            { text: r.name, subtitle: r.role, align: "left" },
            r.cust,
            r.mtdTs,
            r.targetTs,
            { text: r.dailyQuotaTs, bold: true, color: "#c62828" },
            r.mtdHb,
            r.targetHb,
            { text: r.dailyQuotaHb, bold: true, color: "#00796b" },
            r.hbPct
          ]
        })),
        {
          bg: "#f5f5f5",
          bold: true,
          minHeight: 32,
          cells: [
            { text: model.footer.label, bold: true, align: "left" },
            model.footer.cust,
            model.footer.mtdTs,
            model.footer.targetTs,
            { text: model.footer.dailyQuotaTs, bold: true, color: "#c62828" },
            model.footer.mtdHb,
            model.footer.targetHb,
            { text: model.footer.dailyQuotaHb, bold: true, color: "#00796b" },
            model.footer.hbPct
          ]
        }
      ];

      const tt = drawTable2D(ctx, padOuter, contentTopY, colWidths, rows, dryRun);
      return { width: padOuter * 2 + tt.totalWidth, height: tt.bottomY + padOuter };
    }
  };

  const measured = drawPass(true, 1200, 800);
  drawPass(false, measured.width, measured.height);
  return canvas;
}

function buildReportExportSynchronously() {
  if (activeReportBlobCache && activeReportBlobCache.blob && activeReportBlobCache.type === currentReportType) {
    return activeReportBlobCache;
  }

  const canvas = renderReportCanvasNative(currentReportDataModel);
  const dataUrl = canvas.toDataURL("image/png");
  const base64Part = dataUrl.split(",")[1];
  const byteStr = atob(base64Part);
  const bytes = new Uint8Array(byteStr.length);
  for (let i = 0; i < byteStr.length; i++) {
    bytes[i] = byteStr.charCodeAt(i);
  }

  const fileName = buildReportFileName();
  const blob = new Blob([bytes], { type: "image/png" });
  const blobUrl = URL.createObjectURL(blob);
  let file = null;
  try {
    file = new File([blob], fileName, { type: "image/png" });
  } catch (e) {}

  activeReportBlobCache = {
    type: currentReportType,
    dataUrl,
    blob,
    blobUrl,
    file,
    fileName
  };
  return activeReportBlobCache;
}

function showReportPreviewBanner(exportObj, statusMsg) {
  const previewBox = document.getElementById("reportDownloadPreviewBox");
  const statusEl = document.getElementById("reportDownloadStatusText");
  const directLink = document.getElementById("reportDirectDownloadLink");
  const previewImg = document.getElementById("reportGeneratedPreviewImg");

  if (statusEl && statusMsg) statusEl.innerText = statusMsg;
  if (directLink) {
    // Use compact dataUrl (<200KB) on backup anchor so even Android WebViews without blob: support save cleanly
    directLink.href = exportObj.dataUrl || exportObj.blobUrl;
    directLink.download = exportObj.fileName;
  }
  if (previewImg) {
    previewImg.src = exportObj.blobUrl || exportObj.dataUrl;
  }
  if (previewBox) {
    previewBox.style.display = "block";
    try {
      previewBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (e) {}
  }
}

function downloadReportAsImage() {
  const btn = document.getElementById("btnDownloadReportPng") || document.querySelector("#reportModal button[onclick*='downloadReportAsImage']");
  try {
    // 100% Synchronous (<15ms) — preserves mobile/PWA user gesture activation!
    const exportObj = buildReportExportSynchronously();

    // Trigger immediate browser download
    const link = document.createElement("a");
    link.href = exportObj.blobUrl;
    link.download = exportObj.fileName;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
    }, 1500);

    showReportPreviewBanner(
      exportObj,
      `✅ ${exportObj.fileName} ready! If using an installed phone app, you can also tap "📤 Share / WhatsApp" or long-press the image below:`
    );

    if (btn) {
      btn.innerText = "✅ Downloaded PNG!";
      setTimeout(() => {
        if (btn) btn.innerText = "📸 Download Ultra-HD PNG";
      }, 2000);
    }

    // On iOS Standalone Home Screen PWA where <a download> is silently ignored, also open native Save Image sheet
    const isStandalone = window.matchMedia && window.matchMedia("(display-mode: standalone)").matches;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent || "");
    if (isStandalone && isIOS && exportObj.file && navigator.canShare && navigator.canShare({ files: [exportObj.file] })) {
      navigator.share({ files: [exportObj.file], title: exportObj.fileName }).catch(() => {});
    }
  } catch (err) {
    console.error("Report PNG export error:", err);
    alert("Failed to export report PNG: " + (err && err.message ? err.message : "Please try again."));
    if (btn) btn.innerText = "📸 Download Ultra-HD PNG";
  }
}

function shareReportAsImage() {
  try {
    // 100% Synchronous before navigator.share() so mobile OS never rejects user gesture!
    const exportObj = buildReportExportSynchronously();
    showReportPreviewBanner(
      exportObj,
      `✅ ${exportObj.fileName} ready! Choose WhatsApp / Chat / Save to Device:`
    );

    if (exportObj.file && navigator.canShare && navigator.canShare({ files: [exportObj.file] })) {
      navigator.share({
        title: exportObj.fileName.replace(/\.png$/i, "").replace(/_/g, " "),
        files: [exportObj.file]
      }).catch((err) => {
        if (err && err.name !== "AbortError") {
          console.warn("Share sheet notice:", err);
        }
      });
    } else {
      downloadReportAsImage();
    }
  } catch (err) {
    console.error("Share report error:", err);
    alert("Could not share image: " + (err && err.message ? err.message : "Please use the preview box to save."));
  }
}

// ─── PMG HOUSE BRAND 220+ CATALOG VIEWER & SEARCH ─────────────────────────────
let currentHbFilterBrand = 'ALL';

function openHouseBrandModal() {
  const modal = document.getElementById("houseBrandModal");
  if (!modal) return;
  modal.style.display = "flex";
  history.pushState({ page: 'hbModal' }, '');
  renderHbChips();
  filterHouseBrands();
}

function closeHouseBrandModal(fromPopState = false) {
  const modal = document.getElementById("houseBrandModal");
  if (modal) modal.style.display = "none";
  if (!fromPopState && history.state && history.state.page === 'hbModal') {
    history.back();
  }
}

function renderHbChips() {
  const chipsContainer = document.getElementById("hbCategoryChips");
  if (!chipsContainer) return;
  const popularBrands = [
    { label: "All (221)", val: "ALL" },
    { label: "Nutribridge", val: "Nutribridge" },
    { label: "JH Nutrition", val: "JH Nutrition" },
    { label: "Livemore", val: "Livemore" },
    { label: "VK Dermsolve", val: "VK Dermsolve" },
    { label: "V-Infinity", val: "V-Infinity" },
    { label: "Denticlear", val: "Denticlear" },
    { label: "Medicplast", val: "Medicplast" },
    { label: "Joint & Bone", val: "Joint & Bone" },
    { label: "Cardiovascular", val: "Cardiovascular" },
    { label: "Digestive & Gut", val: "Digestive & Gut" },
    { label: "Immunity", val: "Immunity & Respiratory" },
    { label: "Pediatric", val: "Pediatric" }
  ];

  chipsContainer.innerHTML = popularBrands.map(b => {
    const isActive = currentHbFilterBrand === b.val;
    const bg = isActive ? "#0d9488" : "#f0fdfa";
    const color = isActive ? "#ffffff" : "#0f766e";
    const border = isActive ? "1px solid #0d9488" : "1px solid #99f6e4";
    return `<button type="button" onclick="setHbFilterChip('${b.val}')" style="background:${bg}; color:${color}; border:${border}; border-radius:16px; padding:3px 10px; cursor:pointer; font-weight:bold; font-size:0.7rem;">${b.label}</button>`;
  }).join("");
}

function setHbFilterChip(val) {
  currentHbFilterBrand = val;
  renderHbChips();
  filterHouseBrands();
}

function filterHouseBrands() {
  const query = (document.getElementById("hbSearchInput")?.value || "").toLowerCase().trim();
  const listContainer = document.getElementById("hbProductsList");
  if (!listContainer) return;

  const catalog = (typeof window !== 'undefined' && window.PMG_HOUSE_BRANDS_CATALOG) || [];
  if (catalog.length === 0) {
    listContainer.innerHTML = `<div style="text-align:center; padding:20px; color:#666;">Catalog loading or not available.</div>`;
    return;
  }

  const filtered = catalog.filter(p => {
    if (currentHbFilterBrand !== 'ALL') {
      const matchBrand = p.brand === currentHbFilterBrand;
      const matchIndication = (p.indication || []).some(ind => ind.toLowerCase().includes(currentHbFilterBrand.toLowerCase()));
      if (!matchBrand && !matchIndication) return false;
    }

    if (query) {
      const titleMatch = (p.title || "").toLowerCase().includes(query);
      const summaryMatch = (p.summary || "").toLowerCase().includes(query);
      const indMatch = (p.indication || []).some(ind => ind.toLowerCase().includes(query));
      const brandMatch = (p.brand || "").toLowerCase().includes(query);
      return titleMatch || summaryMatch || indMatch || brandMatch;
    }

    return true;
  });

  const badge = document.getElementById("hbTotalBadge");
  if (badge) badge.innerText = `${filtered.length} / ${catalog.length} Products`;

  if (filtered.length === 0) {
    listContainer.innerHTML = `
      <div style="text-align:center; padding:30px 10px; color:#888;">
        <div style="font-size:2rem; margin-bottom:8px;">🔍</div>
        <div>No House Brand products found matching "<b>${query}</b>".</div>
        <div style="font-size:0.75rem; margin-top:4px;">Try searching by general indication e.g. "gastric", "milk", "joint", or "nerve".</div>
      </div>
    `;
    return;
  }

  listContainer.innerHTML = filtered.map(p => {
    const tagsList = p.tags || p.indication || [];
    const tagsHtml = tagsList.map(t => 
      `<span style="background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px; font-size:0.65rem; font-weight:600;">${t}</span>`
    ).join(" ");

    const ingredientsHtml = p.ingredients ? `<div style="font-size: 0.74rem; color: #0d9488; margin-top: 4px; line-height: 1.35;"><b>🧪 Active Formulation:</b> ${p.ingredients}</div>` : '';
    const indicationHtml = p.clinicalIndication ? `<div style="font-size: 0.73rem; color: #334155; margin-top: 3px; line-height: 1.35;"><b>🩺 Clinical Indication:</b> ${p.clinicalIndication}</div>` : '';
    const packHtml = p.packSize ? `<span style="background:#f1f5f9; color:#475569; padding:2px 6px; border-radius:4px; font-size:0.65rem;">📦 ${p.packSize}</span>` : '';
    const malHtml = p.mal ? `<span style="background:#fef3c7; color:#92400e; padding:2px 6px; border-radius:4px; font-size:0.65rem; font-weight:600;">${p.mal}</span>` : '';

    return `
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; box-shadow: 0 1px 2px rgba(0,0,0,0.04);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
          <div>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              <span style="font-size:0.65rem; font-weight:bold; color:#0f766e; background:#ccfbf1; padding:2px 6px; border-radius:4px; text-transform:uppercase;">${p.brand}</span>
              ${packHtml}
              ${malHtml}
            </div>
            <h4 style="margin: 4px 0 2px 0; font-size: 0.92rem; color: #1e293b; font-weight: 700;">${p.title}</h4>
          </div>
          <a href="${p.link}" target="_blank" rel="noopener noreferrer" style="font-size:0.7rem; color:#0d9488; text-decoration:none; font-weight:bold; white-space:nowrap; border:1px solid #99f6e4; padding:2px 7px; border-radius:6px; background:#f0fdfa;">
            Official ↗
          </a>
        </div>
        ${ingredientsHtml}
        ${indicationHtml}
        <div style="font-size: 0.74rem; color: #64748b; line-height: 1.35; margin: 4px 0 6px 0;">
          ${p.summary}
        </div>
        <div style="display: flex; gap: 4px; flex-wrap: wrap;">
          ${tagsHtml}
        </div>
      </div>
    `;
  }).join("");
}

// ─── MOBILE GESTURE & BACK NAVIGATION HANDLER ───────────────────────────────
window.addEventListener('popstate', (e) => {
  const reportModal = document.getElementById("reportModal");
  const actionPlanModal = document.getElementById("actionPlanModal");
  const houseBrandModal = document.getElementById("houseBrandModal");
  const dailyBriefingModal = document.getElementById("dailyBriefingModal");
  const briefingReadRecordModal = document.getElementById("briefingReadRecordModal");
  const signupBox = document.getElementById("signupBox");

  let modalClosed = false;
  if (reportModal && reportModal.style.display === "flex") {
    closeReportModal(false);
    modalClosed = true;
  }
  if (actionPlanModal && actionPlanModal.style.display === "flex") {
    closeActionPlanModal(false);
    modalClosed = true;
  }
  if (houseBrandModal && houseBrandModal.style.display === "flex") {
    closeHouseBrandModal(false);
    modalClosed = true;
  }
  if (dailyBriefingModal && dailyBriefingModal.style.display === "flex") {
    closeDailyBriefingModal(false);
    modalClosed = true;
  }
  if (briefingReadRecordModal && briefingReadRecordModal.style.display === "flex") {
    closeBriefingReadRecordModal(false);
    modalClosed = true;
  }
  if (signupBox && signupBox.style.display === "block") {
    toggleAuthView('login');
    modalClosed = true;
  }

  // Prevent browser/PWA from closing on accidental swipe if already on dashboard
  if (!modalClosed && currentUser) {
    history.pushState({ page: 'dashboard' }, '');
  }
});

// Touch Swipe Detection (Left/Right swipe to go back to previous page / close modals)
let touchStartX = 0;
let touchStartY = 0;

document.addEventListener('touchstart', (e) => {
  if (e.touches && e.touches.length === 1) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

document.addEventListener('touchend', (e) => {
  if (!e.changedTouches || e.changedTouches.length === 0) return;
  const touchEndX = e.changedTouches[0].clientX;
  const touchEndY = e.changedTouches[0].clientY;
  const diffX = touchEndX - touchStartX;
  const diffY = touchEndY - touchStartY;

  // Horizontal swipe detected (swipe left or right > 70px)
  if (Math.abs(diffX) > 70 && Math.abs(diffX) > Math.abs(diffY) * 1.5) {
    const reportModal = document.getElementById("reportModal");
    const actionPlanModal = document.getElementById("actionPlanModal");
    const houseBrandModal = document.getElementById("houseBrandModal");
    const signupBox = document.getElementById("signupBox");

    if (reportModal && reportModal.style.display === "flex") {
      const screenEdgeThreshold = 40;
      const isEdgeSwipe = touchStartX <= screenEdgeThreshold || touchStartX >= window.innerWidth - screenEdgeThreshold;
      if (isEdgeSwipe) {
        closeReportModal(true);
      }
    } else if (actionPlanModal && actionPlanModal.style.display === "flex") {
      closeActionPlanModal(true);
    } else if (houseBrandModal && houseBrandModal.style.display === "flex") {
      closeHouseBrandModal(true);
    } else if (signupBox && signupBox.style.display === "block") {
      toggleAuthView('login');
    }
  }
}, { passive: true });

// Initialize Gemini AI Strategist Badge if present
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    if (typeof updateGeminiBadge === 'function') updateGeminiBadge();
  });
}



// ─── 5-POINT DASHBOARD DAILY BRIEFING & AUTO-TRANSLATION ENGINE ─────────────
let currentDashboardBriefingLang = 'en';

function buildDefaultBriefingObject(branch) {
  const branchKey = findBranchKey(currentData && currentData.summary, branch) || "KOTA SENTOSA";
  const targetKey = findBranchKey(currentData && currentData.targets, branch) || "KOTA SENTOSA";
  const summary = (currentData && currentData.summary && currentData.summary[branchKey]) || {};
  const targets = (currentData && currentData.targets && currentData.targets[targetKey]) || {};
  const historyData = (currentData && currentData.history) || [];
  const cleanStaff = reconcileStaffDailySalesByLatestDate((currentData && currentData.staff) || [], historyData);
  const staff = archiveAndGetOctoberMtd(cleanStaff, summary, (currentData && currentData.currentDay) || 1);
  const daysInMonth = (currentData && currentData.daysInMonth) || 31;

  const todayMyt = parseMytDate(new Date()) || { day: 25, month: 9, year: 2026 };
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dateDisplay = `${String(todayMyt.day).padStart(2, '0')}-${months[todayMyt.month]}-${todayMyt.year}`;
  const dateIsoKey = `${todayMyt.year}-${String(todayMyt.month + 1).padStart(2, '0')}-${String(todayMyt.day).padStart(2, '0')}`;

  const matchedHist = getLatestClosedHistoryEntry(historyData);
  const sec1Data = computeBriefingSec1Text(summary, targets, matchedHist, staff, daysInMonth);

  const dailyTargetTs = Math.round(sec1Data.targetTs / daysInMonth);
  const dailyTargetHb = Math.round(sec1Data.targetHb / daysInMonth);

  const dposTopic = (window.dposState && window.dposState.activeWeekTopic) || "Hypertension & Chronic Care";
  const sec2Default = `• [Specific Direction]: Push DPOS 2 HB + 1 HM pairing at counter today (focus: ${dposTopic}) and invite every > RM 50 receipt to install Public Medicare App strictly when NO queue is waiting.\n• [Operational Focus]: Keep Front-Door Bulk Slow-Moving Display (≥180d) & Pre-Counter PWP stocked, follow FEFO strictly, and uphold Zero-Eating rule in front of customers.`;
  const sec3Default = `• [Measurable Parameter]: Daily TS target RM ${dailyTargetTs.toLocaleString()} | Daily HB target RM ${dailyTargetHb.toLocaleString()} (≥40% HB ratio & FY27 Basket RM 50–60).\n• [HQ Incentive Tracking]: Outlet MTD HB is RM ${Math.round(sec1Data.mtdHb).toLocaleString()} / RM ${Math.round(sec1Data.targetHb).toLocaleString()} (${sec1Data.mtdHbPct}%), steadily pacing toward the FY2027 Tier 3 incentive (RM 500/pax reward)!\n• [Counter KPIs]: 📱 Public Medicare App ≥10% tx | 🏥 PeKa B40 Referral ≥1/day (RM 5/ref) | 🩸 Morning Glucose ≥9% tx | ⭐ 5★ Google Review.`;
  const sec4Default = `• [Time-Bound]: Complete daily 6S gondola clean (front-to-back + mini-vacuum dust check), refill & price tag photos in 6S section by 11:00 AM.\n• [Shift Handover]: Verify FEFO & stock count before shift handover.\n• [Weekly DPOS Deadline]: Complete DPOS Weekly Quiz & Role-Play (including Case Rx) before Sunday 6:00 PM.\n\n(⭐ Detailed Future Leaders jobscopes are managed in the dedicated 'Future Leaders' tab)`;

  const sortedStaff = [...staff].sort((a, b) => Number(b.dailyHb || 0) - Number(a.dailyHb || 0));
  let rankingLines = [];
  sortedStaff.forEach((s, idx) => {
    const sHb = Number(s.dailyHb || 0);
    const sHbFormatted = sHb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    if (idx === 0 && sHb > 0) {
      rankingLines.push(`🥇 1st Place: *${s.name}* (HB RM ${sHbFormatted}) 🌟`);
    } else if (idx === 1 && sHb > 0) {
      rankingLines.push(`🥈 2nd Place: *${s.name}* (HB RM ${sHbFormatted}) 👏`);
    } else if (idx === 2 && sHb > 0) {
      rankingLines.push(`🥉 3rd Place: *${s.name}* (HB RM ${sHbFormatted}) 👍`);
    } else if (sHb > 0) {
      rankingLines.push(`• *${s.name}*: HB RM ${sHbFormatted}`);
    } else {
      rankingLines.push(`• *${s.name}*: HB RM 0.00`);
    }
  });

  const salesDateObj = new Date(todayMyt.year, todayMyt.month, todayMyt.day);
  const featuredModule = (window.getPmgHouseBrandRecommendation && window.getPmgHouseBrandRecommendation(salesDateObj, dposTopic)) || (window.PMG_CLINICAL_UPSELL_MODULES && window.PMG_CLINICAL_UPSELL_MODULES[0]);

  const hbRecBlock = featuredModule ? `\n\n💡 *Featured House Brand Clinical Pairing (Clinical Upsell):*\n【${featuredModule.condition}】\n\n• Standard Relief (OTC): ${featuredModule.standardOtc}\n\n• Golden Pairing (HB): ${featuredModule.hbProduct}\n\n• Recommended Dialogue: "${featuredModule.script}"\n\n• Red Flags (Refer Pharmacist): ${featuredModule.redFlags}` : '';

  const sec5Text = `🏆 *Yesterday's House Brand Top Performers:*\n${rankingLines.join('\n')}\n\nThank you all for your hard work and great team coordination yesterday! Every professional clinical pairing genuinely improves customer wellness. Let's keep up the great effort today! 💪🔥${hbRecBlock}`;

  return {
    branch: branch,
    dateDisplay: dateDisplay,
    dateIsoKey: dateIsoKey,
    sec1: sec1Data.sec1Text,
    sec2: sec2Default,
    sec3: sec3Default,
    sec4: sec4Default,
    sec5: sec5Text,
    featuredModule: featuredModule,
    translations: {}
  };
}

function reconcileBriefingFinancials(briefing, branch) {
  if (!briefing || !currentData) return briefing;

  const bName = branch || briefing.branch || selectedBranch || DEFAULT_BRANCH;
  const branchKey = findBranchKey(currentData.summary, bName) || "KOTA SENTOSA";
  const targetKey = findBranchKey(currentData.targets, bName) || "KOTA SENTOSA";
  const summary = (currentData.summary && currentData.summary[branchKey]) || {};
  const targets = (currentData.targets && currentData.targets[targetKey]) || {};
  const historyData = currentData.history || [];

  // 1. Auto-synchronize to latest closed sales day from history
  const latestHist = (historyData.length > 0) ? historyData[historyData.length - 1] : null;
  let latestDisplayDate = briefing.dateDisplay;
  let latestIsoKey = briefing.dateIsoKey;
  if (latestHist && latestHist.date) {
    const md = parseMytDate(latestHist.date);
    if (md) {
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      latestDisplayDate = `${String(md.day).padStart(2, '0')}-${months[md.month]}-${md.year}`;
      latestIsoKey = formatMytIsoDate(new Date(latestHist.date));
    }
  }

  briefing.dateDisplay = latestDisplayDate || briefing.dateDisplay;
  briefing.dateIsoKey = latestIsoKey || briefing.dateIsoKey;
  briefing.branch = bName;

  const cleanStaff = reconcileStaffDailySalesByLatestDate((currentData && currentData.staff) || [], historyData);
  const staff = archiveAndGetOctoberMtd(cleanStaff, summary, (currentData && currentData.currentDay) || 1);
  const daysInMonth = (currentData && currentData.daysInMonth) || 31;

  const matchedHist = latestHist || getLatestClosedHistoryEntry(historyData, briefing.dateDisplay);
  const sec1Data = computeBriefingSec1Text(summary, targets, matchedHist, staff, daysInMonth);
  const dailyTargetTs = Math.round(sec1Data.targetTs / daysInMonth);
  const dailyTargetHb = Math.round(sec1Data.targetHb / daysInMonth);

  // Keep internal sec1 financial snapshot synchronized for cron/logging compatibility
  briefing.sec1 = sec1Data.sec1Text;

  // Reconcile Measurable Parameter (sec3) daily target & MTD incentive lines if present
  if (briefing.sec3 && typeof briefing.sec3 === 'string') {
    briefing.sec3 = briefing.sec3
      .replace(
        /• \[Measurable Parameter\]: Daily TS target RM [0-9,.]+ \| Daily HB target RM [0-9,.]+ \(≥40% HB ratio & FY27 Basket RM 50–60\)\./,
        `• [Measurable Parameter]: Daily TS target RM ${dailyTargetTs.toLocaleString()} | Daily HB target RM ${dailyTargetHb.toLocaleString()} (≥40% HB ratio & FY27 Basket RM 50–60).`
      )
      .replace(
        /• \[HQ Incentive Tracking\]: Outlet MTD HB is RM [0-9,.]+ \/ RM [0-9,.]+ \([0-9.]+%\), steadily pacing toward the FY2027 Tier 3 incentive \(RM 500\/pax reward\)!/,
        `• [HQ Incentive Tracking]: Outlet MTD HB is RM ${Math.round(sec1Data.mtdHb).toLocaleString()} / RM ${Math.round(sec1Data.targetHb).toLocaleString()} (${sec1Data.mtdHbPct}%), steadily pacing toward the FY2027 Tier 3 incentive (RM 500/pax reward)!`
      );
  }

  // 2. DYNAMIC RECONCILE RECOGNITION SECTION (sec5): Rebuild House Brand Top Performers strictly for latest sales day & active staff
  const activeStaff = staff
    .filter(s => Number(s.dailyHb || 0) > 0 && !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''))
    .sort((a, b) => Number(b.dailyHb || 0) - Number(a.dailyHb || 0));
  const offDutyStaff = staff
    .filter(s => Number(s.dailyHb || 0) <= 0 && !/daniela|janet|meylina|ting|kenix/i.test(s.name || ''));

  let rankingLines = [];
  activeStaff.forEach((s, idx) => {
    const sHb = Number(s.dailyHb || 0);
    const sHbFormatted = sHb.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    if (idx === 0) {
      rankingLines.push(`🥇 1st Place: *${s.name}* (HB RM ${sHbFormatted}) 🌟`);
    } else if (idx === 1) {
      rankingLines.push(`🥈 2nd Place: *${s.name}* (HB RM ${sHbFormatted}) 👏`);
    } else if (idx === 2) {
      rankingLines.push(`🥉 3rd Place: *${s.name}* (HB RM ${sHbFormatted}) 👍`);
    } else {
      rankingLines.push(`• *${s.name}*: HB RM ${sHbFormatted}`);
    }
  });

  if (offDutyStaff.length > 0) {
    const offNames = offDutyStaff.map(s => `*${s.name}*`).join(', ');
    rankingLines.push(`• Off-Duty / Leave: ${offNames} (HB RM 0.00)`);
  }

  // Extract featured clinical pairing if present
  let hbRecBlock = "";
  if (briefing.sec5 && typeof briefing.sec5 === 'string' && briefing.sec5.includes("Featured House Brand Clinical Pairing")) {
    const parts = briefing.sec5.split(/(?=\n\n💡 \*Featured House Brand Clinical Pairing)/);
    if (parts.length > 1) {
      hbRecBlock = parts.slice(1).join("");
    }
  }
  if (!hbRecBlock) {
    const dposTopic = (window.dposState && window.dposState.activeWeekTopic) || "Hypertension & Chronic Care";
    const featuredModule = (window.getPmgHouseBrandRecommendation && window.getPmgHouseBrandRecommendation(new Date(), dposTopic)) || (window.PMG_CLINICAL_UPSELL_MODULES && window.PMG_CLINICAL_UPSELL_MODULES[0]);
    if (featuredModule) {
      hbRecBlock = `\n\n💡 *Featured House Brand Clinical Pairing (Clinical Upsell):*\n【${featuredModule.condition}】\n\n• Standard Relief (OTC): ${featuredModule.standardOtc}\n\n• Golden Pairing (HB): ${featuredModule.hbProduct}\n\n• Recommended Dialogue: "${featuredModule.script}"\n\n• Red Flags (Refer Pharmacist): ${featuredModule.redFlags}`;
    }
  }

  briefing.sec5 = `🏆 *Yesterday's House Brand Top Performers:*\n${rankingLines.join('\n')}\n\nThank you all for your hard work and great team coordination yesterday! Every professional clinical pairing genuinely improves customer wellness. Let's keep up the great effort today! 💪🔥${hbRecBlock}`;

  // Reconcile Translations deterministically
  if (!briefing.translations) briefing.translations = {};
  briefing.translations.zh = {
    sec1: translateBriefingSec1Deterministic(briefing.sec1, 'zh'),
    sec2: translateBriefingSec2Deterministic(briefing.sec2, 'zh'),
    sec3: translateBriefingSec3Deterministic(briefing.sec3, 'zh'),
    sec4: translateBriefingSec4Deterministic(briefing.sec4, 'zh'),
    sec5: translateBriefingSec5Deterministic(briefing.sec5, 'zh')
  };
  briefing.translations.ms = {
    sec1: translateBriefingSec1Deterministic(briefing.sec1, 'ms'),
    sec2: translateBriefingSec2Deterministic(briefing.sec2, 'ms'),
    sec3: translateBriefingSec3Deterministic(briefing.sec3, 'ms'),
    sec4: translateBriefingSec4Deterministic(briefing.sec4, 'ms'),
    sec5: translateBriefingSec5Deterministic(briefing.sec5, 'ms')
  };

  return briefing;
}

function renderDashboardDailyBriefing() {
  const container = document.getElementById("dashboardDailyBriefingSection");
  if (!container) return;

  selectedBranch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (String(selectedBranch).toUpperCase() === 'ALL') selectedBranch = DEFAULT_BRANCH;
  const branchUpper = selectedBranch.toUpperCase();

  const contentWrapper = document.getElementById("dashBriefingContentWrapper");
  const pendingPrompt = document.getElementById("dashBriefingPendingPrompt");

  const cloudBriefing = (currentData && currentData.dailyBriefing) || null;
  let briefing = window.activeDailyBriefing || cloudBriefing || null;
  let localReceipts = [];
  try {
    const local = localStorage.getItem("pmg_saved_briefing_" + branchUpper);
    if (local) {
      const parsedLocal = JSON.parse(local);
      if (parsedLocal && Array.isArray(parsedLocal.readReceipts)) {
        localReceipts = parsedLocal.readReceipts;
      }
      if (!briefing || (parsedLocal && parsedLocal.updatedAt && (!briefing.updatedAt || new Date(parsedLocal.updatedAt) >= new Date(briefing.updatedAt)))) {
        briefing = parsedLocal;
      }
    }
  } catch (e) {}

  // STRICT REQUIREMENT: DO NOT prefix/fabricate a fake briefing ahead of time if none is saved/published
  if (!briefing) {
    if (contentWrapper) contentWrapper.style.display = "none";
    if (pendingPrompt) pendingPrompt.style.display = "block";
    container.style.display = "block";
    return;
  }

  if (pendingPrompt) pendingPrompt.style.display = "none";
  if (contentWrapper) contentWrapper.style.display = "block";

  // RECONCILE: Ensure briefing financial metrics always tally 100% with live data
  briefing = reconcileBriefingFinancials(briefing, selectedBranch);
  const cloudReceipts = (cloudBriefing && Array.isArray(cloudBriefing.readReceipts) && (!cloudBriefing.dateIsoKey || !briefing.dateIsoKey || cloudBriefing.dateIsoKey === briefing.dateIsoKey))
    ? cloudBriefing.readReceipts
    : [];
  briefing.readReceipts = mergeBriefingReadReceipts(briefing.readReceipts || [], cloudReceipts, localReceipts, getLocalBriefingReads(branchUpper, briefing.dateIsoKey));

  window.activeDailyBriefing = briefing;
  if (currentData) currentData.dailyBriefing = briefing;

  const dateDisplay = briefing.dateDisplay || formatDisplayDate(new Date());
  const dateEl = document.getElementById("dashBriefingDate");
  const branchEl = document.getElementById("dashBriefingBranch");
  if (dateEl) dateEl.innerText = dateDisplay;
  if (branchEl) branchEl.innerText = selectedBranch;

  // Visual status badge
  const badgeEl = container.querySelector(".badge-briefing-live");
  if (badgeEl) {
    const todayMyt = parseMytDate(new Date());
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const todayDisplay = todayMyt ? `${String(todayMyt.day).padStart(2, '0')}-${months[todayMyt.month]}-${todayMyt.year}` : '';
    if (dateDisplay === todayDisplay) {
      badgeEl.innerText = "🔴 LIVE TODAY";
      badgeEl.style.background = "#fee2e2";
      badgeEl.style.color = "#991b1b";
    } else {
      badgeEl.innerText = `✅ PUBLISHED (${dateDisplay})`;
      badgeEl.style.background = "#dcfce7";
      badgeEl.style.color = "#15803d";
    }
  }

  updateDashboardBriefingText(currentDashboardBriefingLang);

  const editBtn = document.getElementById("dashEditBriefingBtn");
  if (editBtn) {
    editBtn.style.display = isManagementOrPharmacist(currentUser) ? "inline-block" : "none";
  }

  const uploadBtn = document.getElementById("dashUploadNewCsvBtn");
  if (uploadBtn) {
    uploadBtn.style.display = isManagementOrPharmacist(currentUser) ? "inline-block" : "none";
  }

  container.style.display = "block";
}

const BRIEFING_TITLES = {
  en: [
    "1. Specific Direction (S)",
    "2. Measurable Parameter (M)",
    "3. Time-Bound (T)",
    "4. Recognition & Team Encouragement"
  ],
  zh: [
    "1. 明确行动方向 (Specific)",
    "2. 可量化指标 (Measurable)",
    "3. 时间节点与期限 (Time-Bound)",
    "4. 榜样表彰与团队激励"
  ],
  ms: [
    "1. Hala Tuju Spesifik (Specific)",
    "2. Parameter Boleh Diukur (Measurable)",
    "3. Had Masa & Tempoh (Time-Bound)",
    "4. Pengiktirafan & Semangat Pasukan"
  ]
};

const BRIEFING_ACK_LABELS = {
  en: {
    btn: "✅ I Have Read & Understood Today's Briefing",
    saving: "⏳ Recording your acknowledgement...",
    donePrefix: "✅ Read & Acknowledged by",
    atWord: "at",
    synced: "☁️ Synced",
    syncing: "⏳ Syncing...",
    retry: "⚠️ Retry Sync"
  },
  zh: {
    btn: "✅ 我已阅读并了解今日晨会简报",
    saving: "⏳ 正在保存您的已读记录...",
    donePrefix: "✅ 已确认阅读：",
    atWord: "于",
    synced: "☁️ 已同步云端",
    syncing: "⏳ 同步中...",
    retry: "⚠️ 点击重试同步"
  },
  ms: {
    btn: "✅ Saya Telah Membaca & Memahami Taklimat Hari Ini",
    saving: "⏳ Merekodkan pengesahan anda...",
    donePrefix: "✅ Telah Dibaca oleh",
    atWord: "pada",
    synced: "☁️ Disegerakkan",
    syncing: "⏳ Menyelaras...",
    retry: "⚠️ Cuba Semula"
  }
};

let briefingAckSyncState = "synced";

function normalizeBriefingAckKey(val) {
  return String(val || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");
}

function formatMytShortTime(isoOrMyt) {
  if (!isoOrMyt) return "";
  const str = String(isoOrMyt).trim();
  const timeMatch = str.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
  if (timeMatch) return timeMatch[1].toUpperCase();
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  try {
    return d.toLocaleTimeString("en-MY", {
      timeZone: "Asia/Kuala_Lumpur",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    }).toUpperCase();
  } catch (e) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
}

function getLocalBriefingReads(branchUpper, dateIsoKey) {
  if (!branchUpper || !dateIsoKey) return [];
  try {
    const raw = localStorage.getItem(`pmg_briefing_reads_${branchUpper}_${dateIsoKey}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveLocalBriefingReads(branchUpper, dateIsoKey, receipts) {
  if (!branchUpper || !dateIsoKey) return;
  try {
    localStorage.setItem(`pmg_briefing_reads_${branchUpper}_${dateIsoKey}`, JSON.stringify(receipts || []));
  } catch (e) {}
}

function mergeBriefingReadReceipts(...lists) {
  const map = new Map();
  const addItem = (item) => {
    if (!item || typeof item !== "object") return;
    const uKey = normalizeBriefingAckKey(item.username);
    const nKey = normalizeBriefingAckKey(item.name);
    const key = uKey || nKey;
    if (!key) return;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...item });
    } else {
      const tOld = existing.acknowledgedAt ? new Date(existing.acknowledgedAt).getTime() : 0;
      const tNew = item.acknowledgedAt ? new Date(item.acknowledgedAt).getTime() : 0;
      map.set(key, tNew >= tOld ? { ...existing, ...item } : { ...item, ...existing });
    }
  };
  lists.forEach(list => {
    if (Array.isArray(list)) list.forEach(addItem);
  });
  return Array.from(map.values()).sort((a, b) => {
    const tA = a.acknowledgedAt ? new Date(a.acknowledgedAt).getTime() : 0;
    const tB = b.acknowledgedAt ? new Date(b.acknowledgedAt).getTime() : 0;
    return tA - tB;
  });
}

function getBriefingReadReceipts(briefing) {
  if (!briefing) return [];
  const branchUpper = String(briefing.branch || selectedBranch || DEFAULT_BRANCH).trim().toUpperCase();
  const dateKey = briefing.dateIsoKey || formatMytIsoDate(new Date());
  const fromBriefing = Array.isArray(briefing.readReceipts)
    ? briefing.readReceipts.filter(r => !r.dateIsoKey || r.dateIsoKey === dateKey)
    : [];
  const fromApi = (currentData && currentData.briefingReads && Array.isArray(currentData.briefingReads.receipts))
    ? currentData.briefingReads.receipts.filter(r => (!r.dateIsoKey || r.dateIsoKey === dateKey) && (!r.branch || String(r.branch).toUpperCase() === branchUpper))
    : [];
  const fromHistory = (currentData && currentData.briefingReads && Array.isArray(currentData.briefingReads.history))
    ? currentData.briefingReads.history.filter(r => r.dateIsoKey === dateKey && (!r.branch || String(r.branch).toUpperCase() === branchUpper))
    : [];
  const fromLocal = getLocalBriefingReads(branchUpper, dateKey);
  return mergeBriefingReadReceipts(fromBriefing, fromApi, fromHistory, fromLocal);
}

function doesReceiptMatchPerson(receipt, personName, personUsername) {
  if (!receipt) return false;
  const rUser = normalizeBriefingAckKey(receipt.username);
  const rName = normalizeBriefingAckKey(receipt.name);
  const pUser = normalizeBriefingAckKey(personUsername);
  const pName = normalizeBriefingAckKey(personName);
  if (pUser && rUser && pUser === rUser) return true;
  if (pName && rName && (pName === rName || pName.includes(rName) || rName.includes(pName))) return true;
  if (pUser && rName && (pUser === rName || rName.includes(pUser))) return true;
  if (pName && rUser && (pName === rUser || pName.includes(rUser))) return true;
  return false;
}

function buildBriefingRosterComparison(briefing) {
  const receipts = getBriefingReadReceipts(briefing);
  const rawStaff = (currentData && Array.isArray(currentData.staff)) ? currentData.staff : [];
  const activeRoster = rawStaff
    .filter(s => s && s.name && !/daniela|janet|meylina|ting|kenix/i.test(String(s.name)))
    .map(s => ({
      name: String(s.name).trim(),
      username: String(s.username || "").trim(),
      role: String(s.role || s.position || "Teammate").trim()
    }));

  const rows = [];
  const matchedReceiptIndexes = new Set();

  activeRoster.forEach(member => {
    let matchedIdx = -1;
    for (let i = 0; i < receipts.length; i++) {
      if (doesReceiptMatchPerson(receipts[i], member.name, member.username)) {
        matchedIdx = i;
        break;
      }
    }
    if (matchedIdx >= 0) {
      matchedReceiptIndexes.add(matchedIdx);
      const r = receipts[matchedIdx];
      rows.push({
        name: member.name,
        role: r.role || member.role,
        read: true,
        timeLabel: formatMytShortTime(r.acknowledgedMyt || r.acknowledgedAt),
        acknowledgedAt: r.acknowledgedAt || ""
      });
    } else {
      rows.push({
        name: member.name,
        role: member.role,
        read: false,
        timeLabel: "",
        acknowledgedAt: ""
      });
    }
  });

  // Include any acknowledged user not listed in today's sales CSV (e.g. PIC / off-duty teammate)
  receipts.forEach((r, idx) => {
    if (!matchedReceiptIndexes.has(idx)) {
      rows.push({
        name: r.name || r.username || "Teammate",
        role: r.role || "Teammate",
        read: true,
        timeLabel: formatMytShortTime(r.acknowledgedMyt || r.acknowledgedAt),
        acknowledgedAt: r.acknowledgedAt || ""
      });
    }
  });

  const readRows = rows.filter(r => r.read);
  const pendingRows = rows.filter(r => !r.read);
  return { rows, readRows, pendingRows, receipts };
}

function escapeBriefingHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderBriefingAcknowledgement(briefing, lang) {
  const activeBriefing = briefing || window.activeDailyBriefing;
  if (!activeBriefing) return;

  const activeLang = lang || currentDashboardBriefingLang || "en";
  const labels = BRIEFING_ACK_LABELS[activeLang] || BRIEFING_ACK_LABELS.en;
  const receipts = getBriefingReadReceipts(activeBriefing);

  // 1. Render current teammate's acknowledgement button vs confirmed badge
  const btn = document.getElementById("btnAcknowledgeBriefing");
  const doneBanner = document.getElementById("briefingAckDoneBanner");
  const doneText = document.getElementById("briefingAckDoneText");
  const syncPill = document.getElementById("briefingAckSyncPill");

  const myName = (currentUser && currentUser.name) || (currentUser && currentUser.username) || "";
  const myUsername = (currentUser && currentUser.username) || "";
  const myReceipt = receipts.find(r => doesReceiptMatchPerson(r, myName, myUsername));

  if (myReceipt) {
    if (btn) btn.style.display = "none";
    if (doneBanner) doneBanner.style.display = "flex";
    const tStr = formatMytShortTime(myReceipt.acknowledgedMyt || myReceipt.acknowledgedAt);
    if (doneText) {
      doneText.innerText = `${labels.donePrefix} ${myReceipt.name || myName}${tStr ? ` ${labels.atWord} ${tStr}` : ""}`;
    }
    if (syncPill) {
      if (briefingAckSyncState === "syncing") {
        syncPill.innerText = labels.syncing;
        syncPill.style.cursor = "default";
        syncPill.onclick = null;
      } else if (briefingAckSyncState === "error") {
        syncPill.innerText = labels.retry;
        syncPill.style.cursor = "pointer";
        syncPill.onclick = () => acknowledgeDailyBriefing(true);
      } else {
        syncPill.innerText = labels.synced;
        syncPill.style.cursor = "default";
        syncPill.onclick = null;
      }
    }
  } else {
    if (btn) {
      btn.style.display = "flex";
      btn.disabled = false;
      btn.innerText = labels.btn;
    }
    if (doneBanner) doneBanner.style.display = "none";
  }

  // 2. Render PIC / Manager inline Read-Receipt Tracker
  const picPanel = document.getElementById("picBriefingReadsPanel");
  if (!picPanel) return;

  if (!isManagementOrPharmacist(currentUser)) {
    picPanel.style.display = "none";
    return;
  }

  picPanel.style.display = "block";
  const comp = buildBriefingRosterComparison(activeBriefing);
  const total = comp.rows.length;
  const readCount = comp.readRows.length;
  const pct = total > 0 ? Math.round((readCount / total) * 100) : 0;

  const countEl = document.getElementById("picBriefingReadCount");
  const subEl = document.getElementById("picBriefingReadSubtext");
  const barEl = document.getElementById("picBriefingReadBar");
  const chipsEl = document.getElementById("picBriefingReadChips");

  if (countEl) countEl.innerText = `${readCount} / ${total} Read (${pct}%)`;
  if (subEl) {
    subEl.innerText = comp.pendingRows.length === 0 && total > 0
      ? "🎉 All active teammates have acknowledged today's briefing!"
      : `${comp.pendingRows.length} teammate${comp.pendingRows.length === 1 ? "" : "s"} pending acknowledgement.`;
  }
  if (barEl) barEl.style.width = `${pct}%`;

  if (chipsEl) {
    if (total === 0) {
      chipsEl.innerHTML = `<span style="font-size:0.74rem; color:#64748b;">No teammates recorded yet.</span>`;
    } else {
      const readChips = comp.readRows.map(r =>
        `<span class="briefing-read-chip">✅ ${escapeBriefingHtml(r.name)}${r.timeLabel ? ` <span style="opacity:0.8; font-weight:600;">(${escapeBriefingHtml(r.timeLabel)})</span>` : ""}</span>`
      );
      const pendingChips = comp.pendingRows.map(r =>
        `<span class="briefing-pending-chip">⏳ ${escapeBriefingHtml(r.name)}</span>`
      );
      chipsEl.innerHTML = [...readChips, ...pendingChips].join("");
    }
  }
}

async function acknowledgeDailyBriefing(isRetry = false) {
  const briefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!briefing) return;

  const activeLang = currentDashboardBriefingLang || "en";
  const labels = BRIEFING_ACK_LABELS[activeLang] || BRIEFING_ACK_LABELS.en;
  const btn = document.getElementById("btnAcknowledgeBriefing");
  if (btn && !isRetry) {
    btn.disabled = true;
    btn.innerText = labels.saving;
  }

  const branch = briefing.branch || selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  const branchUpper = String(branch).trim().toUpperCase();
  const dateIsoKey = briefing.dateIsoKey || formatMytIsoDate(new Date());
  const username = String((currentUser && currentUser.username) || "").trim().toLowerCase();
  const name = String((currentUser && currentUser.name) || username || "Teammate").trim();
  const role = String((currentUser && (currentUser.position || currentUser.role)) || "Staff").trim();
  const nowIso = new Date().toISOString();
  const nowMyt = `${briefing.dateDisplay || dateIsoKey} ${formatMytShortTime(nowIso)}`;

  const newReceipt = {
    dateIsoKey,
    branch,
    username,
    name,
    role,
    acknowledgedAt: nowIso,
    acknowledgedMyt: nowMyt
  };

  // 1. Optimistic local save & immediate UI confirmation
  const mergedLocal = mergeBriefingReadReceipts(getBriefingReadReceipts(briefing), [newReceipt]);
  briefing.readReceipts = mergedLocal;
  window.activeDailyBriefing = briefing;
  if (currentData) currentData.dailyBriefing = briefing;
  saveLocalBriefingReads(branchUpper, dateIsoKey, mergedLocal);
  try {
    localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
  } catch (e) {}

  briefingAckSyncState = "syncing";
  renderBriefingAcknowledgement(briefing, activeLang);

  // 2. Primary Cloud Sync: dedicated atomic PMG_Briefing_Reads endpoint
  let synced = false;
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "acknowledgeDailyBriefing",
        branch,
        date: dateIsoKey,
        dateIsoKey,
        username,
        name,
        role,
        briefingUpdatedAt: briefing.updatedAt || ""
      })
    });
    const data = await res.json();
    if (data && data.success) {
      synced = true;
      const serverMerged = mergeBriefingReadReceipts(briefing.readReceipts || [], data.readReceipts || [newReceipt]);
      briefing.readReceipts = serverMerged;
      saveLocalBriefingReads(branchUpper, dateIsoKey, serverMerged);
      if (currentData) {
        currentData.briefingReads = {
          success: true,
          branch,
          dateIsoKey,
          receipts: serverMerged,
          history: Array.isArray(data.history) ? data.history : ((currentData.briefingReads && currentData.briefingReads.history) || [])
        };
      }
      try {
        localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
      } catch (e) {}
    }
  } catch (err) {
    console.warn("Primary acknowledgeDailyBriefing notice:", err);
  }

  // 3. Automatic Zero-Redeploy Fallback: merge into live PMG_Daily_Briefing JSON via existing endpoints
  if (!synced) {
    try {
      let latestCloud = null;
      try {
        const fetchRes = await fetch(API_URL, {
          method: "POST",
          redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: "getDailyBriefing", branch })
        });
        const fetched = await fetchRes.json();
        if (fetched && typeof fetched === "object" && (fetched.sec2 || fetched.sec5)) {
          latestCloud = fetched;
        }
      } catch (e) {}

      const baseBriefing = (latestCloud && (!latestCloud.dateIsoKey || latestCloud.dateIsoKey === dateIsoKey))
        ? { ...latestCloud }
        : { ...briefing };
      baseBriefing.readReceipts = mergeBriefingReadReceipts(baseBriefing.readReceipts || [], briefing.readReceipts || [], [newReceipt]);

      const saveRes = await fetch(API_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "saveDailyBriefing",
          branch,
          date: dateIsoKey,
          briefing: baseBriefing,
          username: baseBriefing.updatedBy || briefing.updatedBy || "PIC",
          sendPush: false
        })
      });
      const saveData = await saveRes.json();
      if (saveData && saveData.success) {
        synced = true;
        briefing.readReceipts = baseBriefing.readReceipts;
        saveLocalBriefingReads(branchUpper, dateIsoKey, baseBriefing.readReceipts);
        try {
          localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
        } catch (e) {}
      }
    } catch (fallbackErr) {
      console.warn("Fallback briefing ack sync error:", fallbackErr);
    }
  }

  briefingAckSyncState = synced ? "synced" : "error";
  renderBriefingAcknowledgement(briefing, activeLang);
  const modal = document.getElementById("briefingReadRecordModal");
  if (modal && modal.style.display === "flex") {
    renderBriefingReadRecordModal();
  }
}

async function refreshBriefingReadReceipts(silent = false) {
  const briefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!briefing) return;

  const branch = briefing.branch || selectedBranch || DEFAULT_BRANCH;
  const branchUpper = String(branch).trim().toUpperCase();
  const dateIsoKey = briefing.dateIsoKey || formatMytIsoDate(new Date());

  let fetchedReceipts = [];
  let fetchedHistory = null;

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "getBriefingReads", branch, date: dateIsoKey })
    });
    const data = await res.json();
    if (data && data.success) {
      if (Array.isArray(data.receipts)) fetchedReceipts = data.receipts;
      if (Array.isArray(data.history)) fetchedHistory = data.history;
    }
  } catch (e) {}

  try {
    const bRes = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "getDailyBriefing", branch })
    });
    const bData = await bRes.json();
    if (bData && Array.isArray(bData.readReceipts) && (!bData.dateIsoKey || bData.dateIsoKey === dateIsoKey)) {
      fetchedReceipts = mergeBriefingReadReceipts(fetchedReceipts, bData.readReceipts);
    }
  } catch (e) {}

  const merged = mergeBriefingReadReceipts(briefing.readReceipts || [], fetchedReceipts, getLocalBriefingReads(branchUpper, dateIsoKey));
  briefing.readReceipts = merged;
  saveLocalBriefingReads(branchUpper, dateIsoKey, merged);
  if (currentData) {
    currentData.dailyBriefing = briefing;
    currentData.briefingReads = {
      success: true,
      branch,
      dateIsoKey,
      receipts: merged,
      history: fetchedHistory || ((currentData.briefingReads && currentData.briefingReads.history) || [])
    };
  }
  try {
    localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
  } catch (e) {}

  renderBriefingAcknowledgement(briefing, currentDashboardBriefingLang);
  const modal = document.getElementById("briefingReadRecordModal");
  if (modal && modal.style.display === "flex") {
    renderBriefingReadRecordModal();
  }
  if (!silent) {
    const countEl = document.getElementById("picBriefingReadSubtext");
    if (countEl) {
      countEl.innerText = `Updated at ${formatMytShortTime(new Date().toISOString())}`;
    }
  }
}

function openBriefingReadRecordModal() {
  const briefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!briefing) return;

  renderBriefingReadRecordModal();
  const modal = document.getElementById("briefingReadRecordModal");
  if (modal) {
    modal.style.display = "flex";
    history.pushState({ modal: "briefingReadRecordModal" }, "");
  }
  refreshBriefingReadReceipts(true);
}

function closeBriefingReadRecordModal(shouldPop = true) {
  const modal = document.getElementById("briefingReadRecordModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === "briefingReadRecordModal") {
    history.back();
  }
}

function renderBriefingReadRecordModal() {
  const briefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!briefing) return;

  const branch = briefing.branch || selectedBranch || DEFAULT_BRANCH;
  const dateDisplay = briefing.dateDisplay || formatDisplayDate(new Date());
  const comp = buildBriefingRosterComparison(briefing);

  const dateEl = document.getElementById("briefingReadModalDate");
  const branchEl = document.getElementById("briefingReadModalBranch");
  const summaryEl = document.getElementById("briefingReadModalSummary");
  const tbody = document.getElementById("briefingReadModalTbody");
  const histEl = document.getElementById("briefingReadHistoryList");

  if (dateEl) dateEl.innerText = dateDisplay;
  if (branchEl) branchEl.innerText = branch;
  const total = comp.rows.length;
  const readCount = comp.readRows.length;
  const pct = total > 0 ? Math.round((readCount / total) * 100) : 0;
  if (summaryEl) {
    summaryEl.innerText = `✅ ${readCount} / ${total} Teammates Acknowledged (${pct}%)`;
  }

  if (tbody) {
    if (comp.rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#64748b;">No teammates found for this branch.</td></tr>`;
    } else {
      const ordered = [...comp.readRows, ...comp.pendingRows];
      tbody.innerHTML = ordered.map(r => `
        <tr>
          <td style="font-weight:700; color:#0f172a;">${escapeBriefingHtml(r.name)}</td>
          <td style="color:#475569;">${escapeBriefingHtml(r.role)}</td>
          <td>
            ${r.read
              ? `<span class="briefing-read-chip" style="padding:2px 8px;">✅ Read</span>`
              : `<span class="briefing-pending-chip" style="padding:2px 8px;">⏳ Pending</span>`}
          </td>
          <td style="font-family: monospace; color:#334155;">${r.read ? escapeBriefingHtml(r.timeLabel || "Recorded") : "—"}</td>
        </tr>
      `).join("");
    }
  }

  if (histEl) {
    const historyRows = (currentData && currentData.briefingReads && Array.isArray(currentData.briefingReads.history))
      ? currentData.briefingReads.history
      : [];
    if (historyRows.length === 0) {
      histEl.innerHTML = `<div style="color:#64748b; font-style:italic;">Today's records are shown above. Multi-day history automatically populates as teammates acknowledge briefings each day.</div>`;
    } else {
      const grouped = {};
      historyRows.forEach(item => {
        const dKey = item.dateIsoKey || "Unknown";
        if (!grouped[dKey]) grouped[dKey] = [];
        grouped[dKey].push(item);
      });
      const dateKeys = Object.keys(grouped).sort((a, b) => (a < b ? 1 : -1)).slice(0, 14);
      histEl.innerHTML = dateKeys.map(dKey => {
        const list = mergeBriefingReadReceipts([], grouped[dKey]);
        const chips = list.map(item =>
          `<span class="briefing-read-chip" style="font-size:0.68rem;">✅ ${escapeBriefingHtml(item.name || item.username)} (${escapeBriefingHtml(formatMytShortTime(item.acknowledgedMyt || item.acknowledgedAt))})</span>`
        ).join("");
        return `
          <div style="padding:8px 10px; border:1px solid #e2e8f0; border-radius:8px; margin-bottom:6px; background:#f8fafc;">
            <div style="font-weight:800; color:#0f172a; margin-bottom:4px;">📅 ${escapeBriefingHtml(dKey)} — ${list.length} Read</div>
            <div class="briefing-reads-chips">${chips}</div>
          </div>
        `;
      }).join("");
    }
  }
}

function copyBriefingUnreadReminder() {
  const briefing = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  if (!briefing) return;
  const comp = buildBriefingRosterComparison(briefing);
  const branch = (briefing.branch || selectedBranch || DEFAULT_BRANCH).toUpperCase();
  const dateDisplay = briefing.dateDisplay || formatDisplayDate(new Date());

  let msg = "";
  if (comp.pendingRows.length === 0) {
    msg = `🎉 *PMG ${branch} (${dateDisplay})*: All ${comp.readRows.length} teammates have read & acknowledged today's S.M.A.R.T. Daily Briefing! Great teamwork! 💪`;
  } else {
    const names = comp.pendingRows.map(r => `• ${r.name}`).join("\n");
    msg = `📢 *Friendly Reminder — PMG ${branch} S.M.A.R.T. Daily Briefing (${dateDisplay})*\n\nHi team, please read today's briefing and tap *"✅ I Have Read & Understood"* in PMG Hub:\n${names}\n\n🔗 ${WEBAPP_LINK}`;
  }

  navigator.clipboard.writeText(msg).then(() => {
    alert("📋 Reminder message copied! Ready to paste into Google Chat / WhatsApp.");
  }).catch(() => {
    const ta = document.createElement("textarea");
    ta.value = msg;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    alert("📋 Reminder message copied! Ready to paste into Google Chat / WhatsApp.");
  });
}

function getOrGenerateBriefingTranslation(briefing, lang) {
  if (!briefing) return null;
  if (!lang || lang === "en") {
    return {
      sec1: briefing.sec1,
      sec2: briefing.sec2,
      sec3: briefing.sec3,
      sec4: briefing.sec4,
      sec5: briefing.sec5
    };
  }

  // Always compute sec1/sec3 deterministically from live briefing so numbers ALWAYS tally 100%
  const freshSec1 = translateBriefingSec1Deterministic(briefing.sec1, lang);
  const freshSec3 = translateBriefingSec3Deterministic(briefing.sec3, lang);

  let cached = briefing.translations && briefing.translations[lang];
  const isSec5Stale = !cached || !cached.sec5 || cached.sec5.includes("1st Place:") || cached.sec5.includes("Featured House Brand") || cached.sec5.includes("Thank you all for your hard work") || cached.sec5.includes("Yesterday's House Brand Top Performers");
  const isSec2Stale = !cached || !cached.sec2 || cached.sec2.includes("[Specific Direction]") || cached.sec2.includes("[Operational Focus]");
  const isSec4Stale = !cached || !cached.sec4 || cached.sec4.includes("[Time-Bound]") || cached.sec4.includes("[Shift Handover]") || cached.sec4.includes("[Weekly DPOS Deadline]");

  const fresh = {
    sec1: freshSec1,
    sec2: (!isSec2Stale && !isSec5Stale && cached.sec2) ? cached.sec2 : translateBriefingSec2Deterministic(briefing.sec2, lang),
    sec3: freshSec3,
    sec4: (!isSec4Stale && !isSec5Stale && cached.sec4) ? cached.sec4 : translateBriefingSec4Deterministic(briefing.sec4, lang),
    sec5: (!isSec5Stale && cached.sec5) ? cached.sec5 : translateBriefingSec5Deterministic(briefing.sec5, lang)
  };

  if (!briefing.translations) briefing.translations = {};
  briefing.translations[lang] = fresh;

  const branchUpper = (briefing.branch || selectedBranch || "KOTA SENTOSA").toUpperCase();
  try {
    localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
  } catch (e) {}

  return fresh;
}

function updateDashboardBriefingText(lang) {
  const briefing = window.activeDailyBriefing;
  if (!briefing) return;

  const activeLang = lang || currentDashboardBriefingLang || 'en';
  const t = getOrGenerateBriefingTranslation(briefing, activeLang);
  if (!t) return;

  // 1. Update 4 S.M.A.R.T. + Recognition Section Titles (#dashBriefingTitle2..5)
  const titles = BRIEFING_TITLES[activeLang] || BRIEFING_TITLES.en;
  for (let i = 2; i <= 5; i++) {
    const titleEl = document.getElementById("dashBriefingTitle" + i);
    if (titleEl && titles[i - 2]) titleEl.innerText = titles[i - 2];
  }

  // 2. Update Section Body Contents
  const s2 = document.getElementById("dashBriefingSec2");
  const s3 = document.getElementById("dashBriefingSec3");
  const s4 = document.getElementById("dashBriefingSec4");
  const s5 = document.getElementById("dashBriefingSec5");

  if (s2) s2.innerText = t.sec2;
  if (s3) s3.innerText = t.sec3;
  if (s4) s4.innerText = t.sec4;
  if (s5) s5.innerText = t.sec5;

  // 3. Highlight Active Language Tab
  ['en', 'zh', 'ms'].forEach(l => {
    const btn = document.getElementById("briefLang" + l.charAt(0).toUpperCase() + l.slice(1));
    if (btn) {
      if (l === activeLang) {
        btn.classList.add("active");
        btn.style.background = "#0f766e";
        btn.style.color = "white";
        btn.style.fontWeight = "bold";
      } else {
        btn.classList.remove("active");
        btn.style.background = "transparent";
        btn.style.color = "#475569";
        btn.style.fontWeight = "normal";
      }
    }
  });

  // 4. Sync localized Teammate Acknowledgement Button & PIC Read-Receipt Panel
  renderBriefingAcknowledgement(briefing, activeLang);
}

function switchDashboardBriefingLang(lang) {
  currentDashboardBriefingLang = lang;
  updateDashboardBriefingText(lang);
}

function triggerBriefingAiTranslation() {
  const currentLang = currentDashboardBriefingLang || 'en';
  const targetLang = currentLang === 'en' ? 'zh' : (currentLang === 'zh' ? 'ms' : 'en');
  switchDashboardBriefingLang(targetLang);
}

// ─── MULTILINGUAL BRIEFING TRANSLATION ENGINE ───────────────────────

function escapeBriefingRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function translateBriefingSec1Deterministic(sec1, lang) {
  if (!sec1) return "";
  let t = sec1;
  if (lang === "zh") {
    t = t
      .replace(/Store HB achieved ([0-9.]+)%, surpassing the 40% benchmark! Basket size RM ([0-9.]+) \(HB Basket: RM ([0-9.]+)\) across (\d+) (?:transactions|笔交易)\. Strong clinical conversion yesterday—let's maintain this momentum today!/g,
        "昨日门市 HB 占比达 $1%，成功突破 40% 基准线！总客单价 RM $2（HB 客单价 RM $3），共完成 $4 笔交易。昨日临床搭配转化成效亮眼，今天请全员保持势头，继续精进！")
      .replace(/Store HB closed at ([0-9.]+)% with RM ([0-9.]+) basket size and (\d+) (?:transactions|笔交易)\. Strengthen 1\+1 acute pairing at the counter today to push HB ratio beyond 40%!/g,
        "昨日门市 HB 占比为 $1%，客单价 RM $2，共计 $3 笔交易。今天请在柜台加把劲推进“1+1 急症黄金搭配”，全力冲刺 40%+ HB 占比！")
      .replace(/• Total Sales \(TS\):/g, "• 总营业额 (TS):")
      .replace(/• House Brand \(HB\):/g, "• 自家品牌 (HB):")
      .replace(/• High Margin \(HM\):/g, "• 高利润商品 (HM):")
      .replace(/• Customer Count:/g, "• 顾客交易次数:")
      .replace(/• Average Basket Size:/g, "• 平均客单价 (Basket Size):")
      .replace(/• FY27 Basket Size \(MTD\):/g, "• FY27 本月平均客单价 (MTD):")
      .replace(/• AL Target Coverage:/g, "• 年假目标公平调配 (AL):")
      .replace(/\(HB Basket:/g, "(HB 客单价:")
      .replace(/transactions/g, "笔交易")
      .replace(/• MTD Progress:/g, "• 本月累计进度 (MTD):")
      .replace(/\(Ahead 🟢\)/g, "(超前 🟢)")
      .replace(/\(Behind 🔴\)/g, "(落后 🔴)")
      .replace(/💡 \*Operational Takeaway:\*/g, "💡 *昨日营运复盘与洞察:*");
  } else if (lang === "ms") {
    t = t
      .replace(/Store HB achieved ([0-9.]+)%, surpassing the 40% benchmark! Basket size RM ([0-9.]+) \(HB Basket: RM ([0-9.]+)\) across (\d+) (?:transactions|transaksi)\. Strong clinical conversion yesterday—let's maintain this momentum today!/g,
        "HB cawangan semalam mencapai $1%, melepasi tanda aras 40%! Purata saiz bakul RM $2 (Bakul HB RM $3) merentasi $4 transaksi. Penukaran klinikal yang sangat baik semalam—mari kita kekalkan momentum ini hari ini!")
      .replace(/Store HB closed at ([0-9.]+)% with RM ([0-9.]+) basket size and (\d+) (?:transactions|transaksi)\. Strengthen 1\+1 acute pairing at the counter today to push HB ratio beyond 40%!/g,
        "HB cawangan semalam ditutup pada $1% dengan saiz bakul RM $2 merentasi $3 transaksi. Perkukuhkan padanan 1+1 di kaunter hari ini untuk melonjakkan nisbah HB melebihi 40%!")
      .replace(/• Total Sales \(TS\):/g, "• Jumlah Jualan (TS):")
      .replace(/• House Brand \(HB\):/g, "• Jenama Sendiri (HB):")
      .replace(/• High Margin \(HM\):/g, "• Margin Tinggi (HM):")
      .replace(/• Customer Count:/g, "• Bilangan Pelanggan:")
      .replace(/• Average Basket Size:/g, "• Purata Saiz Bakul:")
      .replace(/• FY27 Basket Size \(MTD\):/g, "• Saiz Bakul FY27 (MTD):")
      .replace(/• AL Target Coverage:/g, "• Pelarasan Sasaran Cuti Tahunan (AL):")
      .replace(/\(HB Basket:/g, "(Bakul HB:")
      .replace(/transactions/g, "transaksi")
      .replace(/• MTD Progress:/g, "• Kemajuan Terkumpul MTD:")
      .replace(/\(Ahead 🟢\)/g, "(Mendahului 🟢)")
      .replace(/\(Behind 🔴\)/g, "(Ketinggalan 🔴)")
      .replace(/💡 \*Operational Takeaway:\*/g, "💡 *Sorotan Operasi Semalam:*");
  }
  return t;
}

function translateBriefingSec2Deterministic(sec2, lang) {
  if (!sec2) return "";
  let t = sec2;
  if (lang === "zh") {
    t = t
      .replace(/• \[Specific Direction\]:/g, "• [明确行动方向]:")
      .replace(/• \[Operational Focus\]:/g, "• [营运执行重点]:")
      .replace(/Push DPOS 2 HB \+ 1 HM pairing at counter today \(focus: ([^)]+)\) and invite every > RM 50 receipt to install Public Medicare App strictly when NO queue is waiting\./g,
        "今日柜台全力推进 DPOS 2 HB + 1 HM 搭配（本周焦点：$1），并在无人排队时邀请每张 > RM 50 收据顾客安装 Public Medicare App。")
      .replace(/Keep Front-Door Bulk Slow-Moving Display \(≥180d\) & Pre-Counter PWP stocked, follow FEFO strictly, and uphold Zero-Eating rule in front of customers\./g,
        "保持门口慢销品整堆陈列（≥180天）与收银台前 PWP 货量充足，严格遵守 FEFO 原则，严禁在顾客面前进食。")
      .replace(/• \[Sales Focus\]:/g, "• [今日销售重点]:")
      .replace(/• \[Counter KPIs\]:/g, "• [柜台每日关键指标 KPI]:")
      .replace(/Daily store target TS RM ([0-9,.]+), HB target RM ([0-9,.]+) \(pushing for 40%\+ HB ratio(?: & FY27 Basket Size RM 50–60 via 2 HB \+ 1 HM)?\)\. Yesterday achieved ([0-9.]+)%—let's build on this momentum today!/g,
        "今日门市总销售目标 TS RM $1，HB 目标 RM $2（冲刺 40%+ HB 占比 & 透过 2 HB + 1 HM 达成 FY27 客单价 RM 50–60）。昨日达成 $3%——让我们乘胜追击，今天再创佳绩！")
      .replace(/📱 Public Medicare App ≥10% tx \(invite every >RM 50 receipt to install & claim voucher ONLY when no queue\) \| 🏥 PeKa B40 Clinic Referral \(1\/day = RM 5 via PMG Hub\) \| ⭐ 5★ Google Review & 🩸 Morning Glucose ≥9% tx\./g,
        "📱 Public Medicare App ≥10% 交易（每张 >RM 50 收据仅在无人排队时邀请安装并领取优惠券）| 🏥 PeKa B40 诊所转介（每日 1 宗 = 透过 PMG Hub 获 RM 5 奖励）| ⭐ 5★ Google 好评 & 🩸 早间测血糖 ≥9% 交易。");
  } else if (lang === "ms") {
    t = t
      .replace(/• \[Specific Direction\]:/g, "• [Hala Tuju Spesifik]:")
      .replace(/• \[Operational Focus\]:/g, "• [Fokus Operasi]:")
      .replace(/Push DPOS 2 HB \+ 1 HM pairing at counter today \(focus: ([^)]+)\) and invite every > RM 50 receipt to install Public Medicare App strictly when NO queue is waiting\./g,
        "Tingkatkan padanan DPOS 2 HB + 1 HM di kaunter hari ini (fokus: $1) dan jemput setiap resit > RM 50 muat turun Aplikasi Public Medicare HANYA bila tiada pelanggan beratur.")
      .replace(/Keep Front-Door Bulk Slow-Moving Display \(≥180d\) & Pre-Counter PWP stocked, follow FEFO strictly, and uphold Zero-Eating rule in front of customers\./g,
        "Pastikan Paparan Pukal Stok Perlahan Depan Pintu (≥180 hari) & PWP Sebelum Kaunter sentiasa penuh, patuhi FEFO dengan ketat, dan amalkan peraturan Sifar Makan di hadapan pelanggan.")
      .replace(/• \[Sales Focus\]:/g, "• [Fokus Jualan Hari Ini]:")
      .replace(/• \[Counter KPIs\]:/g, "• [KPI Kaunter Harian]:")
      .replace(/Daily store target TS RM ([0-9,.]+), HB target RM ([0-9,.]+) \(pushing for 40%\+ HB ratio(?: & FY27 Basket Size RM 50–60 via 2 HB \+ 1 HM)?\)\. Yesterday achieved ([0-9.]+)%—let's build on this momentum today!/g,
        "Sasaran harian cawangan TS RM $1, sasaran HB RM $2 (sasaran 40%+ nisbah HB & Saiz Bakul FY27 RM 50–60 melalui formula 2 HB + 1 HM). Semalam capai $3%—mari kita bina kejayaan ini hari ini!")
      .replace(/📱 Public Medicare App ≥10% tx \(invite every >RM 50 receipt to install & claim voucher ONLY when no queue\) \| 🏥 PeKa B40 Clinic Referral \(1\/day = RM 5 via PMG Hub\) \| ⭐ 5★ Google Review & 🩸 Morning Glucose ≥9% tx\./g,
        "📱 Aplikasi Public Medicare ≥10% transaksi (jemput setiap resit >RM 50 muat turun & tebus baucar HANYA bila tiada pelanggan beratur) | 🏥 Rujukan Klinik PeKa B40 (1/hari = insentif RM 5 melalui PMG Hub) | ⭐ Ulasan Google 5★ & 🩸 Ujian Glukosa Pagi ≥9% transaksi.");
  }
  return t;
}

function translateBriefingSec3Deterministic(sec3, lang) {
  if (!sec3) return "";
  let t = sec3;
  if (lang === "zh") {
    t = t
      .replace(/• \[Measurable Parameter\]:/g, "• [可量化目标指标]:")
      .replace(/Daily TS target RM ([0-9,.]+) \| Daily HB target RM ([0-9,.]+) \(≥40% HB ratio & FY27 Basket RM 50–60\)\./g,
        "今日 TS 目标 RM $1 | 今日 HB 目标 RM $2（≥40% HB 占比 & FY27 客单价 RM 50–60）。")
      .replace(/• \[HQ Incentive Tracking\]:/g, "• [总部奖励指标追踪]:")
      .replace(/Outlet MTD HB is RM ([0-9,.]+) \/ RM ([0-9,.]+) \(([0-9.]+)%\), steadily pacing toward the FY2027 Tier 3 incentive \(RM 500\/pax reward\)!/g,
        "门市本月 MTD HB 达 RM $1 / RM $2 ($3%)，正稳步迈向 FY2027 第3阶梯奖励（每人 RM 500 激励奖金）！")
      .replace(/• \[Counter KPIs\]:/g, "• [柜台可量化 KPI]:")
      .replace(/📱 Public Medicare App ≥10% tx \| 🏥 PeKa B40 Referral ≥1\/day \(RM 5\/ref\) \| 🩸 Morning Glucose ≥9% tx \| ⭐ 5★ Google Review\./g,
        "📱 Public Medicare App ≥10% 交易 | 🏥 PeKa B40 转介 ≥1宗/天（RM 5/宗）| 🩸 早间测血糖 ≥9% 交易 | ⭐ 5★ Google 好评。");
  } else if (lang === "ms") {
    t = t
      .replace(/• \[Measurable Parameter\]:/g, "• [Parameter Boleh Diukur]:")
      .replace(/Daily TS target RM ([0-9,.]+) \| Daily HB target RM ([0-9,.]+) \(≥40% HB ratio & FY27 Basket RM 50–60\)\./g,
        "Sasaran harian TS RM $1 | Sasaran harian HB RM $2 (≥40% nisbah HB & Saiz Bakul FY27 RM 50–60).")
      .replace(/• \[HQ Incentive Tracking\]:/g, "• [Penjejakan Insentif HQ]:")
      .replace(/Outlet MTD HB is RM ([0-9,.]+) \/ RM ([0-9,.]+) \(([0-9.]+)%\), steadily pacing toward the FY2027 Tier 3 incentive \(RM 500\/pax reward\)!/g,
        "MTD HB cawangan kini RM $1 / RM $2 ($3%), bergerak mantap menuju insentif Tahap 3 FY2027 (ganjaran RM 500/orang)!")
      .replace(/• \[Counter KPIs\]:/g, "• [KPI Kaunter Boleh Diukur]:")
      .replace(/📱 Public Medicare App ≥10% tx \| 🏥 PeKa B40 Referral ≥1\/day \(RM 5\/ref\) \| 🩸 Morning Glucose ≥9% tx \| ⭐ 5★ Google Review\./g,
        "📱 Aplikasi Public Medicare ≥10% transaksi | 🏥 Rujukan PeKa B40 ≥1/hari (RM 5/rujukan) | 🩸 Ujian Glukosa Pagi ≥9% transaksi | ⭐ Ulasan Google 5★.");
  }
  return t;
}

function translateBriefingSec4Deterministic(sec4, lang) {
  if (!sec4 || typeof sec4 !== 'string') return "";
  
  const standardFefoLines = [
    "Make sure follow FEFO",
    "Clean gondola from front to back and snap photo to google chat.",
    "Refill stock and snap photo to google chat.",
    "Update price gondola and snap photo into google chat."
  ];
  
  const isDefaultExact = standardFefoLines.every(line => sec4.includes(line)) && sec4.trim().split('\n').filter(Boolean).length <= 4;
  if (isDefaultExact) {
    if (lang === "zh") {
      return "• 严格遵守 FEFO(先到期先出)原则\n• 从前到后彻底清洁货架，拍照发送至 Google Chat。\n• 补齐排面缺货，拍照发送至 Google Chat。\n• 更新货架价格标签，拍照发送至 Google Chat。";
    } else if (lang === "ms") {
      return "• Pastikan patuhi prinsip FEFO (First-Expired, First-Out)\n• Bersihkan gondola dari depan ke belakang dan hantar gambar ke Google Chat.\n• Tambah stok barang dan hantar gambar ke Google Chat.\n• Kemas kini tanda harga gondola dan hantar gambar ke Google Chat.";
    }
  }

  // Preserve custom time-bound deadlines and leader job scopes while localizing standard S.M.A.R.T. & SOP cues
  const lines = sec4.split('\n');
  const translated = lines.map(line => {
    const raw = line.trim();
    if (!raw) return "";
    if (/^\(⭐ Detailed Future Leaders jobscopes/i.test(raw)) {
      return lang === "zh"
        ? "(⭐ Future Leaders 详细职责分工请在专属的「Future Leaders」页面查看)"
        : (lang === "ms" ? "(⭐ Skop tugasan terperinci Future Leaders diuruskan dalam tab khas 'Future Leaders')" : raw);
    }
    const prefix = /^[•\-\*]/.test(raw) ? "" : "• ";

    if (/\[Time-Bound\]:.*6S gondola clean.*by 11:00 AM/i.test(raw)) {
      return lang === "zh"
        ? "• [时间节点]: 每日上午 11:00 前在 6S 专区完成货架从前到后清洁（含迷你吸尘器除尘）、补货与价签拍照打卡。"
        : (lang === "ms" ? "• [Had Masa]: Lengkapkan gambar pembersihan gondola 6S (depan ke belakang + vakum mini), tambah stok & tanda harga di bahagian 6S sebelum 11:00 pagi." : raw);
    }
    if (/\[Shift Handover\]:.*FEFO.*shift handover/i.test(raw)) {
      return lang === "zh"
        ? "• [交接班期限]: 交接班前完成 FEFO 与库存核对。"
        : (lang === "ms" ? "• [Serah Tugas Syif]: Semak FEFO & kiraan stok sebelum serah tugas syif." : raw);
    }
    if (/\[Weekly DPOS Deadline\]:.*Sunday 6:00 PM/i.test(raw)) {
      return lang === "zh"
        ? "• [每周 DPOS 截止期限]: 周日下午 6:00 前完成每周 DPOS 测验与角色扮演（含 Case Rx 处方单）。"
        : (lang === "ms" ? "• [Tarikh Akhir DPOS Mingguan]: Lengkapkan Kuiz Mingguan & Main Peranan DPOS (termasuk Case Rx) sebelum Ahad 6:00 petang." : raw);
    }
    if (/make\s*sure\s*follow\s*fefo/i.test(raw)) {
      return lang === "zh" ? "• 严格遵守 FEFO(先到期先出)原则" : (lang === "ms" ? "• Pastikan patuhi prinsip FEFO (First-Expired, First-Out)" : raw);
    }
    if (/clean\s*gondola.*(google\s*chat|6s\s*section)/i.test(raw)) {
      return lang === "zh" ? "• 从前到后彻底清洁货架，并在 6S 专区拍照打卡。" : (lang === "ms" ? "• Bersihkan gondola dari depan ke belakang dan muat naik gambar di bahagian 6S." : raw);
    }
    if (/refill\s*stock.*(google\s*chat|6s\s*section)/i.test(raw)) {
      return lang === "zh" ? "• 补齐排面缺货，并在 6S 专区拍照打卡。" : (lang === "ms" ? "• Tambah stok barang dan muat naik gambar di bahagian 6S." : raw);
    }
    if (/update\s*price.*(google\s*chat|6s\s*section)/i.test(raw)) {
      return lang === "zh" ? "• 更新货架价格标签，并在 6S 专区拍照打卡。" : (lang === "ms" ? "• Kemas kini tanda harga gondola dan muat naik gambar di bahagian 6S." : raw);
    }
    if (/front-door\s*bulk\s*slow-moving/i.test(raw)) {
      return lang === "zh" ? "• 门口慢销品整堆陈列（≥180天滞销库存须一开门即清晰可见）— 在 6S 专区拍照打卡。" : (lang === "ms" ? "• Paparan Pukal Stok Perlahan Depan Pintu (stok ≥180 hari kelihatan sebaik pintu dibuka) — muat naik gambar di bahagian 6S." : raw);
    }
    if (/pre-counter\s*pwp\s*setup/i.test(raw)) {
      return lang === "zh" ? "• 收银台前 PWP 陈列（PWP 商品与清单必须摆放在结账台前方供排队顾客浏览）— 在 6S 专区拍照打卡。" : (lang === "ms" ? "• Susunan PWP Sebelum Kaunter (item & senarai PWP diletakkan SEBELUM kaunter bayaran) — muat naik gambar di bahagian 6S." : raw);
    }
    if (/mini-vacuum\s*dust\s*check|zero\s*eating\s*rule/i.test(raw)) {
      return lang === "zh" ? "• 迷你吸尘器除尘检查 & 店内严禁进食守则（货架无尘；仅限休息时间在后方区域用餐，严禁在顾客面前进食）— 在 6S 专区拍照打卡。" : (lang === "ms" ? "• Semakan Habuk Vakum Mini & Peraturan Sifar Makan (rak bebas habuk; DILARANG makan di dalam farmasi kecuali waktu rehat di ruang belakang, jangan sekali-kali di hadapan pelanggan) — muat naik gambar di bahagian 6S." : raw);
    }
    if (lang === "zh") {
      return prefix + raw.replace(/^[•\-\*]\s*/, '')
        .replace(/\[Time-Bound\]:/g, "[时间节点]:")
        .replace(/\[Shift Handover\]:/g, "[交接班期限]:")
        .replace(/\[Weekly DPOS Deadline\]:/g, "[每周 DPOS 截止期限]:");
    } else if (lang === "ms") {
      return prefix + raw.replace(/^[•\-\*]\s*/, '')
        .replace(/\[Time-Bound\]:/g, "[Had Masa]:")
        .replace(/\[Shift Handover\]:/g, "[Serah Tugas Syif]:")
        .replace(/\[Weekly DPOS Deadline\]:/g, "[Tarikh Akhir DPOS Mingguan]:");
    }
    return prefix + raw.replace(/^[•\-\*]\s*/, '');
  });

  return translated.filter(Boolean).join('\n');
}

function translateBriefingSec5Deterministic(sec5, lang) {
  if (!sec5) return "";
  let t = sec5;
  if (lang === "zh") {
    t = t
      .replace(/🏆 \*Yesterday's House Brand Top Performers:\*?/g, "🏆 *昨日门市 House Brand 榜样先锋:*")
      .replace(/🥇 1st Place:/g, "🥇 冠军 (第1名):")
      .replace(/🥈 2nd Place:/g, "🥈 亚军 (第2名):")
      .replace(/🥉 3rd Place:/g, "🥉 季军 (第3名):")
      .replace(
        /Thank you all for your hard work and great team coordination yesterday! Every professional clinical pairing genuinely improves customer wellness\. Let's keep up the great effort today! 💪🔥/g,
        "感谢大家昨天的辛勤付出与默契配合！每一次专业的临床搭配推荐，都能切实守护顾客的健康与福祉。今天让我们齐心协力，再创佳绩！💪🔥"
      )
      .replace(
        /💡 \*Featured House Brand Clinical Pairing \(Clinical Upsell\):\*/g,
        "💡 *今日精选 House Brand 临床搭配推荐 (专业增售):*"
      )
      .replace(/• Standard Relief \(OTC\):/g, "• 基础对症舒缓 (OTC):")
      .replace(/• Golden Pairing \(HB\):/g, "• 黄金临床搭配 (HB):")
      .replace(/• Recommended Dialogue:/g, "• 专业沟通话术推荐:")
      .replace(/• Red Flags \(Refer Pharmacist\):/g, "• 警示指征 (转介药剂师):");

    if (window.PMG_CLINICAL_UPSELL_MODULES) {
      window.PMG_CLINICAL_UPSELL_MODULES.forEach(m => {
        if (m.condition && m.chineseTitle) {
          t = t.replace(new RegExp("【" + escapeBriefingRegex(m.condition) + "】", "g"), "【" + m.chineseTitle + "】");
        }
        if (m.script && m.scriptZh) {
          t = t.replace(m.script, m.scriptZh);
        }
        if (m.redFlags && m.redFlagsZh) {
          t = t.replace(m.redFlags, m.redFlagsZh);
        }
      });
    }
  } else if (lang === "ms") {
    t = t
      .replace(/🏆 \*Yesterday's House Brand Top Performers:\*?/g, "🏆 *Pencapaian Terbaik House Brand Semalam:*")
      .replace(/🥇 1st Place:/g, "🥇 Tempat Pertama:")
      .replace(/🥈 2nd Place:/g, "🥈 Tempat Kedua:")
      .replace(/🥉 3rd Place:/g, "🥉 Tempat Ketiga:")
      .replace(
        /Thank you all for your hard work and great team coordination yesterday! Every professional clinical pairing genuinely improves customer wellness\. Let's keep up the great effort today! 💪🔥/g,
        "Terima kasih atas kerja keras dan kerjasama pasukan yang hebat semalam! Setiap padanan klinikal profesional benar-benar meningkatkan kesihatan pelanggan. Mari kita kekalkan momentum cemerlang ini hari ini! 💪🔥"
      )
      .replace(
        /💡 \*Featured House Brand Clinical Pairing \(Clinical Upsell\):\*/g,
        "💡 *Padanan Klinikal House Brand Pilihan Hari Ini (Upsell Klinikal):*"
      )
      .replace(/• Standard Relief \(OTC\):/g, "• Melegakan Simptom Asas (OTC):")
      .replace(/• Golden Pairing \(HB\):/g, "• Padanan Emas (House Brand):")
      .replace(/• Recommended Dialogue:/g, "• Cadangan Dialog Komunikasi:")
      .replace(/• Red Flags \(Refer Pharmacist\):/g, "• Tanda Amaran (Rujuk Ahli Farmasi):");

    if (window.PMG_CLINICAL_UPSELL_MODULES) {
      window.PMG_CLINICAL_UPSELL_MODULES.forEach(m => {
        if (m.condition && m.msTitle) {
          t = t.replace(new RegExp("【" + escapeBriefingRegex(m.condition) + "】", "g"), "【" + m.msTitle + "】");
        }
        if (m.script && m.scriptMs) {
          t = t.replace(m.script, m.scriptMs);
        }
        if (m.redFlags && m.redFlagsMs) {
          t = t.replace(m.redFlags, m.redFlagsMs);
        }
      });
    }
  }
  return t;
}

async function callGeminiBriefingTranslator(prompt) {
  const keys = getGeminiApiKeys();
  if (!keys || keys.length === 0) return null;

  const candidateModels = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.8-flash"
  ];

  for (let kIdx = 0; kIdx < keys.length; kIdx++) {
    const curKey = keys[kIdx];
    for (const model of candidateModels) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        let response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${curKey}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": curKey
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              thinkingConfig: { thinkingLevel: "MINIMAL" }
            }
          })
        });
        if (response.status === 400) {
          response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${curKey}`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": curKey
            },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json"
              }
            })
          });
        }

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          const candidate = data.candidates && data.candidates[0];
          const rawText = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;
          if (rawText) {
            const fence = String.fromCharCode(96, 96, 96);
            const cleanJson = rawText.split(fence + "json").join("").split(fence).join("").trim();
            const parsed = JSON.parse(cleanJson);
            if (parsed && parsed.sec2 && parsed.sec5) {
              return parsed;
            }
          }
        }
      } catch (err) {
        console.warn(`Translation Gemini key #${kIdx + 1} model ${model} error:`, err.message);
      }
    }
  }
  return null;
}

async function translateDailyBriefing(targetLang) {
  const briefing = window.activeDailyBriefing;
  if (!briefing) throw new Error("No briefing loaded to translate.");

  const langLabel = targetLang === "zh" ? "Simplified Chinese (华语/中文)" : "Bahasa Melayu (BM)";
  const prompt = `You are an expert bilingual pharmaceutical retail operations director for PMG Pharmacy in Malaysia.
Translate the following 4-section S.M.A.R.T. Daily Sales Briefing into ${langLabel}.

STRICT RULES:
1. Preserve all numerical figures, currency tags (e.g. RM 12,010.11), percentages, transaction counts, times, dates, and emojis.
2. Preserve exact product names unchanged (e.g. "JH Nutrition Sleepright Capsule", "systoright", "vk gentle cleanser", "Nutribridge menz", "Valerian + Passionflower", "Nutribridge Sheep Placenta 600mg").
3. Preserve staff names in English (e.g. Chai Yee Sian, Jong Pei Choo).
4. Section keys map to: "sec2" = 1. Specific Direction (S), "sec3" = 2. Measurable Parameter (M), "sec4" = 3. Time-Bound (T), "sec5" = 4. Recognition & Team Encouragement.
5. Translate the entire sec5, including podium ranks ("1st Place" -> 冠军/Tempat Pertama, etc.), the team encouragement message, and the entire "Featured House Brand Clinical Pairing (Clinical Upsell)" block (condition name, standard relief, golden pairing, recommended dialogue, and red flags).
6. Return ONLY a valid JSON object with keys: "sec2", "sec3", "sec4", "sec5". Do not include Markdown fences or extra commentary.

Input Briefing to translate:
1. Specific Direction (S) [sec2]:
${briefing.sec2}

2. Measurable Parameter (M) [sec3]:
${briefing.sec3}

3. Time-Bound (T) [sec4]:
${briefing.sec4}

4. Recognition & Team Encouragement [sec5]:
${briefing.sec5}`;

  let jsonResult = null;
  try {
    jsonResult = await callGeminiBriefingTranslator(prompt);
  } catch (e) {
    console.warn("Direct Gemini translation notice:", e);
  }

  // Robust, complete deterministic fallback if Gemini is offline or unkeyed
  if (!jsonResult || !jsonResult.sec2 || !jsonResult.sec5) {
    jsonResult = {
      sec1: translateBriefingSec1Deterministic(briefing.sec1, targetLang),
      sec2: translateBriefingSec2Deterministic(briefing.sec2, targetLang),
      sec3: translateBriefingSec3Deterministic(briefing.sec3, targetLang),
      sec4: translateBriefingSec4Deterministic(briefing.sec4, targetLang),
      sec5: translateBriefingSec5Deterministic(briefing.sec5, targetLang)
    };
  } else if (!jsonResult.sec1) {
    jsonResult.sec1 = translateBriefingSec1Deterministic(briefing.sec1, targetLang);
  }

  if (!briefing.translations) briefing.translations = {};
  briefing.translations[targetLang] = jsonResult;

  const branchUpper = (briefing.branch || selectedBranch || "KOTA SENTOSA").toUpperCase();
  try {
    localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefing));
  } catch (e) {}

  return jsonResult;
}

async function saveAndPublishBriefing() {
  if (!currentBriefingState) return;

  const btn = document.getElementById("btnSaveBriefingPublish");
  if (btn) btn.innerText = "⏳ Publishing & Broadcasting...";
  const topBtn = document.getElementById("btnSaveBriefingPublishTop");
  if (topBtn) topBtn.innerText = "⏳ Publishing...";

  const sec1El = document.getElementById("briefingSec1Text");
  const sec2El = document.getElementById("briefingSec2Input");
  const sec3El = document.getElementById("briefingSec3Input");
  const sec4El = document.getElementById("briefingSec4Input");
  const sec5El = document.getElementById("briefingSec5Text");

  const sec1 = ((sec1El && sec1El.innerText) || currentBriefingState.sec1 || "").trim();
  const rawSec2 = (sec2El && sec2El.value) || currentBriefingState.sec2 || "";
  const rawSec3 = (sec3El && sec3El.value) || currentBriefingState.sec3 || "";
  const rawSec4 = (sec4El && sec4El.value) || currentBriefingState.sec4 || "";
  const sec5 = ((sec5El && sec5El.innerText) || currentBriefingState.sec5 || "").trim();

  const sec2 = formatSectionText(rawSec2);
  const sec3 = formatSectionText(rawSec3);
  const sec4 = formatSectionText(rawSec4);

  const branch = currentBriefingState.branch || selectedBranch || "Kota Sentosa";
  const branchUpper = branch.toUpperCase();
  const dateDisplay = currentBriefingState.dateDisplay || formatDisplayDate(new Date());
  const dateIsoKey = currentBriefingState.dateIsoKey || formatMytIsoDate(new Date());

  const freshZhTrans = {
    sec1: translateBriefingSec1Deterministic(sec1, 'zh'),
    sec2: translateBriefingSec2Deterministic(sec2, 'zh'),
    sec3: translateBriefingSec3Deterministic(sec3, 'zh'),
    sec4: translateBriefingSec4Deterministic(sec4, 'zh'),
    sec5: translateBriefingSec5Deterministic(sec5, 'zh')
  };
  const freshMsTrans = {
    sec1: translateBriefingSec1Deterministic(sec1, 'ms'),
    sec2: translateBriefingSec2Deterministic(sec2, 'ms'),
    sec3: translateBriefingSec3Deterministic(sec3, 'ms'),
    sec4: translateBriefingSec4Deterministic(sec4, 'ms'),
    sec5: translateBriefingSec5Deterministic(sec5, 'ms')
  };

  const existingActive = window.activeDailyBriefing || (currentData && currentData.dailyBriefing);
  const existingSameDayReceipts = (existingActive && (!existingActive.dateIsoKey || existingActive.dateIsoKey === dateIsoKey))
    ? getBriefingReadReceipts(existingActive)
    : getLocalBriefingReads(branchUpper, dateIsoKey);

  const briefingPayload = {
    branch: branch,
    dateDisplay: dateDisplay,
    dateIsoKey: dateIsoKey,
    sec1: sec1,
    sec2: sec2,
    sec3: sec3,
    sec4: sec4,
    sec5: sec5,
    readReceipts: existingSameDayReceipts,
    featuredModule: currentBriefingState.featuredModule || null,
    updatedBy: (currentUser && currentUser.name) || "PIC",
    updatedAt: new Date().toISOString(),
    translations: {
      zh: freshZhTrans,
      ms: freshMsTrans
    }
  };

  // 1. Optimistic Synchronous In-Memory & Local Save (<10ms)
  if (currentData) {
    currentData.dailyBriefing = briefingPayload;
  }
  window.activeDailyBriefing = briefingPayload;
  try {
    localStorage.setItem("pmg_saved_briefing_" + branchUpper, JSON.stringify(briefingPayload));
    localStorage.setItem("pmg_saved_briefing_time_" + branchUpper, String(Date.now()));
  } catch (e) {}

  // 2. Direct DOM Text Update for Instant Visual Confirmation
  const s2 = document.getElementById("dashBriefingSec2");
  const s3 = document.getElementById("dashBriefingSec3");
  const s4 = document.getElementById("dashBriefingSec4");
  const s5 = document.getElementById("dashBriefingSec5");
  if (s2) s2.innerText = sec2;
  if (s3) s3.innerText = sec3;
  if (s4) s4.innerText = sec4;
  if (s5) s5.innerText = sec5;

  renderDashboardDailyBriefing();
  closeDailyBriefingModal();
  if (btn) btn.innerText = "💾 Save & Publish Briefing";
  if (topBtn) topBtn.innerText = "💾 Save & Publish";

  // 3. Background Asynchronous Save to Google Sheet (Non-blocking, sendPush: false)
  fetch(API_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: 'saveDailyBriefing',
      branch: branch,
      date: dateIsoKey,
      briefing: briefingPayload,
      username: (currentUser && currentUser.username) || 'manager',
      sendPush: false
    })
  }).then(function(res) {
    return res.json();
  }).then(function(res) {
    console.log("Background Google Sheet save complete for branch:", branch, res);
  }).catch(function(err) {
    console.warn("Background briefing save notice:", err);
  });

  alert("🎉 S.M.A.R.T. Daily Briefing published!\n• Live on App Dashboard for all teammates\n• Changes show up directly on screen.\n• Saving to Google Sheet in background...");
}

async function triggerTest11PmBriefingPush() {
  const btn = (typeof event !== 'undefined' && event && event.target) ? event.target : null;
  if (btn) btn.innerText = "⏳ Testing Push...";
  try {
    const branch = selectedBranch || DEFAULT_BRANCH;
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: 'sendBackendNativePush',
        branch: branch,
        title: `PMG ${branch}: Daily Briefing Ready!`,
        message: "Read daily sales report. Complete DPOS ASAP.",
        url: "https://williamchai1.github.io/pmgareasales/?tab=briefing"
      })
    });
    const data = await res.json();
    if (data && data.success) {
      alert(`✅ Native W3C Web Push dispatched for ${branch}!\n${data.message || "Subscribed devices will receive it within ~15–30 seconds."}`);
    } else {
      alert(`⚠️ Push dispatch not completed: ${(data && data.message) || "Check Apps Script GITHUB_PAT & deployment."}`);
    }
  } catch (e) {
    alert("Test push error: " + e.message);
  } finally {
    if (btn) btn.innerText = "🔔 Test Push Alert Now";
  }
}

// ─── PURE NATIVE W3C WEB PUSH ENGINE (OWN VAPID KEY + GAS SUBSCRIPTION STORE) ─
const PMG_VAPID_PUBLIC_KEY = "BHiabEwpOLUr8cWPsY7oaFFyMNyKtY5lZJZIqy321dKkU_tgIvOzlapZB-o07JCl9fQQiUQ2fHBOnR7vn2U_odM";
const PMG_WEBPUSH_SYNC_KEY = "pmg_webpush_vapid_synced";

function isIosNotStandalone() {
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const standalone = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  return !standalone;
}

function urlB64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function registerLockscreenWebPush(branchOverride) {
  if (isIosNotStandalone() && !('PushManager' in window)) {
    return { ok: false, reason: "ios_install_required" };
  }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: false, reason: "unsupported" };
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) {
      return { ok: false, reason: "no_push_manager" };
    }

    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      try {
        const expectedKey = urlB64ToUint8Array(PMG_VAPID_PUBLIC_KEY);
        const existingKey = sub.options && sub.options.applicationServerKey
          ? new Uint8Array(sub.options.applicationServerKey)
          : null;
        let keysMatch = false;
        if (existingKey && existingKey.length === expectedKey.length) {
          keysMatch = true;
          for (let i = 0; i < expectedKey.length; i++) {
            if (existingKey[i] !== expectedKey[i]) { keysMatch = false; break; }
          }
        }
        if (!keysMatch) {
          console.log("Migrating legacy push subscription to PMG VAPID key...");
          await sub.unsubscribe();
          localStorage.removeItem(PMG_WEBPUSH_SYNC_KEY);
          sub = null;
        }
      } catch (e) {
        console.warn("Push key check notice:", e);
      }
    }

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ToUint8Array(PMG_VAPID_PUBLIC_KEY)
      });
    }

    if (sub) {
      const raw = sub.toJSON();
      const targetBranch = branchOverride || (currentUser && currentUser.branch) || (typeof selectedBranch !== "undefined" ? selectedBranch : "") || DEFAULT_BRANCH;
      const payload = {
        action: "savePushSubscription",
        endpoint: raw.endpoint || "",
        p256dh: (raw.keys && raw.keys.p256dh) || "",
        auth: (raw.keys && raw.keys.auth) || "",
        username: (currentUser && currentUser.username) || "",
        name: (currentUser && currentUser.name) || "",
        branch: targetBranch,
        userAgent: (navigator.userAgent || "").slice(0, 180)
      };

      const res = await fetch(API_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });

      const result = await res.json();
      if (result && result.success === true) {
        localStorage.setItem(PMG_WEBPUSH_SYNC_KEY, PMG_VAPID_PUBLIC_KEY);
        console.log("✅ Native W3C Web Push registered with PMG backend:", result.totalSubscribers);
        return { ok: true, totalSubscribers: result.totalSubscribers || 0 };
      }
      localStorage.removeItem(PMG_WEBPUSH_SYNC_KEY);
      return { ok: false, reason: (result && result.message) || "server_error" };
    }
  } catch (err) {
    console.warn("Lockscreen Web Push subscription error:", err);
    return { ok: false, reason: err.message || "subscription_error" };
  }
  return { ok: false, reason: "no_subscription" };
}

function getBranchChannelSlug(branchName) {
  const b = branchName || (currentUser && currentUser.branch) || (typeof selectedBranch !== "undefined" ? selectedBranch : "") || "all";
  return "pmg-alert-" + String(b).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function initNativePushAlerts() {
  updateNativePushUiStatus();
  checkTeammatePushBanner();
  if ("Notification" in window && Notification.permission === "granted") {
    registerLockscreenWebPush()
      .then(function() {
        updateNativePushUiStatus();
      })
      .catch(function(e) {
        console.warn("Lockscreen auto-sync notice:", e);
        updateNativePushUiStatus();
      });
  }
}

function triggerNativeAlertNotification(title, message, url) {
  if ("Notification" in window && Notification.permission === "granted") {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        action: "showNotification",
        title: title,
        body: message,
        url: url || WEBAPP_LINK
      });
    } else {
      try {
        new Notification(title, {
          body: message,
          icon: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png",
          badge: "https://cdn-icons-png.flaticon.com/512/2966/2966327.png"
        });
      } catch (e) {}
    }
  }
}

function updateNativePushUiStatus() {
  const badge = document.getElementById("pushPermBadge");
  const btn = document.getElementById("btnSubscribePush");
  const chanSpan = document.getElementById("valBranchPushChannel");
  if (!badge) return;

  const branchLabel = (currentUser && currentUser.branch) || (typeof selectedBranch !== "undefined" ? selectedBranch : "") || DEFAULT_BRANCH;
  if (chanSpan) chanSpan.innerText = branchLabel + " (W3C VAPID)";

  if (isIosNotStandalone() && !("PushManager" in window)) {
    badge.innerText = "iOS: Add to Home Screen First";
    badge.style.background = "#fef3c7";
    badge.style.color = "#92400e";
    if (btn) btn.innerText = "📲 Add to Home Screen (iOS)";
    return;
  }

  if (!("Notification" in window) || !("PushManager" in window)) {
    badge.innerText = "Unsupported";
    badge.style.background = "#fee2e2";
    badge.style.color = "#991b1b";
    if (btn) btn.innerText = "⚠️ Push Unsupported";
    return;
  }

  const perm = Notification.permission;
  const isSynced = localStorage.getItem(PMG_WEBPUSH_SYNC_KEY) === PMG_VAPID_PUBLIC_KEY;
  if (perm === "granted" && isSynced) {
    badge.innerText = "Subscribed 🟢 (Lockscreen Active)";
    badge.style.background = "#dcfce7";
    badge.style.color = "#15803d";
    if (btn) btn.innerText = "✅ Lockscreen Push Active";
    dismissPushBanner();
  } else if (perm === "granted") {
    badge.innerText = "Needs Sync 🟡 (Tap Enable)";
    badge.style.background = "#fef9c3";
    badge.style.color = "#854d0e";
    if (btn) btn.innerText = "🔄 Sync Lockscreen Push";
  } else if (perm === "denied") {
    badge.innerText = "Blocked 🔴";
    badge.style.background = "#fee2e2";
    badge.style.color = "#991b1b";
    if (btn) btn.innerText = "⚠️ Notifications Blocked";
  } else {
    badge.innerText = "Not Subscribed 🟡";
    badge.style.background = "#fef9c3";
    badge.style.color = "#854d0e";
    if (btn) btn.innerText = "🔔 Enable Push Notifications";
  }
}

function checkTeammatePushBanner() {
  const banner = document.getElementById("teammatePushPromptBanner");
  if (!banner) return;

  const dismissed = sessionStorage.getItem("pmg_dismissed_push_banner");
  const isSynced = localStorage.getItem(PMG_WEBPUSH_SYNC_KEY) === PMG_VAPID_PUBLIC_KEY;
  if (dismissed || !("Notification" in window) || (Notification.permission === "granted" && isSynced)) {
    banner.style.display = "none";
    return;
  }
  banner.style.display = "block";
}

function dismissPushBanner() {
  const banner = document.getElementById("teammatePushPromptBanner");
  if (banner) banner.style.display = "none";
  sessionStorage.setItem("pmg_dismissed_push_banner", "true");
}

function openPushModal() {
  const modal = document.getElementById("pushNotificationModal");
  if (!modal) return;
  updateNativePushUiStatus();
  modal.style.display = "flex";
  history.pushState({ modal: "pushNotificationModal" }, "");
}

function closePushModal(shouldPop = true) {
  const modal = document.getElementById("pushNotificationModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === "pushNotificationModal") {
    history.back();
  }
}

async function subscribeToNativePush() {
  const btn = document.getElementById("btnSubscribePush");

  if (isIosNotStandalone() && !("PushManager" in window)) {
    updateNativePushUiStatus();
    alert("📲 On iPhone/iPad, Web Push only works after installing the app:\n\n1. Tap the Share icon (↑) in Safari\n2. Tap 'Add to Home Screen'\n3. Open 'PMG Hub' from your Home Screen\n4. Tap 'Enable Push Notifications' inside the installed app.");
    return;
  }

  if (!("Notification" in window) || !("PushManager" in window)) {
    if (btn) btn.innerText = "⚠️ Push Not Supported";
    alert("Push notifications are not supported on this browser.");
    return;
  }

  if (Notification.permission === "denied") {
    if (btn) btn.innerText = "⚠️ Notifications Blocked";
    updateNativePushUiStatus();
    alert("⚠️ Notifications are currently BLOCKED in your phone browser settings.\n\nTo unblock:\n1. Look at the top browser address bar next to williamchai1.github.io\n2. Tap the 🔒 lock icon (or ℹ️ tune icon)\n3. Tap 'Permissions' -> 'Notifications' -> Choose 'Allow'\n4. Refresh this page.");
    return;
  }

  if (btn) btn.innerText = "⏳ Registering Lockscreen Push...";

  try {
    let perm = Notification.permission;
    if (perm !== "granted") {
      perm = await Notification.requestPermission();
    }

    if (perm === "granted") {
      const regRes = await registerLockscreenWebPush();
      updateNativePushUiStatus();

      if (regRes && regRes.ok) {
        triggerNativeAlertNotification(
          "🎉 PMG Performance Hub",
          "Lockscreen Web Push is active! You will receive daily sales updates and training reminders.",
          WEBAPP_LINK
        );
        alert("🎉 Awesome! Native Lockscreen Push is now ACTIVE and synced!\n\nRegistered devices: " + (regRes.totalSubscribers || 1) + "\n\nTap '🚀 Send Test Alert' to verify delivery.");
      } else if (regRes && regRes.reason === "ios_install_required") {
        alert("📲 On iPhone/iPad, please tap Share → 'Add to Home Screen', then open PMG Hub from your Home Screen to activate lockscreen push.");
      } else {
        alert("⚠️ Browser permission granted, but cloud subscription sync failed:\n" + ((regRes && regRes.reason) || "Unknown error") + "\n\nPlease make sure the updated backend/Code.gs is deployed, then tap '🔄 Re-Sync Lockscreen Push'.");
      }
    } else {
      updateNativePushUiStatus();
      alert("⚠️ Notification permission was not granted. Tap 'Enable Push Notifications' and choose 'Allow'.");
    }
  } catch (err) {
    console.warn("Permission request error:", err);
    updateNativePushUiStatus();
    alert("⚠️ Could not activate push notifications: " + err.message);
  }
}
window.subscribeToOneSignalPush = subscribeToNativePush; // Alias
window.subscribeToNativePush = subscribeToNativePush;

async function sendTestNativePush() {
  const btn = (typeof event !== "undefined" && event && event.target) ? event.target : null;
  if (btn) btn.innerText = "⏳ Dispatching test alert...";

  const res = await dispatchPushNotification(
    "⚡ PMG Performance Hub Test Alert",
    "Great news! Native W3C lockscreen push alerts are active.",
    WEBAPP_LINK
  );

  if (btn) btn.innerText = "🚀 Send Test Alert";
  if (res && res.success) {
    alert("🚀 Test alert dispatched via Native W3C Web Push!\n\nSubscribed devices for " + res.branch + " will receive it within ~15–30 seconds.");
  } else {
    alert("⚠️ Server push dispatch notice:\n" + ((res && res.message) || "Check Apps Script GITHUB_PAT & send_web_push.yml setup.") + "\n\n(Local browser notification preview was still attempted.)");
  }
}
window.sendTestPushAlert = sendTestNativePush;
window.sendTestNativePush = sendTestNativePush;

async function dispatchPushNotification(title, message, url) {
  const branch = (currentUser && currentUser.branch) || (typeof selectedBranch !== "undefined" ? selectedBranch : "") || DEFAULT_BRANCH;
  const targetUrl = url || WEBAPP_LINK;

  // Immediate local sender feedback
  triggerNativeAlertNotification(title, message, targetUrl);

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "sendBackendNativePush",
        title: title,
        message: message,
        url: targetUrl,
        branch: branch
      })
    });
    const data = await res.json();
    return {
      success: Boolean(data && data.success),
      branch: branch,
      message: (data && data.message) || (data && data.success ? "Web Push dispatched." : "Server push dispatch failed.")
    };
  } catch (err) {
    console.warn("Backend push dispatch error:", err);
    return {
      success: false,
      branch: branch,
      message: err.message || "Network error contacting push backend."
    };
  }
}
window.dispatchPushNotification = dispatchPushNotification;

async function sendDposPendingReminderPush() {
  const branch = (currentUser && currentUser.branch) || (typeof selectedBranch !== "undefined" ? selectedBranch : "") || DEFAULT_BRANCH;

  let activeTopic = "Clinical Roleplay Consultation";
  let pendingNames = [];

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "dposSendReminderPush",
        branch: branch
      })
    });
    const result = await res.json();
    if (result) {
      if (result.activeTopic) activeTopic = result.activeTopic;
      if (result.pendingNames && Array.isArray(result.pendingNames)) {
        pendingNames = result.pendingNames;
      }
      const pendingListStr = pendingNames.length > 0 ? pendingNames.join(", ") : "All teammates";
      const ok = result.pushResult && result.pushResult.success;
      if (ok) {
        alert("🎉 DPOS Reminder Dispatched!\n\nTopic: " + activeTopic + "\nPending Staff (" + pendingNames.length + "): " + pendingListStr + "\n\n" + (result.pushResult.message || "Native Web Push queued."));
        return;
      }
    }
  } catch (err) {
    console.warn("GAS dposSendReminderPush error:", err);
  }

  const pushTitle = "🎓 DPOS Academy: Weekly Roleplay Pending!";
  const pushMessage = pendingNames.length > 0
    ? ("Reminder for " + branch.toUpperCase() + ": " + pendingNames.slice(0, 3).join(", ") + (pendingNames.length > 3 ? (" + " + (pendingNames.length - 3) + " others") : "") + " - Please complete your weekly roleplay (" + activeTopic + ") today!")
    : ("Reminder: Please complete this week's clinical roleplay consultation (" + activeTopic + ") in DPOS Academy today!");
  const pushUrl = "https://williamchai1.github.io/pmgareasales/?tab=academy";

  const pushRes = await dispatchPushNotification(pushTitle, pushMessage, pushUrl);
  const pendingListStr = pendingNames.length > 0 ? pendingNames.join(", ") : "All teammates";
  alert((pushRes.success ? "🎉 DPOS Reminder Dispatched!" : "⚠️ DPOS Reminder Notice:") + "\n\nTopic: " + activeTopic + "\nPending Staff (" + pendingNames.length + "): " + pendingListStr + "\n\n" + pushRes.message);
}
window.sendDposPendingReminderPush = sendDposPendingReminderPush;

async function openLockscreenAlertSubscribe() {
  const btn = document.getElementById("btnNtfyLockscreen");
  if (btn) btn.innerText = "⏳ Re-Syncing...";
  const res = await registerLockscreenWebPush();
  if (btn) btn.innerText = "🔄 Re-Sync Lockscreen Push";
  updateNativePushUiStatus();

  if (res && res.ok) {
    alert("✅ Lockscreen Web Push re-synced cleanly with PMG backend!\n\nRegistered devices: " + (res.totalSubscribers || 1) + "\nYou will receive alerts even when your phone is locked or closed.");
  } else if (res && res.reason === "ios_install_required") {
    alert("📲 On iPhone/iPad, tap Share → 'Add to Home Screen', open PMG Hub from your Home Screen, and tap Enable Push Notifications.");
  } else {
    alert("⚠️ Could not re-sync lockscreen push:\n" + ((res && res.reason) || "Ensure Notification permission is allowed and backend/Code.gs is updated."));
  }
}
window.openLockscreenAlertSubscribe = openLockscreenAlertSubscribe;


// ─── FUTURE LEADERS & STAFF ROLES ENGINE ─────────────────────────────────────
const DEFAULT_LEADERS_JOBSCOPE = [
  {
    role: "Pharmacist / PRP (Pharmacist in Charge)",
    category: "core",
    quota: 1,
    assigned: "Haniesha Louna / Daniela",
    icon: "💊",
    color: "#4338ca",
    bg: "#eef2ff",
    border: "#c7d2fe",
    tasks: [
      "Screen prescriptions, verify dosages, check drug interactions and dispense Schedule Poisons (Poison B/C) with clinical counseling.",
      "Provide comprehensive patient counseling on chronic disease titration (HTN, DM, Dyslipidemia), inhaler/insulin technique, and side-effect management.",
      "Conduct frontline clinical triage, assess OTC ailments, and coordinate urgent referrals for red-flag medical presentations.",
      "Supervise and mentor Pharmacist Assistants (PA) on the 100-point PMG Frontline Rubric and clinical House Brand acute pairings.",
      "Audit cold-chain storage (2-8°C / <25°C), maintain statutory Poison C and pseudoephedrine balance registers, and uphold pharmaceutical regulations."
    ]
  },
  {
    role: "Assistant Branch Manager (ABM)",
    category: "core",
    quota: 1,
    assigned: "Chai Yee Sian",
    icon: "👔",
    color: "#0f766e",
    bg: "#f0fdfa",
    border: "#99f6e4",
    tasks: [
      "Supervise daily branch opening and closing checklists, staff punctuality, shift duty rosters, and frontline grooming standards.",
      "Align the team during daily sales briefings: review yesterday's TS/HB numbers against monthly targets, set focus items, and track cashier PWP momentum.",
      "Manage cash float handovers, conduct mid-day register sweeps, verify end-of-day Z-readings, and prepare secure bank deposits.",
      "Supervise stock delivery receiving: cross-check purchase orders against physical cartons, identify damaged items, and submit receiving slips.",
      "Manage customer escalations and dispute resolution with professional empathy, ensuring top customer satisfaction and store reputation."
    ]
  },
  {
    role: "Pharmacist Assistant (PA / Frontline)",
    category: "core",
    quota: 1,
    assigned: "All Frontline Assistants (Fiona, Christina, Farizin, Nurhafizah)",
    icon: "🩺",
    color: "#1d4ed8",
    bg: "#eff6ff",
    border: "#bfdbfe",
    tasks: [
      "Deliver warm customer greetings, active listening, and execute the PMG DPOS protocol (Detect, Probe, Outline OTC, Support with House Brand).",
      "Drive cashier checkout excellence: introduce PMG Membership, enroll seniors into Senior Care Plus (SCP 55+ with 28th monthly free glucose test), and pitch cashier PWPs (>RM20).",
      "Execute daily 6S gondola upkeep: front-to-back wipe cleaning, shelf restocking, front-facing alignment, and snap verification photos.",
      "Enforce First-Expired, First-Out (FEFO) shelf rotation during replenishment and report items within 6 months of expiry to the Expiry Leader.",
      "Complete weekly DPOS Academy training modules, practice clinical customer scenarios, and maintain passing quiz scores."
    ]
  },
  {
    role: "Admin Leader",
    category: "portfolio",
    quota: 1,
    assigned: "Christina",
    icon: "📋",
    color: "#2563eb",
    bg: "#eff6ff",
    border: "#bfdbfe",
    tasks: [
      "Monitor Poison C and pseudoephedrine balance register daily.",
      "Monitor cold-chain and room temperature recording (2-8°C / <25°C).",
      "Monitor Prescription Book recording and dispensing stamps.",
      "Pack up dispensing & audit documents to send back monthly.",
      "Manage branch document archive and systematic storage.",
      "SCHB scanning and upload to HQ compliance folder."
    ]
  },
  {
    role: "Stock Expiry & Aging Leader",
    category: "portfolio",
    quota: 1,
    assigned: "Fiona",
    icon: "⏳",
    color: "#d97706",
    bg: "#fffbeb",
    border: "#fde68a",
    tasks: [
      "Extract invoices and input into PMG Hub Management before 15th of the month to HQ (action plan required).",
      "Extract monthly aging stock list and provide clearance action plan.",
      "Track Credit Notes (CN) from suppliers for returned goods."
    ]
  },
  {
    role: "Invoices and CN Leader",
    category: "portfolio",
    quota: 1,
    assigned: "Muhammad Nur Farizin",
    icon: "📑",
    color: "#0891b2",
    bg: "#ecfeff",
    border: "#a5f3fc",
    tasks: [
      "Cross-examine supplier invoices against purchase orders and physical stock received.",
      "Track pending CNs with supplier sales reps and match against returns.",
      "Organize monthly invoice binders systematically for audit readiness."
    ]
  },
  {
    role: "Gondola Merchandising & 6S Leader",
    category: "portfolio",
    quota: 1,
    assigned: "Chai Yee Sian",
    icon: "🧹",
    color: "#16a34a",
    bg: "#f0fdf4",
    border: "#bbf7d0",
    tasks: [
      "Enforce FEFO (First-Expired, First-Out) shelf rotation across all gondolas.",
      "Supervise daily front-to-back gondola cleaning and photo upload to Google Drive.",
      "Supervise stock refilling and front-facing before peak shifts.",
      "Audit shelf price tags daily and print replacements for missing/damaged tags."
    ]
  },
  {
    role: "Chronic Care & DPOS Champion",
    category: "portfolio",
    quota: 1,
    assigned: "Jong Pei Choo",
    icon: "🌟",
    color: "#9333ea",
    bg: "#faf5ff",
    border: "#e9d5ff",
    tasks: [
      "Drive daily DPOS customer triage and House Brand acute pairing practice.",
      "Educate and enroll eligible seniors into Senior Care Plus (55+).",
      "Promote and manage the 28th monthly free blood glucose test event.",
      "Mentor junior assistants on OTC-to-House Brand clinical pairing dialogues."
    ]
  },
  {
    role: "Marketing Leader",
    category: "portfolio",
    quota: 1,
    assigned: "Muhammad Nur Farizin",
    icon: "📣",
    color: "#e11d48",
    bg: "#fff1f2",
    border: "#fecdd3",
    tasks: [
      "Execute monthly HQ promotional campaigns, PWP (>RM20), GWP (RM250+), and seasonal display setups on time.",
      "Coordinate branch social media content, Reels/posters, WhatsApp Broadcasts, and local community outreach promos.",
      "Drive PMG Membership sign-ups, Senior Care Plus (SCP 55+) enrollments, and monthly 28th Free Blood Glucose Screening publicity.",
      "Maintain attractive promo signage, wobblers, bunting, and front-counter promotional displays for high-margin & House Brand focus items.",
      "Track branch promotional redemption momentum and share weekly customer feedback with PIC/ABM."
    ]
  }
];

let currentLeadersFilter = 'all';

function switchLeadersFilter(category) {
  currentLeadersFilter = category || 'all';

  const btnAll = document.getElementById("btnFilterRoleAll");
  const btnCore = document.getElementById("btnFilterRoleCore");
  const btnPort = document.getElementById("btnFilterRolePortfolio");

  if (btnAll) {
    btnAll.style.background = currentLeadersFilter === 'all' ? '#78350f' : 'white';
    btnAll.style.color = currentLeadersFilter === 'all' ? 'white' : '#78350f';
    btnAll.style.border = currentLeadersFilter === 'all' ? 'none' : '1.5px solid #fcd34d';
  }
  if (btnCore) {
    btnCore.style.background = currentLeadersFilter === 'core' ? '#4338ca' : 'white';
    btnCore.style.color = currentLeadersFilter === 'core' ? 'white' : '#4338ca';
    btnCore.style.border = currentLeadersFilter === 'core' ? 'none' : '1.5px solid #c7d2fe';
  }
  if (btnPort) {
    btnPort.style.background = currentLeadersFilter === 'portfolio' ? '#0f766e' : 'white';
    btnPort.style.color = currentLeadersFilter === 'portfolio' ? 'white' : '#0f766e';
    btnPort.style.border = currentLeadersFilter === 'portfolio' ? 'none' : '1.5px solid #99f6e4';
  }

  renderLeadersView();
}

function ensureDefaultLeaderPortfolios(list) {
  if (!Array.isArray(list)) return DEFAULT_LEADERS_JOBSCOPE.slice();
  const merged = list.slice();
  const hasMarketing = merged.some(item => item && /marketing/i.test(String(item.role || '')));
  if (!hasMarketing) {
    const marketingDefault = DEFAULT_LEADERS_JOBSCOPE.find(item => /marketing/i.test(String(item.role || '')));
    if (marketingDefault) {
      merged.push({ ...marketingDefault, tasks: (marketingDefault.tasks || []).slice() });
    }
  }
  return merged;
}

function getActiveLeadersJobscope() {
  const branchKey = (selectedBranch || DEFAULT_BRANCH).toUpperCase();
  if (currentData && currentData.leadersJobscope && Array.isArray(currentData.leadersJobscope) && currentData.leadersJobscope.length >= 8) {
    return ensureDefaultLeaderPortfolios(currentData.leadersJobscope);
  }
  try {
    const local = localStorage.getItem("pmg_leaders_jobscope_" + branchKey);
    if (local) {
      const parsed = JSON.parse(local);
      if (Array.isArray(parsed) && parsed.length >= 8) return ensureDefaultLeaderPortfolios(parsed);
    }
  } catch (e) {}
  return DEFAULT_LEADERS_JOBSCOPE;
}

function renderLeadersView() {
  const container = document.getElementById("leadersCardsContainer");
  const branchLabel = document.getElementById("leadersBranchLabel");
  const editBtn = document.getElementById("btnEditLeadersJobscope");
  if (!container) return;

  const bName = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  if (branchLabel) branchLabel.innerText = bName.toUpperCase();
  if (editBtn) {
    editBtn.style.display = isManagementOrPharmacist(currentUser) ? "inline-block" : "none";
  }

  const allTasks = getActiveLeadersJobscope();
  const coreCount = allTasks.filter(item => item && item.category === 'core').length;
  const portCount = allTasks.filter(item => item && item.category !== 'core').length;
  const btnAll = document.getElementById("btnFilterRoleAll");
  const btnCore = document.getElementById("btnFilterRoleCore");
  const btnPort = document.getElementById("btnFilterRolePortfolio");
  if (btnAll) btnAll.innerText = `🌟 All Roles (${allTasks.length})`;
  if (btnCore) btnCore.innerText = `👔 Core Positions: Pharmacist, ABM, PA (${coreCount})`;
  if (btnPort) btnPort.innerText = `⭐ Task Portfolios: Admin, 6S, Aging, CN, DPOS, Marketing (${portCount})`;

  const tasks = allTasks.filter(item => {
    if (currentLeadersFilter === 'core') return item.category === 'core';
    if (currentLeadersFilter === 'portfolio') return item.category !== 'core';
    return true;
  });

  container.innerHTML = tasks.map((item, idx) => {
    const taskListHtml = (item.tasks || []).map((t, tIdx) => `
      <li style="margin-bottom: 6px; line-height: 1.45; color: #334155;">
        ${t}
      </li>
    `).join('');

    const color = item.color || "#0f766e";
    const bg = item.bg || "#f0fdfa";
    const border = item.border || "#99f6e4";
    const icon = item.icon || "⭐";
    const isCore = item.category === 'core';
    const catBadge = isCore
      ? `<span style="background: white; border: 1.5px solid ${border}; color: ${color}; font-weight: 800; font-size: 0.65rem; padding: 2px 8px; border-radius: 12px;">👔 Core Position</span>`
      : `<span style="background: white; border: 1.5px solid ${border}; color: ${color}; font-weight: 800; font-size: 0.65rem; padding: 2px 8px; border-radius: 12px;">⭐ Task Portfolio</span>`;

    return `
      <div class="card" style="background: ${bg}; border: 1.5px solid ${border}; border-radius: 12px; padding: 14px; margin: 0; box-shadow: 0 2px 4px rgba(0,0,0,0.04);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
          <div>
            <div style="font-size: 0.95rem; font-weight: 800; color: ${color}; display: flex; align-items: center; gap: 6px;">
              <span>${icon}</span>
              <span>[${item.role}]</span>
            </div>
            <div style="font-size: 0.76rem; font-weight: 700; color: #475569; margin-top: 3px;">
              👤 Assigned: <span style="color: ${color}; font-weight: 800;">${item.assigned || 'Pending Assignment'}</span>
            </div>
          </div>
          ${catBadge}
        </div>
        <div style="border-top: 1px dashed ${border}; padding-top: 8px; margin-top: 4px;">
          <div style="font-size: 0.72rem; font-weight: 800; color: #475569; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
            Key Responsibilities & Deliverables:
          </div>
          <ol style="margin: 0; padding-left: 20px; font-size: 0.78rem;">
            ${taskListHtml}
          </ol>
        </div>
      </div>
    `;
  }).join('');
}

function openLeadersEditModal() {
  if (!isManagementOrPharmacist(currentUser)) {
    alert("Access restricted: Only Management and Pharmacists can edit leadership job scopes.");
    return;
  }
  const modal = document.getElementById("leadersEditModal");
  const form = document.getElementById("leadersEditFormContainer");
  if (!modal || !form) return;

  const tasks = getActiveLeadersJobscope();
  form.innerHTML = tasks.map((item, idx) => {
    const isCore = item.category === 'core';
    const tagText = isCore ? '👔 Core Staff Position' : '⭐ Operational Task Portfolio';
    const tagColor = isCore ? '#4338ca' : '#0f766e';
    const tagBg = isCore ? '#eef2ff' : '#f0fdfa';

    return `
      <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 12px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span style="font-size: 0.68rem; font-weight: 800; color: ${tagColor}; background: ${tagBg}; padding: 2px 8px; border-radius: 6px;">
            ${tagText}
          </span>
          <span style="font-size: 0.68rem; color: #64748b; font-weight: 700;">Role #${idx + 1}</span>
        </div>
        <div style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px; flex-wrap: wrap;">
          <span style="font-size: 1.2rem;">${item.icon || '⭐'}</span>
          <input type="text" class="input-field" id="editLeaderRole_${idx}" value="${item.role}" placeholder="Role Title" style="flex: 1.5; margin: 0; font-weight: 800; font-size: 0.82rem;">
          <input type="text" class="input-field" id="editLeaderAssigned_${idx}" value="${item.assigned || ''}" placeholder="Assigned Teammate Name" style="flex: 1.2; margin: 0; font-weight: 700; font-size: 0.82rem; border-color: #0f766e;">
        </div>
        <div>
          <label style="font-size: 0.7rem; font-weight: 700; color: #475569;">Responsibilities (one per line):</label>
          <textarea class="input-field" id="editLeaderTasks_${idx}" rows="4" style="margin: 2px 0 0 0; font-size: 0.78rem; line-height: 1.4;">${(item.tasks || []).join('\n')}</textarea>
        </div>
      </div>
    `;
  }).join('');

  modal.style.display = "flex";
  history.pushState({ modal: 'leadersEditModal' }, '');
}

function closeLeadersEditModal(shouldPop = true) {
  const modal = document.getElementById("leadersEditModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'leadersEditModal') {
    history.back();
  }
}

async function saveLeadersJobscopeFromModal() {
  const currentList = getActiveLeadersJobscope();
  const updatedList = currentList.map((item, idx) => {
    const roleInput = document.getElementById(`editLeaderRole_${idx}`);
    const assignedInput = document.getElementById(`editLeaderAssigned_${idx}`);
    const tasksInput = document.getElementById(`editLeaderTasks_${idx}`);

    const role = roleInput ? roleInput.value.trim() : item.role;
    const assigned = assignedInput ? assignedInput.value.trim() : item.assigned;
    const tasksRaw = tasksInput ? tasksInput.value : '';
    const tasks = tasksRaw.split('\n').map(l => l.replace(/^[•\-\*\d\.]+\s*/, '').trim()).filter(Boolean);

    return {
      ...item,
      role: role || item.role,
      assigned: assigned || item.assigned,
      tasks: tasks.length > 0 ? tasks : item.tasks
    };
  });

  const branchKey = (selectedBranch || DEFAULT_BRANCH).toUpperCase();

  // 1. Optimistic Local Save (<10ms)
  if (!currentData) currentData = {};
  currentData.leadersJobscope = updatedList;
  try {
    localStorage.setItem("pmg_leaders_jobscope_" + branchKey, JSON.stringify(updatedList));
  } catch (e) {}

  renderLeadersView();
  if (typeof renderPersonalJobscopeSection === 'function') {
    renderPersonalJobscopeSection();
  }
  closeLeadersEditModal();

  // 2. Background Save to Google Sheets
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: 'saveLeadersJobscope',
        branch: selectedBranch || DEFAULT_BRANCH,
        tasks: updatedList,
        updatedBy: (currentUser && currentUser.name) || 'PIC'
      })
    });
    const data = await res.json();
    console.log("Leaders jobscope cloud save:", data);
    alert("✅ Staff roles and leadership job scopes saved and published successfully!");
  } catch (err) {
    console.warn("Background leaders save notice:", err);
    alert("✅ Job scopes saved locally! (Cloud sync will complete in background)");
  }
}

// ─── PERSONAL DAILY TARGET CALCULATOR (1.5 OFF/WK + AL) & ROLE JOBSCOPE ──────
var activePersonalStatsContext = null;
var personalAlSyncTimers = {};

function escapePersonalHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCurrentAlMonthKey() {
  try {
    const latestStr = (currentData && currentData.latestSalesDate) || '';
    const parsed = latestStr ? parseMytDate(latestStr) : parseMytDate(new Date());
    if (parsed) {
      return `${parsed.year}-${String(parsed.month + 1).padStart(2, '0')}`;
    }
  } catch (e) {}
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getPersonalAlStorageKey(staffName) {
  const ymKey = getCurrentAlMonthKey();
  const cleanName = String(staffName || (currentUser && (currentUser.username || currentUser.name)) || 'staff')
    .trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
  return `pmg_personal_al_${ymKey}_${cleanName}`;
}

function getBranchAlMapStorageKey() {
  const ymKey = getCurrentAlMonthKey();
  const bKey = String(selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  return `pmg_branch_al_map_${bKey}_${ymKey}`;
}

function getMergedBranchAlMap() {
  const merged = {};
  const cloudMap = (currentData && currentData.staffAlMap && typeof currentData.staffAlMap === 'object') ? currentData.staffAlMap : {};
  Object.keys(cloudMap).forEach(k => {
    if (cloudMap[k]) merged[String(k).trim().toLowerCase()] = cloudMap[k];
  });
  try {
    const localRaw = localStorage.getItem(getBranchAlMapStorageKey());
    if (localRaw) {
      const localMap = JSON.parse(localRaw);
      Object.keys(localMap || {}).forEach(k => {
        const keyLower = String(k).trim().toLowerCase();
        const loc = localMap[k];
        if (!loc) return;
        const existing = merged[keyLower];
        if (!existing || (loc.updatedAt && (!existing.updatedAt || String(loc.updatedAt) >= String(existing.updatedAt)))) {
          merged[keyLower] = loc;
        }
      });
    }
  } catch (e) {}
  return merged;
}

function getStaffAlForPerson(staffObjOrName) {
  const nameStr = typeof staffObjOrName === 'string' ? staffObjOrName : (staffObjOrName && staffObjOrName.name) || '';
  const userStr = typeof staffObjOrName === 'object' && staffObjOrName ? (staffObjOrName.username || '') : '';
  const merged = getMergedBranchAlMap();
  const candidates = [
    String(userStr).trim().toLowerCase(),
    String(nameStr).trim().toLowerCase()
  ].filter(Boolean);

  for (const c of candidates) {
    if (merged[c]) {
      return {
        monthlyAl: Math.max(0, Number(merged[c].monthlyAl) || 0),
        upcomingAl: Math.max(0, Number(merged[c].upcomingAl) || 0),
        upcomingCustomized: Boolean(merged[c].upcomingCustomized)
      };
    }
  }

  // Fallback fuzzy match by name substring in merged map
  if (nameStr) {
    const nLow = String(nameStr).trim().toLowerCase();
    const matchedKey = Object.keys(merged).find(k => k && (k.includes(nLow) || nLow.includes(k)));
    if (matchedKey && merged[matchedKey]) {
      return {
        monthlyAl: Math.max(0, Number(merged[matchedKey].monthlyAl) || 0),
        upcomingAl: Math.max(0, Number(merged[matchedKey].upcomingAl) || 0),
        upcomingCustomized: Boolean(merged[matchedKey].upcomingCustomized)
      };
    }
  }

  // Fallback direct personal key
  const key = getPersonalAlStorageKey(nameStr || userStr);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        monthlyAl: Math.max(0, Number(parsed.monthlyAl) || 0),
        upcomingAl: Math.max(0, Number(parsed.upcomingAl) || 0),
        upcomingCustomized: Boolean(parsed.upcomingCustomized)
      };
    }
  } catch (e) {}
  return { monthlyAl: 0, upcomingAl: 0, upcomingCustomized: false };
}

function loadPersonalAlState(staffName) {
  return getStaffAlForPerson({
    name: staffName,
    username: (currentUser && currentUser.username) || ''
  });
}

function savePersonalAlState(staffName, state, syncCloud = false) {
  const ymKey = getCurrentAlMonthKey();
  const cleanMonthly = Math.max(0, Math.min(25, Number(state.monthlyAl) || 0));
  const cleanUpcoming = Math.max(0, Math.min(25, Number(state.upcomingAl) || 0));
  const nowIso = new Date().toISOString();
  const payloadRec = {
    yearMonth: ymKey,
    branch: String(selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).trim(),
    username: String((currentUser && currentUser.username) || staffName || '').trim(),
    staffName: String(staffName || (currentUser && currentUser.name) || 'Staff').trim(),
    monthlyAl: cleanMonthly,
    upcomingAl: cleanUpcoming,
    upcomingCustomized: Boolean(state.upcomingCustomized),
    updatedAt: nowIso
  };

  try {
    localStorage.setItem(getPersonalAlStorageKey(staffName), JSON.stringify(payloadRec));
    const mapKey = getBranchAlMapStorageKey();
    const map = JSON.parse(localStorage.getItem(mapKey) || '{}');
    if (payloadRec.username) map[payloadRec.username.toLowerCase()] = payloadRec;
    if (payloadRec.staffName) map[payloadRec.staffName.toLowerCase()] = payloadRec;
    localStorage.setItem(mapKey, JSON.stringify(map));
  } catch (e) {}

  if (!currentData) currentData = {};
  if (!currentData.staffAlMap) currentData.staffAlMap = {};
  if (payloadRec.username) currentData.staffAlMap[payloadRec.username.toLowerCase()] = payloadRec;
  if (payloadRec.staffName) currentData.staffAlMap[payloadRec.staffName.toLowerCase()] = payloadRec;

  if (syncCloud) {
    syncPersonalAlToCloud(payloadRec);
  }
}

function syncPersonalAlToCloud(rec) {
  if (!rec || typeof API_URL === 'undefined') return;
  const timerKey = (rec.username || rec.staffName || 'staff').toLowerCase();
  clearTimeout(personalAlSyncTimers[timerKey]);
  personalAlSyncTimers[timerKey] = setTimeout(async () => {
    try {
      await fetch(API_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: 'saveStaffAl',
          yearMonth: rec.yearMonth,
          branch: rec.branch,
          username: rec.username,
          staffName: rec.staffName,
          monthlyAl: rec.monthlyAl,
          upcomingAl: rec.upcomingAl,
          upcomingCustomized: rec.upcomingCustomized
        })
      });
    } catch (err) {
      console.warn("Background AL cloud sync notice:", err);
    }
  }, 600);
}

function calculatePersonalWorkingDays(daysInMonth, activePacingDay, monthlyAl = 0, upcomingAl = 0) {
  const dMonth = Math.max(28, Number(daysInMonth) || 30);
  const curDay = Math.min(dMonth, Math.max(1, Number(activePacingDay) || 1));
  const mAl = Math.max(0, Math.min(dMonth, Number(monthlyAl) || 0));
  const uAl = Math.max(0, Math.min(dMonth, Number(upcomingAl) || 0));

  const weeklyOffRatio = 1.5 / 7; // 1.5 off days every 7 calendar days (5.5 working days/week)
  const roundHalf = v => Math.round(v * 2) / 2;

  const totalMonthOffDays = roundHalf(dMonth * weeklyOffRatio);
  const baseMonthWorkDays = Math.max(1, dMonth - totalMonthOffDays);
  const netMonthWorkDays = Math.max(0.5, baseMonthWorkDays - mAl);

  const remCalDays = Math.max(0, dMonth - curDay);
  const remOffDays = roundHalf(remCalDays * weeklyOffRatio);
  const baseRemWorkDays = Math.max(0, remCalDays - remOffDays);
  const netRemWorkDays = Math.max(0, baseRemWorkDays - uAl);

  return {
    daysInMonth: dMonth,
    activePacingDay: curDay,
    monthlyAl: mAl,
    upcomingAl: uAl,
    totalMonthOffDays,
    baseMonthWorkDays,
    netMonthWorkDays,
    remCalDays,
    remOffDays,
    baseRemWorkDays,
    netRemWorkDays
  };
}

function computeAlAdjustedTargets(fullTsTarget, fullHbTarget, fullHmTarget, wd) {
  const baseWork = Math.max(1, Number(wd && wd.baseMonthWorkDays) || 24);
  const netWork = Math.max(0.5, Number(wd && wd.netMonthWorkDays) || baseWork);
  const ratio = (wd && Number(wd.monthlyAl) > 0) ? Math.min(1, Math.max(0, netWork / baseWork)) : 1;

  const baseTs = Math.max(0, Number(fullTsTarget) || 0);
  const baseHb = Math.max(0, Number(fullHbTarget) || 0);
  const baseHm = Math.max(0, Number(fullHmTarget) || 0);

  const adjTsTarget = Math.round(baseTs * ratio);
  const adjHbTarget = Math.round(baseHb * ratio);
  const adjHmTarget = Math.round(baseHm * ratio);

  return {
    ratio,
    baseTsTarget: baseTs,
    baseHbTarget: baseHb,
    baseHmTarget: baseHm,
    adjTsTarget,
    adjHbTarget,
    adjHmTarget,
    tsReduction: Math.max(0, baseTs - adjTsTarget),
    hbReduction: Math.max(0, baseHb - adjHbTarget),
    hmReduction: Math.max(0, baseHm - adjHmTarget)
  };
}

function computeBranchAlCoverageSummary(staffList, targets, daysInMonth, activePacingDay) {
  const list = Array.isArray(staffList) ? staffList : [];
  const dMonth = Math.max(28, Number(daysInMonth) || 30);
  const curDay = Math.min(dMonth, Math.max(1, Number(activePacingDay) || 1));

  let totalAlGapTs = 0;
  let totalAlGapHb = 0;
  let totalAlDays = 0;
  let totalActiveRemShifts = 0;
  const staffOnAl = [];
  const perStaff = {};

  list.forEach(s => {
    if (!s || !s.name) return;
    const al = getStaffAlForPerson(s);
    const wd = calculatePersonalWorkingDays(dMonth, curDay, al.monthlyAl, al.upcomingAl);
    const fullTs = Math.round((Number(s.targetTs) || 0) * dMonth);
    const fullHb = Math.round((Number(s.targetHb) || 0) * dMonth);
    const fullHm = Math.round((Number(s.targetHm) || 0) * dMonth);
    const adj = computeAlAdjustedTargets(fullTs, fullHb, fullHm, wd);

    totalAlGapTs += adj.tsReduction;
    totalAlGapHb += adj.hbReduction;
    totalAlDays += al.monthlyAl;
    totalActiveRemShifts += wd.netRemWorkDays;

    if (al.monthlyAl > 0) {
      staffOnAl.push({
        name: s.name,
        monthlyAl: al.monthlyAl,
        upcomingAl: al.upcomingAl,
        tsReduction: adj.tsReduction,
        hbReduction: adj.hbReduction
      });
    }
    perStaff[String(s.name).trim().toLowerCase()] = { al, wd, adj };
  });

  const denomShifts = Math.max(1, totalActiveRemShifts);
  return {
    totalAlDays,
    totalAlGapTs: Math.round(totalAlGapTs),
    totalAlGapHb: Math.round(totalAlGapHb),
    totalActiveRemShifts: Math.round(totalActiveRemShifts * 2) / 2,
    sharedTsPerActiveShift: totalAlGapTs > 0 ? Math.ceil(totalAlGapTs / denomShifts) : 0,
    sharedHbPerActiveShift: totalAlGapHb > 0 ? Math.ceil(totalAlGapHb / denomShifts) : 0,
    storeTargetTs: Number((targets && targets.ts) || 360000),
    storeTargetHb: Number((targets && targets.hb) || 182200),
    staffOnAl,
    perStaff
  };
}

function renderPersonalDailyTargetCalculator(syncInputsFromStorage = false) {
  const ctx = activePersonalStatsContext;
  if (!ctx || !ctx.myStats) return;

  const staffName = ctx.myStats.name || (currentUser && currentUser.username) || 'staff';
  const monthlyInput = document.getElementById("personalAlMonthlyInput");
  const remainingInput = document.getElementById("personalAlRemainingInput");

  let alState = loadPersonalAlState(staffName);
  if (syncInputsFromStorage) {
    if (monthlyInput) monthlyInput.value = alState.monthlyAl;
    if (remainingInput) remainingInput.value = alState.upcomingAl;
  } else {
    alState.monthlyAl = monthlyInput ? Math.max(0, parseFloat(monthlyInput.value) || 0) : alState.monthlyAl;
    alState.upcomingAl = remainingInput ? Math.max(0, parseFloat(remainingInput.value) || 0) : alState.upcomingAl;
  }

  const wd = calculatePersonalWorkingDays(ctx.daysInMonth, ctx.activePacingDay, alState.monthlyAl, alState.upcomingAl);
  const adj = computeAlAdjustedTargets(ctx.fullTsTarget, ctx.fullHbTarget, ctx.fullHmTarget, wd);

  const adjTsTarget = adj.adjTsTarget;
  const adjHbTarget = adj.adjHbTarget;
  const adjHmTarget = adj.adjHmTarget;

  const tsRem = Math.max(0, adjTsTarget - ctx.mtdTs);
  const hbRem = Math.max(0, adjHbTarget - ctx.mtdHb);
  const hmRem = Math.max(0, adjHmTarget - (ctx.mtdHm || 0));

  // Keep Personal KPI cards synced with Auto-Adjusted Monthly Target after AL
  const pTsPct = adjTsTarget > 0 ? Math.min(100, (ctx.mtdTs / adjTsTarget) * 100) : 0;
  const pHbPct = adjHbTarget > 0 ? Math.min(100, (ctx.mtdHb / adjHbTarget) * 100) : 0;
  const elTsTarget = document.getElementById("valPersonalTsTarget");
  const elTsLeft = document.getElementById("valPersonalTsLeft");
  const elTsPct = document.getElementById("valPersonalTsPct");
  const elTsBar = document.getElementById("personalTsBar");
  if (elTsTarget) {
    elTsTarget.innerHTML = wd.monthlyAl > 0
      ? `${formatRM(adjTsTarget)} <span class="al-adj-pill">AL-Adj (${wd.monthlyAl}d)</span>`
      : formatRM(adjTsTarget);
  }
  if (elTsLeft) elTsLeft.innerText = tsRem <= 0 && adjTsTarget > 0 ? "Achieved 🎉" : formatRM(tsRem);
  if (elTsPct) elTsPct.innerText = `${pTsPct.toFixed(1)}%`;
  if (elTsBar) elTsBar.style.width = `${pTsPct.toFixed(1)}%`;

  const elHbTarget = document.getElementById("valPersonalHbTarget");
  const elHbLeft = document.getElementById("valPersonalHbLeft");
  const elHbPct = document.getElementById("valPersonalHbPct");
  const elHbBar = document.getElementById("personalHbBar");
  if (elHbTarget) {
    elHbTarget.innerHTML = wd.monthlyAl > 0
      ? `${formatRM(adjHbTarget)} <span class="al-adj-pill">AL-Adj (${wd.monthlyAl}d)</span>`
      : formatRM(adjHbTarget);
  }
  if (elHbLeft) elHbLeft.innerText = hbRem <= 0 && adjHbTarget > 0 ? "Achieved 🎉" : formatRM(hbRem);
  if (elHbPct) elHbPct.innerText = `${pHbPct.toFixed(1)}%`;
  if (elHbBar) elHbBar.style.width = `${pHbPct.toFixed(1)}%`;

  const remTargetEl = document.getElementById("valRemainingTarget");
  if (remTargetEl) {
    remTargetEl.innerHTML = `
      • TS Target Left: <b>${formatRM(tsRem)}</b> <span style="font-size:0.7rem; color:#666;">(AL-Adjusted Target: ${formatRM(adjTsTarget)})</span><br>
      • HB Target Left: <b>${formatRM(hbRem)}</b> <span style="font-size:0.7rem; color:#666;">(AL-Adjusted Target: ${formatRM(adjHbTarget)})</span><br>
      • HM Target Left: <b>${formatRM(hmRem)}</b> <span style="font-size:0.7rem; color:#666;">(AL-Adjusted Target: ${formatRM(adjHmTarget)})</span>
    `;
  }

  const monthlyTsQuota = adjTsTarget > 0 ? Math.ceil(adjTsTarget / wd.netMonthWorkDays) : 0;
  const monthlyHbQuota = adjHbTarget > 0 ? Math.ceil(adjHbTarget / wd.netMonthWorkDays) : 0;

  const tsNeededEl = document.getElementById("valPersonalDailyTsNeeded");
  const tsQuotaEl = document.getElementById("valPersonalDailyTsQuota");
  const hbNeededEl = document.getElementById("valPersonalDailyHbNeeded");
  const hbQuotaEl = document.getElementById("valPersonalDailyHbQuota");
  const breakdownEl = document.getElementById("valPersonalWorkDaysBreakdown");
  const storeShareEl = document.getElementById("valPersonalAlStoreShare");

  if (tsNeededEl) {
    if (adjTsTarget <= 0) {
      tsNeededEl.innerText = "Target Pending";
      tsNeededEl.style.color = "#64748b";
    } else if (tsRem <= 0) {
      tsNeededEl.innerText = "🎉 Target Achieved!";
      tsNeededEl.style.color = "#15803d";
    } else if (wd.netRemWorkDays <= 0) {
      tsNeededEl.innerText = `RM ${Math.ceil(tsRem).toLocaleString()} (Final Shift)`;
      tsNeededEl.style.color = "#c2410c";
    } else {
      const dailyTsNeed = Math.ceil(tsRem / wd.netRemWorkDays);
      tsNeededEl.innerText = `RM ${dailyTsNeed.toLocaleString()} / shift`;
      tsNeededEl.style.color = "#0f172a";
    }
  }
  if (tsQuotaEl) {
    tsQuotaEl.innerText = adjTsTarget > 0
      ? (wd.monthlyAl > 0
          ? `AL-Adj Monthly: ${formatRM(adjTsTarget)} (from ${formatRM(ctx.fullTsTarget)}) • RM ${monthlyTsQuota.toLocaleString()}/shift`
          : `Monthly quota: RM ${monthlyTsQuota.toLocaleString()}/shift (${wd.netMonthWorkDays} shifts)`)
      : "Awaiting monthly target allocation";
  }

  if (hbNeededEl) {
    if (adjHbTarget <= 0) {
      hbNeededEl.innerText = "Target Pending";
      hbNeededEl.style.color = "#64748b";
    } else if (hbRem <= 0) {
      hbNeededEl.innerText = "🎉 Target Achieved!";
      hbNeededEl.style.color = "#15803d";
    } else if (wd.netRemWorkDays <= 0) {
      hbNeededEl.innerText = `RM ${Math.ceil(hbRem).toLocaleString()} (Final Shift)`;
      hbNeededEl.style.color = "#c2410c";
    } else {
      const dailyHbNeed = Math.ceil(hbRem / wd.netRemWorkDays);
      hbNeededEl.innerText = `RM ${dailyHbNeed.toLocaleString()} / shift`;
      hbNeededEl.style.color = "#0f766e";
    }
  }
  if (hbQuotaEl) {
    hbQuotaEl.innerText = adjHbTarget > 0
      ? (wd.monthlyAl > 0
          ? `AL-Adj Monthly: ${formatRM(adjHbTarget)} (from ${formatRM(ctx.fullHbTarget)}) • RM ${monthlyHbQuota.toLocaleString()}/shift`
          : `Monthly quota: RM ${monthlyHbQuota.toLocaleString()}/shift (${wd.netMonthWorkDays} shifts)`)
      : "Awaiting monthly target allocation";
  }

  if (breakdownEl) {
    const scalePct = Math.round(adj.ratio * 100);
    breakdownEl.innerHTML = `
      📅 <b>Remaining Shifts:</b> ${wd.remCalDays} calendar days left (Day ${wd.activePacingDay}/${wd.daysInMonth}) &minus; ${wd.remOffDays} off (1.5/wk) &minus; ${wd.upcomingAl} upcoming AL = <b>${wd.netRemWorkDays} work shifts left</b><br>
      📆 <b>Auto-Adjusted Basis (${scalePct}%):</b> ${wd.netMonthWorkDays} net shifts &divide; ${wd.baseMonthWorkDays} base shifts (${wd.daysInMonth}d &minus; ${wd.totalMonthOffDays} off &minus; ${wd.monthlyAl} AL)
    `;
  }

  if (storeShareEl) {
    const branchCov = computeBranchAlCoverageSummary(ctx.branchStaff || [], ctx.branchTargets || {}, ctx.daysInMonth, ctx.activePacingDay);
    if (branchCov.totalAlDays > 0 && (branchCov.totalAlGapTs > 0 || branchCov.totalAlGapHb > 0)) {
      storeShareEl.style.display = "block";
      storeShareEl.innerHTML = `
        🤝 <b>Branch Store-Target Coverage (${branchCov.totalAlDays}d total team AL):</b>
        Personal AL reductions (TS ${formatRM(branchCov.totalAlGapTs)} / HB ${formatRM(branchCov.totalAlGapHb)}) are shared fairly across <b>${branchCov.totalActiveRemShifts} active on-duty shifts</b> (+RM ${branchCov.sharedTsPerActiveShift.toLocaleString()} TS / +RM ${branchCov.sharedHbPerActiveShift.toLocaleString()} HB per active shift) so the branch still hits full store target (${formatRM(branchCov.storeTargetTs)} TS / ${formatRM(branchCov.storeTargetHb)} HB).
      `;
    } else {
      storeShareEl.style.display = "none";
    }
  }
}

function onPersonalAlInputChange(sourceField) {
  const ctx = activePersonalStatsContext;
  const staffName = (ctx && ctx.myStats && ctx.myStats.name) || (currentUser && currentUser.username) || 'staff';
  const monthlyInput = document.getElementById("personalAlMonthlyInput");
  const remainingInput = document.getElementById("personalAlRemainingInput");

  let state = loadPersonalAlState(staffName);
  const rawMonthly = monthlyInput ? parseFloat(monthlyInput.value) : state.monthlyAl;
  const rawRemaining = remainingInput ? parseFloat(remainingInput.value) : state.upcomingAl;

  const cleanMonthly = isNaN(rawMonthly) ? 0 : Math.max(0, Math.min(25, rawMonthly));
  let cleanRemaining = isNaN(rawRemaining) ? 0 : Math.max(0, Math.min(25, rawRemaining));

  if (sourceField === 'monthly') {
    if (cleanMonthly === 0) {
      cleanRemaining = 0;
      state.upcomingCustomized = false;
    } else if (!state.upcomingCustomized || cleanRemaining === state.monthlyAl) {
      cleanRemaining = cleanMonthly;
    } else if (cleanRemaining > cleanMonthly) {
      cleanRemaining = cleanMonthly;
    }
    if (remainingInput) remainingInput.value = cleanRemaining;
  } else if (sourceField === 'remaining') {
    state.upcomingCustomized = true;
    if (cleanRemaining > cleanMonthly) {
      if (monthlyInput) monthlyInput.value = cleanRemaining;
      state.monthlyAl = cleanRemaining;
      state.upcomingAl = cleanRemaining;
      savePersonalAlState(staffName, state, true);
      renderPersonalDailyTargetCalculator(false);
      return;
    }
  }

  state.monthlyAl = cleanMonthly;
  state.upcomingAl = cleanRemaining;
  savePersonalAlState(staffName, state, true);
  renderPersonalDailyTargetCalculator(false);
}

// ─── FY27 BASKET SIZE (RM 50-60) S.M.A.R.T. GAUGE & DAILY COUNTER KPIS ──────
function evaluateBasketSizeStatus(mtdBasket, mtdHbPct) {
  const bs = Number(mtdBasket) || 0;
  const hb = Number(mtdHbPct) || 0;
  let tier = 'amber';
  let label = '🟡 Building (RM 40–49.99)';
  if (bs >= 50) {
    tier = 'green';
    label = bs >= 60 ? '🟢 Elite (≥ RM 60)' : '🟢 On Target (RM 50–60)';
  } else if (bs < 40) {
    tier = 'red';
    label = '🔴 Below RM 40 Floor';
  }
  const gapTo50 = Math.max(0, 50 - bs);
  const needsBasketCoaching = bs > 0 && bs < 40;
  const needsHbCoaching = hb > 0 && hb < 40;
  const fillPct = Math.min(100, Math.max(0, (bs / 70) * 100));
  return { bs, hb, tier, label, gapTo50, needsBasketCoaching, needsHbCoaching, fillPct };
}

function renderBasketSizeGauge(prefix, mtdTs, mtdCust, dailyTs, dailyCust, mtdHb, extraCoachingNames) {
  const pill = document.getElementById(`${prefix}BsStatusPill`);
  const fill = document.getElementById(`${prefix}BsFillBar`);
  const metricsEl = document.getElementById(`${prefix}BsMetricsText`);
  const coachEl = document.getElementById(`${prefix}BsCoachFlag`);
  if (!pill || !fill || !metricsEl) return;

  const mtdBs = Number(mtdCust) > 0 ? Number(mtdTs) / Number(mtdCust) : 0;
  const dailyBs = Number(dailyCust) > 0 ? Number(dailyTs) / Number(dailyCust) : 0;
  const mtdHbPct = Number(mtdTs) > 0 ? (Number(mtdHb) / Number(mtdTs)) * 100 : 0;
  const st = evaluateBasketSizeStatus(mtdBs, mtdHbPct);

  pill.className = `smart-bs-pill bs-${st.tier}`;
  pill.innerText = mtdCust > 0 ? `${st.label}` : 'Awaiting Sales';

  fill.className = `smart-bs-fill${st.tier === 'amber' ? ' fill-amber' : (st.tier === 'red' ? ' fill-red' : '')}`;
  fill.style.width = `${st.fillPct.toFixed(1)}%`;

  const gapText = st.gapTo50 > 0
    ? `<span style="color:#b45309; font-weight:800;">+RM ${st.gapTo50.toFixed(2)}/cust to RM 50</span>`
    : `<span style="color:#15803d; font-weight:800;">FY27 Target Achieved ✅</span>`;

  metricsEl.innerHTML = `
    <span>MTD Basket: <b>RM ${mtdBs.toFixed(2)}</b> &bull; Latest Shift: <b>RM ${dailyBs.toFixed(2)}</b> &bull; HB%: <b>${mtdHbPct.toFixed(1)}%</b></span>
    <span>${gapText}</span>
  `;

  if (coachEl) {
    const flags = [];
    if (st.needsBasketCoaching) {
      flags.push(`Basket RM ${mtdBs.toFixed(2)} is below RM 40 floor — apply DPOS 2 HB + 1 HM & Pre-Counter PWP!`);
    }
    if (st.needsHbCoaching) {
      flags.push(`HB Ratio ${mtdHbPct.toFixed(1)}% is below 40% coaching floor — strengthen acute 360° HB pairings!`);
    }
    if (Array.isArray(extraCoachingNames) && extraCoachingNames.length > 0) {
      flags.push(`Coaching Focus (<RM 40 BS or <40% HB): ${extraCoachingNames.join(', ')}`);
    }
    if (flags.length > 0) {
      coachEl.style.display = "block";
      coachEl.innerHTML = `⚠️ <b>S.M.A.R.T. Coaching Alert:</b> ${flags.join(' • ')}`;
    } else {
      coachEl.style.display = "none";
    }
  }
}

function getDailyCounterKpiStorageKey() {
  const bKey = String(selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const todayKey = formatMytIsoDate(new Date());
  return `pmg_counter_kpis_${bKey}_${todayKey}`;
}

function loadDailyCounterKpis() {
  try {
    const raw = localStorage.getItem(getDailyCounterKpiStorageKey());
    if (raw) {
      const p = JSON.parse(raw);
      return {
        pekaB40: Math.max(0, Number(p.pekaB40) || 0),
        googleReviews: Math.max(0, Number(p.googleReviews) || 0),
        morningGlucose: Math.max(0, Number(p.morningGlucose) || 0)
      };
    }
  } catch (e) {}
  return { pekaB40: 0, googleReviews: 0, morningGlucose: 0 };
}

function incrementCounterKpi(metricKey, delta) {
  const kpis = loadDailyCounterKpis();
  if (!(metricKey in kpis)) return;
  kpis[metricKey] = Math.max(0, (Number(kpis[metricKey]) || 0) + (Number(delta) || 0));
  try {
    localStorage.setItem(getDailyCounterKpiStorageKey(), JSON.stringify(kpis));
  } catch (e) {}
  renderDailyCounterKpiStrip();
}

function renderDailyCounterKpiStrip() {
  const grid = document.getElementById("dailyCounterKpiGrid");
  if (!grid) return;

  const branchName = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  const historyData = (currentData && currentData.history) || [];
  const latestHist = historyData.length > 0 ? historyData[historyData.length - 1] : null;
  const dailyCust = latestHist ? Number(latestHist.cust || 0) : 0;
  const latestAppCount = latestHist && latestHist.pmgApp !== undefined
    ? Number(latestHist.pmgApp || 0)
    : Number(getActivePmgApp(branchName) || 0);
  const appTargetCount = dailyCust > 0 ? Math.max(1, Math.ceil(dailyCust * 0.10)) : 10;
  const appPct = dailyCust > 0 ? ((latestAppCount / dailyCust) * 100).toFixed(1) : '0.0';
  const appHit = dailyCust > 0 ? Number(appPct) >= 10 : latestAppCount >= appTargetCount;

  const kpis = loadDailyCounterKpis();
  const pekaHit = kpis.pekaB40 >= 1;
  const glucoseTarget = dailyCust > 0 ? Math.max(1, Math.ceil(dailyCust * 0.09)) : 8;
  const glucosePct = dailyCust > 0 ? ((kpis.morningGlucose / dailyCust) * 100).toFixed(1) : '0.0';
  const glucoseReviewHit = kpis.googleReviews >= 1 && kpis.morningGlucose >= glucoseTarget;

  const dateBadge = document.getElementById("counterKpiDateBadge");
  if (dateBadge) {
    dateBadge.innerText = `📅 ${formatMytIsoDate(new Date())}`;
  }

  grid.innerHTML = `
    <div class="counter-kpi-tile ${appHit ? 'kpi-hit' : ''}">
      <div class="counter-kpi-top">
        <span class="counter-kpi-name">📱 Public Medicare App</span>
        <span class="counter-kpi-count">${latestAppCount}/${appTargetCount} (${appPct}%)</span>
      </div>
      <div class="counter-kpi-note">
        <b>Target ≥10% tx:</b> Invite every <b>&gt; RM 50</b> receipt customer to install Medicare App for voucher redemption <b>strictly when NO queue is waiting</b>.
      </div>
    </div>

    <div class="counter-kpi-tile ${pekaHit ? 'kpi-hit' : ''}">
      <div class="counter-kpi-top">
        <span class="counter-kpi-name">🏥 PeKa B40 Referral</span>
        <span class="counter-kpi-count">${kpis.pekaB40} / 1 ${pekaHit ? '✅' : '⏳'}</span>
      </div>
      <div class="counter-kpi-note">
        <b>Target 1/day (RM 5 incentive via PMG Hub):</b> Screen eligible B40 customers &amp; log clinic referrals.
      </div>
      <div class="counter-kpi-actions">
        <button type="button" class="counter-kpi-btn" onclick="incrementCounterKpi('pekaB40', 1)">+1 Referral</button>
        ${kpis.pekaB40 > 0 ? `<button type="button" class="counter-kpi-btn" onclick="incrementCounterKpi('pekaB40', -1)">−1</button>` : ''}
      </div>
    </div>

    <div class="counter-kpi-tile ${glucoseReviewHit ? 'kpi-hit' : ''}">
      <div class="counter-kpi-top">
        <span class="counter-kpi-name">⭐ 5★ Review &amp; 🩸 Morning Glucose</span>
        <span class="counter-kpi-count">⭐${kpis.googleReviews} • 🩸${kpis.morningGlucose}/${glucoseTarget} (${glucosePct}%)</span>
      </div>
      <div class="counter-kpi-note">
        <b>Target:</b> 5★ Google Review daily + Morning Glucose Check <b>≥9% tx</b> (invite seniors for 28th Free SCP Screening).
      </div>
      <div class="counter-kpi-actions">
        <button type="button" class="counter-kpi-btn" onclick="incrementCounterKpi('googleReviews', 1)">+1 ⭐ Review</button>
        <button type="button" class="counter-kpi-btn" onclick="incrementCounterKpi('morningGlucose', 1)">+1 🩸 Glucose</button>
      </div>
    </div>
  `;
}

function buildTeammateIdentityAliases(myStats, userObj) {
  const rawNames = [
    myStats && myStats.name,
    userObj && userObj.name,
    userObj && userObj.username
  ].filter(Boolean).map(v => String(v).trim().toLowerCase());

  const combined = rawNames.join(' ');
  const aliases = new Set(rawNames);

  const aliasGroups = [
    { test: /chai|sian|william/i, list: ['chai yee sian', 'william chai', 'william', 'chai', 'yee sian'] },
    { test: /haniesha|louna/i, list: ['haniesha louna', 'louna', 'haniesha'] },
    { test: /jong|pei choo|penny/i, list: ['jong pei choo', 'pei choo', 'penny'] },
    { test: /fiona/i, list: ['fiona', 'fiona fiena'] },
    { test: /nurhafizah|fizah/i, list: ['nurhafizah', 'nurhafizah pauli', 'fizah'] },
    { test: /christina/i, list: ['christina', 'christina lee', 'christina lee ying ying'] },
    { test: /farizin/i, list: ['farizin', 'muhammad nur farizin'] },
    { test: /vannesa|vanessa/i, list: ['vannesa', 'vanessa'] },
    { test: /daniela/i, list: ['daniela'] }
  ];

  aliasGroups.forEach(group => {
    if (group.test.test(combined)) {
      group.list.forEach(a => aliases.add(a));
    }
  });

  const stopWords = new Set([
    'bin', 'binti', 'mohd', 'muhammad', 'mohammad', 'nur', 'lee', 'tan', 'lim', 'wong',
    'all', 'staff', 'frontline', 'assistant', 'assistants', 'leader', 'manager', 'branch', 'pharmacist'
  ]);
  const tokens = new Set();
  combined.split(/[^a-z0-9]+/i).forEach(tok => {
    const t = tok.trim().toLowerCase();
    if (t.length >= 4 && !stopWords.has(t)) {
      tokens.add(t);
    }
  });

  return { aliases: Array.from(aliases), tokens: Array.from(tokens) };
}

function isAssignedToTeammate(assignedStr, identity) {
  const raw = String(assignedStr || '').trim().toLowerCase();
  if (!raw || raw === 'pending assignment' || raw === 'tbd') return false;

  const segments = raw.split(/[,/&+()]+/).map(s => s.trim()).filter(Boolean);

  const wordBoundaryMatch = (text, phrase) => {
    if (!phrase || phrase.length < 3) return false;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    return re.test(text);
  };

  for (const alias of identity.aliases) {
    if (segments.some(seg => seg === alias || wordBoundaryMatch(seg, alias))) {
      return true;
    }
  }
  for (const tok of identity.tokens) {
    if (segments.some(seg => seg === tok || wordBoundaryMatch(seg, tok))) {
      return true;
    }
  }
  return false;
}

function matchPersonalJobscopes(myStats, userObj, allRolesList) {
  const allRoles = Array.isArray(allRolesList) ? allRolesList : getActiveLeadersJobscope();
  const identity = buildTeammateIdentityAliases(myStats, userObj);

  const roleText = String((myStats && myStats.role) || (userObj && (userObj.position || userObj.role)) || 'Staff').trim();
  const isABM = /assistant\s*branch\s*manager|\babm\b/i.test(roleText);
  const isPharmacist = /pharmacist(?!\s*assistant)|\bprp\b|\bpic\b|in-charge/i.test(roleText);
  const isPA = !isABM && !isPharmacist;

  const portfolioMatches = [];
  const coreMatches = [];
  const seenRoleKeys = new Set();

  const addUnique = (arr, item) => {
    const key = String(item.role || '').trim().toLowerCase();
    if (!key || seenRoleKeys.has(key)) return;
    seenRoleKeys.add(key);
    arr.push(item);
  };

  // 1. Match Assigned Leadership / Task Portfolios from Future Leaders & Staff Role
  allRoles.forEach(item => {
    if (!item || item.category === 'core') return;
    if (isAssignedToTeammate(item.assigned, identity)) {
      addUnique(portfolioMatches, item);
    }
  });

  // 2. Match Core Position Jobscope (Guaranteed for PA, ABM, and Pharmacist/PRP)
  allRoles.forEach(item => {
    if (!item || item.category !== 'core') return;
    const rTitle = String(item.role || '').toLowerCase();
    const isCorePA = /pharmacist assistant|\bpa\b|frontline/.test(rTitle);
    const isCoreABM = /assistant branch manager|\babm\b/.test(rTitle);
    const isCorePharm = /pharmacist/.test(rTitle) && !isCorePA;

    if ((isPA && isCorePA) || (isABM && isCoreABM) || (isPharmacist && isCorePharm)) {
      addUnique(coreMatches, item);
    } else if (isAssignedToTeammate(item.assigned, identity)) {
      addUnique(coreMatches, item);
    }
  });

  return {
    portfolios: portfolioMatches,
    cores: coreMatches,
    roleSummary: isPharmacist ? 'Pharmacist / PIC' : (isABM ? 'Assistant Branch Manager (ABM)' : 'Pharmacist Assistant (PA)')
  };
}

function togglePersonalJobscopeCard(cardId) {
  const body = document.getElementById(`pjsBody_${cardId}`);
  const chev = document.getElementById(`pjsChev_${cardId}`);
  if (!body) return;
  const isHidden = body.style.display === 'none';
  body.style.display = isHidden ? 'block' : 'none';
  if (chev) chev.innerText = isHidden ? '▾' : '▸';
}

function renderPersonalJobscopeSection(myStatsParam) {
  const container = document.getElementById("personalJobscopeContainer");
  const badgesEl = document.getElementById("personalRoleBadges");
  if (!container) return;

  const statsObj = myStatsParam || (activePersonalStatsContext && activePersonalStatsContext.myStats) || (currentUser ? {
    name: currentUser.name || currentUser.username || 'Teammate',
    role: currentUser.position || currentUser.role || 'Staff'
  } : null);

  if (!statsObj) {
    container.innerHTML = `<div style="font-size:0.75rem; color:#64748b;">Log in to view your assigned responsibilities.</div>`;
    return;
  }

  const matched = matchPersonalJobscopes(statsObj, currentUser, getActiveLeadersJobscope());

  // Render Role & Leader Badges at top of Personal Card
  if (badgesEl) {
    const chips = [];
    matched.cores.forEach(c => {
      chips.push(`
        <span class="personal-role-chip" style="background:${c.bg || '#eff6ff'}; color:${c.color || '#1d4ed8'}; border-color:${c.border || '#bfdbfe'};">
          ${c.icon || '👔'} Core: ${escapePersonalHtml(c.role)}
        </span>
      `);
    });
    matched.portfolios.forEach(p => {
      chips.push(`
        <span class="personal-role-chip" style="background:${p.bg || '#fffbeb'}; color:${p.color || '#d97706'}; border-color:${p.border || '#fde68a'};">
          ${p.icon || '⭐'} Leader: ${escapePersonalHtml(p.role)}
        </span>
      `);
    });
    if (matched.portfolios.length === 0) {
      chips.push(`
        <span class="personal-role-chip" style="background:#f8fafc; color:#475569; border-color:#cbd5e1;">
          ⭐ Portfolio: General Frontline Support
        </span>
      `);
    }
    badgesEl.innerHTML = chips.join('');
  }

  const orderedCards = [
    ...matched.portfolios.map((item, i) => ({ item, type: 'portfolio', id: `port_${i}`, defaultOpen: true })),
    ...matched.cores.map((item, i) => ({ item, type: 'core', id: `core_${i}`, defaultOpen: matched.portfolios.length === 0 }))
  ];

  if (orderedCards.length === 0) {
    container.innerHTML = `
      <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:10px; padding:10px; font-size:0.76rem; color:#475569;">
        No role jobscope matched yet. Ask your PIC to assign your role inside <b>Future Leaders &amp; Staff Roles</b>.
      </div>
    `;
    return;
  }

  container.innerHTML = orderedCards.map(({ item, type, id, defaultOpen }) => {
    const color = item.color || (type === 'portfolio' ? '#0f766e' : '#1d4ed8');
    const bg = item.bg || (type === 'portfolio' ? '#f0fdfa' : '#eff6ff');
    const border = item.border || (type === 'portfolio' ? '#99f6e4' : '#bfdbfe');
    const icon = item.icon || (type === 'portfolio' ? '⭐' : '👔');
    const tasks = Array.isArray(item.tasks) ? item.tasks : [];
    const tagLabel = type === 'portfolio' ? '⭐ Assigned Leader' : '👔 Core Jobscope';

    const tasksHtml = tasks.map(t => `<li>${escapePersonalHtml(t)}</li>`).join('');

    return `
      <div class="personal-jobscope-card" style="background:${bg}; border-color:${border};">
        <button type="button" class="personal-jobscope-toggle" onclick="togglePersonalJobscopeCard('${id}')">
          <div style="display:flex; flex-direction:column; gap:2px;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
              <span style="font-size:0.84rem; font-weight:800; color:${color};">${icon} ${escapePersonalHtml(item.role)}</span>
              <span style="font-size:0.62rem; font-weight:800; background:white; color:${color}; border:1px solid ${border}; padding:1px 6px; border-radius:999px;">${tagLabel}</span>
            </div>
            <div style="font-size:0.68rem; color:#475569; font-weight:600;">
              ${tasks.length} key ${tasks.length === 1 ? 'responsibility' : 'responsibilities'} &bull; Tap to ${defaultOpen ? 'collapse' : 'expand'}
            </div>
          </div>
          <span id="pjsChev_${id}" style="font-size:1rem; font-weight:900; color:${color};">${defaultOpen ? '▾' : '▸'}</span>
        </button>
        <div id="pjsBody_${id}" class="personal-jobscope-body" style="display:${defaultOpen ? 'block' : 'none'};">
          <ol>${tasksHtml}</ol>
        </div>
      </div>
    `;
  }).join('');
}

window.onPersonalAlInputChange = onPersonalAlInputChange;
window.togglePersonalJobscopeCard = togglePersonalJobscopeCard;
window.calculatePersonalWorkingDays = calculatePersonalWorkingDays;
window.matchPersonalJobscopes = matchPersonalJobscopes;

// ─── 6S GONDOLA OPERATIONS & GOOGLE DRIVE PHOTO SYSTEM ───────────────────────
let selected6sCompressedBase64 = null;
let selected6sMimeType = 'image/jpeg';

function open6sUploadModal(defaultCategory) {
  const modal = document.getElementById("sixSUploadModal");
  if (!modal) return;

  const catSel = document.getElementById("sixSUploadCategory");
  if (catSel && defaultCategory) {
    for (let i = 0; i < catSel.options.length; i++) {
      if (catSel.options[i].value === defaultCategory || catSel.options[i].text.includes(defaultCategory)) {
        catSel.selectedIndex = i;
        break;
      }
    }
  }

  const nameInput = document.getElementById("sixSUploadTeammate");
  if (nameInput) {
    nameInput.value = (currentUser && currentUser.name) || "";
  }

  const notesInput = document.getElementById("sixSUploadNotes");
  if (notesInput) notesInput.value = "";

  const fileInput = document.getElementById("sixSFileInput");
  if (fileInput) fileInput.value = "";

  const previewBox = document.getElementById("sixSImagePreviewBox");
  if (previewBox) previewBox.style.display = "none";
  selected6sCompressedBase64 = null;

  modal.style.display = "flex";
  history.pushState({ modal: 'sixSUploadModal' }, '');
}

function close6sUploadModal(shouldPop = true) {
  const modal = document.getElementById("sixSUploadModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'sixSUploadModal') {
    history.back();
  }
}

const PMG_6S_IMG_DELIMITER = "||PMG6S_IMG||";
const PMG_6S_AUDIT_DELIMITER = "||PMG6S_AUDIT||";
const PMG_6S_MAX_SHEET_CHARS = 38000;

function format6sTimestampForGasAudit(rawTs) {
  if (!rawTs) return "";
  const str = String(rawTs).trim();
  if (str.includes("GMT+0800")) return str;
  const d = new Date(str.includes("T") ? str : str.replace(" ", "T") + "+08:00");
  if (isNaN(d.getTime())) return str;
  const utc8 = new Date(d.getTime() + 8 * 3600 * 1000);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dow = days[utc8.getUTCDay()];
  const mon = months[utc8.getUTCMonth()];
  const dd = String(utc8.getUTCDate()).padStart(2, "0");
  const yyyy = utc8.getUTCFullYear();
  const hh = String(utc8.getUTCHours()).padStart(2, "0");
  const mm = String(utc8.getUTCMinutes()).padStart(2, "0");
  const ss = String(utc8.getUTCSeconds()).padStart(2, "0");
  return `${dow} ${mon} ${dd} ${yyyy} ${hh}:${mm}:${ss} GMT+0800 (Singapore Standard Time)`;
}

function format6sDisplayTimestamp(rawTs) {
  if (!rawTs) return "-";
  const str = String(rawTs).trim();
  if (!str.includes("T") && !str.includes("GMT")) return str;
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  const utc8 = new Date(d.getTime() + 8 * 3600 * 1000);
  const yyyy = utc8.getUTCFullYear();
  const mo = String(utc8.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc8.getUTCDate()).padStart(2, "0");
  const hh = String(utc8.getUTCHours()).padStart(2, "0");
  const mm = String(utc8.getUTCMinutes()).padStart(2, "0");
  const ss = String(utc8.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}-${mo}-${dd} ${hh}:${mm}:${ss}`;
}

function getLocal6sApprovalsMap() {
  const branchKey = (selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).toUpperCase();
  try {
    const raw = localStorage.getItem("pmg_6s_approvals_" + branchKey);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveLocal6sApproval(photo, status, auditedBy) {
  if (!photo) return;
  const branchKey = (selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).toUpperCase();
  const map = getLocal6sApprovalsMap();
  const record = { status: status, auditedBy: auditedBy, updatedAt: Date.now() };
  const catMateKey = `${String(photo.category || "").trim().toLowerCase()}||${String(photo.teammate || "").trim().toLowerCase()}`;
  map[catMateKey] = record;
  if (photo.timestamp) map[String(photo.timestamp).trim()] = record;
  if (photo.fileName) map[String(photo.fileName).trim()] = record;
  try {
    localStorage.setItem("pmg_6s_approvals_" + branchKey, JSON.stringify(map));
  } catch (e) {}
}

function compressImageElementForSheet(img, maxChars = PMG_6S_MAX_SHEET_CHARS) {
  const attempts = [
    { dim: 540, q: 0.56 },
    { dim: 480, q: 0.50 },
    { dim: 420, q: 0.45 },
    { dim: 360, q: 0.40 },
    { dim: 300, q: 0.35 }
  ];
  let lastDataUrl = "";
  for (const att of attempts) {
    let w = img.width || 400;
    let h = img.height || 400;
    if (w > h) {
      if (w > att.dim) {
        h = Math.max(1, Math.round(h * (att.dim / w)));
        w = att.dim;
      }
    } else {
      if (h > att.dim) {
        w = Math.max(1, Math.round(w * (att.dim / h)));
        h = att.dim;
      }
    }
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d");
    cx.drawImage(img, 0, 0, w, h);
    lastDataUrl = c.toDataURL("image/jpeg", att.q);
    if (lastDataUrl.length <= maxChars) {
      return lastDataUrl;
    }
  }
  return lastDataUrl;
}

function compressDataUrlForSheet(srcDataUrl, maxChars = PMG_6S_MAX_SHEET_CHARS) {
  return new Promise((resolve) => {
    if (!srcDataUrl || typeof srcDataUrl !== "string" || !srcDataUrl.startsWith("data:image/")) {
      resolve("");
      return;
    }
    if (srcDataUrl.length <= maxChars) {
      resolve(srcDataUrl);
      return;
    }
    const img = new Image();
    img.onload = function() {
      try {
        resolve(compressImageElementForSheet(img, maxChars));
      } catch (e) {
        resolve(srcDataUrl.length <= 47000 ? srcDataUrl : "");
      }
    };
    img.onerror = function() {
      resolve(srcDataUrl.length <= 47000 ? srcDataUrl : "");
    };
    img.src = srcDataUrl;
  });
}

function strip6sEmbeddedImageFromNotes(rawNotes) {
  if (!rawNotes) return "";
  let str = String(rawNotes);
  if (str.includes(PMG_6S_IMG_DELIMITER)) {
    str = str.split(PMG_6S_IMG_DELIMITER)[0].trim();
  }
  if (str.includes(PMG_6S_AUDIT_DELIMITER)) {
    str = str.split(PMG_6S_AUDIT_DELIMITER)[0].trim();
  }
  if (str.trim().startsWith("data:image/")) {
    return "";
  }
  return str.trim();
}

function pack6sNotesWithImage(cleanNotes, imgDataUrl, auditStatus = "", auditedBy = "") {
  const baseNotes = strip6sEmbeddedImageFromNotes(cleanNotes);
  let header = baseNotes;
  if (auditStatus && auditStatus.includes("Approved")) {
    header = (header ? header + " " : "") + `${PMG_6S_AUDIT_DELIMITER}${auditStatus}||${auditedBy || ""}`;
  }
  if (imgDataUrl && typeof imgDataUrl === "string" && imgDataUrl.startsWith("data:image/")) {
    const combined = (header ? header + " " : "") + PMG_6S_IMG_DELIMITER + imgDataUrl;
    if (combined.length <= 48500) {
      return combined;
    }
  }
  return header;
}

function isValid6sImgUrl(u) {
  return typeof u === "string" && u.length > 20 && !u.includes("favicon.ico") && !u.startsWith("data:image/svg+xml");
}

function unpack6sPhotoEntry(p) {
  if (!p || typeof p !== "object") return p;
  let rawNotes = String(p.notes || "");
  if (rawNotes.includes(PMG_6S_IMG_DELIMITER)) {
    const parts = rawNotes.split(PMG_6S_IMG_DELIMITER);
    rawNotes = parts[0].trim();
    const embedded = (parts[1] || "").trim();
    if (embedded.startsWith("data:image/")) {
      if (!isValid6sImgUrl(p.thumbUrl)) p.thumbUrl = embedded;
      if (!isValid6sImgUrl(p.fileUrl)) p.fileUrl = embedded;
      p.notesImgSynced = true;
    }
  } else if (rawNotes.trim().startsWith("data:image/")) {
    const embedded = rawNotes.trim();
    rawNotes = "";
    if (!isValid6sImgUrl(p.thumbUrl)) p.thumbUrl = embedded;
    if (!isValid6sImgUrl(p.fileUrl)) p.fileUrl = embedded;
    p.notesImgSynced = true;
  }

  if (rawNotes.includes(PMG_6S_AUDIT_DELIMITER)) {
    const auditParts = rawNotes.split(PMG_6S_AUDIT_DELIMITER);
    rawNotes = auditParts[0].trim();
    const meta = (auditParts[1] || "").split("||");
    if (meta[0]) p.status = meta[0].trim();
    if (meta[1]) p.auditedBy = meta[1].trim();
  }
  p.notes = rawNotes;

  if (isValid6sImgUrl(p.thumbUrl) && !isValid6sImgUrl(p.fileUrl)) {
    p.fileUrl = p.thumbUrl;
  } else if (isValid6sImgUrl(p.fileUrl) && !isValid6sImgUrl(p.thumbUrl)) {
    p.thumbUrl = p.fileUrl;
  }
  return p;
}

function normalize6sPhotosList(list) {
  if (!Array.isArray(list)) return [];
  const approvalsMap = getLocal6sApprovalsMap();
  const unpacked = list
    .filter(p => p && (String(p.category || "").trim() || String(p.teammate || "").trim()))
    .map(p => {
      const entry = unpack6sPhotoEntry({ ...p });
      const catMateKey = `${String(entry.category || "").trim().toLowerCase()}||${String(entry.teammate || "").trim().toLowerCase()}`;
      const savedApproval =
        (entry.timestamp && approvalsMap[String(entry.timestamp).trim()]) ||
        (entry.fileName && approvalsMap[String(entry.fileName).trim()]) ||
        approvalsMap[catMateKey];
      if (savedApproval && !(entry.status || "").includes("Approved")) {
        entry.status = savedApproval.status || "Approved ✅";
        if (savedApproval.auditedBy && !entry.auditedBy) {
          entry.auditedBy = savedApproval.auditedBy;
        }
      }
      return entry;
    });

  // Deduplicate so entries with valid images & approvals merge cleanly across rows
  const result = [];
  for (const item of unpacked) {
    const hasImg = isValid6sImgUrl(item.thumbUrl) || isValid6sImgUrl(item.fileUrl);
    const isApproved = (item.status || "").includes("Approved");
    const catKey = String(item.category || "").trim().toLowerCase();
    const mateKey = String(item.teammate || "").trim().toLowerCase();
    const existingIdx = result.findIndex(r =>
      String(r.category || "").trim().toLowerCase() === catKey &&
      String(r.teammate || "").trim().toLowerCase() === mateKey
    );
    if (existingIdx === -1) {
      result.push(item);
    } else {
      const existing = result[existingIdx];
      const existingHasImg = isValid6sImgUrl(existing.thumbUrl) || isValid6sImgUrl(existing.fileUrl);
      const existingApproved = (existing.status || "").includes("Approved");
      if (hasImg && !existingHasImg) {
        existing.thumbUrl = item.thumbUrl;
        existing.fileUrl = item.fileUrl;
        existing.notesImgSynced = item.notesImgSynced;
      }
      if (isApproved && !existingApproved) {
        existing.status = item.status;
        existing.auditedBy = item.auditedBy || existing.auditedBy;
      }
      if (!existing.notes && item.notes) {
        existing.notes = item.notes;
      }
    }
  }
  return result;
}

function preview6sSelectedPhoto(input) {
  if (!input || !input.files || !input.files[0]) return;
  const file = input.files[0];
  const previewBox = document.getElementById("sixSImagePreviewBox");
  const previewImg = document.getElementById("sixSPreviewImg");
  const notice = document.getElementById("sixSImageSizeNotice");

  const originalMb = (file.size / (1024 * 1024)).toFixed(2);
  if (notice) notice.innerText = `Original: ${originalMb} MB • Compressing for instant cloud sync...`;
  if (previewBox) previewBox.style.display = "block";

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      // 1. High-clarity image for local display & optional Drive: max 1280px, quality 0.75
      const maxDim = 1280;
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxDim) {
          height = Math.round(height * (maxDim / width));
          width = maxDim;
        }
      } else {
        if (height > maxDim) {
          width = Math.round(width * (maxDim / height));
          height = maxDim;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);

      const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.75);
      selected6sCompressedBase64 = compressedDataUrl;
      selected6sMimeType = "image/jpeg";

      // 2. Guaranteed Sheet-compatible JPEG (<38k chars) stored directly in PMG_6S_Log (zero Drive auth needed!)
      selected6sThumbBase64 = compressImageElementForSheet(img, PMG_6S_MAX_SHEET_CHARS);

      if (previewImg) previewImg.src = compressedDataUrl;

      const approxKb = Math.round((selected6sThumbBase64.length * 3 / 4) / 1024);
      if (notice) notice.innerText = `Ready: ~${approxKb} KB Instant Cloud Sync (No Drive Auth Needed) ✅`;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

let selected6sThumbBase64 = null;
let current6sReviewPhoto = null;

async function syncPending6sPhotosToCloud() {
  const branchKey = (selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).toUpperCase();
  let localPhotos = [];
  try {
    const raw = localStorage.getItem("pmg_recent_6s_photos_" + branchKey);
    if (raw) localPhotos = JSON.parse(raw);
  } catch (e) {}

  if (!Array.isArray(localPhotos) || localPhotos.length === 0) return;

  // Sync any local photo that has a base64 image (in fileUrl or thumbUrl) but has not yet synced via the zero-auth Notes channel
  const pending = localPhotos.filter(p => {
    if (!p || p.notesImgSynced) return false;
    const candidate = (isValid6sImgUrl(p.fileUrl) && String(p.fileUrl).startsWith("data:image/"))
      ? p.fileUrl
      : ((isValid6sImgUrl(p.thumbUrl) && String(p.thumbUrl).startsWith("data:image/")) ? p.thumbUrl : "");
    return !!candidate;
  });
  if (pending.length === 0) return;

  console.log(`Syncing ${pending.length} local 6S photo(s) to cloud Sheet...`);
  for (const item of pending) {
    try {
      const rawDataUrl = (isValid6sImgUrl(item.fileUrl) && String(item.fileUrl).startsWith("data:image/"))
        ? item.fileUrl
        : item.thumbUrl;
      const sheetSafeImg = await compressDataUrlForSheet(rawDataUrl, PMG_6S_MAX_SHEET_CHARS);
      if (!sheetSafeImg) continue;
      const cleanNotes = strip6sEmbeddedImageFromNotes(item.notes || "");
      const packedNotes = pack6sNotesWithImage(cleanNotes, sheetSafeImg);

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: 'upload6sPhoto',
          branch: selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH,
          teammate: item.teammate || (currentUser && currentUser.name) || 'Staff',
          category: item.category || 'Gondola Cleaning',
          notes: packedNotes,
          photoBase64: sheetSafeImg,
          thumbBase64: sheetSafeImg,
          mimeType: 'image/jpeg'
        })
      });
      const data = await res.json();
      if (data && data.success) {
        item.notes = cleanNotes;
        item.thumbUrl = sheetSafeImg;
        item.fileUrl = data.fileUrl || sheetSafeImg;
        item.fileId = data.fileId || "";
        item.pendingCloudSync = false;
        item.notesImgSynced = true;
        item.timestamp = data.timestamp || item.timestamp;
        item.status = data.status || "Pending Review";
      }
    } catch (err) {
      console.warn("Background 6S sync notice:", err);
    }
  }

  try {
    localStorage.setItem("pmg_recent_6s_photos_" + branchKey, JSON.stringify(localPhotos.slice(0, 15)));
  } catch(e) {}

  render6sSection();
}

async function submit6sPhotoToDrive() {
  const btn = document.getElementById("btnSubmit6sPhoto");
  if (!selected6sCompressedBase64 && !selected6sThumbBase64) {
    alert("Please snap or select a photo first.");
    return;
  }

  const category = (document.getElementById("sixSUploadCategory") && document.getElementById("sixSUploadCategory").value) || "Gondola Cleaning";
  const teammate = (document.getElementById("sixSUploadTeammate") && document.getElementById("sixSUploadTeammate").value.trim()) || ((currentUser && currentUser.name) || "Staff");
  const rawNotes = (document.getElementById("sixSUploadNotes") && document.getElementById("sixSUploadNotes").value.trim()) || "";
  const cleanNotes = strip6sEmbeddedImageFromNotes(rawNotes);
  const branch = selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH;
  const branchKey = branch.toUpperCase();

  if (btn) {
    btn.disabled = true;
    btn.innerText = "⏳ Uploading 6S Photo...";
  }

  try {
    const sheetSafeImg = selected6sThumbBase64 || (await compressDataUrlForSheet(selected6sCompressedBase64, PMG_6S_MAX_SHEET_CHARS));
    const packedNotes = pack6sNotesWithImage(cleanNotes, sheetSafeImg);

    const res = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: 'upload6sPhoto',
        branch: branch,
        teammate: teammate,
        category: category,
        notes: packedNotes,
        photoBase64: selected6sCompressedBase64 || sheetSafeImg,
        thumbBase64: sheetSafeImg,
        mimeType: selected6sMimeType
      })
    });

    let result = null;
    try {
      result = await res.json();
    } catch(e) {}

    const isCloudSuccess = !!(result && result.success);
    const activeImgUrl = (result && isValid6sImgUrl(result.fileUrl) ? result.fileUrl : "") || sheetSafeImg || selected6sCompressedBase64;
    const newEntry = {
      timestamp: (result && result.timestamp) || new Date().toLocaleString(),
      teammate: teammate,
      category: category,
      fileUrl: activeImgUrl,
      fileId: (result && result.fileId) || "",
      thumbUrl: sheetSafeImg || selected6sCompressedBase64,
      notes: cleanNotes,
      status: (result && result.status) || "Pending Review",
      pendingCloudSync: !isCloudSuccess,
      notesImgSynced: isCloudSuccess
    };

    if (!currentData) currentData = {};
    if (!currentData.sixSPhotos) currentData.sixSPhotos = [];
    currentData.sixSPhotos.unshift(newEntry);
    currentData.sixSPhotos = normalize6sPhotosList(currentData.sixSPhotos);

    try {
      localStorage.setItem("pmg_recent_6s_photos_" + branchKey, JSON.stringify(currentData.sixSPhotos.slice(0, 15)));
    } catch(e) {}

    render6sSection();
    close6sUploadModal();

    if (isCloudSuccess) {
      alert(`🎉 6S Photo uploaded and synced to Cloud!
• Category: ${category}
• Submitter: ${teammate}
• Status: Live & Ready for Manager Review ✅`);
    } else {
      alert(`✅ 6S Photo saved on your device!
• Category: ${category}
• Submitter: ${teammate}
(Will auto-sync to Cloud when connection resumes).`);
    }
  } catch (err) {
    console.warn("6S photo network notice:", err);
    const fallbackImg = selected6sThumbBase64 || selected6sCompressedBase64;
    const fallbackEntry = {
      timestamp: new Date().toLocaleString(),
      teammate: teammate,
      category: category,
      fileUrl: fallbackImg,
      fileId: "",
      thumbUrl: fallbackImg,
      notes: cleanNotes,
      status: "Saved Locally",
      pendingCloudSync: true,
      notesImgSynced: false
    };
    if (!currentData) currentData = {};
    if (!currentData.sixSPhotos) currentData.sixSPhotos = [];
    currentData.sixSPhotos.unshift(fallbackEntry);
    try {
      localStorage.setItem("pmg_recent_6s_photos_" + branchKey, JSON.stringify(currentData.sixSPhotos.slice(0, 15)));
    } catch(e) {}
    render6sSection();
    close6sUploadModal();
    alert(`✅ 6S Photo saved on your phone!
• Category: ${category}
(Will auto-sync to Cloud once reconnected).`);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = "☁️ Upload 6S Photo";
    }
  }
}

const PMG_6S_PLACEHOLDER_SVG = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">' +
  '<rect width="240" height="160" fill="#f1f5f9"/>' +
  '<text x="120" y="72" font-family="Arial,sans-serif" font-size="28" text-anchor="middle" fill="#64748b">📷</text>' +
  '<text x="120" y="102" font-family="Arial,sans-serif" font-size="12" font-weight="bold" text-anchor="middle" fill="#475569">6S Logged</text>' +
  '</svg>'
);

function open6sFullscreenLightbox(imgUrl) {
  if (!isValid6sImgUrl(imgUrl)) return;
  const modal = document.getElementById("sixSLightboxModal");
  const img = document.getElementById("sixSLightboxImg");
  if (!modal || !img) return;
  img.src = imgUrl;
  modal.style.display = "flex";
  history.pushState({ modal: 'sixSLightboxModal' }, '');
}

function close6sLightboxModal(shouldPop = true) {
  const modal = document.getElementById("sixSLightboxModal");
  if (modal) modal.style.display = "none";
  if (shouldPop && history.state && history.state.modal === 'sixSLightboxModal') {
    history.back();
  }
}

function open6sReviewModal(photoOrIdx) {
  let photo = null;
  if (typeof photoOrIdx === 'number') {
    const photos = (currentData && currentData.sixSPhotos) || [];
    photo = photos[photoOrIdx];
  } else {
    photo = photoOrIdx;
  }
  if (!photo) return;
  photo = unpack6sPhotoEntry(photo);
  current6sReviewPhoto = photo;

  const modal = document.getElementById("sixSReviewModal");
  if (!modal) return;

  const title = document.getElementById("sixSReviewTitle");
  if (title) title.innerText = `6S Inspection: ${photo.category || 'Gondola'}`;

  const img = document.getElementById("sixSReviewImg");
  const noImgCard = document.getElementById("sixSNoImageCard");
  const imgHint = document.getElementById("sixSReviewImgHint");
  const activeSrc = isValid6sImgUrl(photo.thumbUrl) ? photo.thumbUrl : (isValid6sImgUrl(photo.fileUrl) ? photo.fileUrl : "");

  if (activeSrc) {
    if (img) {
      img.src = activeSrc;
      img.style.display = "inline-block";
      img.onclick = () => open6sFullscreenLightbox(activeSrc);
    }
    if (noImgCard) noImgCard.style.display = "none";
    if (imgHint) imgHint.style.display = "block";
  } else {
    if (img) {
      img.style.display = "none";
      img.removeAttribute("src");
    }
    if (noImgCard) noImgCard.style.display = "block";
    if (imgHint) imgHint.style.display = "none";
  }

  const cat = document.getElementById("sixSReviewCategory");
  if (cat) cat.innerText = photo.category || "-";

  const name = document.getElementById("sixSReviewTeammate");
  if (name) name.innerText = photo.teammate || "-";

  const time = document.getElementById("sixSReviewTimestamp");
  if (time) time.innerText = format6sDisplayTimestamp(photo.timestamp);

  const notesRow = document.getElementById("sixSReviewNotesRow");
  const notes = document.getElementById("sixSReviewNotes");
  const cleanNotes = strip6sEmbeddedImageFromNotes(photo.notes);
  if (cleanNotes) {
    if (notesRow) notesRow.style.display = "block";
    if (notes) notes.innerText = cleanNotes;
  } else if (notesRow) {
    notesRow.style.display = "none";
  }

  const badge = document.getElementById("sixSReviewStatusBadge");
  const isApproved = (photo.status || '').includes("Approved");
  if (badge) {
    badge.innerText = photo.status || (activeSrc ? "Photo Synced ✅" : "Recorded in Sheet");
    badge.style.background = isApproved ? "#dcfce7" : "#fef3c7";
    badge.style.color = isApproved ? "#15803d" : "#92400e";
  }

  const auditedRow = document.getElementById("sixSReviewAuditedRow");
  const auditedBy = document.getElementById("sixSReviewAuditedBy");
  if (photo.auditedBy) {
    if (auditedRow) auditedRow.style.display = "block";
    if (auditedBy) auditedBy.innerText = photo.auditedBy;
  } else if (auditedRow) {
    auditedRow.style.display = "none";
  }

  const btnApprove = document.getElementById("btnAuditApprove6s");
  if (btnApprove) {
    btnApprove.innerText = isApproved ? "✅ Approved (Update Remark)" : "✅ Confirm & Approve 6S";
    btnApprove.style.background = isApproved ? "#0f766e" : "#059669";
  }

  const driveBox = document.getElementById("sixSReviewDriveLinkBox");
  const driveLink = document.getElementById("sixSReviewDriveLink");
  if (activeSrc) {
    if (driveBox) driveBox.style.display = "block";
    if (driveLink) {
      if (activeSrc.startsWith("http")) {
        driveLink.href = activeSrc;
        driveLink.target = "_blank";
        driveLink.onclick = null;
        driveLink.innerText = "Open Original in Google Drive ↗";
      } else {
        driveLink.href = "javascript:void(0)";
        driveLink.removeAttribute("target");
        driveLink.onclick = (e) => {
          e.preventDefault();
          open6sFullscreenLightbox(activeSrc);
        };
        driveLink.innerText = "🔍 Expand Full-Screen Photo";
      }
    }
  } else if (driveBox) {
    driveBox.style.display = "none";
  }

  const isMgr = isManagementOrPharmacist(currentUser);
  const mgrActions = document.getElementById("sixSReviewManagerActions");
  if (mgrActions) {
    mgrActions.style.display = isMgr ? "flex" : "none";
  }

  modal.style.display = "flex";
  history.pushState({ modal: 'sixSReviewModal' }, '');
}

function close6sReviewModal(shouldPop = true) {
  const modal = document.getElementById("sixSReviewModal");
  if (modal) modal.style.display = "none";
  current6sReviewPhoto = null;
  if (shouldPop && history.state && history.state.modal === 'sixSReviewModal') {
    history.back();
  }
}

async function confirmAudit6sPhoto(statusToSet = 'Approved ✅') {
  if (!current6sReviewPhoto) return;
  const btn = document.getElementById("btnAuditApprove6s");
  const remarkInput = document.getElementById("sixSAuditRemarkInput");
  const remark = (remarkInput && remarkInput.value.trim()) || "Inspected & Approved";
  const auditorName = (currentUser && currentUser.name) || "Manager";
  const auditedByStr = `${auditorName} (${new Date().toLocaleTimeString()}) ${remark}`.trim();

  if (btn) {
    btn.disabled = true;
    btn.innerText = "⏳ Saving Approval...";
  }

  try {
    current6sReviewPhoto.status = statusToSet;
    current6sReviewPhoto.auditedBy = auditedByStr;
    saveLocal6sApproval(current6sReviewPhoto, statusToSet, auditedByStr);

    const targetCat = String(current6sReviewPhoto.category || "").trim().toLowerCase();
    const targetMate = String(current6sReviewPhoto.teammate || "").trim().toLowerCase();
    const targetTs = String(current6sReviewPhoto.timestamp || "").trim();

    if (currentData && Array.isArray(currentData.sixSPhotos)) {
      currentData.sixSPhotos.forEach(p => {
        if (!p) return;
        const sameTs = targetTs && String(p.timestamp || "").trim() === targetTs;
        const sameCatMate =
          String(p.category || "").trim().toLowerCase() === targetCat &&
          String(p.teammate || "").trim().toLowerCase() === targetMate;
        if (sameTs || sameCatMate) {
          p.status = statusToSet;
          p.auditedBy = auditedByStr;
        }
      });
    }

    const branchKey = (selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).toUpperCase();
    try {
      localStorage.setItem("pmg_recent_6s_photos_" + branchKey, JSON.stringify(((currentData && currentData.sixSPhotos) || []).slice(0, 15)));
    } catch(e) {}

    render6sSection();

    // Sync approval to Google Sheet (using exact V8 Date.toString() format expected by Apps Script)
    const gasTimestamp = format6sTimestampForGasAudit(current6sReviewPhoto.timestamp);
    let sheetMatched = false;
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: 'audit6sPhoto',
          timestamp: gasTimestamp || current6sReviewPhoto.timestamp,
          rawTimestamp: current6sReviewPhoto.timestamp,
          fileName: current6sReviewPhoto.fileName || '',
          category: current6sReviewPhoto.category || '',
          teammate: current6sReviewPhoto.teammate || '',
          fileId: current6sReviewPhoto.fileId || '',
          auditor: auditorName,
          status: statusToSet,
          remark: remark
        })
      });
      const data = await res.json();
      if (data && String(data.message || "").includes("successfully")) {
        sheetMatched = true;
      }
    } catch (e) {
      console.warn("Primary audit6sPhoto notice:", e);
    }

    // Fallback: if row timestamp was plain text or didn't match V8 Date format, try raw timestamp or append audit tag
    if (!sheetMatched && gasTimestamp !== String(current6sReviewPhoto.timestamp || "").trim()) {
      try {
        const res2 = await fetch(API_URL, {
          method: 'POST',
          redirect: 'follow',
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: 'audit6sPhoto',
            timestamp: current6sReviewPhoto.timestamp,
            fileId: current6sReviewPhoto.fileId || '',
            auditor: auditorName,
            status: statusToSet,
            remark: remark
          })
        });
        const data2 = await res2.json();
        if (data2 && String(data2.message || "").includes("successfully")) {
          sheetMatched = true;
        }
      } catch (e) {}
    }

    if (!sheetMatched) {
      const activeImg = isValid6sImgUrl(current6sReviewPhoto.thumbUrl) && String(current6sReviewPhoto.thumbUrl).startsWith("data:image/")
        ? current6sReviewPhoto.thumbUrl
        : "";
      const packedAuditNotes = pack6sNotesWithImage(current6sReviewPhoto.notes || "", activeImg, statusToSet, auditedByStr);
      fetch(API_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: 'upload6sPhoto',
          branch: selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH,
          teammate: current6sReviewPhoto.teammate || 'Staff',
          category: current6sReviewPhoto.category || 'Gondola Cleaning',
          notes: packedAuditNotes,
          photoBase64: activeImg,
          thumbBase64: activeImg,
          mimeType: 'image/jpeg'
        })
      }).catch(() => {});
    }

    alert(`✅ 6S Submission permanently approved (${statusToSet})!\nAudited by: ${auditorName}`);
    close6sReviewModal();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerText = "✅ Confirm & Approve 6S";
    }
  }
}

function open6sGalleryListModal() {
  const photos = (currentData && currentData.sixSPhotos) || [];
  if (photos.length > 0) {
    const firstWithImg = photos.find(p => isValid6sImgUrl(p.thumbUrl) || isValid6sImgUrl(p.fileUrl));
    open6sReviewModal(firstWithImg || photos[0]);
  } else {
    alert("No 6S photos uploaded yet for this branch today. Use 'Snap / Upload Photo' to add the first 6S photo!");
  }
}

function render6sSection() {
  const container = document.getElementById("sixSGondolaSection");
  if (!container) return;

  const branchKey = (selectedBranch || (currentUser && currentUser.branch) || DEFAULT_BRANCH).toUpperCase();
  let photos = (currentData && currentData.sixSPhotos) || [];
  
  // Merge with local photos
  try {
    const local = localStorage.getItem("pmg_recent_6s_photos_" + branchKey);
    if (local) {
      const parsed = JSON.parse(local);
      if (Array.isArray(parsed) && parsed.length > 0) {
        parsed.forEach(lp => {
          const existing = photos.find(p =>
            (p.timestamp && lp.timestamp && String(p.timestamp) === String(lp.timestamp)) ||
            (p.fileId && lp.fileId && p.fileId === lp.fileId) ||
            (String(p.category || "").toLowerCase() === String(lp.category || "").toLowerCase() &&
             String(p.teammate || "").toLowerCase() === String(lp.teammate || "").toLowerCase())
          );
          if (!existing) {
            photos.push(lp);
          } else {
            if ((lp.status || "").includes("Approved") && !(existing.status || "").includes("Approved")) {
              existing.status = lp.status;
              existing.auditedBy = lp.auditedBy || existing.auditedBy;
            }
            if ((isValid6sImgUrl(lp.thumbUrl) || isValid6sImgUrl(lp.fileUrl)) &&
                !(isValid6sImgUrl(existing.thumbUrl) || isValid6sImgUrl(existing.fileUrl))) {
              existing.thumbUrl = lp.thumbUrl || lp.fileUrl;
              existing.fileUrl = lp.fileUrl || lp.thumbUrl;
            }
          }
        });
      }
    }
  } catch (e) {}

  photos = normalize6sPhotosList(photos);
  if (currentData) currentData.sixSPhotos = photos;

  // 1. Update status cards (6 Audit Standards) — prioritize approved & viewable submissions
  const matchesCatKeywords = (cat, kws) => {
    const low = String(cat || '').toLowerCase();
    return kws.some(k => low.includes(k));
  };
  const findBestByCat = (kws) => {
    const list = Array.isArray(kws) ? kws : [String(kws || '').toLowerCase()];
    return (
      photos.find(p => matchesCatKeywords(p.category, list) && (p.status || '').includes('Approved') && (isValid6sImgUrl(p.thumbUrl) || isValid6sImgUrl(p.fileUrl))) ||
      photos.find(p => matchesCatKeywords(p.category, list) && (isValid6sImgUrl(p.thumbUrl) || isValid6sImgUrl(p.fileUrl))) ||
      photos.find(p => matchesCatKeywords(p.category, list) && (p.status || '').includes('Approved')) ||
      photos.find(p => matchesCatKeywords(p.category, list))
    );
  };

  const cleaning = findBestByCat(["cleaning"]);
  const refill = findBestByCat(["refill"]);
  const priceTag = findBestByCat(["price tag"]);
  const frontDoor = findBestByCat(["front-door", "front door", "slow-moving", "slow moving"]);
  const preCounterPwp = findBestByCat(["pre-counter", "pre counter", "pwp setup"]);
  const dustZeroEating = findBestByCat(["mini-vacuum", "zero-eating", "zero eating", "dust"]);

  function updateStatus(cardId, badgeId, subInfoId, submission, defaultCat) {
    const badge = document.getElementById(badgeId);
    const subInfo = document.getElementById(subInfoId);
    const card = document.getElementById(cardId);
    if (!badge) return;

    if (submission) {
      const isApproved = (submission.status || '').includes("Approved");
      const hasImg = isValid6sImgUrl(submission.thumbUrl) || isValid6sImgUrl(submission.fileUrl);
      badge.innerText = isApproved ? "Approved ✅" : (hasImg ? "📸 View Photo" : "✅ Done");
      badge.style.background = isApproved ? "#dcfce7" : "#e0f2fe";
      badge.style.color = isApproved ? "#15803d" : "#0369a1";
      if (card) {
        card.style.background = "#f0fdf4";
        card.style.borderColor = "#86efac";
        card.onclick = () => open6sReviewModal(submission);
      }
      if (subInfo) {
        subInfo.style.display = "block";
        const statusHtml = hasImg
          ? '• <span style="color:#0284c7; text-decoration: underline;">View Photo 🔍</span>'
          : '• <span style="color:#059669;">Logged</span>';
        subInfo.innerHTML = `By <strong>${submission.teammate}</strong> ${statusHtml} <span style="font-size:0.65rem; color:#64748b;">(Tap to Review)</span>`;
      }
    } else {
      badge.innerText = "Pending";
      badge.style.background = "#fee2e2";
      badge.style.color = "#991b1b";
      if (card) {
        card.style.background = "#f8fafc";
        card.style.borderColor = "#cbd5e1";
        card.onclick = () => open6sUploadModal(defaultCat);
      }
      if (subInfo) subInfo.style.display = "none";
    }
  }

  updateStatus("sixSStatusCleaning", "badge6sCleaning", "sub6sCleaningInfo", cleaning, "Gondola Cleaning");
  updateStatus("sixSStatusRefill", "badge6sRefill", "sub6sRefillInfo", refill, "Gondola Refill");
  updateStatus("sixSStatusPriceTag", "badge6sPriceTag", "sub6sPriceTagInfo", priceTag, "Price Tag Update");
  updateStatus("sixSStatusFrontDoor", "badge6sFrontDoor", "sub6sFrontDoorInfo", frontDoor, "Front-Door Slow-Moving Display");
  updateStatus("sixSStatusPreCounterPwp", "badge6sPreCounterPwp", "sub6sPreCounterPwpInfo", preCounterPwp, "Pre-Counter PWP Setup");
  updateStatus("sixSStatusDustZeroEating", "badge6sDustZeroEating", "sub6sDustZeroEatingInfo", dustZeroEating, "Mini-Vacuum Dust & Zero-Eating");

  // Update 6S Audit Readiness Score Pill (Target >= 80% Good vs Fair 75-79.9%)
  const auditCardsDone = [cleaning, refill, priceTag, frontDoor, preCounterPwp, dustZeroEating].filter(Boolean).length;
  const auditPct = Math.round((auditCardsDone / 6) * 100);
  const auditPill = document.getElementById("sixSAuditScorePill");
  if (auditPill) {
    const tierCls = auditPct >= 80 ? "audit-good" : (auditPct >= 50 ? "audit-fair" : "audit-low");
    const tierTxt = auditPct >= 80 ? "Good ✅" : (auditPct >= 50 ? "Fair ⚠️" : "Action Needed");
    auditPill.className = `sixs-audit-pill ${tierCls}`;
    auditPill.innerText = `🎯 Audit: ${auditCardsDone}/6 (${auditPct}% • ${tierTxt})`;
  }

  // 2. Render Gallery Stream
  const galleryBox = document.getElementById("sixSPhotosGalleryContainer");
  const galleryGrid = document.getElementById("sixSPhotosGalleryGrid");
  if (photos.length > 0 && galleryBox && galleryGrid) {
    galleryBox.style.display = "block";
    galleryGrid.innerHTML = photos.map((p, idx) => {
      const isApproved = (p.status || '').includes("Approved");
      const hasImg = isValid6sImgUrl(p.thumbUrl) || isValid6sImgUrl(p.fileUrl);
      const badgeText = isApproved ? 'Approved ✅' : (hasImg ? '📸 Photo' : '📋 Logged');
      const badgeBg = isApproved ? 'rgba(21,128,61,0.85)' : (hasImg ? 'rgba(2,132,199,0.85)' : 'rgba(0,0,0,0.65)');
      const imgSrc = (isValid6sImgUrl(p.thumbUrl) ? p.thumbUrl : (isValid6sImgUrl(p.fileUrl) ? p.fileUrl : "")) || PMG_6S_PLACEHOLDER_SVG;
      return `
        <div style="min-width: 130px; max-width: 140px; background: white; border: 1.5px solid ${isApproved ? '#86efac' : '#e2e8f0'}; border-radius: 8px; padding: 6px; text-align: center; flex-shrink: 0; box-shadow: 0 1px 3px rgba(0,0,0,0.05); cursor: pointer;" onclick="open6sReviewModal(${idx})">
          <div style="position: relative;">
            <img src="${imgSrc}" alt="${p.category}" style="width: 100%; height: 90px; object-fit: cover; border-radius: 6px;" onerror="this.onerror=null; this.src=PMG_6S_PLACEHOLDER_SVG;">
            <span style="position: absolute; bottom: 4px; right: 4px; background: ${badgeBg}; color: white; font-size: 0.6rem; padding: 1px 5px; border-radius: 3px; font-weight: 700;">${badgeText}</span>
          </div>
          <div style="font-size: 0.68rem; font-weight: 800; color: #1e3a8a; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.category}</div>
          <div style="font-size: 0.62rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.teammate}</div>
          <div style="font-size: 0.6rem; color: #0284c7; margin-top: 2px; font-weight: 700;">🔍 ${hasImg ? 'View Photo' : 'Review Entry'}</div>
        </div>
      `;
    }).join('');
  } else if (galleryBox) {
    galleryBox.style.display = "none";
  }
}