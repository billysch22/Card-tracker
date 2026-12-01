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

  renderTotals(shown);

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
    if (c.status === "for sale" && c.asking_price !== null) addTag(tags, "Asking " + dollars(c.asking_price));
    if (c.status === "sold" && c.sold_price !== null) addTag(tags, "Sold " + dollars(c.sold_price));

    row.append(player, details, tags);
    li.append(row);
    list.append(li);
  }
}

// ---- Money helpers ----
function dollars(n) {
  if (n === null || n === undefined) return null;
  return "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function signedDollars(n) {
  return (n < 0 ? "-" : "+") + dollars(Math.abs(n));
}

// Profit on a sold card = sold for - fees - what you paid.
// Only worked out when both "sold for" and "what I paid" are filled in. Blank fees count as $0.
function profit(c) {
  if (c.status !== "sold" || c.sold_price === null || c.paid === null) return null;
  return Number(c.sold_price) - Number(c.sold_fees || 0) - Number(c.paid);
}

// Totals line under the count, for the cards currently showing
function renderTotals(cards) {
  const el = $("totals");
  el.innerHTML = "";
  const paidCards = cards.filter((c) => c.paid !== null);
  const soldCards = cards.filter((c) => c.status === "sold" && c.sold_price !== null);
  const profitCards = cards.filter((c) => profit(c) !== null);
  const sum = (list, f) => list.reduce((t, c) => t + f(c), 0);

  const parts = [];
  if (paidCards.length) parts.push(["Paid", dollars(sum(paidCards, (c) => Number(c.paid)))]);
  if (soldCards.length) parts.push(["Sold", dollars(sum(soldCards, (c) => Number(c.sold_price)))]);
  parts.forEach(([label, value], i) => {
    if (i) el.append(" · ");
    const b = document.createElement("strong");
    b.textContent = value;
    el.append(label + " ", b);
  });
  if (profitCards.length) {
    const p = sum(profitCards, profit);
    el.append(" · Profit ");
    const span = document.createElement("span");
    span.className = p >= 0 ? "gain" : "loss";
    span.textContent = signedDollars(p);
    el.append(span);
  }
  // Be upfront when some sold cards can't be counted
  const missing = cards.filter((c) => c.status === "sold" && profit(c) === null).length;
  if (missing) el.append(` (${missing} sold card${missing === 1 ? "" : "s"} missing a price, not in profit)`);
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

// Tap a card to open its detail screen
$("card-list").addEventListener("click", (e) => {
  const row = e.target.closest(".card-row");
  if (row) openDetail(row.dataset.id);
});

// ============================================================
// CARD DETAIL
// ============================================================
let currentCard = null; // the card being viewed

function openDetail(id) {
  currentCard = allCards.find((c) => c.id === id);
  if (!currentCard) return;
  history.pushState({ screen: "detail" }, "");
  renderDetail();
  showScreen("detail");
}

// Get a temporary link (good for 1 hour) to view a private photo
const photoLinks = {}; // remembers links so we don't ask again every time
async function photoUrl(path) {
  const saved = photoLinks[path];
  if (saved && saved.expires > Date.now()) return saved.url;
  const { data, error } = await db.storage.from("card-photos").createSignedUrl(path, 3600);
  if (error) return null;
  photoLinks[path] = { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 };
  return data.signedUrl;
}

function renderDetail() {
  const c = currentCard;
  $("d-player").textContent = c.player;
  $("d-status").value = c.status;
  setMsg($("detail-msg"), "");

  // Every field. Blank ones show a dash; nothing is filled in for you.
  const rows = [
    ["Year", c.year],
    ["Set", c.set_name],
    ["Card type", c.card_type],
    ["Numbering", c.numbering],
    ["Raw or graded", c.condition === "graded" ? "Graded" : c.condition === "raw" ? "Raw" : null],
  ];
  if (c.condition === "graded") rows.push(["Grade", c.grade]);
  rows.push(
    ["What I paid", dollars(c.paid)]
  );
  if (c.status !== "collection") rows.push(["Asking price", dollars(c.asking_price)]);
  if (c.status === "sold") {
    rows.push(
      ["Sold for", dollars(c.sold_price)],
      ["Sold on", c.sold_date ? new Date(c.sold_date + "T12:00").toLocaleDateString() : null],
      ["Fees & shipping", dollars(c.sold_fees)]
    );
    const p = profit(c);
    rows.push(["Profit", p === null ? null : { text: signedDollars(p), cls: p >= 0 ? "gain" : "loss" }]);
  }
  rows.push(
    ["Notes", c.notes],
    ["Added", new Date(c.created_at).toLocaleDateString()]
  );

  const dl = $("d-fields");
  dl.innerHTML = "";
  for (const [label, value] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    if (value === null || value === "") {
      dd.textContent = "—";
      dd.className = "blank";
    } else if (typeof value === "object") {
      dd.textContent = value.text; // e.g. profit, shown green or red
      dd.className = value.cls;
    } else {
      dd.textContent = value;
    }
    dl.append(dt, dd);
  }

  // Photos
  for (const side of ["front", "back"]) {
    const fig = document.querySelector(`.detail-photo[data-side="${side}"]`);
    const link = fig.querySelector("a");
    const empty = fig.querySelector(".no-photo");
    const path = c["photo_" + side];
    link.hidden = true;
    empty.hidden = false;
    empty.textContent = path ? "Loading..." : `No ${side} photo`;
    if (!path) continue;
    photoUrl(path).then((url) => {
      if (currentCard !== c) return; // you moved to another card meanwhile
      if (!url) { empty.textContent = "Photo could not load"; return; }
      link.href = url;
      link.querySelector("img").src = url;
      link.hidden = false;
      empty.hidden = true;
    });
  }
}

// Change status right from the detail screen
$("d-status").addEventListener("change", async () => {
  const newStatus = $("d-status").value;
  setMsg($("detail-msg"), "Saving...");
  const { error } = await db.from("cards").update({ status: newStatus }).eq("id", currentCard.id);
  if (error) {
    $("d-status").value = currentCard.status; // put it back
    setMsg($("detail-msg"), "Could not change status: " + error.message, "error");
    return;
  }
  currentCard.status = newStatus;
  const inList = allCards.find((x) => x.id === currentCard.id);
  if (inList) inList.status = newStatus;
  renderDetail(); // show or hide the sale rows for the new status
  setMsg($("detail-msg"),
    newStatus === "sold" ? "Status saved. Tap Edit to add what it sold for."
    : newStatus === "for sale" ? "Status saved. Tap Edit to add an asking price."
    : "Status saved.", "ok");
  renderList();
});

// Delete, after asking first
$("delete-btn").addEventListener("click", async () => {
  const c = currentCard;
  if (!confirm(`Delete "${c.player}"?\n\nThis removes the card and its photos for good.`)) return;

  const { error } = await db.from("cards").delete().eq("id", c.id);
  if (error) {
    setMsg($("detail-msg"), "Could not delete: " + error.message, "error");
    return;
  }
  const photos = [c.photo_front, c.photo_back].filter(Boolean);
  if (photos.length) await db.storage.from("card-photos").remove(photos);

  currentCard = null;
  history.back(); // back to the list
  loadCards();
});

// Edit: open the same form used for adding, filled in with this card
$("edit-btn").addEventListener("click", () => {
  const c = currentCard;
  resetForm();
  editingCard = c;
  $("form-title").textContent = "Edit card";
  $("save-btn").textContent = "Save changes";

  $("f-player").value = c.player || "";
  $("f-year").value = c.year || "";
  $("f-set").value = c.set_name || "";
  $("f-type").value = c.card_type || "";
  $("f-numbering").value = c.numbering || "";
  $("f-condition").value = c.condition || "";
  $("grade-wrap").hidden = c.condition !== "graded";
  $("f-grade").value = c.grade || "";
  $("f-paid").value = c.paid === null ? "" : String(c.paid);
  $("f-status").value = c.status;
  $("f-asking").value = c.asking_price === null ? "" : String(c.asking_price);
  $("f-sold-price").value = c.sold_price === null ? "" : String(c.sold_price);
  $("f-sold-date").value = c.sold_date || "";
  $("f-sold-fees").value = c.sold_fees === null ? "" : String(c.sold_fees);
  updateSaleBoxes();
  $("f-notes").value = c.notes || "";

  for (const side of ["front", "back"]) {
    const path = c["photo_" + side];
    if (path) photoUrl(path).then((url) => {
      if (editingCard === c && !chosenPhotos[side] && !removedPhotos[side]) {
        setPhotoPreview(side, null, url);
      }
    });
  }

  history.pushState({ screen: "form" }, "");
  showScreen("form");
});

// ============================================================
// ADD CARD FORM
// ============================================================
let userId = null;                         // set when you sign in
const chosenPhotos = { front: null, back: null };   // photos picked but not uploaded yet
const removedPhotos = { front: false, back: false }; // existing photos you tapped "Remove" on
let editingCard = null; // null = adding a new card; otherwise the card being edited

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
window.addEventListener("popstate", (e) => {
  if (!userId) return;
  const screen = e.state && e.state.screen;
  if (screen === "detail" && currentCard) {
    renderDetail();
    showScreen("detail");
  } else {
    showScreen("list");
  }
});

function resetForm() {
  $("card-form").reset();
  editingCard = null;
  $("form-title").textContent = "Add card";
  $("save-btn").textContent = "Save card";
  $("grade-wrap").hidden = true;
  updateSaleBoxes();
  setMsg($("form-msg"), "");
  for (const side of ["front", "back"]) {
    setPhotoPreview(side, null);
    removedPhotos[side] = false;
  }
}

// Show the sale boxes that fit the status
function updateSaleBoxes() {
  const status = $("f-status").value;
  $("asking-wrap").hidden = status === "collection";
  $("sold-wrap").hidden = status !== "sold";
}
$("f-status").addEventListener("change", updateSaleBoxes);

// Only show the Grade box when "Graded" is picked
$("f-condition").addEventListener("change", () => {
  $("grade-wrap").hidden = $("f-condition").value !== "graded";
});

// ---- Photo pickers ----
function picker(side) {
  return document.querySelector(`.photo-picker[data-side="${side}"]`);
}

// Show a newly picked photo (file), or a saved photo (existingUrl), or nothing
function setPhotoPreview(side, file, existingUrl = null) {
  const p = picker(side);
  const img = p.querySelector(".photo-preview");
  chosenPhotos[side] = file;
  if (img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
  if (file) {
    img.src = URL.createObjectURL(file);
  } else if (existingUrl) {
    img.src = existingUrl;
  } else {
    img.removeAttribute("src");
    p.querySelector(".photo-input").value = "";
  }
  const showing = Boolean(file || existingUrl);
  img.hidden = !showing;
  p.querySelector(".photo-clear").hidden = !showing;
  const label = side === "front" ? "Front photo" : "Back photo";
  p.querySelector(".photo-label").textContent = showing ? "Replace " + label.toLowerCase() : label;
}

for (const side of ["front", "back"]) {
  const p = picker(side);
  p.querySelector(".photo-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhotoPreview(side, file);
      removedPhotos[side] = false;
    }
  });
  p.querySelector(".photo-clear").addEventListener("click", () => {
    setPhotoPreview(side, null);
    removedPhotos[side] = true;
  });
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

  // Money boxes: allow "$45", "45.00", "1,200" or "45 dollars". Blank stays blank.
  const money = (id, label) => {
    const text = val(id);
    if (!text) return null;
    const cleaned = text.replace(/[$,\s]|dollars?/gi, "");
    const n = Number(cleaned);
    if (cleaned === "" || !isFinite(n) || n < 0) {
      throw `${label} should be a number, like 45 or 45.00 (or leave it blank).`;
    }
    return n;
  };

  const status = $("f-status").value;
  let paid, asking_price, sold_price, sold_fees;
  try {
    paid = money("f-paid", "What I paid");
    // Only keep the sale boxes that are showing for this status
    asking_price = status === "collection" ? null : money("f-asking", "Asking price");
    sold_price = status === "sold" ? money("f-sold-price", "Sold for") : null;
    sold_fees = status === "sold" ? money("f-sold-fees", "Fees & shipping") : null;
  } catch (message) {
    return { error: message };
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
      status,
      asking_price,
      sold_price,
      sold_date: status === "sold" ? val("f-sold-date") : null,
      sold_fees,
      notes: val("f-notes"),
    },
  };
}

