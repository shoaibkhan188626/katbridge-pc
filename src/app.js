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
  if (window.onView) window.onView(el.dataset.view);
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
  const cc = $("#clipboard-card"); if (cc) cc.innerHTML = clipCard();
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
  else if (a === "clip-pc-in") act("Clipboard read", async () => { card.querySelector("#clip-text").value = await invoke("clipboard_get"); return "PC clipboard in the box"; });
  else if (a === "clip-pc-out") act("Clipboard set", async () => { await invoke("clipboard_set", { text: card.querySelector("#clip-text").value }); return "Copied to PC clipboard"; });
  else if (a === "clip-phone-out") act("Sent to phone", async () => { await phonePost("/clipboard", { text: card.querySelector("#clip-text").value }); return "Phone clipboard updated 📱"; });
  else if (a === "clip-phone-in") act("Phone clipboard read", async () => {
    const v = await invoke("http_get", { url: phoneUrl + "/clipboard" });
    card.querySelector("#clip-text").value = v.text ?? v.clipboard ?? ""; return "Phone clipboard in the box"; });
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

/* ================= v2.1 features ================= */
const esc = (t) => String(t ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const phoneGet = (path) => invoke("http_get", { url: phoneUrl + path });
const fmtClock = (ts) => new Date(ts).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"numeric", minute:"2-digit" });

/* ---------- Today: weather + salah ---------- */
let salahData = null;
async function loadWeather(force=false) {
  try {
    const w = await phoneGet("/weather" + (force ? "?force=1" : ""));
    $("#wx-temp").textContent = Math.round(w.tempC) + "°C";
    $("#wx-cond").textContent = w.condition || "—";
    $("#wx-feels").textContent = Math.round(w.feelsLikeC) + "°C";
    $("#wx-hum").textContent = w.humidityPct + "%";
    $("#wx-wind").textContent = Math.round(w.windKmh) + " km/h";
    $("#wx-rain").textContent = w.rainChancePct + "%";
    $("#wx-meta").textContent = `${w.place || "Nanded"} · ${Math.round(w.minC)}°–${Math.round(w.maxC)}° today · Open-Meteo via phone`;
    $("#badge-today").textContent = Math.round(w.tempC) + "°";
  } catch { $("#wx-meta").textContent = "Phone offline — weather comes via your phone bridge."; }
}
async function loadSalah() {
  try {
    salahData = await phoneGet("/salah");
    $("#salah-meta").textContent = salahData.method || "Calculated times.";
    renderSalah();
  } catch { $("#salah-count").textContent = "Phone offline — Salah times come via your phone bridge."; }
}
function renderSalah() {
  if (!salahData) return;
  const names = [["fajr","Fajr"],["sunrise","Sunrise"],["dhuhr","Dhuhr"],["asr","Asr"],["maghrib","Maghrib"],["isha","Isha"]];
  const now = Date.now();
  let next = names.find(([k]) => salahData[k + "Ms"] > now);
  const grid = $("#salah-grid");
  grid.innerHTML = names.map(([k,label]) =>
    `<div class="salah-cell ${next && next[0]===k ? "next" : ""}"><label>${label}</label><b>${esc(salahData[k] || "—")}</b></div>`).join("");
  if (!next) { $("#salah-next").textContent = "Fajr tomorrow"; $("#salah-count").textContent = "Isha ho gayi — kal Fajr " + (salahData.fajr || ""); return; }
  const diff = salahData[next[0] + "Ms"] - now;
  const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), sec = Math.floor(diff % 60000 / 1000);
  $("#salah-next").textContent = next[1] + " · " + salahData[next[0]];
  $("#salah-count").textContent = `in ${h ? h + "h " : ""}${m}m ${String(sec).padStart(2,"0")}s`;
}
setInterval(renderSalah, 1000);
$("#wx-refresh").onclick = () => act("Weather refreshed", async () => { await loadWeather(true); return "Weather refreshed 🌤"; });

