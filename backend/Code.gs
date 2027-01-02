const SPREADSHEET_ID = SpreadsheetApp.getActiveSpreadsheet().getId();

function doPost(e) {
  try {
    const request = JSON.parse(e.postData.contents);
    
    if (request.action === "login") {
      return ContentService.createTextOutput(JSON.stringify(authenticateUser(request.username, request.password)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "signup") {
      return ContentService.createTextOutput(JSON.stringify(registerUser(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "approveUser") {
      return ContentService.createTextOutput(JSON.stringify(approveUser(request.targetUsername, request.adminUsername)))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    if (request.action === "getData") {
      return ContentService.createTextOutput(JSON.stringify(getDashboardData(request.branch, request.role, request.username)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveActionPlan") {
      return ContentService.createTextOutput(JSON.stringify(saveActionPlan(request.branch, request.plans, request.pmgCount, request.date, request.fs002Qty)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveAmNote") {
      return ContentService.createTextOutput(JSON.stringify(saveAmNote(request.note)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "dposGetWeek") {
      return ContentService.createTextOutput(JSON.stringify(dposGetActiveWeek(request.username)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "dposSaveScore") {
      return ContentService.createTextOutput(JSON.stringify(dposSaveScore(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "dposGetReview") {
      return ContentService.createTextOutput(JSON.stringify(dposGetReview(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "geminiProxy") {
      return ContentService.createTextOutput(JSON.stringify(geminiProxy(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveGeminiApiKey") {
      return ContentService.createTextOutput(JSON.stringify(saveBackendGeminiApiKey(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "uploadDailySales") {
      return ContentService.createTextOutput(JSON.stringify(uploadDailySales(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(saveDailyBriefing(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "getDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(getDailyBriefing(request.branch)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "acknowledgeDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(acknowledgeDailyBriefing(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "getBriefingReads") {
      return ContentService.createTextOutput(JSON.stringify(getBriefingReads(request.branch, request.date)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveOneSignalKeys") {
      return ContentService.createTextOutput(JSON.stringify(saveOneSignalKeys(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "sendBackendPush" || request.action === "sendBackendNativePush") {
      return ContentService.createTextOutput(JSON.stringify(sendBackendNativePush(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "dposSendReminderPush") {
      return ContentService.createTextOutput(JSON.stringify(dposSendReminderPush(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "savePushSubscription") {
      return ContentService.createTextOutput(JSON.stringify(savePushSubscription(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "removePushSubscription") {
      return ContentService.createTextOutput(JSON.stringify(removePushSubscription(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "getPushSubscriptions") {
      return ContentService.createTextOutput(JSON.stringify(getPushSubscriptions(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "prunePushSubscriptions") {
      return ContentService.createTextOutput(JSON.stringify(prunePushSubscriptions(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "getSyncStatus") {
      return ContentService.createTextOutput(JSON.stringify(getSyncStatus(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "sendDailyBriefingPushCron" || request.action === "cronDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(sendDailyBriefingPushCron(request.branch)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "upload6sPhoto") {
      return ContentService.createTextOutput(JSON.stringify(upload6sPhoto(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "get6sPhotos") {
      return ContentService.createTextOutput(JSON.stringify(get6sPhotos(request.branch, request.date)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "audit6sPhoto") {
      return ContentService.createTextOutput(JSON.stringify(audit6sPhoto(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveLeadersJobscope") {
      return ContentService.createTextOutput(JSON.stringify(saveLeadersJobscope(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "getLeadersJobscope") {
      return ContentService.createTextOutput(JSON.stringify(getLeadersJobscope(request.branch)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (request.action === "saveStaffAl") {
      return ContentService.createTextOutput(JSON.stringify(saveStaffAl(request)))
        .setMimeType(ContentService.MimeType.JSON);
    }
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: true, message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doOptions(e) {
  var headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  return ContentService.createTextOutput("").setHeaders(headers);
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "";
    const branch = params.branch || "Kota Sentosa";

    if (action === "sendDailyBriefingPushCron" || action === "cronDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(sendDailyBriefingPushCron(branch)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "getDailyBriefing") {
      return ContentService.createTextOutput(JSON.stringify(getDailyBriefing(branch)))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (action === "getSyncStatus") {
      return ContentService.createTextOutput(JSON.stringify(getSyncStatus({ branch: branch, dateKey: params.dateKey || "" })))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({
      status: "online",
      message: "PMG Performance Hub Webhook API Active",
      timestamp: new Date().toISOString()
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: true, message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getStaffSheet(ss) {
  return ss.getSheetByName("PMG_Master_Staff") || ss.getSheetByName("Auth");
}

function hashPassword(pass) {
  if (!pass) return "";
  const rawHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(pass).trim() + "PMG_SALT");
  return rawHash.map(b => ('0' + (b & 0xFF).toString(16)).slice(-2)).join('');
}

function authenticateUser(username, password) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = getStaffSheet(ss);
  if (!sheet) return { success: false, message: "Staff directory sheet (PMG_Master_Staff / Auth) not found." };

  const data = sheet.getDataRange().getValues();
  const inputUser = String(username).trim().toLowerCase();
  const inputPass = String(password).trim();
  const inputPassHash = hashPassword(inputPass);

  if (inputUser === 'meylina' || inputUser.includes('meylina') || inputUser === 'ting' || inputUser.includes('ting') || inputUser === 'kenix' || inputUser.includes('kenix')) {
    return { success: false, message: "This account has been deactivated (no longer in Kota Sentosa)." };
  }
  
  for (let i = 1; i < data.length; i++) {
    const rowUser = String(data[i][0]).trim().toLowerCase();
    const rowPass = String(data[i][1]).trim();
    
    if (rowUser === inputUser) {
      // Check password (supports plain text or SHA-256 hash)
      const passMatches = (rowPass === inputPass) || (rowPass === inputPassHash);
      if (!passMatches) {
        return { success: false, message: "Invalid credentials" };
      }

      // Check Status (Col H / Index 7)
      const status = data[i][7] ? String(data[i][7]).trim().toLowerCase() : 'active';
      if (status === 'pending') {
        return { success: false, message: "Your account is pending Area Manager approval. Please notify William Chai." };
      }
      if (status === 'inactive') {
        return { success: false, message: "Account is inactive. Please contact your Area Manager." };
      }
      
      const role = String(data[i][3]).trim();
      const branch = String(data[i][4]).trim();
      const empId = data[i][5] ? String(data[i][5]).trim() : '';
      const race = data[i][6] ? String(data[i][6]).trim() : '';
      
      return {
        success: true,
        user: {
          username: data[i][0],
          name: data[i][2],
          role: role,
          position: role,
          branch: branch,
          empId: empId,
          race: race,
          status: status
        }
      };
    }
  }
  return { success: false, message: "Invalid credentials" };
}

function registerUser(req) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = getStaffSheet(ss);
    if (!sheet) return { success: false, message: "Staff directory sheet not found." };

    const username = String(req.username || '').trim();
    const password = String(req.password || '').trim();
    const name = String(req.name || '').trim();
    const role = String(req.role || 'Staff').trim();
    const branch = String(req.branch || '').trim();
    const empId = String(req.empId || '').trim();
    const race = String(req.race || '').trim();

    if (!username || !password || !name || !branch) {
      return { success: false, message: "Please fill in all required fields." };
    }

    const data = sheet.getDataRange().getValues();
    const uLower = username.toLowerCase();
    const eLower = empId.toLowerCase();

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === uLower) {
        return { success: false, message: "Username already taken. Please choose another." };
      }
      if (empId && data[i][5] && String(data[i][5]).trim().toLowerCase() === eLower) {
        return { success: false, message: "Employee ID already registered." };
      }
    }

    // Append new row with 'Pending' status
    // Columns: [Username, Password, Name, Role, Branch, EmpID, Race, Status]
    sheet.appendRow([username, password, name, role, branch, empId, race, "Pending"]);
    return { 
      success: true, 
      message: "Registration submitted successfully! Your account is pending Area Manager approval." 
    };
  } catch (err) {
    return { success: false, message: "Registration failed: " + err.toString() };
  }
}

function approveUser(targetUsername, adminUsername) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = getStaffSheet(ss);
    if (!sheet) return { success: false, message: "Staff directory sheet not found." };

    const data = sheet.getDataRange().getValues();
    const aLower = String(adminUsername || '').trim().toLowerCase();
    const tLower = String(targetUsername || '').trim().toLowerCase();

    // Verify admin is Area Manager
    let isAdmin = false;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === aLower) {
        const role = String(data[i][3]).trim().toLowerCase();
        if (role === 'area manager') isAdmin = true;
        break;
      }
    }

    if (!isAdmin) {
      return { success: false, message: "Unauthorized. Only Area Manager can approve registrations." };
    }

    // Find target user and set status to 'Active'
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === tLower) {
        // Col H is column 8 (1-based index 8)
        sheet.getRange(i + 1, 8).setValue("Active");
        return { success: true, message: `Account for ${data[i][2]} (${data[i][0]}) approved successfully!` };
      }
    }

    return { success: false, message: "Target user not found." };
  } catch (err) {
    return { success: false, message: "Approval failed: " + err.toString() };
  }
}

function normalizeDateKey(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  }
  const s = String(val).trim();
  if (!s) return "";

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.substring(0, 10);
  }

  // DD-Mon-YYYY (e.g. "12-Oct-2026")
  const monMatch = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})/);
  if (monMatch) {
    const day = parseInt(monMatch[1], 10);
    const monStr = monMatch[2].toLowerCase();
    const year = parseInt(monMatch[3], 10);
    const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const month = months.indexOf(monStr);
    if (month !== -1) {
      return year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    }
  }

  // Slash formats: D/M/YYYY or M/D/YYYY
  if (s.includes("/")) {
    const parts = s.split("/");
    if (parts.length === 3) {
      let p1 = parseInt(parts[0], 10);
      let p2 = parseInt(parts[1], 10);
      let year = parseInt(parts[2], 10);
      if (year < 100) year += 2000;
      
      // In Malaysia and Commonwealth retail/POS systems, standard date is DD/MM/YYYY.
      // If p1 <= 12 and p2 > 12 -> clearly Month/Day/Year (p2 is day > 12)
      if (p1 <= 12 && p2 > 12) {
        return year + "-" + String(p1).padStart(2, "0") + "-" + String(p2).padStart(2, "0");
      }
      // Otherwise, p1 is Day and p2 is Month (DD/MM/YYYY standard)
      return year + "-" + String(p2).padStart(2, "0") + "-" + String(p1).padStart(2, "0");
    }
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  }
  return s;
}

function saveActionPlan(branch, plans, pmgCount, dateStr, fs002Qty) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const branchUpper = String(branch).trim().toUpperCase();
  
  // 1. Save Action Plan
  const apSheet = ss.getSheetByName("ActionPlans");
  if (apSheet) {
    const data = apSheet.getDataRange().getValues();
    let found = false;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toUpperCase() === branchUpper) {
        apSheet.getRange(i + 1, 2, 1, 4).setValues([[plans.w1, plans.w2, plans.w3, plans.w4]]);
        found = true;
        break;
      }
    }
    if (!found) apSheet.appendRow([branch, plans.w1, plans.w2, plans.w3, plans.w4]);
  }

  // 2. Save PMG App Count (Only if explicitly provided)
  if (pmgCount !== undefined && pmgCount !== null && pmgCount !== "") {
    let pmgSheet = ss.getSheetByName("PMG_Apps");
    if (!pmgSheet) {
      pmgSheet = ss.insertSheet("PMG_Apps");
      pmgSheet.appendRow(["Date", "Branch", "AppCount"]);
    }
    const pmgData = pmgSheet.getDataRange().getValues();
    const targetDateKey = normalizeDateKey(dateStr || new Date());
    let pmgFound = false;
    for (let i = 1; i < pmgData.length; i++) {
      const rowDateKey = normalizeDateKey(pmgData[i][0]);
      if (rowDateKey === targetDateKey && String(pmgData[i][1]).trim().toUpperCase() === branchUpper) {
        pmgSheet.getRange(i + 1, 1).setValue(targetDateKey);
        pmgSheet.getRange(i + 1, 3).setValue(pmgCount);
        pmgFound = true;
        break;
      }
    }
    if (!pmgFound) {
      pmgSheet.appendRow([targetDateKey, branch, pmgCount]);
    }
  }

  // 3. Save FS002 Glucose Test Qty (Only if explicitly provided)
  if (fs002Qty !== undefined && fs002Qty !== null && fs002Qty !== "") {
    let fs002Sheet = ss.getSheetByName("FS002_Tests");
    if (!fs002Sheet) {
      fs002Sheet = ss.insertSheet("FS002_Tests");
      fs002Sheet.appendRow(["Date", "Branch", "Qty"]);
    }
    const fsData = fs002Sheet.getDataRange().getValues();
    const targetDateKey = normalizeDateKey(dateStr || new Date());
    const qtyVal = Math.max(0, Math.round(parseFloat(fs002Qty) || 0));
    let fsFound = false;
    for (let i = 1; i < fsData.length; i++) {
      const rowDateKey = normalizeDateKey(fsData[i][0]);
      if (rowDateKey === targetDateKey && String(fsData[i][1]).trim().toUpperCase() === branchUpper) {
        fs002Sheet.getRange(i + 1, 1).setValue(targetDateKey);
        fs002Sheet.getRange(i + 1, 3).setValue(qtyVal);
        fsFound = true;
        break;
      }
    }
    if (!fsFound) {
      fs002Sheet.appendRow([targetDateKey, branch, qtyVal]);
    }
  }

  return { success: true };
}

function saveAmNote(note) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName("ActionPlans");
  const data = sheet.getDataRange().getValues();
  let found = false;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === "AreaManager") {
      sheet.getRange(i + 1, 2).setValue(note);
      found = true;
      break;
    }
  }
  if (!found) sheet.appendRow(["AreaManager", note, "", "", ""]);
  return { success: true };
}

function calculateDynamicTargets(branchTarget, staffList) {
  let numPharm = staffList.filter(s => s.role.toLowerCase().includes('pharmacist')).length;
  let numBM = staffList.filter(s => s.role.toLowerCase() === 'branch manager').length;
  let numABM = staffList.filter(s => s.role.toLowerCase() === 'assistant branch manager').length;
  let numStaff = staffList.filter(s => !s.role.toLowerCase().includes('manager') && !s.role.toLowerCase().includes('pharmacist')).length;

  let pPct = 0.15, bmPct = 0.12, abmPct = 0.12;
  let totalAllocated = (numPharm * pPct) + (numBM * bmPct) + (numABM * abmPct);
  let staffPct = numStaff > 0 ? (1 - totalAllocated) / numStaff : 0;

  if (totalAllocated > 0 && numStaff > 0) {
    let minMgrPct = Math.min(numPharm > 0 ? pPct : 1, numBM > 0 ? bmPct : 1, numABM > 0 ? abmPct : 1);
    while (staffPct >= minMgrPct * 0.95) {
      if (numPharm > 0) pPct += 0.01;
      if (numBM > 0) bmPct += 0.01;
      if (numABM > 0) abmPct += 0.01;
      totalAllocated = (numPharm * pPct) + (numBM * bmPct) + (numABM * abmPct);
      if (totalAllocated >= 1) break; 
      staffPct = (1 - totalAllocated) / numStaff;
      minMgrPct = Math.min(numPharm > 0 ? pPct : 1, numBM > 0 ? bmPct : 1, numABM > 0 ? abmPct : 1);
    }
  }

  return {
    'Pharmacist': branchTarget * pPct,
    'Branch Manager': branchTarget * bmPct,
    'Assistant Branch Manager': branchTarget * abmPct,
    'Staff': branchTarget * staffPct
  };
}

function getDashboardData(requestedBranch, role, username) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  // 0. Server-Side Role & Branch Verification
  let verifiedRole = String(role || '').trim().toLowerCase();
  let verifiedBranch = String(requestedBranch || '').trim().toUpperCase();
  
  if (username) {
    const staffSheet = getStaffSheet(ss);
    if (staffSheet) {
      const staffData = staffSheet.getDataRange().getValues();
      const uLower = String(username).trim().toLowerCase();
      for (let i = 1; i < staffData.length; i++) {
        if (String(staffData[i][0]).trim().toLowerCase() === uLower) {
          verifiedRole = String(staffData[i][3]).trim().toLowerCase();
          const userBranch = String(staffData[i][4]).trim().toUpperCase();
          if (verifiedRole !== 'area manager' && userBranch !== 'ALL') {
            verifiedBranch = userBranch; // Restrict non-AM to assigned branch
          }
          break;
        }
      }
    }
  }
  
  const isAreaManager = verifiedRole === 'area manager';
  const reqBranchUpper = verifiedBranch;
  
  // 1. Fetch Targets (Case Insensitive)
  const targetData = ss.getSheetByName("BranchTargets").getDataRange().getValues();
  let targets = {};
  let originalBranchNames = [];
  for(let i=1; i<targetData.length; i++) {
    let bNameOriginal = String(targetData[i][0]).trim();
    let bNameUpper = bNameOriginal.toUpperCase();
    originalBranchNames.push(bNameOriginal);
    
    if(bNameUpper === reqBranchUpper || isAreaManager) {
      let hbTarget = targetData[i][2] || 0;
      targets[bNameUpper] = {
        ts: targetData[i][1], hb: hbTarget, hm: targetData[i][3],
        r1: targetData[i][4], r2: targetData[i][5], r3: targetData[i][6],
        t1: Number(targetData[i][7]) || (hbTarget == 182200 ? 161900 : Math.round(hbTarget * 0.888584)), t2: Number(targetData[i][8]) || (hbTarget == 182200 ? 171700 : Math.round(hbTarget * 0.942371)), t3: Number(targetData[i][9]) || hbTarget
      };
    }
  }

  // 2. Fetch PMG Apps History (Daily & MTD per Branch)
  let pmgAppsByBranch = {};
  const pmgSheet = ss.getSheetByName("PMG_Apps");
  if (pmgSheet) {
    const pmgData = pmgSheet.getDataRange().getValues();
    for (let i = 1; i < pmgData.length; i++) {
      let bUpper = String(pmgData[i][1] || "").trim().toUpperCase();
      let dKey = normalizeDateKey(pmgData[i][0]);
      if (bUpper && dKey) {
        if (!pmgAppsByBranch[bUpper]) pmgAppsByBranch[bUpper] = {};
        pmgAppsByBranch[bUpper][dKey] = parseInt(pmgData[i][2], 10) || 0;
      }
    }
  }
  let pmgAppsMap = pmgAppsByBranch[reqBranchUpper] || {};

  // 2b. Fetch FS002 Glucose Test History (Daily & MTD per Branch)
  let fs002ByBranch = {};
  const fs002Sheet = ss.getSheetByName("FS002_Tests");
  if (fs002Sheet) {
    const fs002Data = fs002Sheet.getDataRange().getValues();
    for (let i = 1; i < fs002Data.length; i++) {
      let bUpper = String(fs002Data[i][1] || "").trim().toUpperCase();
      let dKey = normalizeDateKey(fs002Data[i][0]);
      if (bUpper && dKey) {
        if (!fs002ByBranch[bUpper]) fs002ByBranch[bUpper] = {};
        fs002ByBranch[bUpper][dKey] = parseInt(fs002Data[i][2], 10) || 0;
      }
    }
  }
  let fs002Map = fs002ByBranch[reqBranchUpper] || {};

  // 3. Fetch Branch Summary
  const summaryData = ss.getSheetByName("BranchSummary").getDataRange().getValues();
  let summary = {};
  const todayMytKey = normalizeDateKey(new Date());
  const currentYearMonthPrefix = todayMytKey.substring(0, 7);
  for(let i=1; i<summaryData.length; i++) { 
    let bNameUpper = String(summaryData[i][1]).trim().toUpperCase();
    if(bNameUpper === reqBranchUpper || isAreaManager || reqBranchUpper === 'ALL') {
      const branchApps = pmgAppsByBranch[bNameUpper] || {};
      let branchMtdPmgApp = 0;
      Object.keys(branchApps).forEach(function(dKey) {
        if (dKey.substring(0, 7) === currentYearMonthPrefix && dKey <= todayMytKey) {
          branchMtdPmgApp += (parseInt(branchApps[dKey], 10) || 0);
        }
      });
      const branchFs002 = fs002ByBranch[bNameUpper] || {};
      let branchMtdFs002 = 0;
      Object.keys(branchFs002).forEach(function(dKey) {
        if (dKey.substring(0, 7) === currentYearMonthPrefix && dKey <= todayMytKey) {
          branchMtdFs002 += (parseInt(branchFs002[dKey], 10) || 0);
        }
      });
      summary[bNameUpper] = {
        date: summaryData[i][0], 
        mtdTs: summaryData[i][2] || 0, mtdHb: summaryData[i][3] || 0, mtdHm: summaryData[i][4] || 0, 
        mtdCust: summaryData[i][5] || 0, lyMtd: summaryData[i][6] || 0, lyMtdHb: summaryData[i][7] || 0, 
        lyMtdHm: summaryData[i][8] || 0, recommendation: summaryData[i][9] || summaryData[i][7] || "", 
        pmgApp: branchApps[todayMytKey] || 0,
        mtdPmgApp: branchMtdPmgApp,
        fs002: branchFs002[todayMytKey] || 0,
        mtdFs002: branchMtdFs002
      };
    }
  }

  // 4. Fetch Action Plans & AM Note
  let actionPlan = { w1: "", w2: "", w3: "", w4: "" };
  let amNote = "";
  const apSheet = ss.getSheetByName("ActionPlans");
  if (apSheet) {
    const apData = apSheet.getDataRange().getValues();
    for (let i = 1; i < apData.length; i++) {
      let bNameUpper = String(apData[i][0]).trim().toUpperCase();
      if (bNameUpper === reqBranchUpper) {
        actionPlan = { w1: apData[i][1], w2: apData[i][2], w3: apData[i][3], w4: apData[i][4] };
      }
      if (bNameUpper === "AREAMANAGER") {
        amNote = apData[i][1];
      }
    }
  }

  // 5. Fetch Staff Daily Sales
  const authData = getStaffSheet(ss).getDataRange().getValues();
  let staffRoles = {};
  for(let i=1; i<authData.length; i++) {
    staffRoles[String(authData[i][2]).trim()] = String(authData[i][3]).trim(); 
  }

  const salesData = ss.getSheetByName("DailySales").getDataRange().getValues();
  let staffMap = {};
  let branchStaffList = [];
  let latestDate = new Date(0);
  let dailyHistoryMap = {};
  
  for(let i=1; i<salesData.length; i++) {
    let bNameUpper = String(salesData[i][1]).trim().toUpperCase();
    if(bNameUpper === reqBranchUpper) {
      let sName = String(salesData[i][2]).trim();
      let sNameLower = sName.toLowerCase();
      let sRole = staffRoles[sName] || 'Staff';
      
      // EXCLUDE HQ AND RESIGNED STAFF DYNAMICALLY OR BY NAME
      if (sRole.toLowerCase() === 'hq' || sRole.toLowerCase().includes("resign") || sNameLower.includes("daniela") || sNameLower.includes("janet") || sNameLower.includes("ngu chuin") || sNameLower.includes("public medicare") || sNameLower.includes("meylina") || sNameLower.includes("ting") || sNameLower.includes("kenix")) {
        continue; 
      }

      let rowDate = new Date(salesData[i][0]);
      if(rowDate > latestDate) latestDate = rowDate;

      if (!staffMap[sName]) {
        staffMap[sName] = { name: sName, role: sRole, mtdTs: 0, mtdHb: 0, mtdHm: 0, mtdCust: 0, dailyTs: 0, dailyHb: 0, dailyHm: 0, dailyCust: 0, lastDate: new Date(0) };
        branchStaffList.push({ name: sName, role: sRole });
      }
      
      let ts = parseFloat(salesData[i][3]) || 0;
      let hb = parseFloat(salesData[i][4]) || 0;
      let hm = parseFloat(salesData[i][5]) || 0;
      let cust = parseInt(salesData[i][6]) || 0;

      // Accumulate MTD strictly for the current calendar month in Malaysian Time
      const nowParts = normalizeDateKey(new Date()).split("-");
      const curYear = parseInt(nowParts[0], 10);
      const curMonth = parseInt(nowParts[1], 10);
      const rowParts = (normalizeDateKey(salesData[i][0]) || normalizeDateKey(rowDate)).split("-");
      const rYear = parseInt(rowParts[0], 10);
      const rMonth = parseInt(rowParts[1], 10);

      if (rYear === curYear && rMonth === curMonth) {
        staffMap[sName].mtdTs += ts;
        staffMap[sName].mtdHb += hb;
        staffMap[sName].mtdHm += hm;
        staffMap[sName].mtdCust += cust;
      }

      if(rowDate >= staffMap[sName].lastDate) {
        staffMap[sName].dailyTs = ts; staffMap[sName].dailyHb = hb;
        staffMap[sName].dailyHm = hm; staffMap[sName].dailyCust = cust;
        staffMap[sName].lastDate = rowDate;
      }


      let dateKey = normalizeDateKey(salesData[i][0]) || normalizeDateKey(rowDate);
      if (!dailyHistoryMap[dateKey]) {
        dailyHistoryMap[dateKey] = { date: rowDate, ts: 0, hb: 0, hm: 0, cust: 0, pmgApp: pmgAppsMap[dateKey] || 0, fs002: fs002Map[dateKey] || 0 };
      }
      dailyHistoryMap[dateKey].ts += ts; dailyHistoryMap[dateKey].hb += hb;
      dailyHistoryMap[dateKey].hm += hm; dailyHistoryMap[dateKey].cust += cust;
    }
  }

  // Zero out daily metrics for staff who did not work on the store's latest sales date
  const latestDateKey = normalizeDateKey(latestDate);
  for (let sName in staffMap) {
    let sDateKey = normalizeDateKey(staffMap[sName].lastDate);
    if (sDateKey !== latestDateKey) {
      staffMap[sName].dailyTs = 0;
      staffMap[sName].dailyHb = 0;
      staffMap[sName].dailyHm = 0;
      staffMap[sName].dailyCust = 0;
    }
  }

  let staff = Object.values(staffMap);
  let currentDayOfMonth = latestDate.getDate() || new Date().getDate();

  let history = Object.values(dailyHistoryMap)
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 7).reverse();

  // Dynamic days in current month (28, 29, 30, or 31)
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  if (targets[reqBranchUpper]) {
    let dailyBranchTarget = targets[reqBranchUpper].ts / daysInMonth; 
    let dailyHbTarget = targets[reqBranchUpper].hb / daysInMonth;
    let dailyHmTarget = targets[reqBranchUpper].hm / daysInMonth;
    
    let tsAllocations = calculateDynamicTargets(dailyBranchTarget, branchStaffList);
    let hbAllocations = calculateDynamicTargets(dailyHbTarget, branchStaffList);
    let hmAllocations = calculateDynamicTargets(dailyHmTarget, branchStaffList);

    staff = staff.map(s => {
      let roleKey = s.role.toLowerCase().includes('pharmacist') ? 'Pharmacist' : 
                    s.role.toLowerCase() === 'branch manager' ? 'Branch Manager' : 
                    s.role.toLowerCase() === 'assistant branch manager' ? 'Assistant Branch Manager' : 'Staff';
      
      s.targetTs = tsAllocations[roleKey] || 0; 
      s.targetHb = hbAllocations[roleKey] || 0; 
      s.targetHm = hmAllocations[roleKey] || 0;
      return s;
    });
  }

  // 6. Fetch Pending Approvals for Area Manager
  let pendingUsers = [];
  if (isAreaManager) {
    const staffSheet = getStaffSheet(ss);
    if (staffSheet) {
      const sData = staffSheet.getDataRange().getValues();
      for (let i = 1; i < sData.length; i++) {
        const st = sData[i][7] ? String(sData[i][7]).trim().toLowerCase() : '';
        if (st === 'pending') {
          pendingUsers.push({
            username: sData[i][0],
            name: sData[i][2],
            role: sData[i][3],
            branch: sData[i][4],
            empId: sData[i][5] || '',
            race: sData[i][6] || ''
          });
        }
      }
    }
  }

  const scriptKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY") || "";

  return { 
    targets: targets, summary: summary, staff: staff, history: history,
    actionPlan: actionPlan, amNote: amNote, branches: originalBranchNames, currentDay: currentDayOfMonth,
    daysInMonth: daysInMonth, pendingUsers: pendingUsers,
    pmgApps: pmgAppsMap,
    fs002Tests: fs002Map,
    geminiKey: scriptKey,
    oneSignalAppId: PropertiesService.getScriptProperties().getProperty("ONESIGNAL_APP_ID") || "",
    dailyBriefing: getDailyBriefing(reqBranchUpper),
    briefingReads: getBriefingReads(reqBranchUpper),
    latestSalesDate: latestDateKey,
    leadersJobscope: getLeadersJobscope(reqBranchUpper),
    sixSPhotos: get6sPhotos(reqBranchUpper),
    staffAlMap: getStaffAlMap(ss, reqBranchUpper, latestDateKey ? latestDateKey.substring(0, 7) : "")
  };
}

// ─── DPOS ACADEMY MODULE BACKEND ─────────────────────────────────────────────
const DPOS_REVIEWER_USERNAMES = ["williamchai", "william"];

function isDposReviewer(username, role) {
  const u = String(username || '').trim().toLowerCase();
  const r = String(role || '').trim().toLowerCase();
  if (DPOS_REVIEWER_USERNAMES.includes(u)) return true;
  if (r.includes('area manager') || r.includes('in-charge') || r.includes('pharmacist') || r.includes('branch manager')) return true;
  return false;
}

function dposGetActiveWeek(username) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const weekSheet = ss.getSheetByName("DPOS_Active_Week");
  if (!weekSheet) {
    return { success: false, message: "DPOS_Active_Week sheet not found" };
  }

  const values = weekSheet.getDataRange().getValues();
  if (values.length <= 1) {
    return { success: false, message: "No active DPOS training row found in DPOS_Active_Week" };
  }

  // Find bottom-most filled row
  let activeRow = null;
  for (let i = values.length - 1; i >= 1; i--) {
    if (values[i][0] && String(values[i][0]).trim()) {
      activeRow = values[i];
      break;
    }
  }

  if (!activeRow) {
    return { success: false, message: "No valid DPOS training week found" };
  }

  const topicTitle = String(activeRow[0]).trim();
  const clinicalSummary = String(activeRow[1] || "");
  const skus = String(activeRow[2] || "");
  const quizJson = String(activeRow[3] || "[]");
  const persona = String(activeRow[4] || "");
  const promo = String(activeRow[5] || "");

  // Find staff info & user's personal score if available
  let myScore = null;
  let userStaffName = "";
  let userRole = "Staff";

  if (username) {
    const staffSheet = getStaffSheet(ss);
    if (staffSheet) {
      const sData = staffSheet.getDataRange().getValues();
      const uLower = String(username).trim().toLowerCase();
      for (let i = 1; i < sData.length; i++) {
        if (String(sData[i][0]).trim().toLowerCase() === uLower) {
          userStaffName = String(sData[i][2]).trim();
          userRole = String(sData[i][3]).trim();
          break;
        }
      }
    }
  }

  // Lookup personal score in DPOS_Weekly_Scores
  const scoreSheet = ss.getSheetByName("DPOS_Weekly_Scores");
  if (scoreSheet && userStaffName) {
    const scoreData = scoreSheet.getDataRange().getValues();
    const uStaffLower = userStaffName.toLowerCase();
    const topicLower = topicTitle.toLowerCase();
    for (let i = 1; i < scoreData.length; i++) {
      const rowStaff = String(scoreData[i][1] || '').trim().toLowerCase();
      const rowTopic = String(scoreData[i][3] || '').trim().toLowerCase();
      if ((rowStaff === uStaffLower || uStaffLower.includes(rowStaff) || rowStaff.includes(uStaffLower)) && rowTopic === topicLower) {
        const rawQ = scoreData[i][4];
        const rawRp = scoreData[i][5];
        const normQ = (rawQ !== "" && rawQ !== null && rawQ !== undefined && !isNaN(Number(rawQ))) ? Number(rawQ) : null;
        const normRp = (rawRp !== "" && rawRp !== null && rawRp !== undefined && !isNaN(Number(rawRp))) ? Number(rawRp) : null;
        const computedStatus = (normQ !== null && normRp !== null)
          ? 'Completed'
          : ((normQ !== null || normRp !== null) ? 'In Progress' : 'Not Started');
        myScore = {
          timestamp: scoreData[i][0],
          staffName: scoreData[i][1],
          role: scoreData[i][2],
          topicTitle: scoreData[i][3],
          quizScore: normQ,
          rolePlayScore: normRp,
          quizCompleted: normQ !== null,
          rolePlayCompleted: normRp !== null,
          languageUsed: scoreData[i][6],
          speakingConfidenceRating: scoreData[i][7],
          status: computedStatus,
          transcript: String(scoreData[i][9] || ''),
          coachingTip: String(scoreData[i][10] || ''),
          breakdown: String(scoreData[i][11] || '')
        };
        break;
      }
    }
  }

  const canReview = isDposReviewer(username, userRole);
  const geminiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY") || "";

  return {
    success: true,
    week: {
      topic: topicTitle,
      summaryMd: clinicalSummary,
      skus: skus,
      quizJson: quizJson,
      persona: persona,
      promo: promo
    },
    mine: myScore,
    canReview: canReview,
    geminiKey: geminiKey
  };
}

function dposSaveScore(req) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    return { success: false, message: "Could not obtain lock to save score. Please try again." };
  }

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let scoreSheet = ss.getSheetByName("DPOS_Weekly_Scores");
    if (!scoreSheet) {
      scoreSheet = ss.insertSheet("DPOS_Weekly_Scores");
      scoreSheet.appendRow(["Timestamp", "Staff_Name", "Role", "Topic_Title", "Quiz_Score", "RolePlay_Score", "Language_Used", "Speaking_Confidence_Rating", "Status", "Transcript", "Coaching_Tip", "Breakdown_Json"]);
    } else if (scoreSheet.getLastColumn() < 12) {
      scoreSheet.getRange(1, 1, 1, 12).setValues([["Timestamp", "Staff_Name", "Role", "Topic_Title", "Quiz_Score", "RolePlay_Score", "Language_Used", "Speaking_Confidence_Rating", "Status", "Transcript", "Coaching_Tip", "Breakdown_Json"]]);
    }

    const username = String(req.username || '').trim();
    let staffName = String(req.staffName || '').trim();
    let role = String(req.role || 'Staff').trim();

    // Verify staff name from master sheet
    if (username) {
      const staffSheet = getStaffSheet(ss);
      if (staffSheet) {
        const sData = staffSheet.getDataRange().getValues();
        const uLower = username.toLowerCase();
        for (let i = 1; i < sData.length; i++) {
          if (String(sData[i][0]).trim().toLowerCase() === uLower) {
            staffName = String(sData[i][2]).trim();
            role = String(sData[i][3]).trim();
            break;
          }
        }
      }
    }

    if (!staffName) {
      staffName = username || "Teammate";
    }

    const topicTitle = String(req.topicTitle || 'DPOS Training').trim();
    const quizScore = (req.quizScore !== undefined && req.quizScore !== null && req.quizScore !== "" && !isNaN(Number(req.quizScore))) ? Number(req.quizScore) : null;
    const rolePlayScore = (req.rolePlayScore !== undefined && req.rolePlayScore !== null && req.rolePlayScore !== "" && !isNaN(Number(req.rolePlayScore))) ? Number(req.rolePlayScore) : null;
    const languageUsed = String(req.languageUsed || '').trim();
    const confidenceRating = String(req.speakingConfidenceRating || '').trim();
    
    const tz = ss.getSpreadsheetTimeZone() || "Asia/Kuala_Lumpur";
    const timestampStr = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss");

    const scoreData = scoreSheet.getDataRange().getValues();
    let foundRowIndex = -1;
    const staffLower = staffName.toLowerCase();
    const topicLower = topicTitle.toLowerCase();

    for (let i = 1; i < scoreData.length; i++) {
      const rowStaff = String(scoreData[i][1] || '').trim().toLowerCase();
      const rowTopic = String(scoreData[i][3] || '').trim().toLowerCase();
      if ((rowStaff === staffLower || staffLower.includes(rowStaff) || rowStaff.includes(staffLower)) && rowTopic === topicLower) {
        foundRowIndex = i + 1; // 1-indexed for Sheet API
        break;
      }
    }

    let existingQuiz = null;
    let existingRolePlay = null;
    let existingLang = "";
    let existingConf = "";
    let existingTranscript = "";
    let existingCoaching = "";
    let existingBreakdown = "";

    if (foundRowIndex > 0) {
      const currentRow = scoreData[foundRowIndex - 1];
      existingQuiz = (currentRow[4] !== "" && currentRow[4] !== null && !isNaN(Number(currentRow[4]))) ? Number(currentRow[4]) : null;
      existingRolePlay = (currentRow[5] !== "" && currentRow[5] !== null && !isNaN(Number(currentRow[5]))) ? Number(currentRow[5]) : null;
      existingLang = String(currentRow[6] || "");
      existingConf = String(currentRow[7] || "");
      existingTranscript = String(currentRow[9] || "");
      existingCoaching = String(currentRow[10] || "");
      existingBreakdown = String(currentRow[11] || "");
    }

    const finalQuiz = (quizScore !== null) ? quizScore : existingQuiz;
    const finalRolePlay = (rolePlayScore !== null) ? rolePlayScore : existingRolePlay;
    const finalLang = languageUsed || existingLang;
    const finalConf = confidenceRating || existingConf;
    const isCompleted = (finalQuiz !== null && finalRolePlay !== null);
    const finalStatus = isCompleted ? "Completed" : "In Progress";
    const finalTranscript = req.transcript || existingTranscript || "";
    const finalCoaching = req.coachingTip || existingCoaching || "";
    const finalBreakdown = req.breakdown || existingBreakdown || "";

    const rowValues = [
      timestampStr,
      staffName,
      role,
      topicTitle,
      finalQuiz !== null ? finalQuiz : "",
      finalRolePlay !== null ? finalRolePlay : "",
      finalLang,
      finalConf,
      finalStatus,
      finalTranscript,
      finalCoaching,
      finalBreakdown
    ];

    if (foundRowIndex > 0) {
      scoreSheet.getRange(foundRowIndex, 1, 1, 12).setValues([rowValues]);
    } else {
      scoreSheet.appendRow(rowValues);
    }

    return {
      success: true,
      saved: {
        timestamp: timestampStr,
        staffName: staffName,
        role: role,
        topicTitle: topicTitle,
        quizScore: finalQuiz,
        rolePlayScore: finalRolePlay,
        quizCompleted: finalQuiz !== null,
        rolePlayCompleted: finalRolePlay !== null,
        languageUsed: finalLang,
        speakingConfidenceRating: finalConf,
        status: finalStatus,
        breakdown: finalBreakdown
      }
    };
  } catch (err) {
    return { success: false, message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function dposGetReview(req) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const username = String(req.username || '').trim();
  const role = String(req.role || '').trim();

  if (!isDposReviewer(username, role)) {
    return { success: false, message: "Unauthorized. Review dashboard is reserved for Pharmacist / Management." };
  }

  // 1. Discover scheduled topics from DPOS_Active_Week
  const weekSheet = ss.getSheetByName("DPOS_Active_Week");
  let activeTopic = "Week 1: Joint Health & Osteoarthritis Care";
  const scheduledTopics = [];
  if (weekSheet) {
    const wVals = weekSheet.getDataRange().getValues();
    for (let i = 1; i < wVals.length; i++) {
      if (wVals[i][0] && String(wVals[i][0]).trim()) {
        const t = String(wVals[i][0]).trim();
        scheduledTopics.push(t);
        activeTopic = t; // bottom-most is current active
      }
    }
  }

  // 2. Discover historical topics & submission counts from DPOS_Weekly_Scores
  const scoreSheet = ss.getSheetByName("DPOS_Weekly_Scores");
  const topicCounts = {};
  const topicLatestDates = {};
  const sData = scoreSheet ? scoreSheet.getDataRange().getValues() : [];
  for (let i = 1; i < sData.length; i++) {
    const rowTopic = String(sData[i][3] || '').trim();
    if (rowTopic) {
      topicCounts[rowTopic] = (topicCounts[rowTopic] || 0) + 1;
      const ts = sData[i][0];
      if (ts && (!topicLatestDates[rowTopic] || String(ts) > String(topicLatestDates[rowTopic]))) {
        topicLatestDates[rowTopic] = ts;
      }
    }
  }

  // Ensure scheduled topics from DPOS_Active_Week are represented
  scheduledTopics.forEach(function(t) {
    if (!(t in topicCounts)) {
      topicCounts[t] = 0;
    }
  });

  // Build sorted list of available topics for review
  const availableTopics = Object.keys(topicCounts).map(function(t) {
    return {
      title: t,
      submissionsCount: topicCounts[t] || 0,
      isActive: (t.toLowerCase() === activeTopic.toLowerCase()),
      latestDate: topicLatestDates[t] ? String(topicLatestDates[t]) : ''
    };
  });

  availableTopics.sort(function(a, b) {
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    const matchA = a.title.match(/Week\s*(\d+)/i);
    const matchB = b.title.match(/Week\s*(\d+)/i);
    if (matchA && matchB) {
      return parseInt(matchB[1], 10) - parseInt(matchA[1], 10);
    }
    if (matchA) return -1;
    if (matchB) return 1;
    return (b.submissionsCount || 0) - (a.submissionsCount || 0);
  });

  // Determine target topic to review (requested or default to activeTopic)
  const requestedTopic = String(req.topicTitle || req.topic || '').trim();
  let targetTopic = activeTopic;
  if (requestedTopic) {
    const matched = availableTopics.find(function(t) {
      return t.title.toLowerCase() === requestedTopic.toLowerCase();
    });
    targetTopic = matched ? matched.title : requestedTopic;
  }

  // Filter scores for targetTopic
  const scoreMap = {};
  let topicDate = null;
  const targetTopicLower = targetTopic.toLowerCase();
  for (let i = 1; i < sData.length; i++) {
    const rowTopic = String(sData[i][3] || '').trim().toLowerCase();
    if (rowTopic === targetTopicLower) {
      const sName = String(sData[i][1] || '').trim();
      const ts = sData[i][0];
      if (ts) {
        const d = new Date(ts);
        if (!isNaN(d.getTime())) topicDate = d;
      }
      scoreMap[sName.toLowerCase()] = {
        timestamp: sData[i][0],
        staffName: sName,
        role: sData[i][2],
        quizScore: sData[i][4] !== "" ? Number(sData[i][4]) : null,
        rolePlayScore: sData[i][5] !== "" ? Number(sData[i][5]) : null,
        languageUsed: sData[i][6] || '-',
        confidence: sData[i][7] || '-',
        status: sData[i][8] || 'In Progress',
        transcript: sData[i][9] || '',
        coachingTip: sData[i][10] || '',
        breakdown: sData[i][11] || ''
      };
    }
  }

  // 3. Read Active Kota Sentosa Roster
  const staffSheet = getStaffSheet(ss);
  const masterRoster = [];
  if (staffSheet) {
    const mData = staffSheet.getDataRange().getValues();
    for (let i = 1; i < mData.length; i++) {
      const b = String(mData[i][4] || '').trim().toUpperCase();
      const st = String(mData[i][7] || '').trim().toLowerCase();
      const sName = String(mData[i][2] || '').trim();
      const sNameLower = sName.toLowerCase();
      const sRole = String(mData[i][3] || '').trim();

      if (st === 'inactive' || sNameLower.includes("daniela") || sNameLower.includes("janet") || sNameLower.includes("ngu chuin") || sNameLower.includes("public medicare") || sNameLower.includes("meylina") || sNameLower.includes("ting") || sNameLower.includes("kenix") || sRole.toLowerCase() === 'hq') {
        continue;
      }
      if (b === "KOTA SENTOSA" || b === "ALL") {
        masterRoster.push({
          username: mData[i][0],
          name: sName,
          role: sRole
        });
      }
    }
  }

  // 4. Compute Weekly Sales for Kota Sentosa (Mon-Sun around topicDate or latest date)
  const salesSheet = ss.getSheetByName("DailySales");
  const weeklySalesMap = {};
  let weekLabel = "Weekly Sales";

  if (salesSheet) {
    const dailyData = salesSheet.getDataRange().getValues();
    let refDate = topicDate;
    if (!refDate) {
      let maxDate = new Date(0);
      for (let i = 1; i < dailyData.length; i++) {
        if (String(dailyData[i][1] || '').trim().toUpperCase() === "KOTA SENTOSA") {
          const d = new Date(dailyData[i][0]);
          if (d > maxDate) maxDate = d;
        }
      }
      if (maxDate.getTime() > 0) refDate = maxDate;
    }

    if (refDate && refDate.getTime() > 0) {
      const dayOfWeek = refDate.getDay(); // 0 is Sun, 1 is Mon
      const diffToMon = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
      const monday = new Date(refDate);
      monday.setDate(refDate.getDate() + diffToMon);
      monday.setHours(0,0,0,0);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      sunday.setHours(23,59,59,999);

      const tz = ss.getSpreadsheetTimeZone() || "Asia/Kuala_Lumpur";
      weekLabel = `${Utilities.formatDate(monday, tz, "dd MMM")} – ${Utilities.formatDate(sunday, tz, "dd MMM yyyy")}`;

      for (let i = 1; i < dailyData.length; i++) {
        if (String(dailyData[i][1] || '').trim().toUpperCase() === "KOTA SENTOSA") {
          const d = new Date(dailyData[i][0]);
          if (d >= monday && d <= sunday) {
            const sName = String(dailyData[i][2] || '').trim().toLowerCase();
            if (!weeklySalesMap[sName]) weeklySalesMap[sName] = { ts: 0, hb: 0 };
            weeklySalesMap[sName].ts += parseFloat(dailyData[i][3]) || 0;
            weeklySalesMap[sName].hb += parseFloat(dailyData[i][4]) || 0;
          }
        }
      }
    }
  }

  // Combine Roster with Scores & Sales
  const results = masterRoster.map(function(m) {
    const mLower = m.name.toLowerCase();
    // match score
    let score = scoreMap[mLower];
    if (!score) {
      const matchKey = Object.keys(scoreMap).find(function(k) { return k.includes(mLower) || mLower.includes(k); });
      if (matchKey) score = scoreMap[matchKey];
    }

    // match sales
    let sales = weeklySalesMap[mLower];
    if (!sales) {
      const matchKey = Object.keys(weeklySalesMap).find(function(k) { return k.includes(mLower) || mLower.includes(k); });
      if (matchKey) sales = weeklySalesMap[matchKey];
    }

    const ts = sales ? sales.ts : 0;
    const hb = sales ? sales.hb : 0;
    const hbPct = ts > 0 ? ((hb / ts) * 100).toFixed(1) : "0.0";

    const qScore = score ? score.quizScore : null;
    const rpScore = score ? score.rolePlayScore : null;
    const isCompleted = qScore !== null && rpScore !== null;
    const needsCoaching = !isCompleted || (qScore !== null && qScore < 7) || (rpScore !== null && rpScore < 70);

    return {
      name: m.name,
      role: m.role,
      username: m.username,
      quizScore: qScore,
      rolePlayScore: rpScore,
      language: score ? score.languageUsed : '-',
      confidence: score ? score.confidence : '-',
      status: isCompleted ? 'Completed' : (qScore !== null || rpScore !== null ? 'In Progress' : 'Not Started'),
      weeklyTs: ts,
      weeklyHb: hb,
      weeklyHbPct: hbPct,
      needsCoaching: needsCoaching,
      transcript: score ? (score.transcript || '') : '',
      coachingTip: score ? (score.coachingTip || '') : '',
      breakdown: score ? (score.breakdown || '') : ''
    };
  });

  // Safety guard: ensure any staff who submitted a score for this topic is included even if inactive/missing from masterRoster
  const rosterNameSet = new Set(results.map(function(r) { return r.name.toLowerCase(); }));
  Object.keys(scoreMap).forEach(function(sKey) {
    const s = scoreMap[sKey];
    if (!rosterNameSet.has(sKey) && !results.some(function(r) { return r.name.toLowerCase().indexOf(sKey) !== -1 || sKey.indexOf(r.name.toLowerCase()) !== -1; })) {
      const qScore = s.quizScore !== null ? s.quizScore : null;
      const rpScore = s.rolePlayScore !== null ? s.rolePlayScore : null;
      const isCompleted = qScore !== null && rpScore !== null;
      const needsCoaching = !isCompleted || (qScore !== null && qScore < 7) || (rpScore !== null && rpScore < 70);
      results.push({
        name: s.staffName,
        role: s.role || 'Staff',
        username: s.staffName,
        quizScore: qScore,
        rolePlayScore: rpScore,
        language: s.languageUsed || '-',
        confidence: s.confidence || '-',
        status: isCompleted ? 'Completed' : (qScore !== null || rpScore !== null ? 'In Progress' : 'Not Started'),
        weeklyTs: 0,
        weeklyHb: 0,
        weeklyHbPct: "0.0",
        needsCoaching: needsCoaching,
        transcript: s.transcript || '',
        coachingTip: s.coachingTip || '',
        breakdown: s.breakdown || ''
      });
      rosterNameSet.add(sKey);
    }
  });

  return {
    success: true,
    topicTitle: targetTopic,
    activeTopic: activeTopic,
    availableTopics: availableTopics,
    weekRange: weekLabel,
    roster: results
  };
}

function geminiProxy(req) {
  try {
    const rawKeys = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY") || "";
    const keyList = rawKeys.split(/[\s,;]+/).map(function(k) { return k.replace(/['"]/g, '').trim(); }).filter(function(k) { return k.length >= 10; });
    if (keyList.length === 0) {
      return { success: false, code: "NO_KEY", message: "Script Property GEMINI_API_KEY is not set in Apps Script." };
    }

    const requestedModel = String(req.model || 'gemini-3.5-flash-lite').trim();
    var candidateModels = [
      requestedModel || 'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.8-flash'
    ].filter(function(m, idx, arr) { return m && arr.indexOf(m) === idx; });

    function buildPayload(includeThinking) {
      var p = { contents: req.contents };
      if (req.systemInstruction) {
        p.systemInstruction = req.systemInstruction;
      }
      if (req.generationConfig) {
        var gc = {};
        for (var prop in req.generationConfig) {
          if (Object.prototype.hasOwnProperty.call(req.generationConfig, prop)) {
            if (!includeThinking && prop === 'thinkingConfig') continue;
            gc[prop] = req.generationConfig[prop];
          }
        }
        p.generationConfig = gc;
      }
      return p;
    }

    var lastError = "";
    for (var k = 0; k < keyList.length; k++) {
      var curKey = keyList[k];
      for (var m = 0; m < candidateModels.length; m++) {
        var chosenModel = candidateModels[m];
        var url = "https://generativelanguage.googleapis.com/v1beta/models/" + chosenModel + ":generateContent?key=" + curKey;
        var payloadObj = buildPayload(true);
        var options = {
          method: "post",
          contentType: "application/json",
          headers: {
            "x-goog-api-key": curKey
          },
          payload: JSON.stringify(payloadObj),
          muteHttpExceptions: true
        };

        try {
          var resp = UrlFetchApp.fetch(url, options);
          var code = resp.getResponseCode();
          var text = resp.getContentText();

          // Safe retry without thinkingConfig if endpoint rejects thinkingConfig with HTTP 400
          if (code === 400 && payloadObj.generationConfig && payloadObj.generationConfig.thinkingConfig && text.toLowerCase().indexOf('thinking') !== -1) {
            options.payload = JSON.stringify(buildPayload(false));
            resp = UrlFetchApp.fetch(url, options);
            code = resp.getResponseCode();
            text = resp.getContentText();
          }

          if (code >= 200 && code < 300) {
            return { success: true, data: JSON.parse(text) };
          } else {
            var errJson = null;
            try { errJson = JSON.parse(text); } catch (e) {}
            var errMsg = (errJson && errJson.error && errJson.error.message) ? errJson.error.message : text;
            lastError = "Key #" + (k + 1) + " (" + chosenModel + ") HTTP " + code + ": " + errMsg;
            if (code === 429 || errMsg.toLowerCase().indexOf('quota') !== -1 || errMsg.toLowerCase().indexOf('resource_exhausted') !== -1) {
              break; // Skip to next key if quota exceeded
            }
          }
        } catch (e) {
          lastError = "Key #" + (k + 1) + " (" + chosenModel + ") fetch error: " + e.toString();
        }
      }
    }

    return { success: false, message: lastError || "All backend Gemini API keys failed." };
  } catch (err) {
    return { success: false, message: err.toString() };
  }
}

function saveBackendGeminiApiKey(req) {
  const username = String(req.adminUsername || req.username || '').trim().toLowerCase().replace(/\s+/g, '');
  const role = String(req.role || 'Pharmacist').trim();
  if (isDposReviewer(username, role) || username === 'williamchai' || username === 'william') {
    const rawKey = String(req.apiKey || '').trim();
    const cleanKeys = rawKey.split(/[\s,;]+/).map(function(k) { return k.replace(/['"]/g, '').trim(); }).filter(function(k) { return k.length >= 10; });
    if (cleanKeys.length > 0) {
      PropertiesService.getScriptProperties().setProperty("GEMINI_API_KEY", cleanKeys.join(", "));
      return { success: true, count: cleanKeys.length, message: "Gemini API keys (" + cleanKeys.length + ") saved to server script properties." };
    }
  }
  return { success: false, message: "Unauthorized or invalid key length." };
}

// ─── DAILY SALES CSV UPLOAD HANDLER ──────────────────────────────────────────
function uploadDailySales(req) {
  try {
    if (req.automated === true) {
      const expectedToken = PropertiesService.getScriptProperties().getProperty("PMG_SYNC_TOKEN") || "";
      if (expectedToken && String(req.syncToken || "") !== expectedToken) {
        return { success: false, message: "Unauthorized automated sync token." };
      }
    }
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const branch = String(req.branch || 'Kota Sentosa').trim();
    const branchUpper = branch.toUpperCase();
    const rawDate = req.date || Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "dd-MMM-yyyy");
    const targetDateKey = normalizeDateKey(rawDate);
    const displayDate = String(rawDate).trim(); // e.g. "12-Oct-2026"
    const staffSales = req.staffSales || [];
    const storeTotals = req.storeTotals || {};
    const lastYear = req.lastYear || {};
    const pmgCount = req.pmgCount;
    const fs002Qty = req.fs002Qty;
    const aiRecommendation = req.aiRecommendation || "";

    // 1. UPDATE DailySales IDEMPOTENTLY
    let salesSheet = ss.getSheetByName("DailySales");
    if (!salesSheet) {
      salesSheet = ss.insertSheet("DailySales");
      salesSheet.appendRow(["Date", "Branch", "StaffName", "Daily_TS", "Daily_HB", "Daily_HM", "Daily_Cust"]);
    }

    const salesData = salesSheet.getDataRange().getValues();
    const rowsToKeep = [];
    if (salesData.length > 0) {
      rowsToKeep.push(salesData[0]);
    } else {
      rowsToKeep.push(["Date", "Branch", "StaffName", "Daily_TS", "Daily_HB", "Daily_HM", "Daily_Cust"]);
    }

    // Filter out existing rows for this date and branch to prevent duplicate entries upon re-upload
    for (let i = 1; i < salesData.length; i++) {
      const rowDateKey = normalizeDateKey(salesData[i][0]);
      const rowBranchUpper = String(salesData[i][1]).trim().toUpperCase();
      if (rowDateKey === targetDateKey && rowBranchUpper === branchUpper) {
        continue;
      }
      rowsToKeep.push(salesData[i]);
    }

    // Append new staff rows
    for (let j = 0; j < staffSales.length; j++) {
      const s = staffSales[j];
      rowsToKeep.push([
        displayDate,
        branch,
        s.name,
        parseFloat(s.ts) || 0,
        parseFloat(s.hb) || 0,
        parseFloat(s.hm) || 0,
        parseInt(s.cust, 10) || 0
      ]);
    }

    // Write back cleaned and updated DailySales
    salesSheet.clearContents();
    salesSheet.getRange(1, 1, rowsToKeep.length, 7).setValues(rowsToKeep);

    // 2. COMPUTE CURRENT MTD FROM ALL CURRENT-MONTH ROWS IN DailySales
    const targetParts = targetDateKey.split("-");
    const tYear = parseInt(targetParts[0], 10);
    const tMonth = parseInt(targetParts[1], 10);

    let mtdTs = 0;
    let mtdHb = 0;
    let mtdHm = 0;
    let mtdCust = 0;

    for (let k = 1; k < rowsToKeep.length; k++) {
      const rDateKey = normalizeDateKey(rowsToKeep[k][0]);
      const rBranchUpper = String(rowsToKeep[k][1]).trim().toUpperCase();
      if (rBranchUpper === branchUpper) {
        const rParts = rDateKey.split("-");
        const rowY = parseInt(rParts[0], 10);
        const rowM = parseInt(rParts[1], 10);
        if (rowY === tYear && rowM === tMonth) {
          mtdTs += (parseFloat(rowsToKeep[k][3]) || 0);
          mtdHb += (parseFloat(rowsToKeep[k][4]) || 0);
          mtdHm += (parseFloat(rowsToKeep[k][5]) || 0);
          mtdCust += (parseInt(rowsToKeep[k][6], 10) || 0);
        }
      }
    }

    mtdTs = Math.round(mtdTs * 100) / 100;
    mtdHb = Math.round(mtdHb * 100) / 100;
    mtdHm = Math.round(mtdHm * 100) / 100;

    // 3. UPDATE BranchSummary IDEMPOTENTLY
    let summarySheet = ss.getSheetByName("BranchSummary");
    if (!summarySheet) {
      summarySheet = ss.insertSheet("BranchSummary");
      summarySheet.appendRow(["Date", "Branch", "MTD_TS", "MTD_HB", "MTD_HM", "MTD_Cust", "LastYear_MTD_TS", "LastYear_MTD_HB", "LastYear_MTD_HM", "AI_Recommendation"]);
    }

    const summaryData = summarySheet.getDataRange().getValues();
    let sumFoundIndex = -1;

    for (let m = 1; m < summaryData.length; m++) {
      const sDateKey = normalizeDateKey(summaryData[m][0]);
      const sBranchUpper = String(summaryData[m][1]).trim().toUpperCase();
      if (sDateKey === targetDateKey && sBranchUpper === branchUpper) {
        sumFoundIndex = m + 1; // 1-indexed row in sheet
        break;
      }
    }

    const lyTs = parseFloat(lastYear.mtdTs) || (sumFoundIndex > 0 ? (summaryData[sumFoundIndex - 1][6] || 0) : 0);
    const lyHb = parseFloat(lastYear.mtdHb) || (sumFoundIndex > 0 ? (summaryData[sumFoundIndex - 1][7] || 0) : 0);
    const lyHm = parseFloat(lastYear.mtdHm) || (sumFoundIndex > 0 ? (summaryData[sumFoundIndex - 1][8] || 0) : 0);
    const recText = aiRecommendation || (sumFoundIndex > 0 ? (summaryData[sumFoundIndex - 1][9] || "") : "");

    const newSummaryRow = [
      displayDate,
      branch,
      mtdTs,
      mtdHb,
      mtdHm,
      mtdCust,
      lyTs,
      lyHb,
      lyHm,
      recText
    ];

    if (sumFoundIndex > 0) {
      summarySheet.getRange(sumFoundIndex, 1, 1, 10).setValues([newSummaryRow]);
    } else {
      summarySheet.appendRow(newSummaryRow);
    }

    // 4. UPDATE PMG_Apps IF PROVIDED (Non-destructive when pmgCountIfMissing === true)
    let effectivePmgCount = null;
    if (pmgCount !== undefined && pmgCount !== null && pmgCount !== "") {
      const pmgCountIfMissing = req.pmgCountIfMissing === true;
      let pmgSheet = ss.getSheetByName("PMG_Apps");
      if (!pmgSheet) {
        pmgSheet = ss.insertSheet("PMG_Apps");
        pmgSheet.appendRow(["Date", "Branch", "AppCount"]);
      }
      const pmgData = pmgSheet.getDataRange().getValues();
      let pmgFound = false;
      const countVal = parseInt(pmgCount, 10) || 0;
      for (let p = 1; p < pmgData.length; p++) {
        const pDateKey = normalizeDateKey(pmgData[p][0]);
        const pBranchUpper = String(pmgData[p][1]).trim().toUpperCase();
        if (pDateKey === targetDateKey && pBranchUpper === branchUpper) {
          if (pmgCountIfMissing) {
            effectivePmgCount = parseInt(pmgData[p][2], 10) || 0;
          } else {
            pmgSheet.getRange(p + 1, 1).setValue(targetDateKey);
            pmgSheet.getRange(p + 1, 3).setValue(countVal);
            effectivePmgCount = countVal;
          }
          pmgFound = true;
          break;
        }
      }
      if (!pmgFound) {
        pmgSheet.appendRow([targetDateKey, branch, countVal]);
        effectivePmgCount = countVal;
      }
    }

    // 5. UPDATE FS002_Tests IF PROVIDED & COMPUTE MTD
    let effectiveFs002Qty = null;
    let mtdFs002 = 0;
    let fs002Sheet = ss.getSheetByName("FS002_Tests");
    if (fs002Qty !== undefined && fs002Qty !== null && fs002Qty !== "") {
      if (!fs002Sheet) {
        fs002Sheet = ss.insertSheet("FS002_Tests");
        fs002Sheet.appendRow(["Date", "Branch", "Qty"]);
      }
      const fsData = fs002Sheet.getDataRange().getValues();
      let fsFound = false;
      const qtyVal = Math.max(0, Math.round(parseFloat(fs002Qty) || 0));
      for (let f = 1; f < fsData.length; f++) {
        const fDateKey = normalizeDateKey(fsData[f][0]);
        const fBranchUpper = String(fsData[f][1]).trim().toUpperCase();
        if (fDateKey === targetDateKey && fBranchUpper === branchUpper) {
          fs002Sheet.getRange(f + 1, 1).setValue(targetDateKey);
          fs002Sheet.getRange(f + 1, 3).setValue(qtyVal);
          fsFound = true;
          break;
        }
      }
      if (!fsFound) {
        fs002Sheet.appendRow([targetDateKey, branch, qtyVal]);
      }
      effectiveFs002Qty = qtyVal;
    }

    if (fs002Sheet) {
      const fsAll = fs002Sheet.getDataRange().getValues();
      for (let f = 1; f < fsAll.length; f++) {
        const fDateKey = normalizeDateKey(fsAll[f][0]);
        const fBranchUpper = String(fsAll[f][1]).trim().toUpperCase();
        if (fBranchUpper === branchUpper && fDateKey) {
          const fParts = fDateKey.split("-");
          const rowY = parseInt(fParts[0], 10);
          const rowM = parseInt(fParts[1], 10);
          const rowQty = parseInt(fsAll[f][2], 10) || 0;
          if (rowY === tYear && rowM === tMonth) {
            mtdFs002 += rowQty;
          }
          if (effectiveFs002Qty === null && fDateKey === targetDateKey) {
            effectiveFs002Qty = rowQty;
          }
        }
      }
    }

    return {
      success: true,
      message: "Successfully synchronized sales for " + displayDate + " (" + branch + ")!",
      date: displayDate,
      branch: branch,
      staffCount: staffSales.length,
      pmgCount: effectivePmgCount,
      fs002Qty: effectiveFs002Qty,
      mtd: {
        ts: mtdTs,
        hb: mtdHb,
        hm: mtdHm,
        cust: mtdCust,
        fs002: mtdFs002
      }
    };
  } catch (err) {
    return { success: false, message: "Upload failed: " + err.toString() };
  }
}



// ─── DAILY BRIEFING STORAGE & SYNC ──────────────────────────────────────────
function saveDailyBriefing(req) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName("PMG_Daily_Briefing");
    if (!sheet) {
      sheet = ss.insertSheet("PMG_Daily_Briefing");
      sheet.appendRow(["DateKey", "Branch", "BriefingJSON", "UpdatedBy", "UpdatedAt"]);
    }

    const branch = String(req.branch || "Kota Sentosa").trim();
    const branchUpper = branch.toUpperCase();
    const dateKey = normalizeDateKey(req.date || new Date());
    const briefingData = req.briefing || {};
    const updatedBy = String(req.username || req.author || "PIC").trim();
    const nowIso = new Date().toISOString();
    const briefingJson = JSON.stringify(briefingData);

    const values = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < values.length; i++) {
      const rDateKey = normalizeDateKey(values[i][0]);
      const rBranchUpper = String(values[i][1]).trim().toUpperCase();
      if (rDateKey === dateKey && (rBranchUpper === branchUpper || branchUpper === "ALL")) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      // Preserve any existing readReceipts on the same briefing date when PIC edits text
      try {
        const existingJson = values[foundRow - 1][2];
        const existingObj = existingJson ? JSON.parse(existingJson) : null;
        if (existingObj && Array.isArray(existingObj.readReceipts) && existingObj.readReceipts.length > 0) {
          briefingData.readReceipts = mergeBriefingReadReceiptsBackend(existingObj.readReceipts, briefingData.readReceipts || []);
        }
      } catch (e) {}
      const mergedBriefingJson = JSON.stringify(briefingData);
      sheet.getRange(foundRow, 1, 1, 5).setValues([[dateKey, branch, mergedBriefingJson, updatedBy, nowIso]]);
      try {
        PropertiesService.getScriptProperties().setProperty("BRIEFING_" + branchUpper, mergedBriefingJson);
      } catch (e) {}
    } else {
      sheet.appendRow([dateKey, branch, briefingJson, updatedBy, nowIso]);
      try {
        PropertiesService.getScriptProperties().setProperty("BRIEFING_" + branchUpper, briefingJson);
      } catch (e) {}
    }

    if (req.sendPush) {
      const pushTitle = "📊 PMG " + branch + " Daily Briefing Ready!";
      const pushMsg = "Today's priorities and targets are published. Tap to view & align!";
      const pushUrl = "https://williamchai1.github.io/pmgareasales/";
      sendBackendNativePush({
        title: pushTitle,
        message: pushMsg,
        url: pushUrl,
        branch: branch
      });
    }

    return { success: true, message: "Daily briefing saved & broadcasted successfully!", date: dateKey, branch: branch };
  } catch (err) {
    return { success: false, message: "Save briefing error: " + err.toString() };
  }
}

function sendDailyBriefingPushCron(reqOrBranch) {
  try {
    const branch = (typeof reqOrBranch === 'object' && reqOrBranch && reqOrBranch.branch) ? reqOrBranch.branch : (typeof reqOrBranch === 'string' && reqOrBranch ? reqOrBranch : 'Kota Sentosa');
    const briefing = getDailyBriefing(branch);
    
    let pushTitle = "PMG " + branch + ": Daily Briefing Ready!";
    let pushMsg = "Read daily sales report. Complete DPOS ASAP.";
    
    const pushUrl = "https://williamchai1.github.io/pmgareasales/?tab=briefing";
    const pushRes = sendBackendNativePush({
      title: "📢 " + pushTitle,
      message: pushMsg,
      url: pushUrl,
      branch: branch
    });
    
    return {
      success: true,
      timestamp: Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss"),
      branch: branch,
      title: pushTitle,
      message: pushMsg,
      pushResult: pushRes
    };
  } catch (err) {
    return { success: false, message: "11PM Cron Push failed: " + err.toString() };
  }
}

function getDailyBriefing(branch) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("PMG_Daily_Briefing");
    const branchUpper = String(branch || "").trim().toUpperCase();

    let parsed = null;
    if (!sheet) {
      const cached = PropertiesService.getScriptProperties().getProperty("BRIEFING_" + branchUpper);
      parsed = cached ? JSON.parse(cached) : null;
    } else {
      const values = sheet.getDataRange().getValues();
      if (values.length <= 1) {
        const cached = PropertiesService.getScriptProperties().getProperty("BRIEFING_" + branchUpper);
        parsed = cached ? JSON.parse(cached) : null;
      } else {
        for (let i = values.length - 1; i >= 1; i--) {
          const rBranchUpper = String(values[i][1]).trim().toUpperCase();
          if (rBranchUpper === branchUpper || branchUpper === "ALL" || !branchUpper) {
            try {
              parsed = JSON.parse(values[i][2]);
              parsed.updatedBy = values[i][3];
              parsed.updatedAt = values[i][4];
              break;
            } catch (e) {}
          }
        }
        if (!parsed && values.length > 1) {
          try {
            const lastRow = values[values.length - 1];
            parsed = JSON.parse(lastRow[2]);
            parsed.updatedBy = lastRow[3];
            parsed.updatedAt = lastRow[4];
          } catch (e) {}
        }
      }
    }

    if (parsed) {
      try {
        const dateKey = normalizeDateKey(parsed.dateIsoKey || new Date());
        const readsData = getBriefingReads(parsed.branch || branch, dateKey);
        if (readsData && Array.isArray(readsData.receipts) && readsData.receipts.length > 0) {
          parsed.readReceipts = mergeBriefingReadReceiptsBackend(parsed.readReceipts || [], readsData.receipts);
        }
      } catch (e) {}
    }

    return parsed;
  } catch (err) {
    return null;
  }
}

// ─── DAILY BRIEFING READ ACKNOWLEDGEMENT & AUDIT SHEET (v80.9) ───────────────
function mergeBriefingReadReceiptsBackend(listA, listB) {
  const byKey = {};
  const addItem = function(item) {
    if (!item || typeof item !== "object") return;
    const uKey = String(item.username || "").trim().toLowerCase().replace(/\s+/g, "");
    const nKey = String(item.name || "").trim().toLowerCase().replace(/\s+/g, " ");
    const key = uKey || nKey;
    if (!key) return;
    const existing = byKey[key];
    if (!existing) {
      byKey[key] = item;
    } else {
      const tOld = existing.acknowledgedAt ? new Date(existing.acknowledgedAt).getTime() : 0;
      const tNew = item.acknowledgedAt ? new Date(item.acknowledgedAt).getTime() : 0;
      if (tNew >= tOld) {
        byKey[key] = Object.assign({}, existing, item);
      }
    }
  };
  (Array.isArray(listA) ? listA : []).forEach(addItem);
  (Array.isArray(listB) ? listB : []).forEach(addItem);
  return Object.keys(byKey).map(function(k) { return byKey[k]; }).sort(function(a, b) {
    const tA = a.acknowledgedAt ? new Date(a.acknowledgedAt).getTime() : 0;
    const tB = b.acknowledgedAt ? new Date(b.acknowledgedAt).getTime() : 0;
    return tA - tB;
  });
}

function acknowledgeDailyBriefing(req) {
  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = lock.tryLock(8000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName("PMG_Briefing_Reads");
    if (!sheet) {
      sheet = ss.insertSheet("PMG_Briefing_Reads");
      sheet.appendRow(["DateKey", "Branch", "Username", "Name", "Role", "AcknowledgedAt", "AcknowledgedMyt", "BriefingUpdatedAt"]);
    }

    const branch = String(req.branch || "Kota Sentosa").trim();
    const branchUpper = branch.toUpperCase();
    const dateKey = normalizeDateKey(req.date || req.dateIsoKey || new Date());
    const username = String(req.username || "").trim().toLowerCase();
    const name = String(req.name || req.username || "Teammate").trim();
    const role = String(req.role || "Staff").trim();
    const briefingUpdatedAt = String(req.briefingUpdatedAt || "").trim();
    const now = new Date();
    const nowIso = now.toISOString();
    const nowMyt = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "dd-MMM-yyyy hh:mm a");
    const matchKey = username.replace(/\s+/g, "") || name.toLowerCase().replace(/\s+/g, " ");

    const values = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < values.length; i++) {
      const rDateKey = normalizeDateKey(values[i][0]);
      const rBranchUpper = String(values[i][1] || "").trim().toUpperCase();
      const rUser = String(values[i][2] || "").trim().toLowerCase().replace(/\s+/g, "");
      const rName = String(values[i][3] || "").trim().toLowerCase().replace(/\s+/g, " ");
      if (rDateKey === dateKey && rBranchUpper === branchUpper && ((rUser && rUser === matchKey) || (rName && rName === name.toLowerCase().replace(/\s+/g, " ")))) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      // Preserve earliest acknowledged timestamp if already read today, while updating metadata
      const existingIso = values[foundRow - 1][5] || nowIso;
      const existingMyt = values[foundRow - 1][6] || nowMyt;
      sheet.getRange(foundRow, 1, 1, 8).setValues([[dateKey, branch, username, name, role, existingIso, existingMyt, briefingUpdatedAt]]);
    } else {
      sheet.appendRow([dateKey, branch, username, name, role, nowIso, nowMyt, briefingUpdatedAt]);
    }

    const receipt = {
      dateIsoKey: dateKey,
      branch: branch,
      username: username,
      name: name,
      role: role,
      acknowledgedAt: foundRow > 0 ? (values[foundRow - 1][5] || nowIso) : nowIso,
      acknowledgedMyt: foundRow > 0 ? (values[foundRow - 1][6] || nowMyt) : nowMyt
    };

    // Also mirror merged readReceipts into PMG_Daily_Briefing row for single-fetch consistency
    try {
      const bSheet = ss.getSheetByName("PMG_Daily_Briefing");
      if (bSheet) {
        const bVals = bSheet.getDataRange().getValues();
        for (let i = bVals.length - 1; i >= 1; i--) {
          const bDateKey = normalizeDateKey(bVals[i][0]);
          const bBranchUpper = String(bVals[i][1] || "").trim().toUpperCase();
          if (bDateKey === dateKey && bBranchUpper === branchUpper) {
            const bObj = JSON.parse(bVals[i][2]);
            bObj.readReceipts = mergeBriefingReadReceiptsBackend(bObj.readReceipts || [], [receipt]);
            const updatedJson = JSON.stringify(bObj);
            bSheet.getRange(i + 1, 3).setValue(updatedJson);
            try {
              PropertiesService.getScriptProperties().setProperty("BRIEFING_" + branchUpper, updatedJson);
            } catch (e) {}
            break;
          }
        }
      }
    } catch (mirrorErr) {}

    const refreshed = getBriefingReads(branch, dateKey);
    return {
      success: true,
      message: "Briefing read acknowledged!",
      receipt: receipt,
      readReceipts: refreshed.receipts || [receipt],
      history: refreshed.history || []
    };
  } catch (err) {
    return { success: false, message: "Acknowledge briefing error: " + err.toString() };
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function getBriefingReads(branch, dateKeyOpt) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("PMG_Briefing_Reads");
    const branchUpper = String(branch || "").trim().toUpperCase();
    const targetDateKey = dateKeyOpt ? normalizeDateKey(dateKeyOpt) : "";
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 14);
    const cutoffKey = normalizeDateKey(cutoff);

    const receipts = [];
    const history = [];

    if (sheet) {
      const values = sheet.getDataRange().getValues();
      for (let i = 1; i < values.length; i++) {
        const rDateKey = normalizeDateKey(values[i][0]);
        const rBranch = String(values[i][1] || "").trim();
        const rBranchUpper = rBranch.toUpperCase();
        if (branchUpper && branchUpper !== "ALL" && rBranchUpper !== branchUpper) continue;

        const rowObj = {
          dateIsoKey: rDateKey,
          branch: rBranch,
          username: String(values[i][2] || "").trim().toLowerCase(),
          name: String(values[i][3] || "").trim(),
          role: String(values[i][4] || "Staff").trim(),
          acknowledgedAt: values[i][5] ? String(values[i][5]) : "",
          acknowledgedMyt: values[i][6] ? String(values[i][6]) : ""
        };

        if (rDateKey >= cutoffKey) {
          history.push(rowObj);
        }
        if (!targetDateKey || rDateKey === targetDateKey) {
          receipts.push(rowObj);
        }
      }
    }

    history.sort(function(a, b) {
      if (a.dateIsoKey !== b.dateIsoKey) return a.dateIsoKey < b.dateIsoKey ? 1 : -1;
      const tA = a.acknowledgedAt ? new Date(a.acknowledgedAt).getTime() : 0;
      const tB = b.acknowledgedAt ? new Date(b.acknowledgedAt).getTime() : 0;
      return tA - tB;
    });

    return {
      success: true,
      branch: branch || "ALL",
      dateIsoKey: targetDateKey,
      receipts: targetDateKey ? mergeBriefingReadReceiptsBackend([], receipts) : receipts,
      history: history
    };
  } catch (err) {
    return { success: false, receipts: [], history: [], message: err.toString() };
  }
}

// ─── ONESIGNAL PUSH NOTIFICATION BACKEND ──────────────────────────────────────
function saveOneSignalKeys(req) {
  const username = String(req.adminUsername || req.username || "").trim().toLowerCase().replace(/\s+/g, "");
  const role = String(req.role || "Pharmacist").trim();
  if (isDposReviewer(username, role) || username === "williamchai" || username === "william") {
    const appId = String(req.appId || "").trim();
    const restKey = String(req.restKey || "").trim();
    if (appId) {
      PropertiesService.getScriptProperties().setProperty("ONESIGNAL_APP_ID", appId);
    }
    if (restKey) {
      PropertiesService.getScriptProperties().setProperty("ONESIGNAL_REST_KEY", restKey);
    }
    return { success: true, message: "OneSignal credentials successfully saved to server." };
  }
  return { success: false, message: "Unauthorized to update OneSignal credentials." };
}

function validateSyncToken(req) {
  const expected = PropertiesService.getScriptProperties().getProperty("PMG_SYNC_TOKEN") || "";
  if (!expected) return false;
  return String((req && req.syncToken) || "") === expected;
}

function getPushSubscriptionsSheet(ss) {
  let sheet = ss.getSheetByName("PushSubscriptions");
  if (!sheet) {
    sheet = ss.insertSheet("PushSubscriptions");
    sheet.appendRow(["Endpoint", "P256dh", "Auth", "Username", "Name", "Branch", "UserAgent", "UpdatedAt"]);
  }
  return sheet;
}

function savePushSubscription(req) {
  const endpoint = String((req && req.endpoint) || "").trim();
  const p256dh = String((req && req.p256dh) || "").trim();
  const auth = String((req && req.auth) || "").trim();
  if (!endpoint || !p256dh || !auth) {
    return { success: false, message: "Missing required push subscription fields (endpoint, p256dh, auth)." };
  }

  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = lock.tryLock(8000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = getPushSubscriptionsSheet(ss);
    const username = String(req.username || "").trim().toLowerCase();
    const name = String(req.name || username || "Teammate").trim();
    const branch = String(req.branch || "Kota Sentosa").trim();
    const userAgent = String(req.userAgent || "").trim().substring(0, 180);
    const updatedAt = new Date().toISOString();

    const data = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === endpoint) {
        foundRow = i + 1;
        break;
      }
    }

    const rowValues = [endpoint, p256dh, auth, username, name, branch, userAgent, updatedAt];
    if (foundRow > 0) {
      sheet.getRange(foundRow, 1, 1, 8).setValues([rowValues]);
    } else {
      sheet.appendRow(rowValues);
    }

    const totalSubscribers = Math.max(0, sheet.getLastRow() - 1);
    return {
      success: true,
      message: "Lockscreen push subscription saved!",
      branch: branch,
      totalSubscribers: totalSubscribers
    };
  } catch (err) {
    return { success: false, message: "Failed to save push subscription: " + err.toString() };
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function removePushSubscription(req) {
  const endpoint = String((req && req.endpoint) || "").trim();
  if (!endpoint) {
    return { success: false, message: "Missing endpoint." };
  }

  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = lock.tryLock(8000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("PushSubscriptions");
    if (!sheet) {
      return { success: true, removed: 0 };
    }
    const data = sheet.getDataRange().getValues();
    let removed = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][0] || "").trim() === endpoint) {
        sheet.deleteRow(i + 1);
        removed++;
      }
    }
    return { success: true, removed: removed };
  } catch (err) {
    return { success: false, message: "Failed to remove push subscription: " + err.toString() };
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function getPushSubscriptions(req) {
  try {
    if (!validateSyncToken(req)) {
      return { success: false, message: "Unauthorized: invalid or unconfigured PMG_SYNC_TOKEN." };
    }
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = getPushSubscriptionsSheet(ss);
    const branchFilter = String((req && req.branch) || "").trim().toUpperCase();
    const data = sheet.getDataRange().getValues();
    const subscriptions = [];

    for (let i = 1; i < data.length; i++) {
      const endpoint = String(data[i][0] || "").trim();
      const p256dh = String(data[i][1] || "").trim();
      const auth = String(data[i][2] || "").trim();
      const username = String(data[i][3] || "").trim();
      const name = String(data[i][4] || "").trim();
      const rowBranch = String(data[i][5] || "").trim();
      const rowBranchUpper = rowBranch.toUpperCase();

      if (!endpoint || !p256dh || !auth) continue;
      if (branchFilter && branchFilter !== "ALL" && rowBranchUpper !== branchFilter && rowBranchUpper !== "ALL") {
        continue;
      }

      subscriptions.push({
        endpoint: endpoint,
        keys: { p256dh: p256dh, auth: auth },
        username: username,
        name: name,
        branch: rowBranch
      });
    }

    return {
      success: true,
      subscriptions: subscriptions
    };
  } catch (err) {
    return { success: false, message: "Failed to load push subscriptions: " + err.toString() };
  }
}

function prunePushSubscriptions(req) {
  if (!validateSyncToken(req)) {
    return { success: false, message: "Unauthorized: invalid or unconfigured PMG_SYNC_TOKEN." };
  }
  const endpoints = Array.isArray(req && req.endpoints) ? req.endpoints : [];
  if (endpoints.length === 0) {
    return { success: true, pruned: 0 };
  }
  const toDelete = {};
  endpoints.forEach(function(ep) {
    const clean = String(ep || "").trim();
    if (clean) toDelete[clean] = true;
  });

  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    hasLock = lock.tryLock(8000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("PushSubscriptions");
    if (!sheet) {
      return { success: true, pruned: 0 };
    }
    const data = sheet.getDataRange().getValues();
    let pruned = 0;
    for (let i = data.length - 1; i >= 1; i--) {
      const ep = String(data[i][0] || "").trim();
      if (toDelete[ep]) {
        sheet.deleteRow(i + 1);
        pruned++;
      }
    }
    return { success: true, pruned: pruned };
  } catch (err) {
    return { success: false, message: "Failed to prune push subscriptions: " + err.toString() };
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function getSyncStatus(req) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const branch = String((req && req.branch) || "Kota Sentosa").trim();
    const branchUpper = branch.toUpperCase();
    const targetDateKey = normalizeDateKey((req && req.dateKey) || new Date());
    const summarySheet = ss.getSheetByName("BranchSummary");
    let hasSummaryRow = false;
    let latestSalesDate = "";

    if (summarySheet) {
      const data = summarySheet.getDataRange().getValues();
      for (let i = 1; i < data.length; i++) {
        const sBranchUpper = String(data[i][1] || "").trim().toUpperCase();
        if (sBranchUpper !== branchUpper) continue;
        const sDateKey = normalizeDateKey(data[i][0]);
        if (!sDateKey) continue;
        if (!latestSalesDate || sDateKey > latestSalesDate) {
          latestSalesDate = sDateKey;
        }
        if (sDateKey === targetDateKey) {
          hasSummaryRow = true;
        }
      }
    }

    const salesSheet = ss.getSheetByName("DailySales");
    let dailyRowCount = 0;
    let dailyTotalTs = 0;
    let hasRealDailySales = false;

    if (salesSheet) {
      const sData = salesSheet.getDataRange().getValues();
      for (let j = 1; j < sData.length; j++) {
        const dBranchUpper = String(sData[j][1] || "").trim().toUpperCase();
        if (dBranchUpper !== branchUpper) continue;
        const dDateKey = normalizeDateKey(sData[j][0]);
        if (dDateKey !== targetDateKey) continue;
        const tsVal = parseFloat(sData[j][3]) || 0;
        const custVal = parseInt(sData[j][6], 10) || 0;
        dailyRowCount++;
        dailyTotalTs += tsVal;
        if (tsVal > 0 || custVal > 0) {
          hasRealDailySales = true;
        }
      }
    }

    dailyTotalTs = Math.round(dailyTotalTs * 100) / 100;

    return {
      success: true,
      branch: branch,
      targetDateKey: targetDateKey,
      alreadySynced: hasRealDailySales,
      hasSummaryRow: hasSummaryRow,
      dailyRowCount: dailyRowCount,
      dailyTotalTs: dailyTotalTs,
      latestSalesDate: latestSalesDate
    };
  } catch (err) {
    return { success: false, message: "getSyncStatus error: " + err.toString() };
  }
}

function dispatchGitHubWorkflow(workflowFile, inputs) {
  const props = PropertiesService.getScriptProperties();
  const pat = props.getProperty("GITHUB_PAT") || "";
  const repo = props.getProperty("GITHUB_REPO") || "WilliamChai1/pmgareasales";
  const ref = props.getProperty("GITHUB_REF") || "main";

  if (!pat) {
    return {
      success: false,
      configured: false,
      message: "GITHUB_PAT is not set in Apps Script Script Properties."
    };
  }

  try {
    const apiUrl = "https://api.github.com/repos/" + repo + "/actions/workflows/" + workflowFile + "/dispatches";
    const response = UrlFetchApp.fetch(apiUrl, {
      method: "post",
      contentType: "application/json",
      headers: {
        "Authorization": "Bearer " + pat,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      },
      payload: JSON.stringify({
        ref: ref,
        inputs: inputs || {}
      }),
      muteHttpExceptions: true
    });

    const code = response.getResponseCode();
    const body = response.getContentText() || "";
    const ok = code === 204 || (code >= 200 && code < 300);
    return {
      success: ok,
      configured: true,
      statusCode: code,
      responseText: body.substring(0, 300),
      message: ok ? ("Dispatched " + workflowFile + " successfully.") : ("GitHub dispatch returned HTTP " + code)
    };
  } catch (err) {
    return {
      success: false,
      configured: true,
      statusCode: 0,
      message: "GitHub dispatch failed: " + err.toString()
    };
  }
}

function sendBackendNativePush(req) {
  try {
    const title = String((req && req.title) || "⚡ PMG Performance Hub").trim();
    const message = String((req && req.message) || "New update in PMG Performance Hub.").trim();
    const url = String((req && req.url) || "https://williamchai1.github.io/pmgareasales/").trim();
    const branch = String((req && req.branch) || "Kota Sentosa").trim();

    const dispatchRes = dispatchGitHubWorkflow("send_web_push.yml", {
      branch: branch,
      title: title,
      message: message,
      url: url
    });

    return {
      success: Boolean(dispatchRes.success),
      dispatchedVia: "github_web_push",
      statusCode: dispatchRes.statusCode || 0,
      message: dispatchRes.success
        ? ("Web Push workflow dispatched for " + branch + "!")
        : (dispatchRes.message || "Failed to dispatch Web Push workflow.")
    };
  } catch (err) {
    return {
      success: false,
      dispatchedVia: "github_web_push",
      statusCode: 0,
      message: "Native Web Push dispatch failed: " + err.toString()
    };
  }
}

// ─── EXACT-TIME MYT DAILY SCHEDULER (BYPASSES GITHUB CRON QUEUE) ────────────
function deleteTriggersByHandlers_(handlerNames) {
  const targetSet = {};
  handlerNames.forEach(function(h) { targetSet[h] = true; });
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (targetSet[t.getHandlerFunction()]) {
      ScriptApp.deleteTrigger(t);
    }
  });
}

function installExactDailyTriggers() {
  deleteTriggersByHandlers_([
    "scheduleExact945PmRun",
    "triggerXilnexSyncWorkflow",
    "scheduleExact11PmBriefingRun",
    "triggerBriefingPushWorkflow",
    "runScheduledHeartbeat"
  ]);

  ScriptApp.newTrigger("runScheduledHeartbeat")
    .timeBased()
    .everyMinutes(10)
    .create();

  return {
    success: true,
    message: "Installed 10-minute MYT heartbeat scheduler (Xilnex Sync 21:40-21:50 MYT & Briefing Push 23:00-23:10 MYT)."
  };
}

function runScheduledHeartbeat() {
  const now = new Date();
  const todayIsoKey = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
  const hh = parseInt(Utilities.formatDate(now, "Asia/Kuala_Lumpur", "HH"), 10);
  const mm = parseInt(Utilities.formatDate(now, "Asia/Kuala_Lumpur", "mm"), 10);
  const minsOfDay = hh * 60 + mm;
  const timeMyt = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "HH:mm");

  // Fast exit outside 21:40 (1300) - 23:30 (1410) MYT window
  if (minsOfDay < 1300 || minsOfDay > 1410) {
    return { skipped: true, todayIsoKey: todayIsoKey, timeMyt: timeMyt, reason: "Outside dispatch window" };
  }

  const props = PropertiesService.getScriptProperties();
  let xilnexResult = null;
  let briefingResult = null;

  // 1. Xilnex Auto-Sync: trigger once between 21:40 and 23:30 MYT (retries every 10m if transient error)
  if (minsOfDay >= 1300 && minsOfDay <= 1410) {
    if (props.getProperty("LAST_XILNEX_DISPATCH_DATE") !== todayIsoKey) {
      const status = getSyncStatus({ branch: "Kota Sentosa", dateKey: todayIsoKey });
      if (status && status.success && status.alreadySynced) {
        props.setProperty("LAST_XILNEX_DISPATCH_DATE", todayIsoKey);
        xilnexResult = { skipped: true, reason: "Already synced in BranchSummary" };
      } else {
        xilnexResult = triggerXilnexSyncWorkflow();
        if (xilnexResult && xilnexResult.success) {
          props.setProperty("LAST_XILNEX_DISPATCH_DATE", todayIsoKey);
        }
      }
    }
  }

  // 2. 11:00 PM Daily Briefing Push: trigger once between 23:00 and 23:30 MYT
  if (minsOfDay >= 1380 && minsOfDay <= 1410) {
    if (props.getProperty("LAST_BRIEFING_DISPATCH_DATE") !== todayIsoKey) {
      briefingResult = triggerBriefingPushWorkflow();
      if (briefingResult && briefingResult.success) {
        props.setProperty("LAST_BRIEFING_DISPATCH_DATE", todayIsoKey);
      }
    }
  }

  return {
    todayIsoKey: todayIsoKey,
    timeMyt: timeMyt,
    xilnexResult: xilnexResult,
    briefingResult: briefingResult
  };
}

function triggerXilnexSyncWorkflow() {
  const todayDdMmYyyy = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "dd/MM/yyyy");
  return dispatchGitHubWorkflow("xilnex_daily_sync.yml", {
    branch: "Kota Sentosa",
    target_date: todayDdMmYyyy,
    send_push: "true"
  });
}

function triggerBriefingPushWorkflow() {
  return dispatchGitHubWorkflow("daily_briefing_cron.yml", {
    branch: "Kota Sentosa"
  });
}

function dposSendReminderPush(req) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const weekSheet = ss.getSheetByName("DPOS_Active_Week");
    let activeTopic = "Joint Health & Osteoarthritis Care";

    if (weekSheet) {
      const wVals = weekSheet.getDataRange().getValues();
      for (let i = 1; i < wVals.length; i++) {
        if (wVals[i][0] && String(wVals[i][0]).trim()) {
          activeTopic = String(wVals[i][0]).trim();
        }
      }
    }

    // Discover completed staff names
    const scoreSheet = ss.getSheetByName("DPOS_Weekly_Scores");
    const completedStaff = {};
    if (scoreSheet) {
      const sData = scoreSheet.getDataRange().getValues();
      for (let i = 1; i < sData.length; i++) {
        const rowTopic = String(sData[i][3] || '').trim().toLowerCase();
        if (rowTopic.includes(activeTopic.toLowerCase()) || activeTopic.toLowerCase().includes(rowTopic)) {
          const sName = String(sData[i][1] || '').trim().toLowerCase();
          completedStaff[sName] = true;
        }
      }
    }

    // Discover all active staff from PMG_Master_Staff
    const staffSheet = getStaffSheet(ss);
    const pendingNames = [];
    if (staffSheet) {
      const stData = staffSheet.getDataRange().getValues();
      for (let j = 1; j < stData.length; j++) {
        const name = String(stData[j][2] || '').trim();
        const role = String(stData[j][3] || '').trim().toLowerCase();
        if (name && !role.includes('hq') && !role.includes('resign') && !name.toLowerCase().includes('public medicare') && !name.toLowerCase().includes('meylina') && !name.toLowerCase().includes('ting') && !name.toLowerCase().includes('kenix')) {
          if (!completedStaff[name.toLowerCase()]) {
            pendingNames.push(name);
          }
        }
      }
    }

    const pushTitle = "🎓 DPOS Academy: Weekly Roleplay Pending!";
    const pushMessage = "Friendly reminder: Please complete this week's clinical roleplay (" + activeTopic + ") in DPOS Academy today. Tap to practice!";
    const pushUrl = "https://williamchai1.github.io/pmgareasales/?tab=academy";

    const pushResult = sendBackendNativePush({
      title: pushTitle,
      message: pushMessage,
      url: pushUrl,
      branch: req.branch || ""
    });

    return {
      success: true,
      activeTopic: activeTopic,
      pendingCount: pendingNames.length,
      pendingNames: pendingNames,
      pushResult: pushResult,
      message: "DPOS Reminder dispatched! " + pendingNames.length + " teammate(s) currently pending."
    };
  } catch (err) {
    return { success: false, message: "Reminder failed: " + err.toString() };
  }
}


// ─── 6S GONDOLA PHOTO OPERATIONS & GOOGLE DRIVE STORAGE ─────────────────────────
function authorizeGoogleDrive() {
  const root = DriveApp.getRootFolder();
  Logger.log("✅ Google Drive authorized successfully! Root: " + root.getName());
  return "Google Drive authorized successfully! Root: " + root.getName();
}

function upload6sPhoto(req) {
  try {
    const branch = String(req.branch || 'Kota Sentosa').trim();
    const teammate = String(req.teammate || req.username || 'Staff').trim();
    const category = String(req.category || 'Gondola Cleaning').trim();
    const notes = String(req.notes || '').trim();
    const base64Data = req.photoBase64;
    const thumbBase64 = String(req.thumbBase64 || '').trim();
    const mimeType = req.mimeType || 'image/jpeg';

    if (!base64Data && !thumbBase64) {
      return { success: false, message: 'No photo data received' };
    }

    const cleanBase64 = String(base64Data || thumbBase64).replace(/^data:image\/[a-zA-Z0-9.+]+;base64,/, '');
    const decodedBytes = Utilities.base64Decode(cleanBase64);

    const now = new Date();
    const dateStr = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
    const timeDisplay = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "hh:mm a");
    const timeKey = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "HHmmss");
    const safeBranch = branch.replace(/[^a-zA-Z0-9]/g, '_');
    const safeCat = category.replace(/[^a-zA-Z0-9]/g, '_');
    const safeName = teammate.replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `${dateStr}_${safeBranch}_${safeCat}_${safeName}_${timeKey}.jpg`;

    let fileUrl = "";
    let fileId = "";
    let thumbUrl = "";
    let driveWarning = "";

    // 1. Resilient Google Drive storage (catches permission exceptions gracefully)
    try {
      let rootFolder;
      const folders = DriveApp.getFoldersByName("PMG_6S_Gondola_Photos");
      if (folders.hasNext()) {
        rootFolder = folders.next();
      } else {
        rootFolder = DriveApp.createFolder("PMG_6S_Gondola_Photos");
      }

      let branchFolder;
      const bFolders = rootFolder.getFoldersByName(branch);
      if (bFolders.hasNext()) {
        branchFolder = bFolders.next();
      } else {
        branchFolder = rootFolder.createFolder(branch);
      }

      const blob = Utilities.newBlob(decodedBytes, mimeType, fileName);
      const file = branchFolder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      fileUrl = file.getUrl();
      fileId = file.getId();
      thumbUrl = "https://drive.google.com/thumbnail?sz=w400&id=" + fileId;
    } catch (driveErr) {
      driveWarning = driveErr.toString();
      Logger.log("DriveApp warning: " + driveWarning);
    }

    // 2. Reliable Google Sheet logging to PMG_6S_Log (always succeeds)
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let logSheet = ss.getSheetByName("PMG_6S_Log");
    if (!logSheet) {
      logSheet = ss.insertSheet("PMG_6S_Log");
      logSheet.appendRow(["Timestamp", "Date", "Branch", "Teammate", "Category", "File Name", "Drive URL", "File ID", "Notes", "Status", "Audited By", "Thumbnail_Base64"]);
      logSheet.getRange(1, 1, 1, 12).setFontWeight("bold").setBackground("#dcfce7");
    }

    const timestampFormatted = Utilities.formatDate(now, "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");
    
    // Store compact thumbnail base64 in Sheet (under 48k chars cell limit) as instant backup
    let safeThumbStore = "";
    if (thumbBase64 && thumbBase64.length <= 48000) {
      safeThumbStore = thumbBase64;
    } else if (base64Data && base64Data.length <= 48000) {
      safeThumbStore = base64Data;
    }

    logSheet.appendRow([
      timestampFormatted, 
      dateStr, 
      branch, 
      teammate, 
      category, 
      fileName, 
      fileUrl, 
      fileId, 
      notes,
      "Pending Review",
      "",
      safeThumbStore
    ]);

    // Use Drive thumbnail if available, otherwise fallback to stored thumbnail base64
    const finalThumbUrl = thumbUrl || safeThumbStore;

    return {
      success: true,
      message: fileUrl ? "Photo uploaded to Google Drive & logged successfully!" : "Photo logged to Google Sheet with instant image preview! (Drive upload pending permissions)",
      driveWarning: driveWarning || null,
      date: dateStr,
      timeDisplay: timeDisplay,
      fileUrl: fileUrl,
      fileId: fileId,
      thumbUrl: finalThumbUrl,
      category: category,
      teammate: teammate,
      timestamp: timestampFormatted,
      status: "Pending Review"
    };
  } catch (err) {
    return { success: false, message: "6S log error: " + err.toString() };
  }
}

function get6sPhotos(branch, targetDate) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const logSheet = ss.getSheetByName("PMG_6S_Log");
    if (!logSheet) return [];

    const now = new Date();
    const dateStr = targetDate || Utilities.formatDate(now, "Asia/Kuala_Lumpur", "yyyy-MM-dd");
    const bTarget = String(branch || 'Kota Sentosa').trim().toUpperCase();

    const data = logSheet.getDataRange().getValues();
    const results = [];
    for (let i = 1; i < data.length; i++) {
      let rowDate = "";
      try {
        rowDate = Utilities.formatDate(new Date(data[i][1]), "Asia/Kuala_Lumpur", "yyyy-MM-dd");
      } catch(e) {
        rowDate = String(data[i][1]).trim();
      }
      const rowBranch = String(data[i][2]).trim().toUpperCase();
      if (bTarget === 'ALL' || rowBranch === bTarget || rowBranch.includes(bTarget) || bTarget.includes(rowBranch)) {
        const fileId = data[i][7];
        const isToday = (rowDate === dateStr || String(data[i][1]).trim() === dateStr);
        const storedThumb = String(data[i][11] || "").trim();
        const driveThumb = fileId ? ("https://drive.google.com/thumbnail?sz=w400&id=" + fileId) : "";
        const finalThumb = driveThumb || storedThumb || data[i][6] || "";

        results.push({
          timestamp: data[i][0],
          date: data[i][1],
          branch: data[i][2],
          teammate: data[i][3],
          category: data[i][4],
          fileName: data[i][5],
          fileUrl: data[i][6] || "",
          fileId: fileId || "",
          thumbUrl: finalThumb,
          notes: data[i][8] || "",
          status: data[i][9] || "Pending Review",
          auditedBy: data[i][10] || "",
          isToday: isToday
        });
      }
    }
    return results.reverse().slice(0, 30);
  } catch (err) {
    return [];
  }
}

function audit6sPhoto(req) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const logSheet = ss.getSheetByName("PMG_6S_Log");
    if (!logSheet) return { success: false, message: "PMG_6S_Log sheet not found" };

    const targetTimestamp = String(req.timestamp || '').trim();
    const targetRawTs = String(req.rawTimestamp || '').trim();
    const targetFileName = String(req.fileName || '').trim();
    const targetCategory = String(req.category || '').trim().toLowerCase();
    const targetTeammate = String(req.teammate || '').trim().toLowerCase();
    const targetFileId = String(req.fileId || '').trim();
    const auditor = String(req.auditor || 'Manager').trim();
    const status = String(req.status || 'Approved ✅').trim();
    const auditRemark = String(req.remark || '').trim();
    const nowStr = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");
    const targetEpoch = targetTimestamp ? new Date(targetTimestamp).getTime() : (targetRawTs ? new Date(targetRawTs).getTime() : NaN);

    const data = logSheet.getDataRange().getValues();
    let found = false;
    for (let i = 1; i < data.length; i++) {
      const rowTimestamp = String(data[i][0]).trim();
      const rowEpoch = data[i][0] ? new Date(data[i][0]).getTime() : NaN;
      const rowTeammate = String(data[i][3] || '').trim().toLowerCase();
      const rowCategory = String(data[i][4] || '').trim().toLowerCase();
      const rowFileName = String(data[i][5] || '').trim();
      const rowFileId = String(data[i][7]).trim();

      const tsMatch = (targetTimestamp && (rowTimestamp === targetTimestamp || rowTimestamp === targetRawTs)) ||
                      (!isNaN(targetEpoch) && !isNaN(rowEpoch) && Math.abs(targetEpoch - rowEpoch) < 2000);
      const fileMatch = (targetFileId && rowFileId === targetFileId) || (targetFileName && rowFileName === targetFileName);
      const catMateMatch = targetCategory && targetTeammate && rowCategory === targetCategory && rowTeammate === targetTeammate;

      if (tsMatch || fileMatch || catMateMatch) {
        logSheet.getRange(i + 1, 10).setValue(status);
        logSheet.getRange(i + 1, 11).setValue(`${auditor} (${nowStr}) ${auditRemark}`.trim());
        found = true;
      }
    }
    return { success: true, message: found ? "6S photo audited successfully!" : "Recorded audit." };
  } catch(e) {
    return { success: false, message: e.toString() };
  }
}

// ─── FUTURE LEADERS TASKS & JOBSCOPES ─────────────────────────────────────────
function getDefaultLeadersJobscope() {
  return [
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
}

function saveLeadersJobscope(req) {
  try {
    const branch = String(req.branch || 'Kota Sentosa').trim().toUpperCase();
    const tasks = req.tasks || getDefaultLeadersJobscope();
    const updatedBy = req.updatedBy || 'PIC';

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName("PMG_Leaders_Jobscope");
    if (!sheet) {
      sheet = ss.insertSheet("PMG_Leaders_Jobscope");
      sheet.appendRow(["Branch", "Tasks_JSON", "Updated_At", "Updated_By"]);
      sheet.getRange(1, 1, 1, 4).setFontWeight("bold").setBackground("#fef3c7");
    }

    const data = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toUpperCase() === branch) {
        foundRow = i + 1;
        break;
      }
    }

    const nowStr = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");
    const jsonStr = typeof tasks === 'string' ? tasks : JSON.stringify(tasks);

    if (foundRow > 0) {
      sheet.getRange(foundRow, 2).setValue(jsonStr);
      sheet.getRange(foundRow, 3).setValue(nowStr);
      sheet.getRange(foundRow, 4).setValue(updatedBy);
    } else {
      sheet.appendRow([branch, jsonStr, nowStr, updatedBy]);
    }

    return {
      success: true,
      message: "Leaders jobscope saved successfully!",
      updatedAt: nowStr,
      branch: branch
    };
  } catch (err) {
    return { success: false, message: "Save error: " + err.toString() };
  }
}

function getLeadersJobscope(branch) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName("PMG_Leaders_Jobscope");
    if (!sheet) return getDefaultLeadersJobscope();

    const bTarget = String(branch || 'Kota Sentosa').trim().toUpperCase();
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toUpperCase() === bTarget) {
        const rawJson = data[i][1];
        if (rawJson && typeof rawJson === 'string') {
          return JSON.parse(rawJson);
        }
      }
    }
    return getDefaultLeadersJobscope();
  } catch (err) {
    return getDefaultLeadersJobscope();
  }
}

// ─── TEAMMATE ANNUAL LEAVE (AL) CLOUD SYNC (PMG_Staff_AL) ───────────────────
function getStaffAlMap(ss, branch, yearMonth) {
  try {
    const spreadsheet = ss || SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName("PMG_Staff_AL");
    if (!sheet) return {};

    const ymTarget = String(yearMonth || Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM")).trim().substring(0, 7);
    const bTarget = String(branch || "KOTA SENTOSA").trim().toUpperCase();
    const data = sheet.getDataRange().getValues();
    const result = {};

    for (let i = 1; i < data.length; i++) {
      const rowYm = String(data[i][0] || "").trim().substring(0, 7);
      const rowBranch = String(data[i][1] || "").trim().toUpperCase();
      const rowUser = String(data[i][2] || "").trim();
      const rowName = String(data[i][3] || "").trim();
      if (!rowYm || rowYm !== ymTarget) continue;
      if (bTarget !== "ALL" && rowBranch && rowBranch !== bTarget && !rowBranch.includes(bTarget) && !bTarget.includes(rowBranch)) continue;

      const rec = {
        yearMonth: rowYm,
        branch: rowBranch || bTarget,
        username: rowUser,
        staffName: rowName,
        monthlyAl: Math.max(0, Number(data[i][4]) || 0),
        upcomingAl: Math.max(0, Number(data[i][5]) || 0),
        upcomingCustomized: String(data[i][6] || "").toLowerCase() === "true",
        updatedAt: data[i][7] ? String(data[i][7]) : ""
      };
      const uKey = rowUser.toLowerCase();
      const nKey = rowName.toLowerCase();
      if (uKey) result[uKey] = rec;
      if (nKey) result[nKey] = rec;
    }
    return result;
  } catch (err) {
    return {};
  }
}

function saveStaffAl(req) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    return { success: false, message: "Could not obtain lock to save AL." };
  }

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName("PMG_Staff_AL");
    if (!sheet) {
      sheet = ss.insertSheet("PMG_Staff_AL");
      sheet.appendRow(["YearMonth", "Branch", "Username", "Staff_Name", "Monthly_AL", "Upcoming_AL", "Upcoming_Customized", "Updated_At"]);
      sheet.getRange(1, 1, 1, 8).setFontWeight("bold").setBackground("#fef3c7");
    }

    const ym = String(req.yearMonth || Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM")).trim().substring(0, 7);
    const branch = String(req.branch || "Kota Sentosa").trim().toUpperCase();
    const username = String(req.username || "").trim();
    const staffName = String(req.staffName || username || "Staff").trim();
    const monthlyAl = Math.max(0, Math.min(25, Number(req.monthlyAl) || 0));
    const upcomingAl = Math.max(0, Math.min(25, Number(req.upcomingAl) || 0));
    const upcomingCustomized = Boolean(req.upcomingCustomized);
    const nowStr = Utilities.formatDate(new Date(), "Asia/Kuala_Lumpur", "yyyy-MM-dd HH:mm:ss");

    const data = sheet.getDataRange().getValues();
    const uLower = username.toLowerCase();
    const nLower = staffName.toLowerCase();
    let foundRow = -1;

    for (let i = 1; i < data.length; i++) {
      const rYm = String(data[i][0] || "").trim().substring(0, 7);
      const rUser = String(data[i][2] || "").trim().toLowerCase();
      const rName = String(data[i][3] || "").trim().toLowerCase();
      if (rYm === ym && ((uLower && rUser === uLower) || (nLower && rName === nLower))) {
        foundRow = i + 1;
        break;
      }
    }

    const rowValues = [ym, branch, username, staffName, monthlyAl, upcomingAl, upcomingCustomized ? "true" : "false", nowStr];
    if (foundRow > 0) {
      sheet.getRange(foundRow, 1, 1, 8).setValues([rowValues]);
    } else {
      sheet.appendRow(rowValues);
    }

    return {
      success: true,
      saved: {
        yearMonth: ym,
        branch: branch,
        username: username,
        staffName: staffName,
        monthlyAl: monthlyAl,
        upcomingAl: upcomingAl,
        upcomingCustomized: upcomingCustomized,
        updatedAt: nowStr
      }
    };
  } catch (err) {
    return { success: false, message: "saveStaffAl error: " + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

