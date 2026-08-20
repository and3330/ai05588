import React from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { ArrowLeft, Loader2, CalendarCheck, Search, Filter, Gift, Clock, MessageCircle, ArrowRight, Video, Link as LinkIcon, User, Save } from "lucide-react";
import { cn } from "@/lib/utils";

interface ConsultationBooking {
  id: number;
  userId: number;
  planType: string;
  amount: number;
  currency: string;
  status: string;
  officialWebsiteUrl?: string | null;
  confirmedStartAt?: string | null;
  confirmedDurationMinutes?: number | null;
  confirmedTimezone?: string | null;
  meetingUrl?: string | null;
  communicationStatus?: string;
  unreadCount?: number;
  version: number;
  stripeCheckoutSessionId?: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  userName: string | null;
  userEmail: string | null;
}

interface Message {
  id: number;
  bookingId: number;
  senderUserId: number | null;
  senderType: 'student' | 'staff' | 'system';
  body: string;
  createdAt: string;
  senderName: string | null;
}

const planLabels: Record<string, string> = {
  free_30min: "免費 30 分鐘",
  single_hour: "單次 1 小時",
  package_3h: "小時包 A（3h）",
  package_5h: "小時包 B（5h）",
  package_10h: "小時包 C（10h）",
  monthly_retainer: "月費陪跑顧問",
};

const statusLabels: Record<string, string> = {
  pending: "待確認",
  paid: "已付款",
  confirmed: "已確認",
  completed: "已完成",
  cancelled: "已取消",
};

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  confirmed: "bg-blue-100 text-blue-700",
  completed: "bg-purple-100 text-purple-700",
  cancelled: "bg-gray-100 text-gray-600",
};

const staffCommunicationLabels: Record<string, string> = {
  waiting_staff: "等待管理端回覆",
  waiting_student: "等待學員回覆",
  scheduled: "時段已排定",
  closed: "對話已結束",
};

function formatInTimeZoneForInput(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return asUtc - date.getTime();
}

function localTimeInZoneToIso(value: string, timeZone: string): string {
  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute);
  let instant = new Date(wallClockUtc);
  let offset = timeZoneOffsetMs(instant, timeZone);
  instant = new Date(wallClockUtc - offset);
  const correctedOffset = timeZoneOffsetMs(instant, timeZone);
  if (correctedOffset !== offset) {
    instant = new Date(wallClockUtc - correctedOffset);
  }
  return instant.toISOString();
}