/* ---------- Quick actions ---------- */
const QUICK = [
  ["🔔","Ring phone","Find my phone", () => phonePost("/ring",{seconds:60})],
  ["🔦","Torch","Phone flashlight", async () => { torchOn=!torchOn; await phonePost("/flashlight",{on:torchOn}); renderCards(); }],
  ["📳","Vibrate","Buzz the phone", () => phonePost("/vibrate",{ms:600})],
  ["🌙","DND","Do not disturb", async () => { dndOn=!dndOn; await phonePost("/dnd",{on:dndOn}); renderCards(); }],
  ["🔒","Lock PC","Lock this computer", () => ps("rundll32.exe user32.dll,LockWorkStation; 'locked'")],
  ["📸","PC screenshot","Save + copy", () => pcScreenshot()],
  ["⏯","Play / pause","Phone music", () => phonePost("/media",{action:"playpause"})],
  ["💬","Message Catherine","Open chat", async () => { document.querySelector('[data-view="chat"]').click(); $("#chat-input").focus(); }],
];
$("#qa-grid").innerHTML = QUICK.map(([i,t,d],idx) =>
  `<button class="qa" data-qa="${idx}"><span class="qi">${i}</span><b>${t}</b><span>${d}</span></button>`).join("");
$$("[data-qa]").forEach(b => b.onclick = () => act(QUICK[b.dataset.qa][1] + " done", async () => { await QUICK[b.dataset.qa][3](); return QUICK[b.dataset.qa][1] + " ✓"; }));

/* ---------- Notes ---------- */
let notesLocal = store.get("notesLocal", []);
async function loadNotes() {
  try {
    const v = await phoneGet("/notes");
    $("#note-source").textContent = "synced with phone";
    $("#notes-meta").textContent = v.count + " note(s) on phone";
    $("#notes-list").innerHTML = (v.notes || []).map(n => `
      <div class="rowline"><div class="grow"><b class="clip-item" style="white-space:pre-wrap">${esc(n.text)}</b><span>${fmtClock(n.ts)}</span></div>
      <button class="btn" data-note-del="${esc(n.id)}">Delete</button></div>`).join("") || "<p class='meta'>No notes yet.</p>";
    $$("[data-note-del]").forEach(b => b.onclick = () => act("Note deleted", async () => {
      await phonePost("/notes/delete", { id: b.dataset.noteDel }); loadNotes(); return "Note deleted"; }));
  } catch {
    $("#note-source").textContent = "phone offline — local only";
    $("#notes-meta").textContent = notesLocal.length + " local note(s)";
    $("#notes-list").innerHTML = notesLocal.map((n,i) => `
      <div class="rowline"><div class="grow"><b style="white-space:pre-wrap">${esc(n.text)}</b><span>${fmtClock(n.ts)} · local</span></div>
      <button class="btn" data-note-ldel="${i}">Delete</button></div>`).join("") || "<p class='meta'>No notes yet.</p>";
    $$("[data-note-ldel]").forEach(b => b.onclick = () => { notesLocal.splice(+b.dataset.noteLdel,1); store.set("notesLocal",notesLocal); loadNotes(); });
  }
}
async function addNote() {
  const text = $("#note-text").value.trim(); if (!text) return;
  $("#note-text").value = "";
  try { await phonePost("/notes", { text }); toast("Note saved on phone 📝"); }
  catch { notesLocal.unshift({ text, ts: Date.now() }); store.set("notesLocal", notesLocal); toast("Phone offline — saved locally"); }
  loadNotes();
}
$("#note-add").onclick = addNote;
$("#note-refresh").onclick = loadNotes;
$("#note-text").addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) addNote(); });

