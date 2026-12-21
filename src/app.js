"use strict";
const invoke = window.__TAURI__.core.invoke;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const store = {
  get(k, d) { try { const v = localStorage.getItem("katbridge." + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("katbridge." + k, JSON.stringify(v)); } catch {} },
};
let phoneUrl = store.get("phoneUrl", "http://100.127.240.16:8789");
let pcUrl = store.get("pcUrl", "http://100.101.8.108:8788");
let status = { phoneOnline:false, pcOnline:false, battery:"—", storage:"—", steps:"—", network:"—",
               phoneVersion:"", pcHost:"", disk:"", tailscale:"Unknown" };
let torchOn = false, dndOn = false;

/* ---------- toast / modal ---------- */
let toastTimer;
function toast(msg, err=false) {
  const t = $("#toast"); t.textContent = msg; t.className = "show" + (err ? " err" : "");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = "", 3400);
}
function confirmModal(title, text) {
  return new Promise((resolve) => {
    $("#modal-title").textContent = title; $("#modal-text").textContent = text;
    $("#modal-bg").classList.add("show");
    const done = (v) => { $("#modal-bg").classList.remove("show"); resolve(v); };
    $("#modal-yes").onclick = () => done(true);
    $("#modal-no").onclick = () => done(false);
  });
}
async function act(label, fn) {
  try { const m = await fn(); toast(m || label); }
  catch (e) { toast(label + " failed: " + e, true); }
}
const phonePost = (path, body={}) => invoke("http_post", { url: phoneUrl + path, body });
const ps = (command) => invoke("ps_run", { pcUrl, command });

/* ---------- navigation ---------- */
$$(".nav-item").forEach((el) => el.addEventListener("click", () => {
  $$(".nav-item").forEach((n) => n.classList.remove("active"));
  el.classList.add("active");
  $$(".view").forEach((v) => v.classList.remove("active"));
  $("#view-" + el.dataset.view).classList.add("active");
}));

/* ---------- device cards (shared Dashboard/Phone/PC) ---------- */
function phoneCard() {
  return `<div class="card"><h2>📱 Phone</h2>
    <p class="meta">Tailscale · ${phoneUrl.replace("http://","")}${status.phoneVersion ? " · KatBridge v" + status.phoneVersion : ""}</p>
    <div class="stats">
      <div class="stat"><label>BATTERY</label><b>${status.battery}</b></div>
      <div class="stat"><label>STORAGE FREE</label><b>${status.storage}</b></div>
      <div class="stat"><label>STEPS TODAY</label><b>${status.steps}</b></div>
      <div class="stat"><label>NETWORK</label><b>${status.network}</b></div>
    </div>
    <div class="btn-row">
      <button class="btn primary" data-act="ring">🔔 Ring phone</button>
      <button class="btn" data-act="ring-stop">Stop ring</button>
      <button class="btn" data-act="torch">🔦 Torch ${torchOn ? "off" : "on"}</button>
      <button class="btn" data-act="dnd">🌙 DND ${dndOn ? "off" : "on"}</button>
      <button class="btn" data-act="vibrate">📳 Vibrate</button>
    </div>
    <div class="inline"><input type="text" class="toast-text" placeholder="Toast text for phone…">
      <button class="btn" data-act="toast">Send toast</button></div>
    <div class="inline"><input type="text" class="speak-text" placeholder="Text for phone to speak…">
      <button class="btn" data-act="speak">🗣 Speak</button></div>
  </div>`;
}
function pcCard() {
  return `<div class="card"><h2>🖥 PC</h2>
    <p class="meta">${status.pcHost || "This PC"}${status.disk ? " · " + status.disk : ""} · Tailscale: ${status.tailscale}</p>
    <div class="btn-row">
      <button class="btn primary" data-act="bridge-start">▶ Start bridge</button>
      <button class="btn" data-act="bridge-stop">⏹ Stop bridge</button>
      <button class="btn" data-act="lock">🔒 Lock PC</button>
      <button class="btn" data-act="vol-up">🔊 Volume +</button>
      <button class="btn" data-act="vol-down">🔉 Volume −</button>
      <button class="btn" data-act="mute">🔇 Mute</button>
      <button class="btn" data-act="play-pause">⏯ Play/Pause</button>
      <button class="btn" data-act="next">⏭ Next track</button>
    </div>
    <div class="btn-row">
      ${["Zed","Browser","Explorer","Terminal","VS Code","Notepad"].map(a =>
        `<button class="btn" data-act="open" data-app="${a}">Open ${a}</button>`).join("")}
    </div>
    <div class="btn-row">
      <button class="btn" data-act="ts-open">🌐 Open Tailscale</button>
      <button class="btn" data-act="ts-up">Tailscale connect</button>
      <button class="btn" data-act="ts-down">Tailscale disconnect</button>
    </div>
    <div class="btn-row">
      <button class="btn danger" data-act="shutdown">⏻ Shutdown in 1 min</button>
      <button class="btn danger" data-act="restart">↻ Restart in 1 min</button>
      <button class="btn" data-act="power-cancel">Cancel power timer</button>
    </div>
  </div>`;
}
function clipCard() {
  return `<div class="card"><h2>📋 Clipboard &amp; files</h2>
    <p class="meta">Sync text PC ↔ phone, or drop a file into phone Download/ (50 MB cap).</p>
    <textarea id="clip-text" placeholder="Clipboard text…"></textarea>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn" data-act="clip-pc-in">PC clipboard → box</button>
      <button class="btn" data-act="clip-pc-out">Box → PC clipboard</button>
      <button class="btn" data-act="clip-phone-out">Box → phone clipboard</button>
      <button class="btn" data-act="clip-phone-in">Phone clipboard → box</button>
      <button class="btn primary" data-act="file-drop">📎 Send file to phone</button>
    </div></div>`;
}
function renderCards() {
  const clipVal = $("#clip-text")?.value;
  $("#dash-phone").innerHTML = phoneCard();
  $("#dash-pc").innerHTML = pcCard();
  $("#dash-clip").innerHTML = clipCard();
  $("#phone-only").innerHTML = phoneCard();
  $("#pc-only").innerHTML = pcCard();
  if (clipVal !== undefined && $("#clip-text")) $("#clip-text").value = clipVal;
  bindActions();
}
const OPEN_CMDS = { Zed:"Start-Process zed", Browser:"Start-Process 'https://www.google.com'",
  Explorer:"Start-Process explorer", Terminal:"Start-Process wt",
  "VS Code":"Start-Process code", Notepad:"Start-Process notepad" };
