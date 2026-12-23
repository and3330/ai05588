import { useGetMe } from "@workspace/api-client-react";
import { BigLink, EasyTitle } from "@/components/easy/easy-ui";
import { useMembership } from "@/hooks/use-membership";

const LINE_URL = "https://lin.ee/xTi1XBz";

export default function AskTeacher() {
  const { data: user } = useGetMe();
  const { loaded, isFree } = useMembership();
  // The AI tutor follows the same rule as the menu of the full portal.
  const canChat = loaded && !isFree && user?.courseTier !== "starter";
  return (
    <div className="space-y-5">
      <EasyTitle>想怎麼問？</EasyTitle>
      <div>
        <BigLink tone="main" external href={LINE_URL} data-testid="easy-ask-line">用 LINE 問老師</BigLink>
        <p className="mt-2 px-1 text-foreground/75">會打開 LINE，直接打字就可以。</p>
      </div>
      {canChat && (
        <div>
          <BigLink href="/ai-chat" data-testid="easy-ask-ai">問 AI 助教</BigLink>
          <p className="mt-2 px-1 text-foreground/75">由 AI 馬上回答，半夜也可以問。</p>
        </div>
      )}
    </div>
  );
}
