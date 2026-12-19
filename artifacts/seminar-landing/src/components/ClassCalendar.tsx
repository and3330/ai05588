import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, MessageCircle, Radio, Users } from "lucide-react";
import { DEPARTMENTS } from "../config/academy";

/** One class (梯次) as the home page calendar shows it. */
type CalendarClass = {
  id: number | string; lecture?: boolean; courseSlug: string; courseTitle: string; name: string; location: string;
  deliveryMode: "physical" | "live"; status: "open" | "closed"; signupDeadline: string;
  sessions: { startsAt: string; endsAt: string }[]; remainingSeats?: number;
};
/** One session of a class on one day. */
type CalendarEvent = { key: string; day: string; start: string; end: string; startsAt: number; cls: CalendarClass; part: number; parts: number };

const LINE_URL = "https://lin.ee/xTi1XBz";
const TZ = "Asia/Taipei";
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

/** A colour per course, so a glance at the month tells the courses apart. */
const COURSE_TONE: Record<string, { dot: string; chip: string; ring: string }> = {
  "ai-starter": { dot: "bg-amber-500", chip: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200", ring: "border-amber-300" },
  vibecoding: { dot: "bg-violet-500", chip: "bg-violet-100 text-violet-900 dark:bg-violet-500/20 dark:text-violet-200", ring: "border-violet-300" },
  "ai-staff-gorkbot": { dot: "bg-sky-500", chip: "bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200", ring: "border-sky-300" },
  "ai-video": { dot: "bg-rose-500", chip: "bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200", ring: "border-rose-300" },
};
const OTHER_TONE = { dot: "bg-slate-500", chip: "bg-slate-100 text-slate-900 dark:bg-slate-500/20 dark:text-slate-200", ring: "border-slate-300" };
const toneOf = (slug: string) => COURSE_TONE[slug] ?? OTHER_TONE;
/** The course's short name as the rest of the site uses it. */
const courseName = (cls: CalendarClass) => cls.lecture ? cls.location.split("・")[0] + "講座" : DEPARTMENTS.find((dept) => dept.courseSlug === cls.courseSlug)?.name ?? cls.courseTitle;

// Dates are Taipei calendar days, written YYYY-MM-DD, whatever the visitor's own time zone.
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFormat = new Intl.DateTimeFormat("zh-TW", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const taipeiDay = (value: number | string) => dayFormat.format(new Date(value));
/** Calendar arithmetic on YYYY-MM-DD keys, done at UTC noon so no time zone moves the day. */
const keyDate = (key: string) => new Date(`${key}T12:00:00Z`);
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const addDays = (key: string, days: number) => { const date = keyDate(key); date.setUTCDate(date.getUTCDate() + days); return dateKey(date); };
const weekStart = (key: string) => addDays(key, -keyDate(key).getUTCDay());
const monthStart = (key: string) => `${key.slice(0, 7)}-01`;
const addMonths = (key: string, months: number) => { const date = keyDate(monthStart(key)); date.setUTCMonth(date.getUTCMonth() + months); return dateKey(date); };
const monthLabel = (key: string) => `${key.slice(0, 4)} 年 ${Number(key.slice(5, 7))} 月`;
const shortDay = (key: string) => `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;

/** Where an in-person class is held, read from the city at the start of its address. */
const REGIONS = [
  { id: "north", label: "北部", cities: ["台北", "臺北", "新北", "基隆", "桃園", "新竹", "宜蘭"] },
  { id: "central", label: "中部", cities: ["苗栗", "台中", "臺中", "彰化", "南投", "雲林"] },
  { id: "south", label: "南部", cities: ["嘉義", "台南", "臺南", "高雄", "屏東"] },
] as const;
type RegionId = (typeof REGIONS)[number]["id"];
export function regionOf(location: string): RegionId | null {
  const head = location.replace(/^\s+/, "").slice(0, 6);
  return REGIONS.find((region) => head.startsWith(region.label) || region.cities.some((city) => head.includes(city)))?.id ?? null;
}
/** A live class can be joined from anywhere, so every region shows it. */
const inRegion = (cls: CalendarClass, region: RegionId | "all") =>
  region === "all" || cls.deliveryMode === "live" || regionOf(cls.location) === region;

function calendarTone(cls: CalendarClass) {
  if (cls.lecture && regionOf(cls.location) === "north") return COURSE_TONE["ai-staff-gorkbot"];
  if (cls.lecture && regionOf(cls.location) === "south") return COURSE_TONE["ai-video"];
  return toneOf(cls.courseSlug);
}

function seatsLabel(cls: CalendarClass, now: number) {
  if (cls.status !== "open" || Date.parse(cls.signupDeadline) <= now) return { text: "報名已截止", tone: "text-muted-foreground" };
  if (cls.lecture || cls.remainingSeats == null) return { text: "名額以報名表為準", tone: "text-muted-foreground" };
  if (cls.remainingSeats <= 0) return { text: "已額滿", tone: "text-rose-600" };
  if (cls.remainingSeats <= 5) return { text: `最後 ${cls.remainingSeats} 席`, tone: "text-amber-600 font-black" };
  return { text: `剩 ${cls.remainingSeats} 席`, tone: "text-emerald-600" };
}

function EventCard({ event, now }: { event: CalendarEvent; now: number }) {
  const { cls } = event;
  const tone = calendarTone(cls);
  const seats = seatsLabel(cls, now);
  const past = Date.parse(cls.sessions[event.part - 1]?.endsAt ?? "") < now;
  const bookable = !past && cls.status === "open" && (cls.lecture || (cls.remainingSeats ?? 0) > 0) && Date.parse(cls.signupDeadline) > now;
  return (
    <article className={`rounded-2xl border bg-card p-4 shadow-sm ${tone.ring} ${past ? "opacity-60" : ""}`} data-testid="calendar-event">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />{courseName(cls)}</p>
          <h4 className="mt-1 text-base font-black leading-snug">{cls.name}{event.parts > 1 && <span className="ml-1.5 text-xs font-bold text-muted-foreground">第 {event.part}／{event.parts} 堂</span>}</h4>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${cls.deliveryMode === "live" ? "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-200" : "bg-primary/10 text-primary"}`}>
          {cls.deliveryMode === "live" ? "線上直播" : "實體"}
        </span>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" />{shortDay(event.day)}（{WEEKDAYS[keyDate(event.day).getUTCDay()]}）{event.start}–{event.end}</li>
        <li className="flex items-start gap-2">{cls.deliveryMode === "live" ? <Radio className="mt-0.5 h-4 w-4 shrink-0" /> : <MapPin className="mt-0.5 h-4 w-4 shrink-0" />}<span className="min-w-0 break-words">{cls.location}</span></li>
        {!past && <li className={`flex items-center gap-2 ${seats.tone}`}><Users className="h-4 w-4 shrink-0" />{seats.text}</li>}
      </ul>
      {bookable && (
        <a href={cls.lecture ? "#in-person" : `/checkout?course=${encodeURIComponent(cls.courseSlug)}`} data-testid="calendar-signup"
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-sm font-black text-white shadow-md shadow-primary/25 transition-opacity hover:opacity-90">
          {cls.lecture ? "選地區與梯次，免費報名" : `報名 ${courseName(cls)}`}
        </a>
      )}
    </article>
  );
}

