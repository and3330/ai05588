import { useId, useState } from "react";
import { ArrowRight } from "lucide-react";

// Reserved integration details only. Do not load the widget or activate its
// data-livecast-register attribute until the owner approves the binding.
export const STAFF_WEBINAR = {
  scriptUrl: "https://icta-webinar.com/livecast-widget.js",
  registrationId: "53d161f6-68b7-4876-b2f3-ebba3f61d752",
};

export function StaffWebinarButton({ className, testId }: { className: string; testId: string }) {
  const [showNotice, setShowNotice] = useState(false);
  const noticeId = useId();
  return <div>
    <button type="button" data-testid={testId} className={className}
      aria-describedby={showNotice ? noticeId : undefined}
      onClick={() => setShowNotice(true)}>
      立即報名 <ArrowRight aria-hidden className="h-4 w-4" />
    </button>
    {showNotice && <p id={noticeId} role="status" className="mt-2 text-sm text-[hsl(240_10%_32%)]">
      說明會報名尚未開放，敬請期待。
    </p>}
  </div>;
}
