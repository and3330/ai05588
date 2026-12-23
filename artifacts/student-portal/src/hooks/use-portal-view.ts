import React from "react";
import { useGetMe } from "@workspace/api-client-react";
import { readView, saveView, subscribeView, type PortalView } from "@/lib/easy-mode";

/** The signed-in student's choice between 簡易版 and 進階版. Staff always get the full portal (view is null). */
export function usePortalView() {
  const { data: user } = useGetMe();
  const studentId = user && user.role !== "admin" && user.role !== "sub_admin" ? user.id : null;
  const view = React.useSyncExternalStore(subscribeView, () => (studentId == null ? null : readView(studentId)));
  const update = React.useCallback((change: Partial<PortalView>) => {
    if (studentId != null) saveView(studentId, change);
  }, [studentId]);
  return { view, update };
}