export default function AdminConsultations() {
  const { data: user } = useGetMe();
  const [bookings, setBookings] = React.useState<ConsultationBooking[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [selectedBooking, setSelectedBooking] = React.useState<ConsultationBooking | null>(null);

  const fetchBookings = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/consultations", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setLoadError("");
        setBookings(data);
      } else {
        const data = await res.json().catch(() => null);
        setLoadError(data?.message || "無法載入諮詢資料");
      }
    } catch (err) {
      console.error(err);
      setLoadError("網路連線失敗，請稍後再試");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  if (user?.role !== "admin" && user?.role !== "sub_admin") {
    return <div className="text-center py-20 text-muted-foreground font-bold">沒有權限</div>;
  }

  const freeCount = bookings.filter((b) => b.planType === "free_30min").length;
  const paidCount = bookings.filter((b) => b.planType !== "free_30min").length;
  const pendingFreeCount = bookings.filter((b) => b.planType === "free_30min" && b.status === "pending").length;
  const totalUnread = bookings.reduce((acc, b) => acc + (b.unreadCount || 0), 0);

  const filtered = bookings.filter((b) => {
    const matchSearch =
      !search ||
      b.userName?.toLowerCase().includes(search.toLowerCase()) ||
      b.userEmail?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || b.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (selectedBooking) {
    // Keep booking data fresh if list updates via polling
    const freshBooking = bookings.find(b => b.id === selectedBooking.id) || selectedBooking;
    return (
      <AdminBookingDetail
        booking={freshBooking}
        onBack={() => { setSelectedBooking(null); fetchBookings(); }}
        onUpdate={() => { fetchBookings(); }}
      />
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/lessons">
          <span className="p-2 rounded-xl hover:bg-muted transition-colors cursor-pointer">
            <ArrowLeft className="w-5 h-5 text-muted-foreground" />
          </span>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-display font-bold text-foreground">諮詢管理</h1>
          <p className="text-sm font-medium text-muted-foreground mt-1">查看所有學員的一對一諮詢記錄</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {totalUnread > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/20">
              <MessageCircle className="w-4 h-4 text-primary" />
              <span className="font-bold text-primary text-sm">{totalUnread} 則未讀訊息</span>
            </div>
          )}
          {pendingFreeCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200">
              <Clock className="w-4 h-4 text-amber-600" />
              <span className="font-bold text-amber-600 text-sm">{pendingFreeCount} 筆待確認</span>
            </div>
          )}
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-green-50 border border-green-200">
            <Gift className="w-4 h-4 text-green-600" />
            <span className="font-bold text-green-700 text-sm">{freeCount} 筆免費</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-50 border border-purple-200">
            <Clock className="w-4 h-4 text-purple-600" />
            <span className="font-bold text-purple-700 text-sm">{paidCount} 筆付費</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋學員名稱或 Email..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-input bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
          >
            <option value="all">全部狀態</option>
            <option value="pending">待確認/付款</option>
            <option value="paid">已付款</option>
            <option value="confirmed">已確認</option>
            <option value="completed">已完成</option>
            <option value="cancelled">已取消</option>
          </select>
        </div>
      </div>

      {loadError && (
        <div className="mb-6 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive" role="alert">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <CalendarCheck className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground font-bold">目前沒有諮詢記錄</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">學員</th>
                <th className="text-left px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">方案</th>
                <th className="text-right px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">金額</th>
                <th className="text-center px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">狀態</th>
                <th className="text-left px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">預約時間</th>
                <th className="text-center px-5 py-4 font-bold text-muted-foreground uppercase text-xs tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-b border-border/50 hover:bg-muted/10 transition-colors">
                  <td className="px-5 py-4">
                    <div className="font-bold text-foreground">{b.userName || "—"}</div>
                    <div className="text-xs font-medium text-muted-foreground mt-0.5">{b.userEmail}</div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold",
                      b.planType === "free_30min" ? "bg-green-50 text-green-700 border border-green-200" : "bg-purple-50 text-purple-700 border border-purple-200"
                    )}>
                      {b.planType === "free_30min" ? <Gift className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {planLabels[b.planType] || b.planType}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-foreground">
                    {b.amount === 0 ? "免費" : `NT$ ${b.amount.toLocaleString()}`}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <span className={cn("inline-block px-3 py-1 rounded-xl text-xs font-bold shadow-sm", statusColors[b.status] || "bg-gray-100 text-gray-600")}>
                        {b.planType === "free_30min" && b.status === "pending" ? "待確認" : (statusLabels[b.status] || b.status)}
                      </span>
                      {b.unreadCount && b.unreadCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                          <MessageCircle className="w-3 h-3" />
                          {b.unreadCount} 未讀
                        </span>
                      ) : null}
                      {b.communicationStatus && (
                        <span className="text-[10px] font-bold text-muted-foreground">
                          {staffCommunicationLabels[b.communicationStatus] || b.communicationStatus}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-muted-foreground text-xs font-medium">
                    {new Date(b.createdAt).toLocaleString("zh-TW")}
                  </td>
                  <td className="px-5 py-4 text-center">
                    <button
                      onClick={() => setSelectedBooking(b)}
                      data-testid={`button-manage-booking-${b.id}`}
                      className="px-4 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 mx-auto"
                    >
                      查看詳情 <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminBookingDetail({ booking, onBack, onUpdate }: { booking: ConsultationBooking, onBack: () => void, onUpdate: () => void }) {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [messageBody, setMessageBody] = React.useState("");
  const [sendingMsg, setSendingMsg] = React.useState(false);
  const [msgError, setMsgError] = React.useState("");
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  // Form State
  const [status, setStatus] = React.useState(booking.status);
  const [note, setNote] = React.useState(booking.note || "");
  const [startAt, setStartAt] = React.useState(() => {
    if (!booking.confirmedStartAt) return "";
    return formatInTimeZoneForInput(
      booking.confirmedStartAt,
      booking.confirmedTimezone || "Asia/Taipei",
    );
  });
  const [duration, setDuration] = React.useState(booking.confirmedDurationMinutes?.toString() || (booking.planType === "free_30min" ? "30" : "60"));
  const [timezone, setTimezone] = React.useState(booking.confirmedTimezone || "Asia/Taipei");
  const [meetingUrl, setMeetingUrl] = React.useState(booking.meetingUrl || "");
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState("");
  const [saveSuccess, setSaveSuccess] = React.useState("");

  React.useEffect(() => {
    setStatus(booking.status);
    setNote(booking.note || "");
    setStartAt(
      booking.confirmedStartAt
        ? formatInTimeZoneForInput(
            booking.confirmedStartAt,
            booking.confirmedTimezone || "Asia/Taipei",
          )
        : "",
    );
    setDuration(
      booking.confirmedDurationMinutes?.toString() ||
        (booking.planType === "free_30min" ? "30" : "60"),
    );
    setTimezone(booking.confirmedTimezone || "Asia/Taipei");
    setMeetingUrl(booking.meetingUrl || "");
  }, [booking.version]);

  const fetchMessages = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/consultations/${booking.id}/messages`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setMsgError("");
      } else {
        const data = await res.json().catch(() => null);
        setMsgError(data?.message || "無法載入訊息");
      }
    } catch (err) {
      console.error(err);
      setMsgError("訊息連線失敗，請稍後再試");
    }
  }, [booking.id]);

  React.useEffect(() => {
    fetchMessages();
    const interval = setInterval(() => {
      fetchMessages();
      onUpdate(); // refresh unread count from list API
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchMessages, onUpdate]);

  React.useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setSendingMsg(true);
    setMsgError("");
    try {
      const res = await fetch(`/api/admin/consultations/${booking.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: messageBody }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.message || "發送失敗");
      }
      setMessageBody("");
      fetchMessages();
      onUpdate();
    } catch (err: any) {
      setMsgError(err.message || "網路錯誤");
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    setSaveSuccess("");

    if (status === "confirmed" && (!startAt || !duration)) {
      setSaving(false);
      setSaveError("確認預約時必須填寫時間與時長");
      return;
    }

    try {
      const payload = {
        status,
        note,
        confirmedStartAt: startAt ? localTimeInZoneToIso(startAt, timezone) : null,
        confirmedDurationMinutes: duration ? parseInt(duration) : null,
        confirmedTimezone: timezone,
        meetingUrl,
        version: booking.version,
      };

      const res = await fetch(`/api/admin/consultations/${booking.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const d = await res.json();
        if (res.status === 409) onUpdate();
        throw new Error(d.message || "更新失敗");
      }

      setSaveSuccess("已成功更新預約資訊");
      onUpdate();
      setTimeout(() => setSaveSuccess(""), 3000);
    } catch (err: any) {
      setSaveError(err.message || "網路錯誤");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <button
        onClick={onBack}
        data-testid="button-back-to-list"
        className="flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> 返回諮詢列表
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Details & Settings */}
        <div className="lg:col-span-1 space-y-6">
          <div className="p-6 rounded-2xl border border-border bg-white shadow-sm">
            <h3 className="font-bold text-lg text-foreground mb-5 flex items-center gap-2">
              <User className="w-5 h-5 text-primary" /> 學員資訊
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground mb-1">姓名 / Email</p>
                <p className="font-bold text-foreground text-base">{booking.userName}</p>
                <p className="font-medium text-sm text-muted-foreground">{booking.userEmail}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground mb-1">預約方案</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold",
                    booking.planType === "free_30min" ? "bg-green-50 text-green-700 border border-green-200" : "bg-purple-50 text-purple-700 border border-purple-200"
                  )}>
                    {booking.planType === "free_30min" ? <Gift className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {planLabels[booking.planType] || booking.planType}
                  </span>
                </div>
                {booking.communicationStatus && (
                  <p className="mt-2 text-xs font-bold text-primary" data-testid="text-communication-status">
                    {staffCommunicationLabels[booking.communicationStatus] || booking.communicationStatus}
                  </p>
                )}
              </div>
              {booking.officialWebsiteUrl && (
                <div>
                  <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground mb-1">官方網站</p>
                  <a href={booking.officialWebsiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline break-all">
                    <LinkIcon className="w-4 h-4 shrink-0" />
                    {booking.officialWebsiteUrl}
                  </a>
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveDetails} className="p-6 rounded-2xl border border-border bg-white shadow-sm space-y-5">
            <h3 className="font-bold text-lg text-foreground mb-2 flex items-center gap-2">
              <Save className="w-5 h-5 text-primary" /> 排程與狀態
            </h3>

            {saveError && <div className="p-3 rounded-xl bg-destructive/10 text-destructive text-sm font-bold border border-destructive/20">{saveError}</div>}
            {saveSuccess && <div className="p-3 rounded-xl bg-green-50 text-green-700 text-sm font-bold border border-green-200">{saveSuccess}</div>}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">狀態</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                >
                  <option value="pending">待確認 (Pending)</option>
                  {booking.planType !== "free_30min" && (
                    <option value="paid" disabled={booking.status !== "paid"}>
                      已付款 (由金流更新)
                    </option>
                  )}
                  <option value="confirmed">已確認 (Confirmed)</option>
                  <option value="completed">已完成 (Completed)</option>
                  <option value="cancelled">已取消 (Cancelled)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">確認時間</label>
                <input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold text-foreground mb-1.5">時長 (分鐘)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-foreground mb-1.5">時區</label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                  >
                    <option value="Asia/Taipei">台北 (Asia/Taipei)</option>
                    <option value="Asia/Hong_Kong">香港 (Asia/Hong_Kong)</option>
                    <option value="Asia/Kuala_Lumpur">吉隆坡 (Asia/Kuala_Lumpur)</option>
                    <option value="Asia/Singapore">新加坡 (Asia/Singapore)</option>
                    <option value="America/Los_Angeles">美西 (America/Los_Angeles)</option>
                    <option value="America/New_York">美東 (America/New_York)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">視訊連結 (Zoom/Google Meet)</label>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="https://zoom.us/j/..."
                  className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-foreground mb-1.5">內部備註 (學員不可見)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl border border-input bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all resize-none"
                  placeholder="內部註記..."
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              data-testid="button-save-details"
              className="w-full py-3.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-md shadow-primary/20 mt-4 flex justify-center"
            >
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : "儲存設定"}
            </button>
          </form>
        </div>

        {/* Right Column: Chat Inbox */}
        <div className="lg:col-span-2 flex flex-col h-[750px] border border-border rounded-2xl bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-border bg-muted/30 flex justify-between items-center">
            <h3 className="font-bold text-foreground flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" /> 私密收件夾
            </h3>
            {booking.unreadCount && booking.unreadCount > 0 ? (
               <span className="text-xs font-bold bg-primary text-white px-2.5 py-1 rounded-lg shadow-sm">
                 {booking.unreadCount} 則未讀
               </span>
            ) : null}
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
            {messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-muted-foreground text-sm font-bold">
                目前沒有訊息
              </div>
            ) : (
              messages.map((m) => {
                const isMe = m.senderType === "staff";
                const isSystem = m.senderType === "system";

                if (isSystem) {
                  return (
                     <div key={m.id} className="flex justify-center my-6">
                       <span className="bg-muted border border-border px-4 py-1.5 rounded-full text-xs font-bold text-muted-foreground shadow-sm">
                         {m.body}
                       </span>
                     </div>
                  );
                }

                return (
                  <div key={m.id} className={cn("flex flex-col max-w-[85%]", isMe ? "ml-auto items-end" : "mr-auto items-start")}>
                    <div className="text-[11px] text-muted-foreground/80 mb-1.5 px-1 font-bold">
                      {isMe ? "你 (管理員)" : m.senderName || "學員"} • {new Date(m.createdAt).toLocaleTimeString("zh-TW", { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className={cn(
                      "px-4 py-3 rounded-2xl whitespace-pre-wrap text-sm shadow-sm",
                      isMe
                        ? "bg-primary text-white rounded-br-sm shadow-primary/20"
                        : "bg-white border border-border text-foreground rounded-bl-sm font-medium"
                    )}>
                      {m.body}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-5 border-t border-border bg-white">
            {msgError && <div className="text-destructive text-xs mb-3 px-1 font-bold">{msgError}</div>}
            <form onSubmit={handleSendMessage} className="flex gap-3">
              <textarea
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="回覆學員..."
                disabled={sendingMsg || booking.status === "cancelled"}
                maxLength={5000}
                rows={2}
                data-testid="input-chat-message"
                className="flex-1 px-4 py-3.5 rounded-xl border border-input bg-muted/20 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all disabled:opacity-50 resize-none"
              />
              <button
                type="submit"
                disabled={sendingMsg || !messageBody.trim() || booking.status === "cancelled"}
                data-testid="button-chat-send"
                className="px-8 py-3.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors shadow-sm shadow-primary/20"
              >
                {sendingMsg ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : "發送"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