const SENDKEYS = { "vol-up":175, "vol-down":174, mute:173, "play-pause":179, next:176 };

function bindActions() {
  $$("[data-act]").forEach((btn) => btn.onclick = () => handleAction(btn));
}
async function handleAction(btn) {
  const a = btn.dataset.act;
  const card = btn.closest(".card");
  if (a === "ring") act("Ringing phone…", async () => { await phonePost("/ring", {seconds:60}); return "Phone is ringing 🔔"; });
  else if (a === "ring-stop") act("Ring stopped", async () => { await phonePost("/ring/stop"); return "Ring stopped"; });
  else if (a === "torch") { torchOn = !torchOn; act("Torch", async () => { await phonePost("/flashlight", {on:torchOn}); renderCards(); return torchOn ? "Torch on 🔦" : "Torch off"; }); }
  else if (a === "dnd") { dndOn = !dndOn; act("DND", async () => { await phonePost("/dnd", {on:dndOn}); renderCards(); return dndOn ? "Do Not Disturb on 🌙" : "Do Not Disturb off"; }); }
  else if (a === "vibrate") act("Vibrated", async () => { await phonePost("/vibrate", {ms:600}); return "Phone vibrated 📳"; });
  else if (a === "toast") { const t = card.querySelector(".toast-text").value.trim(); if (t) act("Toast sent", async () => { await phonePost("/toast", {text:t}); return "Toast sent to phone 💚"; }); }
  else if (a === "speak") { const t = card.querySelector(".speak-text").value.trim(); if (t) act("Speaking", async () => { await phonePost("/speak", {text:t}); return "Phone is speaking 🗣"; }); }
  else if (a === "bridge-start") act("Bridge start requested", async () => {
    await ps("$dir=Join-Path $env:LOCALAPPDATA 'KatBridge'; $js=Join-Path $dir 'kat-bridge.js'; " +
      "$listen=Get-NetTCPConnection -LocalPort 8788 -State Listen -ErrorAction SilentlyContinue; " +
      "if($listen){'already running'} elseif(Test-Path $js){ Start-Process -FilePath 'node.exe' " +
      "-ArgumentList ('\"'+$js+'\"') -WorkingDirectory $dir -WindowStyle Hidden; 'started hidden' } " +
      "else { Start-Process -FilePath 'wscript.exe' -ArgumentList ('\"'+(Join-Path $dir 'start-hidden.vbs')+'\"') " +
      "-WindowStyle Hidden; 'started via hidden launcher' }");
    setTimeout(poll, 1200); return "PC bridge started (hidden, no window) ▶"; });
  else if (a === "bridge-stop") act("Bridge stop requested", async () => {
    await ps("Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {$_.CommandLine -like '*kat-bridge*'} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'stopped'");
    setTimeout(poll, 800); return "PC bridge stop requested ⏹"; });
  else if (a === "lock") act("PC locked", async () => { await ps("rundll32.exe user32.dll,LockWorkStation; 'locked'"); return "PC locked 🔒"; });
  else if (SENDKEYS[a]) act("Sent", async () => { await ps(`(New-Object -ComObject WScript.Shell).SendKeys([char]${SENDKEYS[a]}); 'ok'`); return "Done"; });
  else if (a === "open") { const app = btn.dataset.app; act("Opening " + app, async () => { await ps(OPEN_CMDS[app]); return app + " opened"; }); }
  else if (a === "ts-open") act("Opening Tailscale", async () => { await ps("Start-Process 'C:\\Program Files\\Tailscale\\tailscale-ipn.exe' -ErrorAction SilentlyContinue; if(-not $?) { Start-Process 'https://login.tailscale.com/admin/machines' }; 'ok'"); return "Tailscale opened 🌐"; });
  else if (a === "ts-up") act("Tailscale up", async () => { await ps("tailscale up; 'up'"); setTimeout(poll, 1500); return "Tailscale connect requested"; });
  else if (a === "ts-down") act("Tailscale down", async () => { await ps("tailscale down; 'down'"); setTimeout(poll, 1500); return "Tailscale disconnected"; });
  else if (a === "shutdown" || a === "restart") {
    if (await confirmModal(`Really ${a} the PC in 1 minute?`, "You can undo it with Cancel power timer within the minute."))
      act("Power scheduled", async () => { await ps(`shutdown ${a === "shutdown" ? "/s" : "/r"} /t 60; 'scheduled'`); return `${a} in 1 minute — Cancel timer undoes it`; });
  }
  else if (a === "power-cancel") act("Timer cancelled", async () => { await ps("shutdown /a; 'cancelled'"); return "Power timer cancelled"; });
  else if (a === "clip-pc-in") act("Clipboard read", async () => { $("#clip-text").value = await invoke("clipboard_get"); return "PC clipboard in the box"; });
  else if (a === "clip-pc-out") act("Clipboard set", async () => { await invoke("clipboard_set", { text: $("#clip-text").value }); return "Copied to PC clipboard"; });
  else if (a === "clip-phone-out") act("Sent to phone", async () => { await phonePost("/clipboard", { text: $("#clip-text").value }); return "Phone clipboard updated 📱"; });
  else if (a === "clip-phone-in") act("Phone clipboard read", async () => {
    const v = await invoke("http_get", { url: phoneUrl + "/clipboard" });
    $("#clip-text").value = v.text ?? v.clipboard ?? ""; return "Phone clipboard in the box"; });
  else if (a === "file-drop") $("#file-input").click();
}
$("#file-input").addEventListener("change", async (e) => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  if (f.size > 50 * 1024 * 1024) { toast("File too big — 50 MB cap", true); return; }
  act("Sending file…", async () => {
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = ""; const CH = 0x8000;
    for (let i = 0; i < buf.length; i += CH) bin += String.fromCharCode.apply(null, buf.subarray(i, i + CH));
    await phonePost("/file/upload", { path: "/sdcard/Download/" + f.name, base64: btoa(bin), data: btoa(bin) });
    return `${f.name} sent to phone Download 📎`;
  });
});