/* ---------- Expenses ---------- */
async function loadExpenses() {
  try {
    const v = await phoneGet("/expenses");
    $("#exp-today").textContent = inr(v.todayTotal);
    $("#exp-month").textContent = inr(v.monthTotal);
    $("#exp-count").textContent = v.monthCount;
    $("#today-spend").textContent = inr(v.todayTotal);
    $("#month-spend").textContent = inr(v.monthTotal);
    $("#exp-meta").textContent = "Month " + v.month + " · synced with phone";
    const rows = (v.recent || []).map(e => `
      <div class="rowline"><div class="grow"><b>${esc(e.note || "Expense")}</b><span>${esc(e.date || "")}</span></div>
      <b>${inr(e.amount)}</b><button class="btn" data-exp-del="${esc(e.id)}">✕</button></div>`).join("");
    $("#exp-list").innerHTML = rows || "<p class='meta'>No expenses yet.</p>";
    $("#today-expenses").innerHTML = (v.recent || []).slice(0,4).map(e =>
      `<div class="rowline"><div class="grow"><b>${esc(e.note || "Expense")}</b><span>${esc(e.date || "")}</span></div><b>${inr(e.amount)}</b></div>`).join("");
    $$("[data-exp-del]").forEach(b => b.onclick = () => act("Expense deleted", async () => {
      await phonePost("/expenses/delete", { id: b.dataset.expDel }); loadExpenses(); return "Deleted"; }));
  } catch { $("#exp-meta").textContent = "Phone offline — expenses live on your phone tracker."; }
}
async function addExpense(amount, note) {
  if (!amount || amount <= 0) { toast("Amount daalo pehle", true); return; }
  await act("Expense added", async () => {
    await phonePost("/expenses", { amount: Number(amount), note: note || "" });
    $("#exp-amount").value = ""; $("#exp-note").value = ""; loadExpenses();
    return inr(amount) + " added 💸"; });
}
$("#exp-add").onclick = () => addExpense($("#exp-amount").value, $("#exp-note").value.trim());
$("#exp-note").addEventListener("keydown", e => { if (e.key === "Enter") $("#exp-add").click(); });
$$("[data-exp-quick]").forEach(b => b.onclick = () => { $("#exp-amount").value = b.dataset.expQuick; $("#exp-note").focus(); });

/* ---------- Habits ---------- */
const HABIT_LABEL = { gym:"🏋 Gym", namaz:"🕌 Namaz", sleep:"😴 Sleep on time", water:"💧 Water", study:"📚 Study", walk:"🚶 Walk" };
async function loadHabits() {
  try {
    const v = await phoneGet("/habits");
    const html = (v.habits || []).map(h => `
      <div class="rowline"><div class="grow"><b>${HABIT_LABEL[h.habit] || esc(h.habit)}</b>
      <span>${h.streak} day streak · ${h.totalDays} total days</span></div>
      <button class="toggle ${h.doneToday ? "on" : ""}" data-habit="${esc(h.habit)}" data-done="${h.doneToday}"></button></div>`).join("");
    $("#habits-list").innerHTML = html || "<p class='meta'>No habits configured on phone.</p>";
    $("#today-habits").innerHTML = html;
    $$("[data-habit]").forEach(t => t.onclick = async () => {
      const done = t.dataset.done !== "true";
      t.classList.toggle("on", done);
      try { await phonePost("/habits", { habit: t.dataset.habit, done }); toast(done ? "Done 🔥 streak badha" : "Unticked"); loadHabits(); }
      catch (e) { toast("Phone offline: " + e, true); loadHabits(); }
    });
  } catch {
    $("#habits-list").innerHTML = "<p class='meta'>Phone offline — habits live on your phone Life tab.</p>";
    $("#today-habits").innerHTML = "<p class='meta'>Phone offline.</p>";
  }
}
$("#habits-refresh").onclick = loadHabits;

/* ---------- Music: phone remote ---------- */
const mediaKey = (action) => act("Phone music", async () => {
  const v = await phonePost("/media", { action });
  $("#phone-music-meta").textContent = v.musicActive ? "Music is playing on phone 🎵" : "No music active on phone right now.";
  return "Sent: " + action; });
$("#pm-play").onclick = () => mediaKey("playpause");
$("#pm-next").onclick = () => mediaKey("next");
$("#pm-prev").onclick = () => mediaKey("prev");
$("#pm-stop").onclick = () => mediaKey("stop");
let volTimer;
$("#pm-vol").addEventListener("input", e => { clearTimeout(volTimer);
  volTimer = setTimeout(() => phonePost("/volume", { level: +e.target.value, stream: "music" }).catch(()=>{}), 180); });

