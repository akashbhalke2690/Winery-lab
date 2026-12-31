
"use strict";

/* =========================================================
   FRATELLI VINEYARDS - HARVEST LAB APP
   ========================================================= */

/* STEP 1: ADD YOUR SUPABASE DETAILS HERE */
const SUPABASE_URL = "https://dfzdsbvsveuczabtujiq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = ""sb_publishable_NL5ymhsg-DkdY0eWAUnMOg_tRs9H-w7";

/* STEP 2: GOOGLE SHEETS DATA */
const CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vTG6up-T62Nqm9cx6OSLzjzSD-VgT19juQAyrhcqiMpCp7YNXDr9oweSRPzDIHfVlaGJu9k9fPp6pgf/pub?gid=1330000360&single=true&output=csv";

/* =========================================================
   APPLICATION STATE
   ========================================================= */

let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let allRows = [];
let filteredRows = [];

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

/* =========================================================
   SUPABASE INITIALIZATION
   ========================================================= */

function initializeSupabase() {
  if (
    !SUPABASE_URL.startsWith("https://") ||
    !SUPABASE_PUBLISHABLE_KEY ||
    SUPABASE_PUBLISHABLE_KEY.includes("PASTE_YOUR")
  ) {
    showMessage(
      "Supabase setup required. Add your Project URL and Publishable Key in app.js.",
      "warning"
    );
    return false;
  }

  if (!window.supabase || !window.supabase.createClient) {
    showMessage(
      "Supabase library is missing. Add the Supabase browser script to index.html.",
      "error"
    );
    return false;
  }

  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  return true;
}

/* =========================================================
   MESSAGE DISPLAY
   ========================================================= */

function showMessage(message, type = "info") {
  let box = $("message");

  if (!box) {
    box = document.createElement("div");
    box.id = "message";
    box.className = "message";
    document.querySelector("main")?.prepend(box);
  }

  box.hidden = false;
  box.textContent = message;
  box.dataset.type = type;
}

function hideMessage() {
  const box = $("message");
  if (box) {
    box.hidden = true;
    box.textContent = "";
  }
}

/* =========================================================
   LOGIN SCREEN
   ========================================================= */

function createLoginScreen() {
  document.body.innerHTML = `
    <header class="topbar">
      <img class="logo" src="assets/fratelli-logo.png"
           alt="Fratelli Vineyards">
      <div class="brand">
        <h1>FRATELLI VINEYARDS</h1>
        <p>THA AKLUJ · WINERY LABORATORY</p>
      </div>
    </header>

    <main class="login-main">
      <section class="login-card">
        <p class="eyebrow">HARVEST LAB MANAGEMENT</p>
        <h2>Welcome back.</h2>
        <p class="muted">Sign in to your laboratory account.</p>

        <form id="loginForm">
          <label for="username">Employee ID</label>
          <input id="username" type="text"
                 placeholder="Enter your employee ID"
                 autocomplete="username" required>

          <label for="password">Password</label>
          <input id="password" type="password"
                 placeholder="Enter your password"
                 autocomplete="current-password" required>

          <button id="loginButton" type="submit">
            Sign in
          </button>
          <p id="loginMessage" role="status"></p>
        </form>
      </section>
    </main>

    <footer>
      <p>FRATELLI VINEYARDS</p>
      <span>Designed by AKASH BHALKE</span>
    </footer>
  `;

  $("loginForm").addEventListener("submit", handleLogin);
}

/* =========================================================
   LOGIN
   Uses the existing internal pseudo-email account format.
   ========================================================= */

