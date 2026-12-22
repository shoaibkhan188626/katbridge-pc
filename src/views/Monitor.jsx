import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Cpu,
  FolderOpen,
  HardDrive,
  MemoryStick,
  Network,
  Scissors,
  Smartphone,
  Trophy,
} from "lucide-react";
import { useKat } from "@/App";
import { fmtRate } from "@/lib/bridge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { PageHeader, RowGrow, RowLine, Stat } from "@/components/shared";

export async function pcScreenshot(ps) {
  const out = await ps(
    "Add-Type -AssemblyName System.Windows.Forms,System.Drawing;" +
      "$b=[System.Windows.Forms.SystemInformation]::VirtualScreen;" +
      "$bmp=New-Object System.Drawing.Bitmap $b.Width,$b.Height;" +
      "$g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($b.X,$b.Y,0,0,$bmp.Size);" +
      "$dir=Join-Path $env:USERPROFILE 'Pictures\\KatBridge'; New-Item -ItemType Directory -Force $dir | Out-Null;" +
      "$f=Join-Path $dir ('shot-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.png'); $bmp.Save($f);" +
      "[System.Windows.Forms.Clipboard]::SetImage($bmp); $g.Dispose(); $bmp.Dispose(); $f"
  );
  const path = out.trim().split(/\r?\n/).pop();
  return { path, message: "Screenshot saved" };
}

function Sparkline({ hist, max }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (hist.length < 2) return;
    ctx.beginPath();
    hist.forEach((v, i) => {
      const x = (i / 59) * c.width;
      const y = c.height - Math.min(1, v / max) * (c.height - 6) - 3;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.strokeStyle = "#8B5CF6";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.lineTo(((hist.length - 1) / 59) * c.width, c.height);
    ctx.lineTo(0, c.height);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, "rgba(108,92,231,.4)");
    g.addColorStop(1, "rgba(108,92,231,0)");
    ctx.fillStyle = g;
    ctx.fill();
  }, [hist, max]);
  return <canvas ref={ref} width={430} height={52} className="block h-[52px] w-full" />;
}