/* ---------- Music: local downloaded files ---------- */
const audio = $("#audio");
let playlist = [], curIdx = -1, shuffle = false, repeat = false, audioCtx = null, vizAnalyser = null;
$("#lp-pick").onclick = () => $("#music-input").click();
$("#music-input").addEventListener("change", e => {
  for (const f of e.target.files) playlist.push({ name: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f), size: f.size });
  e.target.value = ""; renderPlaylist();
  if (curIdx < 0 && playlist.length) playTrack(0);
  toast(playlist.length + " track(s) in playlist 🎵");
});
function renderPlaylist() {
  $("#playlist").innerHTML = playlist.map((t,i) => `
    <div class="rowline track ${i===curIdx ? "playing" : ""}" data-track="${i}">
      <span>${i===curIdx && !audio.paused ? "🎵" : "🎧"}</span>
      <div class="grow"><b>${esc(t.name)}</b><span>${(t.size/1048576).toFixed(1)} MB · downloaded file</span></div>
      <button class="btn" data-track-del="${i}">✕</button></div>`).join("")
    || "<p class='meta' style='margin-top:14px'>Playlist empty — add your downloaded music.</p>";
  $$("[data-track]").forEach(r => r.onclick = e => { if (!e.target.dataset.trackDel) playTrack(+r.dataset.track); });
  $$("[data-track-del]").forEach(b => b.onclick = () => { playlist.splice(+b.dataset.trackDel,1); renderPlaylist(); });
}
function playTrack(i) {
  if (!playlist[i]) return;
  curIdx = i; audio.src = playlist[i].url; audio.play();
  $("#np-title").textContent = playlist[i].name;
  $("#np-meta").textContent = `Track ${i+1} of ${playlist.length} · local file`;
  renderPlaylist(); initViz();
}
const fmtT = s => isFinite(s) ? Math.floor(s/60) + ":" + String(Math.floor(s%60)).padStart(2,"0") : "0:00";
audio.addEventListener("timeupdate", () => {
  $("#np-cur").textContent = fmtT(audio.currentTime);
  if (audio.duration) $("#np-seek").value = Math.round(audio.currentTime / audio.duration * 1000);
});
audio.addEventListener("loadedmetadata", () => $("#np-dur").textContent = fmtT(audio.duration));
audio.addEventListener("play", () => { $("#lp-play").textContent = "⏸"; $("#disc").classList.add("spin"); renderPlaylist(); });
audio.addEventListener("pause", () => { $("#lp-play").textContent = "▶"; $("#disc").classList.remove("spin"); renderPlaylist(); });
audio.addEventListener("ended", () => { if (repeat) { audio.currentTime = 0; audio.play(); } else nextTrack(); });
function nextTrack() { if (!playlist.length) return;
  playTrack(shuffle ? Math.floor(Math.random()*playlist.length) : (curIdx+1) % playlist.length); }
$("#lp-play").onclick = () => { if (curIdx < 0) { if (playlist.length) playTrack(0); else $("#lp-pick").click(); }
  else audio.paused ? audio.play() : audio.pause(); };
$("#lp-next").onclick = nextTrack;
$("#lp-prev").onclick = () => { if (audio.currentTime > 3) audio.currentTime = 0;
  else if (playlist.length) playTrack((curIdx-1+playlist.length) % playlist.length); };
$("#lp-shuffle").onclick = e => { shuffle = !shuffle; e.currentTarget.style.borderColor = shuffle ? "var(--violet)" : ""; toast("Shuffle " + (shuffle?"on 🔀":"off")); };
$("#lp-repeat").onclick = e => { repeat = !repeat; e.currentTarget.style.borderColor = repeat ? "var(--violet)" : ""; toast("Repeat " + (repeat?"on 🔁":"off")); };
$("#lp-clear").onclick = () => { playlist = []; curIdx = -1; audio.pause(); audio.removeAttribute("src");
  $("#np-title").textContent = "No local track loaded"; renderPlaylist(); };
