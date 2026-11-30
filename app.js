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
// Did we arrive from a "set your password" email link?
let settingPassword = window.location.hash.includes("type=recovery");

// Check that the browser lets us save the login on this device
try {
  localStorage.setItem("storageTest", "1");
  localStorage.removeItem("storageTest");
} catch (_) {
  $("storage-warning").hidden = false;
}

// Sign in with email + password
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-btn").disabled = true;
  setMsg($("login-msg"), "Signing in...");
  const { error } = await db.auth.signInWithPassword({
    email: $("login-email").value.trim(),
    password: $("login-password").value,
  });
  $("login-btn").disabled = false;
  if (error) setMsg($("login-msg"), "Could not sign in: " + error.message, "error");
});

// Forgot password: email a link that opens the "Choose a password" screen
$("forgot-btn").addEventListener("click", async () => {
  const email = $("login-email").value.trim();
  if (!email) return setMsg($("login-msg"), "Type your email above first, then tap this again.", "error");
  setMsg($("login-msg"), "Sending...");
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname,
  });
  if (error) setMsg($("login-msg"), "Could not send email: " + error.message, "error");
  else setMsg($("login-msg"), "Check your email for a link to set your password.", "ok");
});

// Save the new password
$("newpass-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("newpass-btn").disabled = true;
  const { error } = await db.auth.updateUser({ password: $("new-password").value });
  $("newpass-btn").disabled = false;
  if (error) return setMsg($("newpass-msg"), "Could not save: " + error.message, "error");
  settingPassword = false;
  $("new-password").value = "";
  alert("Password saved. Use it to sign in on your other devices.");
  showScreen("list");
  loadCards();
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
db.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") settingPassword = true;
  if (session) {
    $("signout-btn").hidden = false;
    if (settingPassword) {
      showScreen("newpass");
    } else if ($("screen-list").hidden) {
      showScreen("list");
      loadCards();
    }
  } else {
    $("signout-btn").hidden = true;
    settingPassword = false;
    $("login-password").value = "";
    setMsg($("login-msg"), "");
    showScreen("login");
  }
});