export default function MonitorView() {
  const { act, ps, phoneGet, setBadges } = useKat();
  const [mon, setMon] = useState(null);
  const [cpuMeta, setCpuMeta] = useState("—");
  const [net, setNet] = useState(null);
  const [ping, setPing] = useState("—");
  const [cpuHist, setCpuHist] = useState([]);
  const [ramHist, setRamHist] = useState([]);
  const [netHist, setNetHist] = useState([]);
  const [shot, setShot] = useState(null); // {text} | {img}
  const lastNet = useRef(null);

  const pollMonitor = useCallback(async () => {
    try {
      const out = await ps(
        "$cpu=(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average;" +
          "$os=Get-CimInstance Win32_OperatingSystem;" +
          "$ramT=[math]::Round($os.TotalVisibleMemorySize/1MB,1); $ramF=[math]::Round($os.FreePhysicalMemory/1MB,1);" +
          "$disks=Get-PSDrive -PSProvider FileSystem | Where-Object {$_.Used -ne $null} | ForEach-Object {[pscustomobject]@{name=$_.Name;free=[math]::Round($_.Free/1GB,1);used=[math]::Round($_.Used/1GB,1)}};" +
          "$net=Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum;" +
          "$procs=Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 8 | ForEach-Object {[pscustomobject]@{name=$_.ProcessName;mb=[math]::Round($_.WorkingSet64/1MB)}};" +
          "$up=[math]::Round(((Get-Date)-$os.LastBootUpTime).TotalHours,1);" +
          "[pscustomobject]@{cpu=$cpu;ramT=$ramT;ramF=$ramF;disks=@($disks);rx=($net | Where-Object Property -eq ReceivedBytes).Sum;tx=($net | Where-Object Property -eq SentBytes).Sum;procs=@($procs);uptimeH=$up} | ConvertTo-Json -Compress -Depth 4"
      );
      const v = JSON.parse(out.trim());
      const cpu = Math.round(v.cpu || 0);
      const ramUsed = +(v.ramT - v.ramF).toFixed(1);
      const ramPct = Math.round((ramUsed / v.ramT) * 100);
      setMon({ ...v, cpu, ramUsed, ramPct });
      setCpuMeta(cpu > 85 ? "CPU is hot — heavy work is running" : "Healthy");
      setBadges((b) => ({ ...b, monitor: cpu + "%" }));
      const now = Date.now();
      if (lastNet.current) {
        const dt = (now - lastNet.current.t) / 1000;
        const down = Math.max(0, (v.rx - lastNet.current.rx) / dt);
        const up = Math.max(0, (v.tx - lastNet.current.tx) / dt);
        setNet({ down, up });
        setNetHist((h) => [...h, down / 1048576].slice(-60));
      }
      lastNet.current = { rx: v.rx, tx: v.tx, t: now };
      setCpuHist((h) => [...h, cpu].slice(-60));
      setRamHist((h) => [...h, ramPct].slice(-60));
    } catch (e) {
      setCpuMeta("Monitor failed: " + e);
    }
    try {
      const t0 = performance.now();
      await phoneGet("/health");
      setPing(Math.round(performance.now() - t0) + " ms");
    } catch {
      setPing("offline");
    }
  }, [ps, phoneGet, setBadges]);

  useEffect(() => {
    pollMonitor();
    const t = setInterval(pollMonitor, 2000);
    return () => clearInterval(t);
  }, [pollMonitor]);

  return (
    <>
      <PageHeader
        title="System Monitor"
        sub="Live CPU, memory, disk and network for this PC — updates every 2 seconds here."
      />
      <div className="grid gap-[18px] min-[901px]:grid-cols-2">
        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <Cpu className="size-[18px] text-violet-300" /> CPU
            </CardTitle>
            <CardDescription>{cpuMeta}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grad-text text-[34px] font-[750] tracking-[-0.6px]">
              {mon ? mon.cpu + "%" : "—"}
            </div>
            <Progress value={mon?.cpu || 0} className="my-2" />
            <Sparkline hist={cpuHist} max={100} />
          </CardContent>
        </Card>

        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <MemoryStick className="size-[18px] text-violet-300" /> Memory
            </CardTitle>
            <CardDescription>
              {mon ? `${mon.ramPct}% used · ${mon.ramF} GB free` : "—"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grad-text text-[34px] font-[750] tracking-[-0.6px]">
              {mon ? `${mon.ramUsed} / ${mon.ramT} GB` : "—"}
            </div>
            <Progress value={mon?.ramPct || 0} className="my-2" />
            <Sparkline hist={ramHist} max={100} />
          </CardContent>
        </Card>

        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <Network className="size-[18px] text-violet-300" /> Network speed
            </CardTitle>
            <CardDescription>{net ? "All adapters combined · live" : "—"}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-x-11 gap-y-4">
              <Stat label="DOWNLOAD" value={net ? "↓ " + fmtRate(net.down) : "—"} />
              <Stat label="UPLOAD" value={net ? "↑ " + fmtRate(net.up) : "—"} />
              <Stat label="PHONE PING" value={ping} />
            </div>
            <div className="mt-3">
              <Sparkline hist={netHist} max={Math.max(1, ...netHist)} />
            </div>
          </CardContent>
        </Card>

        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <HardDrive className="size-[18px] text-violet-300" /> Disks &amp; uptime
            </CardTitle>
            <CardDescription>{mon ? `Uptime ${mon.uptimeH} hours` : "—"}</CardDescription>
          </CardHeader>
          <CardContent>
            {!mon ? (
              <p className="text-[12.5px] text-muted-foreground">Loading…</p>
            ) : (
              (mon.disks || []).map((d) => {
                const pct = Math.round((d.used / (d.used + d.free)) * 100);
                return (
                  <RowLine key={d.name}>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[13.5px]">Drive {d.name}:</b>
                      <span className="text-xs text-muted-foreground">
                        {d.free} GB free of {(d.used + d.free).toFixed(0)} GB
                      </span>
                      <Progress value={pct} className="mt-2" />
                    </div>
                    <b>{pct}%</b>
                  </RowLine>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Trophy className="size-[18px] text-violet-300" /> Top processes by memory
          </CardTitle>
          <CardDescription>What is eating your 8 GB.</CardDescription>
        </CardHeader>
        <CardContent>
          {!mon ? (
            <p className="text-[12.5px] text-muted-foreground">Loading…</p>
          ) : (
            (mon.procs || []).map((p, i) => (
              <RowLine key={i}>
                <RowGrow title={p.name} />
                <Badge>{p.mb} MB</Badge>
              </RowLine>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Camera className="size-[18px] text-violet-300" /> Screenshot tools
          </CardTitle>
          <CardDescription>
            PC shot saves to Pictures\KatBridge and copies to clipboard. Phone shot needs
            screenshot consent in the Android app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-[9px]">
            <Button
              variant="default"
              onClick={() =>
                act("Screenshot", async () => {
                  const r = await pcScreenshot(ps);
                  setShot({ text: `Saved: ${r.path} · copied to clipboard` });
                  return r.message;
                })
              }
            >
              <Camera /> Capture PC screen
            </Button>
            <Button
              onClick={() =>
                act("Opening folder", async () => {
                  await ps(
                    "New-Item -ItemType Directory -Force (Join-Path $env:USERPROFILE 'Pictures\\KatBridge') | Out-Null; Start-Process explorer (Join-Path $env:USERPROFILE 'Pictures\\KatBridge'); 'ok'"
                  );
                  return "Screenshots folder opened";
                })
              }
            >
              <FolderOpen /> Open screenshots folder
            </Button>
            <Button
              onClick={() =>
                act("Phone screenshot", async () => {
                  const v = await phoneGet("/screenshot");
                  if (!v.ok) throw new Error(v.error || "screenshot failed");
                  const b64 = v.base64 || v.data || "";
                  setShot(
                    b64
                      ? { img: `data:image/png;base64,${b64}` }
                      : { text: `Phone screenshot taken${v.path ? ": " + v.path : ""}` }
                  );
                  return "Phone screenshot captured";
                })
              }
            >
              <Smartphone /> Capture phone screen
            </Button>
            <Button
              onClick={() =>
                act("Snip", async () => {
                  await ps(
                    "(New-Object -ComObject WScript.Shell).SendKeys('+{PRTSC}'); Start-Process 'ms-screenclip:' -ErrorAction SilentlyContinue; 'ok'"
                  );
                  return "Snipping tool is opening";
                })
              }
            >
              <Scissors /> Windows snip (Win+Shift+S)
            </Button>
          </div>
          {shot?.text ? (
            <p className="mt-3 text-[12.5px] text-muted-foreground">{shot.text}</p>
          ) : null}
          {shot?.img ? (
            <img
              src={shot.img}
              alt="Phone screenshot"
              className="mt-3 max-w-full rounded-xl border border-border"
            />
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}
