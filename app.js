// ============================================================
// Card Tracker - main app code
// ============================================================

// ---- Connect to Supabase using the values in config.js ----
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Short helper: find an element by its id
const $ = (id) => document.getElementById(id);

// ---- Show one screen and hide the others ----
function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => (s.hidden = true));
  $("screen-" + name).hidden = false;
  window.scrollTo(0, 0);
}

function setMsg(el, text, kind = "") {
  el.textContent = text;
  el.className = "msg " + kind;
}

// ============================================================
// LOGIN
// ============================================================
// Check that the browser lets us save the login on this device
try {
  localStorage.setItem("storageTest", "1");
  localStorage.removeItem("storageTest");
} catch (_) {
  $("storage-warning").hidden = false;
}

// Remember the email so it survives the page reloading while you check Mail
try { $("login-email").value = localStorage.getItem("loginEmail") || ""; } catch (_) {}

// Step A: send the magic link / code email
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const loginEmail = $("login-email").value.trim();
  try { localStorage.setItem("loginEmail", loginEmail); } catch (_) {}
  const btn = $("send-btn");
  btn.disabled = true;
  setMsg($("login-msg"), "Sending...");

  const { error } = await db.auth.signInWithOtp({
    email: loginEmail,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });

  btn.disabled = false;
  if (error) {
    setMsg($("login-msg"), "Could not send email: " + error.message, "error");
  } else {
    setMsg($("login-msg"), "Email sent to " + loginEmail + ". Check your inbox.", "ok");
  }
});

// Step B (optional): type the code from the email instead of tapping the link
$("code-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = $("login-email").value.trim();
  const token = $("login-code").value.replace(/\s/g, "");
  if (!email) return setMsg($("login-msg"), "Type your email above first.", "error");
  if (!token) return setMsg($("login-msg"), "Type the code from the email.", "error");
  $("code-btn").disabled = true;
  setMsg($("login-msg"), "Checking code...");
  const { error } = await db.auth.verifyOtp({ email, token, type: "email" });
  $("code-btn").disabled = false;
  if (error) setMsg($("login-msg"), "That code didn't work: " + error.message, "error");
});

$("signout-btn").addEventListener("click", async () => {
  await db.auth.signOut();
});

// ============================================================
// COLLECTION LIST
// ============================================================
let allCards = []; // every card, as loaded from Supabase

async function loadCards() {
  setMsg($("list-msg"), "Loading...");
  const { data, error } = await db
    .from("cards")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    setMsg($("list-msg"), "Could not load cards: " + error.message, "error");
    return;
  }
  allCards = data;
  renderList();
}

// Draw the list, using the search box and status filter
function renderList() {
  const search = $("search").value.trim().toLowerCase();
  const status = $("status-filter").value;

  const shown = allCards.filter((c) => {
    if (status !== "all" && c.status !== status) return false;
    if (!search) return true;
    const text = [c.player, c.year, c.set_name, c.card_type, c.numbering,
                  c.grade, c.notes].join(" ").toLowerCase();
    return text.includes(search);
  });

  // Count at the top
  const total = allCards.length;
  $("card-count").textContent =
    shown.length === total
      ? `${total} card${total === 1 ? "" : "s"}`
      : `${shown.length} of ${total} cards`;

  const list = $("card-list");
  list.innerHTML = "";

  if (total === 0) {
    setMsg($("list-msg"), "No cards yet. Tap \"+ Add card\" to add your first one.");
    return;
  }
  setMsg($("list-msg"), shown.length === 0 ? "No cards match." : "");

  for (const c of shown) {
    const li = document.createElement("li");
    const row = document.createElement("button");
    row.type = "button";
    row.className = "card-row";
    row.dataset.id = c.id;

    const player = document.createElement("span");
    player.className = "player";
    player.textContent = c.player;

    // Year and set on one line, only the parts that are filled in
    const details = document.createElement("span");
    details.className = "details";
    details.textContent = [c.year, c.set_name].filter(Boolean).join(" · ");

    const tags = document.createElement("span");
    tags.className = "tags";
    if (c.numbering) addTag(tags, "#" + c.numbering.replace(/^#/, ""));
    if (c.condition === "graded") addTag(tags, c.grade ? c.grade : "Graded");
    if (c.condition === "raw") addTag(tags, "Raw");
    addTag(tags, statusLabel(c.status), "status-" + c.status.replace(" ", "-"));

    row.append(player, details, tags);
    li.append(row);
    list.append(li);
  }
}

function addTag(parent, text, extraClass = "") {
  const t = document.createElement("span");
  t.className = "tag " + extraClass;
  t.textContent = text;
  parent.append(t);
}

function statusLabel(s) {
  return { collection: "Collection", "for sale": "For sale", sold: "Sold" }[s] || s;
}

$("search").addEventListener("input", renderList);
$("status-filter").addEventListener("change", renderList);

// Placeholders: these screens are built in steps 4 and 5
$("add-btn").addEventListener("click", () => alert("The Add card screen comes in step 4."));
$("card-list").addEventListener("click", (e) => {
  const row = e.target.closest(".card-row");
  if (row) alert("The card detail screen comes in step 5.");
});

// ---- React whenever the user signs in or out ----
db.auth.onAuthStateChange((_event, session) => {
  if (session) {
    $("signout-btn").hidden = false;
    showScreen("list");
    loadCards();
  } else {
    $("signout-btn").hidden = true;
    $("login-code").value = "";
    setMsg($("login-msg"), "");
    showScreen("login");
  }
});
