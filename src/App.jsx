import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Activity,
  Bell,
  Sun,
  ClipboardList,
  Flame,
  Heart,
  LayoutDashboard,
  Lock,
  MessageCircle,
  Monitor,
  Moon,
  Music,
  NotebookPen,
  Phone,
  PhoneCall,
  Search,
  Settings,
  Smartphone,
  Vibrate,
  Wallet,
  Camera,
  Flashlight,
  Play,
} from "lucide-react";
import { invoke, store, fmtGB, pick } from "@/lib/bridge";
import { cn } from "@/lib/utils";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ChatView from "@/views/Chat";
import CallView from "@/views/Call";
import TodayView from "@/views/Today";
import MusicView from "@/views/Music";
import { NotesView, ExpensesView, HabitsView } from "@/views/Life";
import { DashboardView, PhoneView, PcView } from "@/views/Devices";
import MonitorView from "@/views/Monitor";
import ClipboardView from "@/views/Clipboard";
import SettingsView from "@/views/Settings";

export const KatContext = createContext(null);
export const useKat = () => useContext(KatContext);

const NAV = [
  {
    label: "Catherine",
    items: [
      { id: "chat", label: "Chat", icon: MessageCircle },
      { id: "call", label: "Call", icon: PhoneCall },
    ],
  },
  {
    label: "Life",
    items: [
      { id: "today", label: "Today", icon: Sun, badgeKey: "today" },
      { id: "music", label: "Music", icon: Music },
      { id: "notes", label: "Notes", icon: NotebookPen },
      { id: "expenses", label: "Expenses", icon: Wallet },
      { id: "habits", label: "Habits", icon: Flame },
    ],
  },
  {
    label: "Devices",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "phone", label: "Phone", icon: Smartphone, badgeKey: "phone" },
      { id: "pc", label: "PC", icon: Monitor, badgeKey: "pc" },
      { id: "monitor", label: "Monitor", icon: Activity, badgeKey: "monitor" },
    ],
  },
  {
    label: "Tools",
    items: [
      { id: "clipboard", label: "Clipboard", icon: ClipboardList },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

function StatusDot({ on }) {
  return (
    <span
      className={cn(
        "size-2 shrink-0 rounded-full",
        on ? "bg-emerald-400 shadow-[0_0_6px_#2ECC71]" : "bg-red-400"
      )}
    />
  );
}

export default function App() {
  const [view, setView] = useState("chat");
  const [phoneUrl, setPhoneUrl] = useState(() =>
    store.get("phoneUrl", "http://100.127.240.16:8789")
  );
  const [pcUrl, setPcUrl] = useState(() => store.get("pcUrl", "http://100.101.8.108:8788"));
  const [status, setStatus] = useState({
    phoneOnline: false,
    pcOnline: false,
    battery: "—",
    storage: "—",
    steps: "—",
    network: "—",
    phoneVersion: "",
    pcHost: "",
    disk: "",
    tailscale: "Unknown",
  });
  const [badges, setBadges] = useState({});
  const [torchOn, setTorchOn] = useState(false);
  const [dndOn, setDndOn] = useState(false);
  const [toastState, setToastState] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const toastTimer = useRef(null);
  const confirmResolve = useRef(null);
  const urlsRef = useRef({ phoneUrl, pcUrl });
  urlsRef.current = { phoneUrl, pcUrl };

  const toast = useCallback((msg, err = false) => {
    setToastState({ msg, err });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastState(null), 3400);
  }, []);

  const confirm = useCallback((title, text) => {
    return new Promise((resolve) => {
      confirmResolve.current = resolve;
      setConfirmState({ title, text });
    });
  }, []);

  const closeConfirm = (value) => {
    setConfirmState(null);
    confirmResolve.current?.(value);
    confirmResolve.current = null;
  };

  const act = useCallback(
    async (label, fn) => {
      try {
        const m = await fn();
        toast(m || label);
        return m;
      } catch (e) {
        toast(label + " failed: " + e, true);
      }
    },
    [toast]
  );

  const phoneGet = useCallback(
    (path) => invoke("http_get", { url: urlsRef.current.phoneUrl + path }),
    []
  );
  const phonePost = useCallback(
    (path, body = {}) => invoke("http_post", { url: urlsRef.current.phoneUrl + path, body }),
    []
  );
  const ps = useCallback(
    (command) => invoke("ps_run", { pcUrl: urlsRef.current.pcUrl, command }),
    []
  );

  const poll = useCallback(async () => {
    const s = { ...statusRef.current };
    try {
      const h = await phoneGet("/health");
      s.phoneOnline = true;
      s.phoneVersion = h.version ?? "";
      if (h.battery) s.battery = pick(h.battery, ["percent", "level"]) + "%";
      try {
        const b = await phoneGet("/battery");
        s.battery = pick(b, ["percent", "level"]) + "%";
      } catch {}
      try {
        const st = await phoneGet("/storage");
        s.storage = fmtGB(pick(st, ["freeBytes", "free", "availableBytes", "freeGB"]));
      } catch {}
      try {
        const st = await phoneGet("/steps/today").catch(() => phoneGet("/steps"));
        s.steps = String(pick(st, ["stepsToday", "today", "steps", "count"]));
      } catch {}
      try {
        const n = await phoneGet("/network");
        s.network = String(pick(n, ["transport", "type", "ssid"]));
      } catch {}
    } catch {
      s.phoneOnline = false;
    }
    try {
      const out = await ps(
        "$d=Get-PSDrive C; [pscustomobject]@{host=$env:COMPUTERNAME; " +
          "freeGB=[math]::Round($d.Free/1GB,1)} | ConvertTo-Json -Compress"
      );
      const v = JSON.parse(out.trim());
      s.pcOnline = true;
      s.pcHost = v.host ?? "";
      s.disk = v.freeGB + " GB free";
    } catch {
      s.pcOnline = false;
    }
    try {
      const ts = await ps(
        "tailscale status --json 2>$null | ConvertFrom-Json | ForEach-Object { if($_.Self.Online){'Connected · '+$_.Self.TailscaleIPs[0]}else{'Offline'} }"
      );
      s.tailscale = ts.trim() || "Unknown";
    } catch {
      s.tailscale = "Unknown";
    }
    statusRef.current = s;
    setStatus(s);
    setBadges((b) => ({
      ...b,
      phone: s.phoneOnline ? s.battery : "",
      pc: s.pcOnline ? "online" : "",
    }));
    return s;
  }, [phoneGet, ps]);

  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    invoke("set_close_to_tray", { on: store.get("closeToTray", true) }).catch(() => {});
    poll();
    const t = setInterval(poll, 8000);
    return () => clearInterval(t);
  }, [poll]);

  // Auto-start the PC bridge hidden if it is not answering yet.
  useEffect(() => {
    if (!store.get("autoStartBridge", true)) return;
    const t = setTimeout(async () => {
      if (!statusRef.current.pcOnline) {
        try {
          await ps(
            "$dir=Join-Path $env:LOCALAPPDATA 'KatBridge'; $js=Join-Path $dir 'kat-bridge.js'; " +
              "$listen=Get-NetTCPConnection -LocalPort 8788 -State Listen -ErrorAction SilentlyContinue; " +
              "if($listen){'already running'} elseif(Test-Path $js){ Start-Process -FilePath 'node.exe' " +
              "-ArgumentList ('\"'+$js+'\"') -WorkingDirectory $dir -WindowStyle Hidden; 'started hidden' } " +
              "else { Start-Process -FilePath 'wscript.exe' -ArgumentList ('\"'+(Join-Path $dir 'start-hidden.vbs')+'\"') " +
              "-WindowStyle Hidden; 'started via hidden launcher' }"
          );
          setTimeout(poll, 1200);
        } catch {}
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [ps, poll]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx = useMemo(
    () => ({
      view,
      setView,
      phoneUrl,
      pcUrl,
      setPhoneUrl,
      setPcUrl,
      status,
      poll,
      toast,
      confirm,
      act,
      phoneGet,
      phonePost,
      ps,
      torchOn,
      setTorchOn,
      dndOn,
      setDndOn,
      badges,
      setBadges,
    }),
    [view, phoneUrl, pcUrl, status, poll, toast, confirm, act, phoneGet, phonePost, ps, torchOn, dndOn, badges]
  );

  const paletteActions = [
    {
      label: "Ring phone",
      icon: Bell,
      run: () => act("Ringing phone…", async () => { await phonePost("/ring", { seconds: 60 }); return "Phone is ringing"; }),
    },
    {
      label: torchOn ? "Torch off" : "Torch on",
      icon: Flashlight,
      run: () => {
        const on = !torchOn;
        setTorchOn(on);
        act("Torch", async () => { await phonePost("/flashlight", { on }); return on ? "Torch on" : "Torch off"; });
      },
    },
    {
      label: "Vibrate phone",
      icon: Vibrate,
      run: () => act("Vibrated", async () => { await phonePost("/vibrate", { ms: 600 }); return "Phone vibrated"; }),
    },
    {
      label: dndOn ? "Do Not Disturb off" : "Do Not Disturb on",
      icon: Moon,
      run: () => {
        const on = !dndOn;
        setDndOn(on);
        act("DND", async () => { await phonePost("/dnd", { on }); return on ? "Do Not Disturb on" : "Do Not Disturb off"; });
      },
    },
    {
      label: "Lock PC",
      icon: Lock,
      run: () => act("PC locked", async () => { await ps("rundll32.exe user32.dll,LockWorkStation; 'locked'"); return "PC locked"; }),
    },
    {
      label: "Play / pause phone music",
      icon: Play,
      run: () => act("Phone music", async () => { await phonePost("/media", { action: "playpause" }); return "Sent: playpause"; }),
    },
    {
      label: "PC screenshot",
      icon: Camera,
      run: () => setView("monitor"),
    },
  ];

  const VIEWS = {
    chat: <ChatView />,
    call: <CallView />,
    today: <TodayView />,
    music: <MusicView />,
    notes: <NotesView />,
    expenses: <ExpensesView />,
    habits: <HabitsView />,
    dashboard: <DashboardView />,
    phone: <PhoneView />,
    pc: <PcView />,
    monitor: <MonitorView />,
    clipboard: <ClipboardView />,
    settings: <SettingsView />,
  };

  return (
    <KatContext.Provider value={ctx}>
      <div className="flex h-screen">
        <Sidebar>
          <SidebarHeader>
            <div className="flex items-center gap-2.5 px-2 pt-0.5 pb-3">
              <div className="relative flex size-[30px] items-center justify-center rounded-lg bg-[linear-gradient(135deg,#10B981,#14B8A6_35%,#3B82F6_70%,#8B5CF6)] text-base font-extrabold text-white shadow-[0_6px_18px_rgba(139,92,246,0.45),inset_0_1px_0_rgba(255,255,255,0.35)]">
                K
                <Heart className="absolute -right-1 -bottom-1 size-2.5 fill-pink-400 text-pink-400" />
              </div>
              <div className="leading-tight">
                <div className="grad-text text-base font-bold tracking-[0.2px]">KatBridge</div>
                <div className="text-[11px] text-muted-foreground/80">Catherine · PC</div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto size-8 text-muted-foreground"
                title="Command palette (Ctrl+K)"
                onClick={() => setPaletteOpen(true)}
              >
                <Search />
              </Button>
            </div>
          </SidebarHeader>

          <SidebarContent>
            {NAV.map((group) => (
              <SidebarGroup key={group.label}>
                <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                <SidebarMenu>
                  {group.items.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={view === item.id}
                        badge={item.badgeKey ? badges[item.badgeKey] : undefined}
                        onClick={() => setView(item.id)}
                      >
                        <item.icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            ))}

            <SidebarGroup>
              <SidebarGroupLabel>Status</SidebarGroupLabel>
              <div className="flex items-center gap-2 px-2.5 py-[7px] text-[12.5px] text-muted-foreground">
                <StatusDot on={status.pcOnline} /> PC {status.pcOnline ? "online" : "offline"}
              </div>
              <div className="flex items-center gap-2 px-2.5 py-[7px] text-[12.5px] text-muted-foreground">
                <StatusDot on={status.phoneOnline} /> Phone{" "}
                {status.phoneOnline ? "online" : "offline"}
              </div>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            Tailscale private network
            <br />
            {status.tailscale}
          </SidebarFooter>
        </Sidebar>

        <div className="flex min-w-0 flex-1 flex-col">
          <main className="flex-1 overflow-y-auto px-8 py-6">
            <div key={view} className="view-rise mx-auto h-full max-w-[980px]">
              {VIEWS[view]}
            </div>
          </main>

          <footer className="flex h-[34px] shrink-0 items-center gap-[18px] border-t border-border bg-[#101018]/90 px-4 text-xs text-muted-foreground backdrop-blur-xl">
            <span className="flex items-center gap-[7px]">
              <StatusDot on={status.pcOnline} /> PC {status.pcOnline ? "online" : "offline"}
            </span>
            <span className="flex items-center gap-[7px]">
              <StatusDot on={status.phoneOnline} /> Phone{" "}
              {status.phoneOnline ? "online" : "offline"}
            </span>
            <span className="ml-auto flex gap-[18px]">
              <span>Tailscale: {status.tailscale}</span>
              <span>{status.disk}</span>
            </span>
          </footer>
        </div>
      </div>

      {/* Toast */}
      <div
        className={cn(
          "fixed bottom-[52px] left-1/2 z-50 max-w-[80vw] -translate-x-1/2 rounded-[13px] border bg-[#181824]/92 px-5 py-2.5 text-[13.5px] shadow-[0_10px_34px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-all duration-250",
          toastState?.err ? "border-destructive" : "border-primary",
          toastState ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        )}
      >
        {toastState?.msg}
      </div>

      {/* Confirm dialog (shadcn Dialog) */}
      <Dialog open={!!confirmState} onOpenChange={(open) => !open && closeConfirm(false)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{confirmState?.title}</DialogTitle>
            <DialogDescription>{confirmState?.text}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => closeConfirm(false)}>Cancel</Button>
            <Button variant="default" onClick={() => closeConfirm(true)}>
              Yes, do it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Command palette (shadcn Command / cmdk) */}
      <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen}>
        <CommandInput placeholder="Search pages and actions…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Pages">
            {NAV.flatMap((g) => g.items).map((item) => (
              <CommandItem
                key={item.id}
                onSelect={() => {
                  setView(item.id);
                  setPaletteOpen(false);
                }}
              >
                <item.icon />
                <span>{item.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Quick actions">
            {paletteActions.map((a) => (
              <CommandItem
                key={a.label}
                onSelect={() => {
                  setPaletteOpen(false);
                  a.run();
                }}
              >
                <a.icon />
                <span>{a.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Shortcuts">
            <CommandItem disabled>
              <Search />
              <span>Command palette</span>
              <CommandShortcut>Ctrl K</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </KatContext.Provider>
  );
}
