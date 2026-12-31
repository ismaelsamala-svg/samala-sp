import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut }
  from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc, onSnapshot, writeBatch, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";
import { firebaseConfig, CLOUD_NAME, UPLOAD_PRESET } from "./config.js";

const $ = id => document.getElementById(id);
const say = text => $("msg").textContent = text;
const blank = "icon-192.png";

if (firebaseConfig.apiKey === "PASTE") {
  say("Setup needed: paste your Firebase settings into config.js");
  throw new Error("Missing Firebase config");
}
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let signup = false, busy = false, me = null, other = null;
let stopMe = null, stopOther = null;

function cleanPhone(value) {
  const p = value.replace(/\D/g, "");
  if (!/^[1-9]\d{7,14}$/.test(p)) throw new Error("Start with your country code (no leading 0), e.g. 255712345678");
  return p;
}
const email = phone => phone + "@samalasp.app";

async function upload(file) {
  if (!file.type.startsWith("image/") || file.size > 5e6) throw new Error("Choose an image smaller than 5 MB");
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", UPLOAD_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error("Picture upload failed: " + data.error.message);
  return data.secure_url;
}

async function createProfile(user, name) {
  const phone = user.email.split("@")[0];
  const batch = writeBatch(db);
  batch.set(doc(db, "users", user.uid), { name: name || phone, phone, photo: "", online: true, lastSeen: serverTimestamp() });
  batch.set(doc(db, "phones", phone), { uid: user.uid });
  await batch.commit();
}

// Runs an action, locks the button, and shows any error
async function run(button, action) {
  button.disabled = true;
  say("Please wait…");
  try { await action(); }
  catch (e) {
    const known = {
      "auth/email-already-in-use": "This number already has an account. Log in instead.",
      "auth/invalid-credential": "Wrong phone number or password.",
      "auth/weak-password": "Use at least 6 characters for the password.",
      "auth/network-request-failed": "No internet connection."
    };
    say(known[e.code] || e.message);
  }
  button.disabled = false;
}

$("switch").onclick = () => {
  signup = !signup;
  $("extra").hidden = !signup;
  $("go").textContent = signup ? "Sign up" : "Log in";
  $("switch").textContent = signup ? "I already have an account" : "Create a new account";
  say("");
};

$("go").onclick = () => run($("go"), async () => {
  const phone = cleanPhone($("phone").value), pass = $("pass").value;
  if (!signup) { await signInWithEmailAndPassword(auth, email(phone), pass); return say(""); }
  const name = $("name").value.trim(), file = $("pic").files[0];
  if (!name) throw new Error("Enter your name");
  busy = true;
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email(phone), pass);
    await createProfile(user, name);
    watchMe(user);
    say("Account created");
    if (file) await updateDoc(doc(db, "users", user.uid), { photo: await upload(file) });
  } finally { busy = false; }
});

function watchMe(user) {
  stopMe?.();
  me = user.uid;
  let first = true;
  stopMe = onSnapshot(doc(db, "users", me), snap => {
    const u = snap.data();
    if (!u) return;
    $("myPhoto").src = u.photo || blank;
    $("myPhone").textContent = "+" + u.phone;
    if (first) { $("editName").value = u.name; first = false; }
  }, e => say(e.message));
  $("auth").hidden = true;
  $("home").hidden = false;
  presence(true);
}

onAuthStateChanged(auth, async user => {
  if (user) {
    if (busy) return;
    try {
      if (!(await getDoc(doc(db, "users", user.uid))).exists()) await createProfile(user);
      watchMe(user);
      say("");
    } catch (e) { say(e.message); }
  } else {
    stopMe?.(); stopOther?.();
    me = other = null;
    $("home").hidden = $("result").hidden = true;
    $("auth").hidden = false;
    $("pass").value = "";
    say("");
  }
});

$("save").onclick = () => run($("save"), async () => {
  const name = $("editName").value.trim(), file = $("editPic").files[0];
  if (!name) throw new Error("Enter your name");
  const changes = { name };
  if (file) changes.photo = await upload(file);
  await updateDoc(doc(db, "users", me), changes);
  $("editPic").value = "";
  say("Profile saved");
});

$("findBtn").onclick = () => run($("findBtn"), async () => {
  stopOther?.();
  $("result").hidden = true;
  const found = await getDoc(doc(db, "phones", cleanPhone($("find").value)));
  if (!found.exists()) throw new Error("No account uses that number");
  stopOther = onSnapshot(doc(db, "users", found.data().uid), snap => {
    other = snap.data();
    showOther();
  }, e => say(e.message));
  say("");
});

function showOther() {
  if (!other) return;
  $("result").hidden = false;
  $("rPhoto").src = other.photo || blank;
  $("rName").textContent = other.name;
  const seen = other.lastSeen?.toDate();
  const online = other.online && (!seen || Date.now() - seen < 150000);
  $("rStatus").textContent = online ? "Online" : seen ? "Last seen " + seen.toLocaleString() : "Offline";
}

function presence(online) {
  if (!me) return Promise.resolve();
  return updateDoc(doc(db, "users", me), { online, lastSeen: serverTimestamp() }).catch(() => {});
}
document.addEventListener("visibilitychange", () => presence(!document.hidden));
addEventListener("pagehide", () => presence(false));
setInterval(() => { if (!document.hidden) presence(true); showOther(); }, 60000);

$("out").onclick = () => run($("out"), async () => {
  await presence(false);
  stopMe?.(); stopOther?.();
  await signOut(auth);
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