$("#np-seek").addEventListener("input", e => { if (audio.duration) audio.currentTime = e.target.value/1000 * audio.duration; });
$("#lp-vol").addEventListener("input", e => audio.volume = e.target.value/100);
audio.volume = .85;
function initViz() {
  try {
    if (!audioCtx) { audioCtx = new AudioContext();
      vizAnalyser = audioCtx.createAnalyser(); vizAnalyser.fftSize = 128;
      audioCtx.createMediaElementSource(audio).connect(vizAnalyser); vizAnalyser.connect(audioCtx.destination); }
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {}
}
(function drawViz() {
  const c = $("#viz"), ctx = c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height);
  const bars = 56, bw = c.width/bars;
  let data = null;
  if (vizAnalyser && !audio.paused) { data = new Uint8Array(vizAnalyser.frequencyBinCount); vizAnalyser.getByteFrequencyData(data); }
  for (let i=0;i<bars;i++) {
    const v = data ? data[Math.floor(i/bars*data.length*.72)]/255 : .05 + .03*Math.sin(Date.now()/600+i);
    const h = Math.max(3, v*c.height);
    const g = ctx.createLinearGradient(0,c.height,0,c.height-h);
    g.addColorStop(0,"#10B981"); g.addColorStop(1,"#8B5CF6"); ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(i*bw+2, c.height-h, bw-4, h, 3); ctx.fill();
  }
  requestAnimationFrame(drawViz);
})();
renderPlaylist();

/* ---------- Clipboard history ---------- */
let clipHist = store.get("clipHist", []);
function renderClipHist() {
  $("#clip-meta").textContent = clipHist.length + " item(s) · stored only on this PC";
  $("#clip-history").innerHTML = clipHist.map((c,i) => `
    <div class="rowline"><div class="grow"><b class="clip-item">${esc(c.text.slice(0,300))}</b><span>${fmtClock(c.ts)}</span></div>
    <button class="btn" data-clip-copy="${i}">Copy</button>
    <button class="btn" data-clip-phone="${i}">→ Phone</button>
    <button class="btn" data-clip-del="${i}">✕</button></div>`).join("")
    || "<p class='meta'>Copy something anywhere on this PC — it will appear here.</p>";
  $$("[data-clip-copy]").forEach(b => b.onclick = () => act("Copied", async () => {
    await invoke("clipboard_set", { text: clipHist[+b.dataset.clipCopy].text }); return "Copied to PC clipboard 📋"; }));
  $$("[data-clip-phone]").forEach(b => b.onclick = () => act("Sent to phone", async () => {
    await phonePost("/clipboard", { text: clipHist[+b.dataset.clipPhone].text }); return "Phone clipboard updated 📱"; }));
  $$("[data-clip-del]").forEach(b => b.onclick = () => { clipHist.splice(+b.dataset.clipDel,1); store.set("clipHist",clipHist); renderClipHist(); });
}
$("#clip-clear").onclick = () => { clipHist = []; store.set("clipHist",clipHist); renderClipHist(); toast("Clipboard history cleared"); };
setInterval(async () => {
  try {
    const t = await invoke("clipboard_get");
    if (t && t.trim() && clipHist[0]?.text !== t) {
      clipHist = clipHist.filter(c => c.text !== t);
      clipHist.unshift({ text: t.slice(0, 5000), ts: Date.now() });
      clipHist = clipHist.slice(0, 50); store.set("clipHist", clipHist); renderClipHist();
    }
  } catch {}
}, 3000);
renderClipHist();

