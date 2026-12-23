import React from "react";
import { MapPin, Video } from "lucide-react";
import { SeatEntitlements } from "@/components/cohorts/seat-entitlements";
import { BigLink, EasyCard, EasyError, EasyLoading, EasyTitle } from "@/components/easy/easy-ui";
import { apiJson, classifyBooking, type MyRegistration } from "@/lib/cohorts";
import { spokenDay, spokenRange } from "@/lib/easy-mode";

/** 上課日期: confirmed classes that are not over yet, then the vouchers that still need a date. */
export default function ClassDates() {
  const [registrations, setRegistrations] = React.useState<MyRegistration[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const load = React.useCallback(() => {
    setFailed(false);
    apiJson<{ registrations: MyRegistration[] }>("/api/cohort-registrations/me")
      .then((data) => setRegistrations(data.registrations || [])).catch(() => setFailed(true));
  }, []);
  React.useEffect(load, [load]);

  const now = Date.now();
  const upcoming = (registrations ?? [])
    .filter((item) => classifyBooking(item) === "confirmed")
    .map((item) => ({ ...item, sessions: item.sessions.filter((session) => Date.parse(session.endsAt) > now) }))
    .filter((item) => item.sessions.length > 0)
    .sort((a, b) => Date.parse(a.sessions[0].startsAt) - Date.parse(b.sessions[0].startsAt));
  const unsettled = (registrations ?? []).some((item) => ["pending", "review"].includes(classifyBooking(item)));

  return (
    <div className="space-y-5">
      <EasyTitle>上課日期</EasyTitle>
      {failed ? <EasyError onRetry={load} /> : !registrations ? <EasyLoading /> : upcoming.length === 0 ? (
        <EasyCard className="p-5"><p className="text-lg font-bold">目前沒有排定的上課日期。</p></EasyCard>
      ) : upcoming.map((item) => {
        const live = item.deliveryMode === "live";
        const Place = live ? Video : MapPin;
        return (
          <EasyCard key={item.id} className="space-y-3 p-5" data-testid={`easy-class-${item.id}`}>
            <p className="text-foreground/75">{item.courseTitle}</p>
            {item.sessions.map((session) => (
              <h2 key={session.startsAt} className="text-2xl font-black leading-snug tracking-normal">
                {spokenDay(session.startsAt)}<br />{spokenRange(session.startsAt, session.endsAt)}
              </h2>
            ))}
            <p className="flex items-start gap-2 text-lg font-bold">
              <Place className="mt-0.5 h-7 w-7 shrink-0 text-primary" aria-hidden />{live ? `線上直播課：${item.location}` : item.location}
            </p>
            {item.notes && <p className="whitespace-pre-line">{item.notes}</p>}
            {!live && <BigLink external href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}>看地圖</BigLink>}
          </EasyCard>
        );
      })}
      <SeatEntitlements onRedeemed={load} />
      {unsettled && <p className="text-lg font-bold">您有報名還沒完成，請按下面查看。</p>}
      <BigLink tone={unsettled ? "main" : "quiet"} href="/my-cohorts">看全部報名</BigLink>
    </div>
  );
}