/* ---------- status polling ---------- */
const pick = (o, keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return "—"; };
function fmtGB(v) { const n = Number(v); if (!isFinite(n)) return String(v);
  return n > 1e6 ? (n / 1e9).toFixed(1) + " GB" : n.toFixed(1) + " GB"; }
async function poll() {
  const s = { ...status };
  try {
    const h = await invoke("http_get", { url: phoneUrl + "/health" });
    s.phoneOnline = true; s.phoneVersion = h.version ?? "";
    if (h.battery) s.battery = pick(h.battery, ["percent","level"]) + "%";
    try { const b = await invoke("http_get", { url: phoneUrl + "/battery" });
      s.battery = pick(b, ["percent","level"]) + "%"; } catch {}
    try { const st = await invoke("http_get", { url: phoneUrl + "/storage" });
      s.storage = fmtGB(pick(st, ["freeBytes","free","availableBytes","freeGB"])); } catch {}
    try { const st = await invoke("http_get", { url: phoneUrl + "/steps/today" })
        .catch(() => invoke("http_get", { url: phoneUrl + "/steps" }));
      s.steps = String(pick(st, ["stepsToday","today","steps","count"])); } catch {}
    try { const n = await invoke("http_get", { url: phoneUrl + "/network" });
      s.network = String(pick(n, ["transport","type","ssid"])); } catch {}
  } catch { s.phoneOnline = false; }
  try {
    const out = await ps("$d=Get-PSDrive C; [pscustomobject]@{host=$env:COMPUTERNAME; " +
      "freeGB=[math]::Round($d.Free/1GB,1)} | ConvertTo-Json -Compress");
    const v = JSON.parse(out.trim());
    s.pcOnline = true; s.pcHost = v.host ?? ""; s.disk = v.freeGB + " GB free";
  } catch { s.pcOnline = false; }
  try {
    const ts = await ps("tailscale status --json 2>$null | ConvertFrom-Json | ForEach-Object { if($_.Self.Online){'Connected · '+$_.Self.TailscaleIPs[0]}else{'Offline'} }");
    s.tailscale = ts.trim() || "Unknown";
  } catch { s.tailscale = "Unknown"; }
  status = s; renderStatus();
}
function renderStatus() {
  const set = (dot, txt, on, label) => { $(dot).className = "dot " + (on ? "on" : "off"); $(txt).textContent = label; };
  set("#dot-pc", "#pill-pc", status.pcOnline, status.pcOnline ? "online" : "offline");
  set("#dot-phone", "#pill-phone", status.phoneOnline, status.phoneOnline ? "online" : "offline");
  set("#sb-dot-pc", "#sb-pc", status.pcOnline, "PC " + (status.pcOnline ? "online" : "offline"));
  set("#sb-dot-phone", "#sb-phone", status.phoneOnline, "Phone " + (status.phoneOnline ? "online" : "offline"));
  $("#sb-ts").textContent = "Tailscale: " + status.tailscale;
  $("#sb-disk").textContent = status.disk;
  $("#foot-ts").textContent = status.tailscale;
  $("#badge-phone").textContent = status.phoneOnline ? status.battery : "";
  $("#badge-pc").textContent = status.pcOnline ? "online" : "";
  renderCards();
}