/**
 * When the in-person and live classes run, as a month or a week. Each session of a class is
 * one entry; picking a day lists its classes with seats left and a sign-up button.
 * `courseSlug` limits it to one course, for that course's own page.
 */
export function ClassCalendar({ courseSlug }: { courseSlug?: string } = {}) {
  const lectures = courseSlug === "ai-starter";
  const query = useQuery({
    queryKey: ["academy", lectures ? "starter-calendar" : "class-calendar"],
    queryFn: async ({ signal }) => {
      const response = await fetch(lectures ? "/api/public/starter-calendar" : "/api/public/class-calendar", { cache: "no-store", signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(data.classes)) throw new Error("calendar");
      return (data.classes as CalendarClass[]).filter(cls => cls.status === "open" && Date.parse(cls.signupDeadline) > Date.now()).map(cls => ({ ...cls, lecture: lectures }));
    },
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
    refetchOnMount: "always",
    retry: 1,
  });
  const now = Date.now();
  const today = taipeiDay(now);

  const [region, setRegion] = useState<RegionId | "all">("all");
  const events = useMemo(() => {
    const list: CalendarEvent[] = [];
    if (query.isError) return list;
    for (const cls of (query.data ?? []).filter((item) => inRegion(item, region) && (!courseSlug || item.courseSlug === courseSlug))) {
      const sessions = [...cls.sessions].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      sessions.forEach((session, index) => {
        const startsAt = Date.parse(session.startsAt);
        if (!Number.isFinite(startsAt)) return;
        list.push({ key: `${cls.id}-${index}`, day: taipeiDay(startsAt), start: timeFormat.format(startsAt), end: timeFormat.format(Date.parse(session.endsAt)),
          startsAt, cls: { ...cls, sessions }, part: index + 1, parts: sessions.length });
      });
    }
    return list.sort((a, b) => a.startsAt - b.startsAt);
  }, [query.data, query.isError, region, courseSlug]);
  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const event of events) map.set(event.day, [...(map.get(event.day) ?? []), event]);
    return map;
  }, [events]);
  const nextEvent = events.find((event) => event.day >= today);

  const [view, setView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState<string | null>(null);
  // Open on the month of the next class, so the first look is never an empty month.
  // No day is picked until the visitor picks one; the day's classes show only then.
  const [jumped, setJumped] = useState(false);
  useEffect(() => {
    if (jumped || !query.data) return;
    setJumped(true);
    if (nextEvent) setAnchor(nextEvent.day);
  }, [jumped, query.data, nextEvent]);

  const courses = useMemo(() => [...new Map(events.map(({ cls }) => [cls.lecture ? courseName(cls) : cls.courseSlug, cls])).values()], [events]);

  const step = (direction: number) => {
    const next = view === "month" ? addMonths(anchor, direction) : addDays(anchor, direction * 7);
    setAnchor(next);
    setSelected(null);
  };
  const goToday = () => { setAnchor(today); setSelected(today); };

  const monthDays = useMemo(() => {
    const first = monthStart(anchor);
    const start = weekStart(first);
    const last = addDays(addMonths(first, 1), -1);
    const days: string[] = [];
    for (let day = start; days.length < 42 && (day <= last || days.length % 7 !== 0); day = addDays(day, 1)) days.push(day);
    return days;
  }, [anchor]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart(anchor), index)), [anchor]);

  const title = view === "month" ? monthLabel(anchor) : `${shortDay(weekDays[0])} – ${shortDay(weekDays[6])}`;
  const listed = selected ? byDay.get(selected) ?? [] : [];

  return (
    <div className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6" data-testid="class-calendar">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => step(-1)} aria-label={view === "month" ? "上個月" : "上一週"} className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:text-primary"><ChevronLeft className="h-4 w-4" /></button>
          <h3 className="min-w-[8.5rem] text-center text-lg font-black tabular-nums" data-testid="calendar-title">{title}</h3>
          <button type="button" onClick={() => step(1)} aria-label={view === "month" ? "下個月" : "下一週"} className="flex h-9 w-9 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:text-primary"><ChevronRight className="h-4 w-4" /></button>
          <button type="button" onClick={goToday} className="ml-1 rounded-full border border-border px-3 py-1.5 text-xs font-bold hover:border-primary/50 hover:text-primary">今天</button>
        </div>
        <div className="flex rounded-full bg-muted p-1" role="tablist" aria-label="檢視方式">
          {(["month", "week"] as const).map((mode) => (
            <button key={mode} type="button" role="tab" aria-selected={view === mode} onClick={() => setView(mode)} data-testid={`calendar-view-${mode}`}
              className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${view === mode ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {mode === "month" ? "月" : "週"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="上課地區" data-testid="calendar-region">
        {([["all", "全部地區"], ...REGIONS.map((item) => [item.id, item.label])] as [RegionId | "all", string][]).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={region === id} onClick={() => { setRegion(id); setSelected(null); }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${region === id ? "border-primary bg-primary text-white" : "border-border hover:border-primary/50 hover:text-primary"}`}>
            {label}
          </button>
        ))}
        {!lectures && region !== "all" && <span className="self-center text-[11px] text-muted-foreground">線上直播班各地都能上，一併列出</span>}
      </div>

      {courses.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {courses.map((cls) => <span key={cls.lecture ? courseName(cls) : cls.courseSlug} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${calendarTone(cls).dot}`} />{courseName(cls)}</span>)}
        </div>
      )}

      {lectures && query.isLoading && <p role="status" className="mt-4 text-sm">正在載入講座場次…</p>}
      {lectures && query.isError && <p role="alert" className="mt-4 text-sm">暫時無法載入講座時間，請到<a href="#in-person" className="font-bold underline">實體講座報名區</a>查看。</p>}
      {!lectures && query.isError && <p className="mt-6 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">開班時間暫時載入不了，請稍後再試，或 <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline">加 LINE 詢問</a>。</p>}

      {view === "month" ? (
        <div className="mt-4">
          <div className="grid grid-cols-7 text-center text-xs font-bold text-muted-foreground">
            {WEEKDAYS.map((day, index) => <div key={day} className={`pb-2 ${index === 0 || index === 6 ? "text-primary/70" : ""}`}>{day}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {monthDays.map((day) => {
              const inMonth = day.slice(0, 7) === anchor.slice(0, 7);
              const dayEvents = byDay.get(day) ?? [];
              const isToday = day === today;
              const isSelected = day === selected;
              return (
                <button key={day} type="button" onClick={() => setSelected(isSelected ? null : day)} aria-pressed={isSelected}
                  aria-label={`${shortDay(day)}${dayEvents.length ? `，${dayEvents.length} 堂課` : ""}`} data-testid={dayEvents.length ? "calendar-day-with-class" : undefined}
                  className={`flex min-h-[3.25rem] flex-col items-stretch rounded-xl border p-1 text-left transition-colors sm:min-h-[6.5rem] sm:p-1.5
                    ${isSelected ? "border-primary bg-primary/5 ring-1 ring-primary" : dayEvents.length ? "border-border bg-background hover:border-primary/50" : "border-transparent hover:bg-muted/50"}
                    ${inMonth ? "" : "opacity-40"}`}>
                  <span className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold tabular-nums sm:mx-0 ${isToday ? "bg-primary text-white" : ""}`}>{Number(day.slice(8, 10))}</span>
                  {/* Phone: one dot per class. Wider screens: the classes themselves. */}
                  {dayEvents.length > 0 && (
                    <>
                      <span className="mt-1 flex justify-center gap-0.5 sm:hidden">{dayEvents.slice(0, 3).map((event) => <span key={event.key} className={`h-1.5 w-1.5 rounded-full ${calendarTone(event.cls).dot}`} />)}</span>
                      <span className="mt-1 hidden space-y-1 sm:block">
                        {dayEvents.slice(0, 2).map((event) => (
                          <span key={event.key} className={`block truncate rounded-md px-1.5 py-0.5 text-[11px] font-bold leading-tight ${calendarTone(event.cls).chip}`}>
                            {event.start} {courseName(event.cls)}
                          </span>
                        ))}
                        {dayEvents.length > 2 && <span className="block px-1 text-[11px] font-bold text-muted-foreground">還有 {dayEvents.length - 2} 堂</span>}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-7" data-testid="calendar-week">
          {weekDays.map((day) => {
            const dayEvents = byDay.get(day) ?? [];
            const isToday = day === today;
            return (
              <div key={day} className={`rounded-2xl border p-2 lg:min-h-[11rem] ${day === selected ? "border-primary ring-1 ring-primary" : isToday ? "border-primary/60 bg-primary/5" : "border-border bg-background"} ${dayEvents.length === 0 ? "hidden lg:block" : ""}`}>
                <button type="button" onClick={() => setSelected(day === selected ? null : day)} className={`mb-2 w-full text-left text-sm font-black ${isToday ? "text-primary" : ""}`}>
                  週{WEEKDAYS[keyDate(day).getUTCDay()]}<span className="ml-1.5 font-bold text-muted-foreground tabular-nums">{shortDay(day)}</span>
                </button>
                <div className="space-y-1.5">
                  {dayEvents.length === 0 && <p className="px-1 text-xs text-muted-foreground/70">—</p>}
                  {dayEvents.map((event) => (
                    <button key={event.key} type="button" onClick={() => setSelected(day)} data-testid="calendar-week-item"
                      className={`block w-full rounded-lg px-2 py-1.5 text-left text-xs leading-snug transition-opacity hover:opacity-80 ${calendarTone(event.cls).chip}`}>
                      <span className="block font-black tabular-nums">{event.start}–{event.end}</span>
                      <span className="block font-bold">{courseName(event.cls)}</span>
                      <span className="block truncate opacity-80">{event.cls.deliveryMode === "live" ? "線上直播" : event.cls.location}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* The picked day's classes; before a day is picked, a one-line hint. */}
      {!query.isLoading && !query.isError && (
        selected ? (
          <div className="mt-5 border-t border-border/70 pt-5" data-testid="calendar-day-classes">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm font-black"><CalendarDays className="h-4 w-4 text-primary" />{shortDay(selected)}（{WEEKDAYS[keyDate(selected).getUTCDay()]}）的課</p>
              <button type="button" onClick={() => setSelected(null)} className="text-xs font-bold text-muted-foreground hover:text-foreground">收起</button>
            </div>
            {listed.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{listed.map((event) => <EventCard key={event.key} event={event} now={now} />)}</div>
            ) : (
              <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
                這天沒有排課。
                {nextEvent && <> 下一堂是 <button type="button" onClick={() => { setAnchor(nextEvent.day); setSelected(nextEvent.day); }} className="font-bold text-primary underline">{shortDay(nextEvent.day)} {courseName(nextEvent.cls)}</button>。</>}
              </p>
            )}
          </div>
        ) : (
          <p className="mt-4 text-center text-xs text-muted-foreground" data-testid="calendar-hint">
            {lectures ? (events.length ? "點選有標記的日期，查看講座時間和地點。" : "目前沒有符合的講座場次。") : events.length ? "點有課的日期，就能看當天的課、剩幾席並直接報名。" : region !== "all" ? "這個地區目前沒有排課，可以看看其他地區或線上直播班。" : "新的梯次正在安排中。"}
            {!lectures && !nextEvent && <> 想第一時間知道開班，<a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-primary underline"><MessageCircle className="h-3.5 w-3.5" />加 LINE</a>。</>}
          </p>
        )
      )}
    </div>
  );
}
