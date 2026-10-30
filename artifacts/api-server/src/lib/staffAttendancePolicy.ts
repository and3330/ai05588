import crypto from "node:crypto";

/** 修改文字即自動換版；舊訂單保留當時同意的原文與版本。 */
export const STAFF_ATTENDANCE_POLICY_TEXT =
  "我了解實體名額有限；若無法到場，將以線上同步直播參加，不因此退費或改期。";
export const STAFF_ATTENDANCE_POLICY = {
  text: STAFF_ATTENDANCE_POLICY_TEXT,
  version: crypto.createHash("sha256").update(STAFF_ATTENDANCE_POLICY_TEXT).digest("hex").slice(0, 16),
};
export type AttendanceConsentInput = { attendanceConsent?: boolean; attendancePolicyVersion?: string };
export function hasCurrentAttendanceConsent(input: AttendanceConsentInput) {
  return input.attendanceConsent === true && input.attendancePolicyVersion === STAFF_ATTENDANCE_POLICY.version;
}
export function attendanceConsentSnapshot(userId: number, ipAddress?: string | null) {
  return { accepted: true, ...STAFF_ATTENDANCE_POLICY, acceptedAt: new Date().toISOString(), userId, ipAddress: ipAddress ?? null };
}
