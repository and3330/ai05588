import { createHash } from "node:crypto";
import { ReplitConnectors } from "@replit/connectors-sdk";

// Pin the owner's dedicated calendar, never primary or another calendar with the same title.
const calendarHash =
  "1f6afbae42d67f22e45b34e360714603e23c9b15ef7a9e5dd8ab9f3176dc8e79";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const regions = { 北: "北部", 中: "中部", 南: "南部" } as const;
type Lecture = {
  id: string;
  status: string;
  summary?: string;
  visibility?: string;
  organizer?: { self?: boolean };
  location?: string;
  start?: { dateTime?: string };
  end?: { dateTime?: string };
};
export function publicLecture(event: Lecture, now: number) {
  if (
    event.status !== "confirmed" ||
    !event.organizer?.self ||
    !["default", "public"].includes(event.visibility ?? "default")
  )
    return;
  const title = (event.summary ?? "").normalize("NFKC").replace(/\s/g, "");
  if (
    !/幼幼班/.test(title) ||
    !/(實體說明會|實體講座|免費講座)/.test(title) ||
    /取消|截止|停辦|額滿|內部|測試|私人|延期|線上/.test(title)
  )
    return;
  const start = Date.parse(event.start?.dateTime ?? "");
  const end = Date.parse(event.end?.dateTime ?? "");
  if (!(start > now && end > start)) return;
  const area = title.match(/\(([北中南])\)/)?.[1] as
    | keyof typeof regions
    | undefined;
  const city = title.match(/[台臺]北|新北|[台臺]中|高雄/)?.[0];
  const region = area ? regions[area] : city;
  const venue = event.location?.trim();
  const address =
    venue && !/待補|待定|未定|@|https?:|09\d{8}/i.test(venue)
      ? venue.slice(0, 120)
      : "";
  const location = [region, address || "地點待公布"].filter(Boolean).join("・");
  const slot = title.match(/上午場|下午場|早場|午場|晚場/)?.[0];
  return {
    id: hash(event.id).slice(0, 24),
    courseSlug: "ai-starter",
    courseTitle: "幼幼班實體講座",
    name: ["幼幼班免費實體講座", region, slot].filter(Boolean).join("・"),
    location,
    deliveryMode: "physical",
    status: "open",
    signupDeadline: new Date(start).toISOString(),
    sessions: [
      {
        startsAt: new Date(start).toISOString(),
        endsAt: new Date(end).toISOString(),
      },
    ],
  };
}

async function pages<T>(
  client: ReplitConnectors,
  path: string,
  params: URLSearchParams,
) {
  const items: T[] = [];
  for (let i = 0; i < 20; i++) {
    const response = await client.proxy(
      "google-calendar",
      `${path}?${params}`,
      { method: "GET" },
    );
    if (!response.ok) throw new Error(`Calendar HTTP ${response.status}`);
    const page = (await response.json()) as {
      items?: T[];
      nextPageToken?: string;
    };
    items.push(...(page.items ?? []));
    if (!page.nextPageToken) return items;
    params.set("pageToken", page.nextPageToken);
  }
  throw new Error("Calendar page limit");
}

async function refresh() {
  const client = new ReplitConnectors();
  const calendars = await pages<{ id: string; primary?: boolean }>(
    client,
    "/calendar/v3/users/me/calendarList",
    new URLSearchParams({
      maxResults: "250",
      minAccessRole: "owner",
      fields: "nextPageToken,items(id,primary)",
    }),
  );
  const target = calendars.find(
    (c) => !c.primary && hash(c.id) === calendarHash,
  );
  if (!target) throw new Error("Dedicated calendar not found");
  const now = Date.now();
  const events = await pages<Lecture>(
    client,
    `/calendar/v3/calendars/${encodeURIComponent(target.id)}/events`,
    new URLSearchParams({
      singleEvents: "true",
      orderBy: "startTime",
      showDeleted: "false",
      maxResults: "250",
      timeMin: new Date(now).toISOString(),
      timeMax: new Date(now + 366 * 86400000).toISOString(),
      fields:
        "nextPageToken,items(id,summary,status,visibility,organizer(self),location,start(dateTime),end(dateTime))",
    }),
  );
  return events
    .map((e) => publicLecture(e, now))
    .filter((e) => e !== undefined);
}

let cache:
  | { until: number; rows: Awaited<ReturnType<typeof refresh>> }
  | undefined;
let pending: ReturnType<typeof refresh> | undefined;
let retryAfter = 0;
export async function starterCalendar() {
  const now = Date.now();
  if (now < retryAfter) throw new Error("Calendar temporarily unavailable");
  if (!cache || cache.until <= now) {
    pending ??= refresh()
      .then((rows) => {
        cache = { until: now + 300_000, rows };
        return rows;
      })
      .catch((error) => {
        retryAfter = Date.now() + 15000;
        console.warn(
          "Starter calendar unavailable",
          error instanceof Error &&
            /^(Calendar HTTP \d+|Dedicated calendar not found)$/.test(
              error.message,
            )
            ? error.message
            : "request failed",
        );
        throw new Error("Calendar unavailable");
      })
      .finally(() => {
        pending = undefined;
      });
    await pending;
  }
  return cache!.rows.filter(
    (row) => Date.parse(row.signupDeadline) > Date.now(),
  );
}