/* ---------- System monitor + network ---------- */
let monTimer = null, lastNet = null, cpuHist = [], ramHist = [], netHist = [];
function spark(id, hist, max) {
  const c = $(id); if (!c) return; const ctx = c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height); if (hist.length < 2) return;
  ctx.beginPath();
  hist.forEach((v,i) => { const x = i/(59)*c.width, y = c.height - Math.min(1, v/max)* (c.height-6) - 3;
    i ? ctx.lineTo(x,y) : ctx.moveTo(x,y); });
  ctx.strokeStyle = "#8B5CF6"; ctx.lineWidth = 2; ctx.stroke();
  ctx.lineTo((hist.length-1)/59*c.width, c.height); ctx.lineTo(0, c.height); ctx.closePath();
  const g = ctx.createLinearGradient(0,0,0,c.height);
  g.addColorStop(0,"rgba(108,92,231,.4)"); g.addColorStop(1,"rgba(108,92,231,0)");
  ctx.fillStyle = g; ctx.fill();
}
const fmtRate = bps => bps > 1048576 ? (bps/1048576).toFixed(1)+" MB/s" : Math.round(bps/1024)+" KB/s";
async function pollMonitor() {
  try {
    const out = await ps(
      "$cpu=(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average;" +
      "$os=Get-CimInstance Win32_OperatingSystem;" +
      "$ramT=[math]::Round($os.TotalVisibleMemorySize/1MB,1); $ramF=[math]::Round($os.FreePhysicalMemory/1MB,1);" +
      "$disks=Get-PSDrive -PSProvider FileSystem | Where-Object {$_.Used -ne $null} | ForEach-Object {[pscustomobject]@{name=$_.Name;free=[math]::Round($_.Free/1GB,1);used=[math]::Round($_.Used/1GB,1)}};" +
      "$net=Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum;" +
      "$procs=Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 | ForEach-Object {[pscustomobject]@{name=$_.ProcessName;mb=[math]::Round($_.WorkingSet64/1MB)}};" +
      "$up=[math]::Round(((Get-Date)-$os.LastBootUpTime).TotalHours,1);" +
      "[pscustomobject]@{cpu=$cpu;ramT=$ramT;ramF=$ramF;disks=@($disks);rx=($net | Where-Object Property -eq ReceivedBytes).Sum;tx=($net | Where-Object Property -eq SentBytes).Sum;procs=@($procs);uptimeH=$up} | ConvertTo-Json -Compress -Depth 4");
    const v = JSON.parse(out.trim());
    const cpu = Math.round(v.cpu || 0), ramUsed = +(v.ramT - v.ramF).toFixed(1), ramPct = Math.round(ramUsed/v.ramT*100);
    $("#mon-cpu").textContent = cpu + "%"; $("#mon-cpu-bar").style.width = cpu + "%";
    $("#mon-cpu-meta").textContent = cpu > 85 ? "CPU garam hai — heavy kaam chal raha hai" : "Healthy";
    $("#badge-monitor").textContent = cpu + "%";
    $("#mon-ram").textContent = ramUsed + " / " + v.ramT + " GB";
    $("#mon-ram-bar").style.width = ramPct + "%";
    $("#mon-ram-meta").textContent = ramPct + "% used · " + v.ramF + " GB free";
    $("#mon-uptime").textContent = "Uptime " + v.uptimeH + " hours";
    $("#mon-disks").innerHTML = (v.disks||[]).map(d => {
      const pct = Math.round(d.used/(d.used+d.free)*100);
      return `<div class="rowline"><div class="grow"><b>Drive ${esc(d.name)}:</b><span>${d.free} GB free of ${(d.used+d.free).toFixed(0)} GB</span>
        <div class="meter"><i style="width:${pct}%"></i></div></div><b>${pct}%</b></div>`; }).join("");
    $("#mon-procs").innerHTML = (v.procs||[]).map(p =>
      `<div class="rowline"><div class="grow"><b>${esc(p.name)}</b></div><span class="chip">${p.mb} MB</span></div>`).join("");
    const now = Date.now();
    if (lastNet) {
      const dt = (now - lastNet.t)/1000;
      const down = Math.max(0,(v.rx-lastNet.rx)/dt), up = Math.max(0,(v.tx-lastNet.tx)/dt);
      $("#mon-down").textContent = "↓ " + fmtRate(down);
      $("#mon-up").textContent = "↑ " + fmtRate(up);
      $("#mon-net-meta").textContent = "All adapters combined · live";
      netHist.push(down/1048576); netHist = netHist.slice(-60); spark("#spark-net", netHist, Math.max(1,...netHist));
    }
    lastNet = { rx: v.rx, tx: v.tx, t: now };
    cpuHist.push(cpu); cpuHist = cpuHist.slice(-60); spark("#spark-cpu", cpuHist, 100);
    ramHist.push(ramPct); ramHist = ramHist.slice(-60); spark("#spark-ram", ramHist, 100);
  } catch (e) { $("#mon-cpu-meta").textContent = "Monitor failed: " + e; }
  try { const t0 = performance.now(); await phoneGet("/health");
    $("#mon-ping").textContent = Math.round(performance.now()-t0) + " ms"; }
  catch { $("#mon-ping").textContent = "offline"; }
}

