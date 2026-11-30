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

// ---- React whenever the user signs in or out ----
db.auth.onAuthStateChange((_event, session) => {
  if (session) {
    $("signout-btn").hidden = false;
    $("user-email").textContent = session.user.email;
    showScreen("list");
  } else {
    $("signout-btn").hidden = true;
    $("login-code").value = "";
    setMsg($("login-msg"), "");
    showScreen("login");
  }
});