async function handleLogin(event) {
  event.preventDefault();

  const username = $("username").value.trim().toLowerCase();
  const password = $("password").value;
  const button = $("loginButton");
  const message = $("loginMessage");

  if (!username || !password) {
    message.textContent = "Enter your employee ID and password.";
    return;
  }

  if (!supabaseClient) {
    message.textContent = "Supabase is not configured.";
    return;
  }

  button.disabled = true;
  button.textContent = "Signing in...";
  message.textContent = "";

  try {
    const email = `${username}@harvest-login.invalid`;

    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    currentUser = data.user;

    const { data: profile, error: profileError } =
      await supabaseClient
        .from("profiles")
        .select("user_id, username, display_name, role, active, must_change_password")
        .eq("user_id", currentUser.id)
        .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || !profile.active) {
      await supabaseClient.auth.signOut();
      currentUser = null;
      throw new Error("Your account is inactive or your profile is missing.");
    }

    currentProfile = profile;

    if (profile.username.toLowerCase() !== username) {
      await supabaseClient.auth.signOut();
      currentUser = null;
      currentProfile = null;
      throw new Error("Employee ID does not match this account.");
    }

    createDashboard();

  } catch (error) {
    message.textContent = error.message || "Login failed.";
  } finally {
    button.disabled = false;
    button.textContent = "Sign in";
  }
}

/* =========================================================
   DASHBOARD
   ========================================================= */

function createDashboard() {
  const isAdmin = currentProfile.role === "admin";

  document.body.innerHTML = `
    <header class="topbar">
      <img class="logo" src="assets/fratelli-logo.png"
           alt="Fratelli Vineyards">
      <div class="brand">
        <h1>FRATELLI VINEYARDS</h1>
        <p>THA AKLUJ · HARVEST LAB</p>
      </div>
      <button id="logoutButton" type="button">Logout</button>
    </header>

    <main>
      <section class="intro">
        <div>
          <p class="eyebrow">${isAdmin ? "ADMINISTRATOR" : "LAB STAFF"}</p>
          <h2>Welcome, ${escapeHTML(currentProfile.display_name)}.</h2>
          <p class="muted">
            ${isAdmin ? "Full laboratory administration" : "Laboratory workspace"}
          </p>
        </div>
      </section>

      <section class="summary">
        <div class="summary-card">
          <span>Account</span>
          <strong>${escapeHTML(currentProfile.username)}</strong>
        </div>
        <div class="summary-card">
          <span>Role</span>
          <strong>${escapeHTML(currentProfile.role)}</strong>
        </div>
        <div class="summary-card">
          <span>Status</span>
          <strong>Active</strong>
        </div>
      </section>

      <section id="adminPanel" ${isAdmin ? "" : "hidden"}>
        <h2>Administrator tools</h2>
        <p class="muted">
          User management and password resets will be connected
          through a secure administrator service.
        </p>
        <div class="summary-card">
          <strong>Admin account: Akash</strong>
          <p>Manage employees, tanks, assignments and approvals.</p>
        </div>
      </section>

      <section id="staffPanel" ${isAdmin ? "hidden" : ""}>
        <h2>Staff workspace</h2>
        <p class="muted">
          Your assigned tank records will appear here when tank
          assignment screens are connected.
        </p>
        <div id="assignmentResults"></div>
      </section>

      <section class="controls">
        <h2>Laboratory analysis</h2>
        <label for="searchInput">Search tank or wine</label>
        <input id="searchInput" type="search"
               placeholder="e.g. Tank 113, Cabernet Sauvignon">

        <div class="filters">
          <label for="viewMode">Group results by</label>
          <select id="viewMode">
            <option value="tank">Tank</option>
            <option value="wine">Wine</option>
            <option value="none">All rows</option>
          </select>

          <label for="dateFilter">Analysis date from</label>
          <input id="dateFilter" type="date">
        </div>

        <button id="refreshBtn" type="button">↻ Refresh</button>
      </section>

      <section class="status-row">
        <span id="status" class="status" hidden></span>
        <span id="updatedAt" class="muted small"></span>
      </section>

      <section class="summary">
        <div class="summary-card">
          <span>Rows shown</span>
          <strong id="rowCount">—</strong>
        </div>
        <div class="summary-card">
          <span>Tanks / wines</span>
          <strong id="groupCount">—</strong>
        </div>
        <div class="summary-card">
          <span>Latest analysis</span>
          <strong id="latestDate">—</strong>
        </div>
      </section>

      <div id="message" class="message" hidden></div>

      <section id="results" class="results">
        <p class="muted">Loading laboratory analysis...</p>
      </section>
    </main>

    <footer>
      <p>FRATELLI VINEYARDS</p>
      <span>Designed by AKASH BHALKE</span>
    </footer>
  `;

  $("logoutButton").addEventListener("click", handleLogout);
  $("refreshBtn").addEventListener("click", loadData);
  $("searchInput").addEventListener("input", render);
  $("viewMode").addEventListener("change", render);
  $("dateFilter").addEventListener("change", render);

  loadData();
}

