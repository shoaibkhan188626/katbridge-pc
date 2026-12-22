import React, { useState } from "react";
import { Info, Network, SlidersHorizontal } from "lucide-react";
import { useKat } from "@/App";
import { invoke, store } from "@/lib/bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared";

const SETTINGS = [
  ["launchAtStartup", "Launch at startup", "Start with Windows, minimized to the tray", false],
  ["startMinimized", "Start minimized", "Open hidden in the system tray", false],
  [
    "closeToTray",
    "Close button hides to the tray",
    "KatBridge keeps running; quit from the tray menu",
    true,
  ],
  ["autoStartBridge", "Auto-start PC bridge", "Start kat-bridge.js hidden when the app opens", true],
];

function SettingRow({ title, desc, children, first }) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 px-[18px] py-[15px]",
        !first && "border-t border-border"
      )}
    >
      <div className="flex-1">
        <b className="block text-[13.5px] font-semibold">{title}</b>
        <span className="text-[12.5px] text-muted-foreground">{desc}</span>
      </div>
      {children}
    </div>
  );
}

function GroupLabel({ children }) {
  return <p className="mt-5 mb-[9px] ml-0.5 text-[13px] font-semibold text-muted-foreground first:mt-0">{children}</p>;
}

export default function SettingsView() {
  const { act, ps, poll, toast, phoneUrl, pcUrl, setPhoneUrl, setPcUrl } = useKat();
  const [values, setValues] = useState(() =>
    Object.fromEntries(SETTINGS.map(([key, , , def]) => [key, store.get(key, def)]))
  );
  const [phoneDraft, setPhoneDraft] = useState(phoneUrl);
  const [pcDraft, setPcDraft] = useState(pcUrl);

  function toggle(key, on) {
    setValues((v) => ({ ...v, [key]: on }));
    store.set(key, on);
    if (key === "closeToTray") invoke("set_close_to_tray", { on }).catch(() => {});
    if (key === "launchAtStartup") {
      act("Startup setting", async () => {
        await ps(
          on
            ? "New-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name KatBridge -Value ('\"'+$env:LOCALAPPDATA+'\\KatBridge\\KatBridge.exe\"') -Force | Out-Null; 'on'"
            : "Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name KatBridge -ErrorAction SilentlyContinue; 'off'"
        );
        return on ? "Launch at startup on" : "Launch at startup off";
      });
    } else {
      toast(on ? "On" : "Off");
    }
  }

  function applyUrls() {
    const phone = phoneDraft.trim().replace(/\/$/, "");
    const pc = pcDraft.trim().replace(/\/$/, "");
    setPhoneUrl(phone);
    setPcUrl(pc);
    store.set("phoneUrl", phone);
    store.set("pcUrl", pc);
    toast("Bridge addresses saved");
    setTimeout(poll, 50);
  }

  return (
    <>
      <PageHeader title="Settings" sub="How KatBridge starts and behaves in the background." />

      <GroupLabel>General</GroupLabel>
      <Card hover={false} className="mb-5 gap-0 overflow-hidden py-0">
        <CardHeader className="sr-only">
          <CardTitle>
            <SlidersHorizontal /> General
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {SETTINGS.map(([key, title, desc], i) => (
            <SettingRow key={key} title={title} desc={desc} first={i === 0}>
              <Switch checked={!!values[key]} onCheckedChange={(on) => toggle(key, on)} />
            </SettingRow>
          ))}
        </CardContent>
      </Card>

      <GroupLabel>Bridges</GroupLabel>
      <Card hover={false} className="mb-5 gap-0 overflow-hidden py-0">
        <CardHeader className="sr-only">
          <CardTitle>
            <Network /> Bridges
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <SettingRow title="Phone bridge" desc="KatBridge Android over Tailscale" first>
            <Input
              className="w-[250px]"
              value={phoneDraft}
              onChange={(e) => setPhoneDraft(e.target.value)}
            />
          </SettingRow>
          <SettingRow title="PC bridge" desc="kat-bridge.js on this PC">
            <Input
              className="w-[250px]"
              value={pcDraft}
              onChange={(e) => setPcDraft(e.target.value)}
            />
          </SettingRow>
          <SettingRow title="Apply bridge addresses" desc="Saved on this PC">
            <Button variant="default" onClick={applyUrls}>
              Apply
            </Button>
          </SettingRow>
          <SettingRow
            title="PC bridge recovery"
            desc="Start or stop kat-bridge.js on this PC if it is not answering"
          >
            <div className="flex gap-2">
              <Button
                onClick={() =>
                  act("Bridge start requested", async () => {
                    await ps(
                      "$dir=Join-Path $env:LOCALAPPDATA 'KatBridge'; $js=Join-Path $dir 'kat-bridge.js'; " +
                        "$listen=Get-NetTCPConnection -LocalPort 8788 -State Listen -ErrorAction SilentlyContinue; " +
                        "if($listen){'already running'} elseif(Test-Path $js){ Start-Process -FilePath 'node.exe' " +
                        "-ArgumentList ('\"' + $js + '\"') -WorkingDirectory $dir -WindowStyle Hidden; 'started hidden' } " +
                        "else { 'kat-bridge.js not found' }"
                    );
                    setTimeout(poll, 1200);
                    return "PC bridge started (hidden, no window)";
                  })
                }
              >
                Start bridge
              </Button>
              <Button
                onClick={() =>
                  act("Bridge stop requested", async () => {
                    await ps(
                      "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object {$_.CommandLine -like '*kat-bridge*'} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }; 'stopped'"
                    );
                    setTimeout(poll, 800);
                    return "PC bridge stop requested";
                  })
                }
              >
                Stop bridge
              </Button>
            </div>
          </SettingRow>
        </CardContent>
      </Card>

      <GroupLabel>About</GroupLabel>
      <Card hover={false} className="mb-5 gap-0 overflow-hidden py-0">
        <CardHeader className="sr-only">
          <CardTitle>
            <Info /> About
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          <SettingRow
            title="KatBridge PC 2.2.1"
            desc="Tauri · Rust + React + shadcn/ui · Prism/macOS look"
            first
          >
            <span />
          </SettingRow>
        </CardContent>
      </Card>
    </>
  );
}