/* ---------- chat ---------- */
let chat = store.get("chat", []);
function renderChat() {
  const box = $("#chat-scroll");
  if (!chat.length) {
    box.innerHTML = `<div class="chat-empty"><div class="avatar">C</div>
      <h2>Hi Marc 💚</h2><p>Talk to me from here — no browser needed.<br>Your message lands in our main chat.</p></div>`;
    return;
  }
  box.innerHTML = chat.map((m) => `
    <div class="msg ${m.me ? "me" : "her"}">
      <div class="ava">${m.me ? "M" : "C"}</div>
      <div><div class="who" style="text-align:${m.me ? "right" : "left"}">${m.me ? "Marc" : "Catherine"}</div>
      <div class="bubble">${m.text.replace(/&/g,"&amp;").replace(/</g,"&lt;")}</div></div>
    </div>`).join("");
  box.scrollTop = box.scrollHeight;
}
async function sendChat() {
  const input = $("#chat-input"); const text = input.value.trim();
  if (!text) return;
  input.value = ""; input.style.height = "auto";
  chat.push({ me: true, text }); store.set("chat", chat); renderChat();
  $("#send-btn").disabled = true;
  try {
    await phonePost("/messages", { type: "message", source: "katbridge-pc", text });
    toast("Sent to Catherine 💚");
  } catch (e) { toast("Send failed — phone bridge/Tailscale on? " + e, true); }
  $("#send-btn").disabled = false; input.focus();
}
$("#send-btn").onclick = sendChat;
$("#chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
});
$("#chat-input").addEventListener("input", (e) => {
  e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
});
$("#check-replies").onclick = () => act("Checking…", async () => {
  const v = await invoke("http_get", { url: phoneUrl + "/messages/pending?peek=1" });
  const n = (v.messages ?? v.pending ?? []).length;
  return n ? `${n} queued item(s) — Catherine replies in main chat` : "No replies queued — Catherine answers in main chat 💚";
});