/* =========================================================
   LOGOUT
   ========================================================= */

async function handleLogout() {
  if (supabaseClient) {
    await supabaseClient.auth.signOut();
  }

  currentUser = null;
  currentProfile = null;
  allRows = [];
  createLoginScreen();
}

/* =========================================================
   CSV PARSER
   ========================================================= */

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;
      row.push(value.trim());
      if (row.some(cell => cell !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value.trim());
  if (row.some(cell => cell !== "")) rows.push(row);

  return rows;
}

/* =========================================================
   COLUMN DETECTION
   ========================================================= */

function normalizeHeader(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findColumn(headers, candidates) {
  const normalized = headers.map(normalizeHeader);

  for (const candidate of candidates) {
    const index = normalized.indexOf(normalizeHeader(candidate));
    if (index !== -1) return index;
  }

  return -1;
}

function dateValue(value) {
  if (!value) return null;

  const input = String(value).trim();

  let match = input.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);

  if (match) {
    return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;
  }

  match = input.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);

  if (match) {
    return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, "0"),
    String(parsed.getDate()).padStart(2, "0")
  ].join("-");
}

/* =========================================================
   LOAD GOOGLE SHEETS DATA
   ========================================================= */

async function loadData() {
  if (!$("results")) return;

  const button = $("refreshBtn");
  if (button) button.disabled = true;

  hideMessage();

  try {
    const response = await fetch(CSV_URL, { cache: "no-store" });

    if (!response.ok) {
      throw new Error("Google Sheets could not be loaded.");
    }

    const csv = await response.text();
    const parsed = parseCSV(csv);

    if (parsed.length < 2) {
      throw new Error("No laboratory records found in the sheet.");
    }

    const headers = parsed[0];

    const columns = {
      tank: findColumn(headers, ["Tank", "Tank No", "Tank Number"]),
      wine: findColumn(headers, ["Wine", "Variety", "Wine Name", "Brand"]),
      date: findColumn(headers, ["Analysis Date", "Date", "Testing Date"]),
      volume: findColumn(headers, ["Volume", "Volume (L)", "Quantity"]),
      vintage: findColumn(headers, ["Vintage", "Year"]),
      alcohol: findColumn(headers, ["Alcohol", "ALC", "Alcohol %"]),
      ta: findColumn(headers, ["TA", "Total Acidity"]),
      ph: findColumn(headers, ["pH", "PH"]),
      fso2: findColumn(headers, ["FSO2", "Free SO2", "Free Sulphur Dioxide"]),
      tso2: findColumn(headers, ["TSO2", "Total SO2", "Total Sulphur Dioxide"])
    };

    allRows = parsed.slice(1).map(cells => ({
      tank: columns.tank >= 0 ? cells[columns.tank] : "",
      wine: columns.wine >= 0 ? cells[columns.wine] : "",
      date: columns.date >= 0 ? cells[columns.date] : "",
      dateISO: columns.date >= 0 ? dateValue(cells[columns.date]) : null,
      volume: columns.volume >= 0 ? cells[columns.volume] : "",
      vintage: columns.vintage >= 0 ? cells[columns.vintage] : "",
      alcohol: columns.alcohol >= 0 ? cells[columns.alcohol] : "",
      ta: columns.ta >= 0 ? cells[columns.ta] : "",
      ph: columns.ph >= 0 ? cells[columns.ph] : "",
      fso2: columns.fso2 >= 0 ? cells[columns.fso2] : "",
      tso2: columns.tso2 >= 0 ? cells[columns.tso2] : ""
    })).filter(record => {
      const tank = record.tank.trim();
      return tank && tank !== "0";
    });

    render();

    if ($("updatedAt")) {
      $("updatedAt").textContent =
        "Last updated: " + new Date().toLocaleString();
    }

    if ($("status")) {
      $("status").hidden = false;
      $("status").textContent = "Data loaded";
    }

  } catch (error) {
    showMessage(error.message || "Unable to load data.", "error");

    if ($("results")) {
      $("results").innerHTML =
        '<p class="muted">Unable to load laboratory analysis.</p>';
    }
  } finally {
    if (button) button.disabled = false;
  }
}