// ---- Save (new card or edits) ----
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
  const editing = editingCard;

  // 1. Save the card's text fields
  const query = editing
    ? db.from("cards").update(card).eq("id", editing.id)
    : db.from("cards").insert(card);
  const { data: saved, error: saveError } = await query.select().single();
  if (saveError) {
    $("save-btn").disabled = false;
    setMsg($("form-msg"), "Could not save: " + saveError.message, "error");
    return;
  }

  // 2. Photos: upload new ones, and note old ones to clean up
  let photoProblem = "";
  const photoPaths = {};
  const oldFiles = [];
  for (const side of ["front", "back"]) {
    const oldPath = editing ? editing["photo_" + side] : null;
    if (chosenPhotos[side]) {
      setMsg($("form-msg"), `Uploading ${side} photo...`);
      try {
        photoPaths["photo_" + side] = await uploadPhoto(saved.id, side, chosenPhotos[side]);
        if (oldPath) oldFiles.push(oldPath); // replaced
      } catch (err) {
        photoProblem += ` The ${side} photo did not upload (${err.message || "unknown error"}).`;
      }
    } else if (removedPhotos[side] && oldPath) {
      photoPaths["photo_" + side] = null; // removed
      oldFiles.push(oldPath);
    }
  }
  let finalCard = saved;
  if (Object.keys(photoPaths).length) {
    const { data, error: photoErr } = await db
      .from("cards").update(photoPaths).eq("id", saved.id).select().single();
    if (photoErr) {
      photoProblem += " Could not link photos: " + photoErr.message;
    } else {
      finalCard = data;
      if (oldFiles.length) await db.storage.from("card-photos").remove(oldFiles);
    }
  }

  $("save-btn").disabled = false;
  if (photoProblem) {
    alert("The card was saved." + photoProblem + " You can try the photo again with Edit.");
  }
  if (editing) currentCard = finalCard; // so the detail screen shows the changes
  resetForm();
  history.back(); // back to the detail screen (edit) or the list (add)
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