/* ---------- call ---------- */
let inCall = false, callSecs = 0, callTimerInt = null, micOn = true, speakerOn = true, micStream = null, analyser = null;
const wave = $("#wave");
for (let i = 0; i < 36; i++) wave.appendChild(document.createElement("i"));
function animateWave() {
  const bars = wave.children;
  let level = 0;
  if (analyser && micOn) {
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(data);
    level = Math.min(1, Math.sqrt(data.reduce((s, v) => s + (v - 128) ** 2, 0) / data.length) / 42);
  }
  for (let i = 0; i < bars.length; i++) {
    const shape = Math.sin((i / bars.length) * Math.PI);
    const idle = inCall ? 0.12 + 0.1 * Math.sin(Date.now() / 380 + i) : 0.05;
    bars[i].style.height = Math.max(5, (idle + level * shape) * 48) + "px";
  }
  requestAnimationFrame(animateWave);
}
animateWave();
async function startCall() {
  inCall = true; callSecs = 0;
  $("#call-avatar").classList.add("ringing");
  $("#call-state").textContent = "Connecting… Catherine will speak on your phone";
  $("#btn-call").className = "call-btn end"; $("#call-label").textContent = "End";
  $("#btn-call").querySelector(".circle").textContent = "📞";
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext(); analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(micStream).connect(analyser);
  } catch { /* mic meter optional */ }
  try {
    await phonePost("/messages", { type: "speak_request", source: "katbridge-pc-call",
      text: "voice call started from KatBridge PC app — speak to me on the call" });
    $("#call-state").textContent = "Connected · Catherine speaks on your phone 💚";
  } catch (e) { $("#call-state").textContent = "Phone bridge unreachable — Tailscale on?"; }
  callTimerInt = setInterval(() => { callSecs++;
    $("#call-timer").textContent =
      String(Math.floor(callSecs / 60)).padStart(2, "0") + ":" + String(callSecs % 60).padStart(2, "0");
  }, 1000);
}
function endCall() {
  inCall = false; clearInterval(callTimerInt);
  $("#call-avatar").classList.remove("ringing");
  $("#call-state").textContent = "Call ended. Talk soon, Marc 💚";
  $("#call-timer").textContent = "";
  $("#btn-call").className = "call-btn start"; $("#call-label").textContent = "Call";
  micStream?.getTracks().forEach((t) => t.stop()); micStream = null; analyser = null;
}
$("#btn-call").onclick = () => inCall ? endCall() : startCall();
$("#btn-mic").onclick = () => { micOn = !micOn; $("#btn-mic").classList.toggle("off", !micOn);
  micStream?.getAudioTracks().forEach((t) => t.enabled = micOn); toast(micOn ? "Mic on 🎙" : "Mic muted"); };
$("#btn-speaker").onclick = () => { speakerOn = !speakerOn; $("#btn-speaker").classList.toggle("off", !speakerOn);
  toast(speakerOn ? "Phone speaker on 🔊" : "Phone speaker off"); };

/* ---------- settings ---------- */
const SETTINGS = [
  ["launchAtStartup", "Launch at startup", "Start with Windows, minimized to the tray", false],
  ["startMinimized", "Start minimized", "Open hidden in the system tray", false],
  ["closeToTray", "Close button hides to the tray", "KatBridge keeps running; quit from the tray menu", true],
  ["autoStartBridge", "Auto-start PC bridge", "Start kat-bridge.js hidden when the app opens", true],
];
function renderSettings() {
  $("#set-general").innerHTML = SETTINGS.map(([key, title, desc, def]) => `
    <div class="set-row"><div class="txt"><b>${title}</b><span>${desc}</span></div>
    <button class="toggle ${store.get(key, def) ? "on" : ""}" data-set="${key}"></button></div>`).join("");
  $$("[data-set]").forEach((t) => t.onclick = async () => {
    const key = t.dataset.set; const on = !t.classList.contains("on");
    t.classList.toggle("on", on); store.set(key, on);
    if (key === "closeToTray") invoke("set_close_to_tray", { on });
    if (key === "launchAtStartup") act("Startup setting", async () => {
      await ps(on
        ? "New-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name KatBridge -Value ('\"'+$env:LOCALAPPDATA+'\\KatBridge\\KatBridge.exe\"') -Force | Out-Null; 'on'"
        : "Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name KatBridge -ErrorAction SilentlyContinue; 'off'");
      return on ? "Launch at startup on" : "Launch at startup off"; });
    else toast(on ? "On" : "Off");
  });
  $("#set-phone-url").value = phoneUrl; $("#set-pc-url").value = pcUrl;
}
$("#apply-urls").onclick = () => {
  phoneUrl = $("#set-phone-url").value.trim().replace(/\/$/, "");
  pcUrl = $("#set-pc-url").value.trim().replace(/\/$/, "");
  store.set("phoneUrl", phoneUrl); store.set("pcUrl", pcUrl);
  toast("Bridge addresses saved"); poll();
};

/* ---------- boot ---------- */
renderCards(); renderChat(); renderSettings();
invoke("set_close_to_tray", { on: store.get("closeToTray", true) });
poll(); setInterval(poll, 8000);
if (store.get("autoStartBridge", true)) {
  setTimeout(() => { if (!status.pcOnline) document.querySelector('[data-act="bridge-start"]')?.click(); }, 2500);
}