/* =========================================================
   FILTER DATA
   ========================================================= */

function getFilteredRows() {
  const search = ($("searchInput")?.value || "").toLowerCase().trim();
  const selectedDate = $("dateFilter")?.value || "";

  return allRows.filter(row => {
    const matchesSearch =
      !search ||
      row.tank.toLowerCase().includes(search) ||
      row.wine.toLowerCase().includes(search);

    const matchesDate =
      !selectedDate ||
      (row.dateISO && row.dateISO >= selectedDate);

    return matchesSearch && matchesDate;
  });
}

/* =========================================================
   TABLE RENDERING
   ========================================================= */

function renderTable(rows) {
  if (!rows.length) {
    return '<p class="muted">No matching laboratory records found.</p>';
  }

  const columns = [
    ["Tank", "tank"],
    ["Wine", "wine"],
    ["Date", "date"],
    ["Volume", "volume"],
    ["Vintage", "vintage"],
    ["Alcohol", "alcohol"],
    ["TA", "ta"],
    ["pH", "ph"],
    ["FSO2", "fso2"],
    ["TSO2", "tso2"]
  ];

  const head = columns.map(([label]) =>
    `<th>${escapeHTML(label)}</th>`
  ).join("");

  const body = rows.map(row => `
    <tr>
      ${columns.map(([, key]) =>
        `<td>${escapeHTML(row[key])}</td>`
      ).join("")}
    </tr>
  `).join("");

  return `
    <div class="app-table-wrap">
      <table class="app-table">
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  `;
}

/* =========================================================
   GROUPED VIEW
   ========================================================= */

function renderGrouped(rows, mode) {
  if (mode === "none") {
    return renderTable(rows);
  }

  const groups = new Map();

  rows.forEach(row => {
    const key = mode === "tank"
      ? row.tank || "Unknown tank"
      : row.wine || "Unknown wine";

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });

  if (!groups.size) {
    return '<p class="muted">No matching records found.</p>';
  }

  return Array.from(groups.entries()).map(([name, records]) => `
    <section class="analysis-group">
      <h3>${escapeHTML(mode === "tank" ? "Tank " + name : name)}</h3>
      ${renderTable(records)}
    </section>
  `).join("");
}

/* =========================================================
   MAIN RENDER
   ========================================================= */

function render() {
  if (!$("results")) return;

  filteredRows = getFilteredRows();

  const mode = $("viewMode")?.value || "tank";

  $("results").innerHTML = renderGrouped(filteredRows, mode);

  if ($("rowCount")) {
    $("rowCount").textContent = filteredRows.length;
  }

  const groups = new Set(
    filteredRows.map(row =>
      mode === "wine" ? row.wine : row.tank
    ).filter(Boolean)
  );

  if ($("groupCount")) {
    $("groupCount").textContent =
      mode === "none" ? "—" : groups.size;
  }

  const dates = filteredRows
    .map(row => row.dateISO)
    .filter(Boolean)
    .sort();

  if ($("latestDate")) {
    $("latestDate").textContent =
      dates.length ? dates[dates.length - 1] : "—";
  }
}

/* =========================================================
   APPLICATION START
   ========================================================= */

async function startApp() {
  createLoginScreen();

  if (!initializeSupabase()) return;

  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session) {
      currentUser = data.session.user;

      const { data: profile, error: profileError } =
        await supabaseClient
          .from("profiles")
          .select("user_id, username, display_name, role, active, must_change_password")
          .eq("user_id", currentUser.id)
          .maybeSingle();

      if (profileError) throw profileError;

      if (profile && profile.active) {
        currentProfile = profile;
        createDashboard();
      } else {
        await supabaseClient.auth.signOut();
      }
    }
  } catch (error) {
    showMessage(error.message || "Unable to check login session.", "error");
  }
}

document.addEventListener("DOMContentLoaded", startApp);
