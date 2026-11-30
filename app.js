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
  appStarted = true;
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

// Placeholder: the detail screen is built in step 5
$("card-list").addEventListener("click", (e) => {
  const row = e.target.closest(".card-row");
  if (row) alert("The card detail screen comes in step 5.");
});

// ============================================================
// ADD CARD FORM
// ============================================================
let userId = null;                         // set when you sign in
const chosenPhotos = { front: null, back: null }; // photos picked but not uploaded yet

// Open the form (from the "+ Add card" button)
$("add-btn").addEventListener("click", () => {
  resetForm();
  history.pushState({ screen: "form" }, "");
  showScreen("form");
});

// Back button and the iPhone back-swipe both return to the list
document.querySelectorAll(".back-btn").forEach((b) =>
  b.addEventListener("click", () => history.back())
);
window.addEventListener("popstate", () => {
  if (userId) showScreen("list");
});

function resetForm() {
  $("card-form").reset();
  $("grade-wrap").hidden = true;
  setMsg($("form-msg"), "");
  for (const side of ["front", "back"]) setPhotoPreview(side, null);
}

// Only show the Grade box when "Graded" is picked
$("f-condition").addEventListener("change", () => {
  $("grade-wrap").hidden = $("f-condition").value !== "graded";
});

// ---- Photo pickers ----
function picker(side) {
  return document.querySelector(`.photo-picker[data-side="${side}"]`);
}

function setPhotoPreview(side, file) {
  const p = picker(side);
  const img = p.querySelector(".photo-preview");
  chosenPhotos[side] = file;
  if (img.src) URL.revokeObjectURL(img.src);
  if (file) {
    img.src = URL.createObjectURL(file);
    img.hidden = false;
  } else {
    img.removeAttribute("src");
    img.hidden = true;
    p.querySelector(".photo-input").value = "";
  }
  p.querySelector(".photo-clear").hidden = !file;
}

for (const side of ["front", "back"]) {
  const p = picker(side);
  p.querySelector(".photo-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) setPhotoPreview(side, file);
  });
  p.querySelector(".photo-clear").addEventListener("click", () => setPhotoPreview(side, null));
}

// Shrink a photo to max 1600px wide/tall and save as JPEG (faster upload, less storage)
function shrinkPhoto(file, maxSize = 1600) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(); };
    img.src = url;
  });
}

// Upload one photo to your private folder. Returns its storage path.
async function uploadPhoto(cardId, side, file) {
  let blob;
  try { blob = await shrinkPhoto(file); }
  catch (_) { blob = file; } // if shrinking fails, upload the original
  const ext = blob.type === "image/jpeg" ? "jpg" : (file.name.split(".").pop() || "jpg");
  const path = `${userId}/${cardId}-${side}-${Date.now()}.${ext}`;
  const { error } = await db.storage
    .from("card-photos")
    .upload(path, blob, { contentType: blob.type || "image/jpeg" });
  if (error) throw error;
  return path;
}

// ---- Read the form. Blank boxes become empty (null), never made up. ----
function readForm() {
  const val = (id) => {
    const v = $(id).value.trim();
    return v === "" ? null : v;
  };

  const player = val("f-player");
  if (!player) return { error: "Player is required." };

  // "What I paid": allow "$45", "45.00", "1,200" or "45 dollars"
  let paid = null;
  const paidText = val("f-paid");
  if (paidText) {
    const cleaned = paidText.replace(/[$,\s]|dollars?/gi, "");
    paid = Number(cleaned);
    if (cleaned === "" || !isFinite(paid) || paid < 0) {
      return { error: 'What I paid should be a number, like 45 or 45.00 (or leave it blank).' };
    }
  }

  const condition = val("f-condition");
  return {
    card: {
      player,
      year: val("f-year"),
      set_name: val("f-set"),
      card_type: val("f-type"),
      numbering: val("f-numbering"),
      condition,
      grade: condition === "graded" ? val("f-grade") : null,
      paid,
      status: $("f-status").value,
      notes: val("f-notes"),
    },
  };
}

// ---- Save a new card ----
$("card-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const { card, error } = readForm();
  if (error) {
    setMsg($("form-msg"), error, "error");
    $("form-msg").scrollIntoView({ block: "center" });
    return;
  }

  $("save-btn").disabled = true;
  setMsg($("form-msg"), "Saving...");

  // 1. Save the card
  const { data: saved, error: saveError } = await db
    .from("cards").insert(card).select().single();
  if (saveError) {
    $("save-btn").disabled = false;
    setMsg($("form-msg"), "Could not save: " + saveError.message, "error");
    return;
  }

  // 2. Upload any photos, then save their paths on the card
  let photoProblem = "";
  const photoPaths = {};
  for (const side of ["front", "back"]) {
    if (!chosenPhotos[side]) continue;
    setMsg($("form-msg"), `Uploading ${side} photo...`);
    try {
      photoPaths["photo_" + side] = await uploadPhoto(saved.id, side, chosenPhotos[side]);
    } catch (err) {
      photoProblem += ` The ${side} photo did not upload (${err.message || "unknown error"}).`;
    }
  }
  if (Object.keys(photoPaths).length) {
    const { error: photoErr } = await db.from("cards").update(photoPaths).eq("id", saved.id);
    if (photoErr) photoProblem += " Could not link photos: " + photoErr.message;
  }

  $("save-btn").disabled = false;
  if (photoProblem) {
    alert("The card was saved." + photoProblem + " You can add photos later from the card's page.");
  }
  resetForm();
  history.back(); // back to the list
  loadCards();
});

// ---- React whenever the user signs in or out ----
let appStarted = false; // true once the list has been shown after signing in
db.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") settingPassword = true;
  userId = session ? session.user.id : null;
  if (session) {
    $("signout-btn").hidden = false;
    if (settingPassword) {
      showScreen("newpass");
    } else if (!appStarted) {
      appStarted = true;
      showScreen("list");
      loadCards();
    }
  } else {
    $("signout-btn").hidden = true;
    settingPassword = false;
    appStarted = false;
    $("login-password").value = "";
    setMsg($("login-msg"), "");
    showScreen("login");
  }
});
