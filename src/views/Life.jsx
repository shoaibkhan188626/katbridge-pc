import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Dumbbell,
  Droplets,
  Flame,
  Footprints,
  Moon,
  NotebookPen,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useKat } from "@/App";
import { fmtClock, inr, store } from "@/lib/bridge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, RowGrow, RowLine, Stat } from "@/components/shared";

/* ---------------- Notes ---------------- */

export function NotesView() {
  const { act, phoneGet, phonePost, toast } = useKat();
  const [draft, setDraft] = useState("");
  const [notes, setNotes] = useState(null); // null = loading
  const [source, setSource] = useState("phone");
  const [meta, setMeta] = useState("Loading…");
  const [tab, setTab] = useState("all");

  const load = useCallback(async () => {
    try {
      const v = await phoneGet("/notes");
      setSource("synced with phone");
      setMeta(v.count + " note(s) on phone");
      setNotes((v.notes || []).map((n) => ({ ...n, local: false })));
    } catch {
      const local = store.get("notesLocal", []);
      setSource("phone offline — local only");
      setMeta(local.length + " local note(s)");
      setNotes(local.map((n, i) => ({ ...n, id: "local-" + i, local: true })));
    }
  }, [phoneGet]);

  useEffect(() => {
    load();
  }, [load]);

  async function addNote() {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    try {
      await phonePost("/notes", { text });
      toast("Note saved on phone");
    } catch {
      const local = store.get("notesLocal", []);
      local.unshift({ text, ts: Date.now() });
      store.set("notesLocal", local);
      toast("Phone offline — saved locally");
    }
    load();
  }

  function deleteNote(note) {
    if (note.local) {
      const local = store.get("notesLocal", []);
      const idx = Number(String(note.id).replace("local-", ""));
      local.splice(idx, 1);
      store.set("notesLocal", local);
      load();
    } else {
      act("Note deleted", async () => {
        await phonePost("/notes/delete", { id: note.id });
        load();
        return "Note deleted";
      });
    }
  }

  const visible =
    notes === null
      ? null
      : tab === "local"
        ? notes.filter((n) => n.local)
        : tab === "phone"
          ? notes.filter((n) => !n.local)
          : notes;

  return (
    <>
      <PageHeader
        title="Notes"
        sub="Quick notes — saved on your phone, Catherine sees them too."
      />
      <Card className="mb-[18px]">
        <CardContent>
          <Textarea
            placeholder="Write a note… (Ctrl+Enter to save)"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) addNote();
            }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-[9px]">
            <Button variant="default" onClick={addNote}>
              <Plus /> Save note
            </Button>
            <Button onClick={load}>
              <RefreshCw /> Refresh
            </Button>
            <Badge>{source}</Badge>
          </div>
        </CardContent>
      </Card>
      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <NotebookPen className="size-[18px] text-violet-300" /> Your notes
          </CardTitle>
          <CardDescription>{meta}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={setTab} className="mb-2">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="phone">Phone</TabsTrigger>
              <TabsTrigger value="local">Local</TabsTrigger>
            </TabsList>
            <TabsContent value={tab}>
              {visible === null ? (
                <p className="text-[12.5px] text-muted-foreground">Loading…</p>
              ) : visible.length === 0 ? (
                <p className="text-[12.5px] text-muted-foreground">No notes yet.</p>
              ) : (
                visible.map((n) => (
                  <RowLine key={n.id}>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[13.5px] break-words whitespace-pre-wrap">
                        {n.text}
                      </b>
                      <span className="text-xs text-muted-foreground">
                        {fmtClock(n.ts)}
                        {n.local ? " · local" : ""}
                      </span>
                    </div>
                    <Button size="sm" onClick={() => deleteNote(n)}>
                      <Trash2 /> Delete
                    </Button>
                  </RowLine>
                ))
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </>
  );
}

/* ---------------- Expenses ---------------- */

