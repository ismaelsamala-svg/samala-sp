const $ = id => document.getElementById(id);
let timer;

function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $("toast").hidden = true, 2500);
}

function show(tab) {
  document.querySelectorAll(".tab").forEach(t => t.hidden = t.id !== "t-" + tab);
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.go === tab));
}

function closeChat() {
  $("chat").hidden = $("menu").hidden = $("emojis").hidden = $("files").hidden = true;
  $("text").value = "";
}

document.addEventListener("click", e => {
  const el = e.target.closest("[data-go],[data-step]");
  if (!el) return;
  if (el.dataset.go) show(el.dataset.go);
  else toast("Not connected yet. This arrives in Step " + el.dataset.step + ".");
});

function copyPerson() {
  $("cName").textContent = $("rName").textContent;
  $("cStatus").textContent = $("rStatus").textContent;
  $("cPhoto").src = $("rPhoto").src;
}
new MutationObserver(copyPerson).observe($("rStatus"), { childList: true });

$("openChat").onclick = () => { copyPerson(); $("chat").hidden = false; };
$("back").onclick = closeChat;
$("out").addEventListener("click", () => { closeChat(); show("chats"); });
$("more").onclick = () => $("menu").hidden = !$("menu").hidden;
$("emoji").onclick = () => { $("files").hidden = true; $("emojis").hidden = !$("emojis").hidden; };
$("attach").onclick = () => { $("emojis").hidden = true; $("files").hidden = !$("files").hidden; };

for (const symbol of ["😀", "😂", "😍", "😊", "😢", "😡", "👍", "🙏", "👏", "🔥", "❤️", "🎉"]) {
  const button = document.createElement("button");
  button.className = "alt";
  button.textContent = symbol;
  button.onclick = () => $("text").value += symbol;
  $("emojis").append(button);
}