/* ---------- Screenshot tools ---------- */
async function pcScreenshot() {
  const out = await ps(
    "Add-Type -AssemblyName System.Windows.Forms,System.Drawing;" +
    "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen;" +
    "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height;" +
    "$g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.X,$b.Y,0,0,$bmp.Size);" +
    "$dir=Join-Path $env:USERPROFILE 'Pictures\\KatBridge'; New-Item -ItemType Directory -Force $dir | Out-Null;" +
    "$f=Join-Path $dir ('shot-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.png'); $bmp.Save($f);" +
    "[System.Windows.Forms.Clipboard]::SetImage($bmp); $g.Dispose(); $bmp.Dispose(); $f");
  const path = out.trim().split(/\r?\n/).pop();
  $("#shot-out").innerHTML = `<p class="meta" style="margin-top:12px">Saved: ${esc(path)} · copied to clipboard 📋</p>`;
  return "Screenshot saved 📸";
}
$("#shot-pc").onclick = () => act("Screenshot", pcScreenshot);
$("#shot-pc-folder").onclick = () => act("Opening folder", async () => {
  await ps("New-Item -ItemType Directory -Force (Join-Path $env:USERPROFILE 'Pictures\\KatBridge') | Out-Null; Start-Process explorer (Join-Path $env:USERPROFILE 'Pictures\\KatBridge'); 'ok'");
  return "Screenshots folder opened 📂"; });
$("#shot-snip").onclick = () => act("Snip", async () => {
  await ps("(New-Object -ComObject WScript.Shell).SendKeys('+{PRTSC}'); Start-Process 'ms-screenclip:' -ErrorAction SilentlyContinue; 'ok'");
  return "Snipping tool khul raha hai ✂"; });
$("#shot-phone").onclick = () => act("Phone screenshot", async () => {
  const v = await phoneGet("/screenshot");
  if (!v.ok) throw new Error(v.error || "screenshot failed");
  const b64 = v.base64 || v.data || "";
  $("#shot-out").innerHTML = b64 ? `<img class="shot-img" src="data:image/png;base64,${b64}">`
    : `<p class="meta" style="margin-top:12px">Phone screenshot taken${v.path ? ": " + esc(v.path) : ""} 📱</p>`;
  return "Phone screenshot captured 📱"; });

/* ---------- view lifecycle ---------- */
let todayLoaded = false;
window.onView = (view) => {
  clearInterval(monTimer); monTimer = null;
  if (view === "monitor") { pollMonitor(); monTimer = setInterval(pollMonitor, 2000); }
  if (view === "today") { $("#today-date").textContent =
      new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"}) + " · weather, Salah and your day at a glance.";
    loadWeather(); loadSalah(); loadHabits(); loadExpenses(); todayLoaded = true; }
  if (view === "notes") loadNotes();
  if (view === "expenses") loadExpenses();
  if (view === "habits") loadHabits();
  if (view === "clipboard") renderClipHist();
  if (view === "music") phoneGet("/health").then(() =>
    $("#phone-music-meta").textContent = "Phone connected — controls whatever is playing there.").catch(() =>
    $("#phone-music-meta").textContent = "Phone offline — local player still works.");
};
/* Warm Today data for sidebar badge */
loadWeather(); loadSalah();