export function ExpensesView() {
  const { act, phoneGet, phonePost, toast } = useKat();
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState("Loading…");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const v = await phoneGet("/expenses");
      setData(v);
      setMeta("Month " + v.month + " · synced with phone");
    } catch {
      setMeta("Phone offline — expenses live on your phone tracker.");
    }
  }, [phoneGet]);

  useEffect(() => {
    load();
  }, [load]);

  async function addExpense(value, label) {
    const n = Number(value);
    if (!n || n <= 0) {
      toast("Enter an amount first", true);
      return;
    }
    await act("Expense added", async () => {
      await phonePost("/expenses", { amount: n, note: label || "" });
      setAmount("");
      setNote("");
      load();
      return inr(n) + " added";
    });
  }

  return (
    <>
      <PageHeader title="Expenses" sub="Synced with your phone tracker." />
      <Card className="mb-[18px]">
        <CardContent>
          <div className="flex flex-wrap gap-x-11 gap-y-4">
            <Stat label="TODAY" value={data ? inr(data.todayTotal) : "—"} />
            <Stat label="THIS MONTH" value={data ? inr(data.monthTotal) : "—"} />
            <Stat label="ENTRIES" value={data ? data.monthCount : "—"} />
          </div>
        </CardContent>
      </Card>
      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Plus className="size-[18px] text-violet-300" /> Add expense
          </CardTitle>
          <CardDescription>Amount in rupees.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-2.5 flex gap-[9px]">
            <Input
              type="number"
              min="0"
              step="any"
              placeholder="₹ Amount"
              className="w-[150px]"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Input
              className="max-w-[420px] flex-1"
              placeholder="What was it for? (tea, petrol, recharge…)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addExpense(amount, note.trim());
              }}
            />
            <Button variant="default" onClick={() => addExpense(amount, note.trim())}>
              Add
            </Button>
          </div>
          <div className="flex flex-wrap gap-[9px]">
            {[20, 100, 500].map((v) => (
              <Button key={v} onClick={() => setAmount(String(v))}>
                ₹{v}
                {v === 20 ? " tea" : ""}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
      <Card className="mb-[18px]">
        <CardHeader>
          <CardTitle>
            <Receipt className="size-[18px] text-violet-300" /> Recent
          </CardTitle>
          <CardDescription>{meta}</CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.recent?.length ? (
            <p className="text-[12.5px] text-muted-foreground">No expenses yet.</p>
          ) : (
            data.recent.map((e) => (
              <RowLine key={e.id}>
                <RowGrow title={e.note || "Expense"} sub={e.date || ""} />
                <b>{inr(e.amount)}</b>
                <Button
                  size="sm"
                  onClick={() =>
                    act("Expense deleted", async () => {
                      await phonePost("/expenses/delete", { id: e.id });
                      load();
                      return "Deleted";
                    })
                  }
                >
                  <X />
                </Button>
              </RowLine>
            ))
          )}
        </CardContent>
      </Card>
    </>
  );
}

/* ---------------- Habits ---------------- */

const HABIT_META = {
  gym: { label: "Gym", icon: Dumbbell },
  namaz: { label: "Prayer", icon: Moon },
  sleep: { label: "Sleep on time", icon: Moon },
  water: { label: "Water", icon: Droplets },
  study: { label: "Study", icon: BookOpen },
  walk: { label: "Walk", icon: Footprints },
};

export function HabitsList({ compact = false }) {
  const { phoneGet, phonePost, toast } = useKat();
  const [habits, setHabits] = useState(null); // null loading, [] empty, "offline"

  const load = useCallback(async () => {
    try {
      const v = await phoneGet("/habits");
      setHabits(v.habits || []);
    } catch {
      setHabits("offline");
    }
  }, [phoneGet]);

  useEffect(() => {
    load();
  }, [load]);

  if (habits === null)
    return <p className="text-[12.5px] text-muted-foreground">Loading…</p>;
  if (habits === "offline")
    return (
      <p className="text-[12.5px] text-muted-foreground">
        {compact
          ? "Phone offline."
          : "Phone offline — habits live on your phone Life tab."}
      </p>
    );
  if (!habits.length)
    return (
      <p className="text-[12.5px] text-muted-foreground">No habits configured on phone.</p>
    );

  return (
    <>
      {habits.map((h) => {
        const meta = HABIT_META[h.habit] || { label: h.habit, icon: Flame };
        const Icon = meta.icon;
        return (
          <RowLine key={h.habit}>
            <Icon className="size-[18px] shrink-0 text-violet-300" />
            <RowGrow
              title={meta.label}
              sub={`${h.streak} day streak · ${h.totalDays} total days`}
            />
            <Switch
              checked={!!h.doneToday}
              onCheckedChange={async (done) => {
                setHabits((prev) =>
                  prev.map((x) => (x.habit === h.habit ? { ...x, doneToday: done } : x))
                );
                try {
                  await phonePost("/habits", { habit: h.habit, done });
                  toast(done ? "Done — streak grows" : "Unticked");
                  load();
                } catch (e) {
                  toast("Phone offline: " + e, true);
                  load();
                }
              }}
            />
          </RowLine>
        );
      })}
    </>
  );
}

export function HabitsView() {
  const [tick, setTick] = useState(0);
  return (
    <>
      <PageHeader title="Habits" sub="Streaks synced with your phone Life tab." />
      <Card className="mb-[18px]">
        <CardContent>
          <HabitsList key={tick} />
          <div className="mt-3.5 flex flex-wrap gap-[9px]">
            <Button onClick={() => setTick((t) => t + 1)}>
              <RefreshCw /> Refresh
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
