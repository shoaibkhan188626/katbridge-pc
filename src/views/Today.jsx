import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Camera,
  CloudSun,
  Flame,
  Lock,
  MessageCircle,
  Moon,
  Play,
  RefreshCw,
  Vibrate,
  Wallet,
  Zap,
  Flashlight,
} from "lucide-react";
import { useKat } from "@/App";
import { inr } from "@/lib/bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, RowGrow, RowLine, Stat } from "@/components/shared";
import { HabitsList } from "@/views/Life";
import { pcScreenshot } from "@/views/Monitor";

const SALAH_NAMES = [
  ["fajr", "Fajr"],
  ["sunrise", "Sunrise"],
  ["dhuhr", "Dhuhr"],
  ["asr", "Asr"],
  ["maghrib", "Maghrib"],
  ["isha", "Isha"],
];

export default function TodayView() {
  const { act, phoneGet, phonePost, ps, setView, torchOn, setTorchOn, dndOn, setDndOn, setBadges } =
    useKat();
  const [weather, setWeather] = useState(null);
  const [weatherMeta, setWeatherMeta] = useState("Loading…");
  const [salah, setSalah] = useState(null);
  const [salahMeta, setSalahMeta] = useState("Calculated times for Nanded.");
  const [now, setNow] = useState(Date.now());
  const [spend, setSpend] = useState(null);

  const loadWeather = useCallback(
    async (force = false) => {
      try {
        const w = await phoneGet("/weather" + (force ? "?force=1" : ""));
        setWeather(w);
        setWeatherMeta(
          `${w.place || "Nanded"} · ${Math.round(w.minC)}°–${Math.round(w.maxC)}° today · Open-Meteo via phone`
        );
        setBadges((b) => ({ ...b, today: Math.round(w.tempC) + "°" }));
      } catch {
        setWeatherMeta("Phone offline — weather comes via your phone bridge.");
      }
    },
    [phoneGet, setBadges]
  );

  const loadSalah = useCallback(async () => {
    try {
      const v = await phoneGet("/salah");
      setSalah(v);
      setSalahMeta(v.method || "Calculated times.");
    } catch {
      setSalahMeta("Phone offline — Salah times come via your phone bridge.");
    }
  }, [phoneGet]);

  const loadSpend = useCallback(async () => {
    try {
      setSpend(await phoneGet("/expenses"));
    } catch {
      setSpend(null);
    }
  }, [phoneGet]);

  useEffect(() => {
    loadWeather();
    loadSalah();
    loadSpend();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [loadWeather, loadSalah, loadSpend]);

  const next = salah ? SALAH_NAMES.find(([k]) => salah[k + "Ms"] > now) : null;
  let salahNext = "—";
  let salahCount = salah ? "" : "Loading…";
  if (salah && !next) {
    salahNext = "Fajr tomorrow";
    salahCount = "Isha is done — Fajr tomorrow at " + (salah.fajr || "");
  } else if (salah && next) {
    const diff = salah[next[0] + "Ms"] - now;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const sec = Math.floor((diff % 60000) / 1000);
    salahNext = next[1] + " · " + salah[next[0]];
    salahCount = `in ${h ? h + "h " : ""}${m}m ${String(sec).padStart(2, "0")}s`;
  }

  const QUICK = [
    { icon: Bell, title: "Ring phone", desc: "Find my phone", run: () => phonePost("/ring", { seconds: 60 }) },
    {
      icon: Flashlight,
      title: "Torch",
      desc: "Phone flashlight",
      run: async () => {
        const on = !torchOn;
        setTorchOn(on);
        await phonePost("/flashlight", { on });
      },
    },
    { icon: Vibrate, title: "Vibrate", desc: "Buzz the phone", run: () => phonePost("/vibrate", { ms: 600 }) },
    {
      icon: Moon,
      title: "DND",
      desc: "Do not disturb",
      run: async () => {
        const on = !dndOn;
        setDndOn(on);
        await phonePost("/dnd", { on });
      },
    },
    {
      icon: Lock,
      title: "Lock PC",
      desc: "Lock this computer",
      run: () => ps("rundll32.exe user32.dll,LockWorkStation; 'locked'"),
    },
    { icon: Camera, title: "PC screenshot", desc: "Save + copy", run: () => pcScreenshot(ps) },
    {
      icon: Play,
      title: "Play / pause",
      desc: "Phone music",
      run: () => phonePost("/media", { action: "playpause" }),
    },
    {
      icon: MessageCircle,
      title: "Message Catherine",
      desc: "Open chat",
      run: async () => setView("chat"),
    },
  ];

  return (
    <>
      <PageHeader
        title="Today"
        sub={
          new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
          }) + " · weather, Salah and your day at a glance."
        }
      />
      <div className="grid gap-[18px] min-[901px]:grid-cols-2">
        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <CloudSun className="size-[18px] text-violet-300" /> Weather · Nanded
            </CardTitle>
            <CardDescription>{weatherMeta}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grad-text text-[34px] font-[750] tracking-[-0.6px]">
              {weather ? Math.round(weather.tempC) + "°C" : "—"}
            </div>
            <p className="mt-1.5 mb-4 text-[12.5px] text-muted-foreground">
              {weather?.condition || "—"}
            </p>
            <div className="flex flex-wrap gap-x-11 gap-y-4">
              <Stat label="FEELS" value={weather ? Math.round(weather.feelsLikeC) + "°C" : "—"} />
              <Stat label="HUMIDITY" value={weather ? weather.humidityPct + "%" : "—"} />
              <Stat label="WIND" value={weather ? Math.round(weather.windKmh) + " km/h" : "—"} />
              <Stat label="RAIN" value={weather ? weather.rainChancePct + "%" : "—"} />
            </div>
            <div className="mt-3.5 flex flex-wrap gap-[9px]">
              <Button
                onClick={() =>
                  act("Weather refreshed", async () => {
                    await loadWeather(true);
                    return "Weather refreshed";
                  })
                }
              >
                <RefreshCw /> Refresh weather
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <Moon className="size-[18px] text-violet-300" /> Salah countdown
            </CardTitle>
            <CardDescription>{salahMeta}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grad-text text-[34px] font-[750] tracking-[-0.6px]">{salahNext}</div>
            <p className="mt-1.5 text-[12.5px] text-muted-foreground">{salahCount}</p>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              {SALAH_NAMES.map(([k, label]) => (
                <div
                  key={k}
                  className={cn(
                    "rounded-xl border border-border bg-[#101018]/75 p-3 text-center",
                    next && next[0] === k &&
                      "border-primary bg-[linear-gradient(160deg,rgba(108,92,231,0.3),rgba(16,16,24,0.85))] shadow-[0_10px_28px_rgba(108,92,231,0.3)]"
                  )}
                >
                  <label className="block text-[10.5px] font-bold tracking-[1px] text-muted-foreground/80 uppercase">
                    {label}
                  </label>
                  <b className="text-[17px]">{salah?.[k] || "—"}</b>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Zap className="size-[18px] text-violet-300" /> Quick actions
          </CardTitle>
          <CardDescription>One tap, both devices.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-[11px]">
            {QUICK.map((q) => (
              <button
                key={q.title}
                type="button"
                className="glass rounded-[14px] border border-white/[0.07] p-[15px] text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-400/50 hover:shadow-[0_16px_36px_rgba(0,0,0,0.45)]"
                onClick={() =>
                  act(q.title + " done", async () => {
                    await q.run();
                    return q.title + " ✓";
                  })
                }
              >
                <q.icon className="mb-2 size-[21px] text-violet-300" />
                <b className="block text-[13px]">{q.title}</b>
                <span className="text-[11.5px] text-muted-foreground">{q.desc}</span>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-[18px] min-[901px]:grid-cols-2">
        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <Flame className="size-[18px] text-violet-300" /> Habits today
            </CardTitle>
            <CardDescription>Tap to tick — syncs with phone Life tab.</CardDescription>
          </CardHeader>
          <CardContent>
            <HabitsList compact />
          </CardContent>
        </Card>

        <Card className="mb-[18px]">
          <CardHeader>
            <CardTitle>
              <Wallet className="size-[18px] text-violet-300" /> Spending
            </CardTitle>
            <CardDescription>From your phone expense tracker.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-x-11 gap-y-4">
              <Stat label="TODAY" value={spend ? inr(spend.todayTotal) : "—"} />
              <Stat label="THIS MONTH" value={spend ? inr(spend.monthTotal) : "—"} />
            </div>
            <div className="mt-2.5">
              {(spend?.recent || []).slice(0, 4).map((e) => (
                <RowLine key={e.id}>
                  <RowGrow title={e.note || "Expense"} sub={e.date || ""} />
                  <b>{inr(e.amount)}</b>
                </RowLine>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
