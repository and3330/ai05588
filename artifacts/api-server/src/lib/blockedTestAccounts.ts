const TEST_EMAILS = new Set(["student1@test.com", "student2@test.com"]);
export function isBlockedTestAccount(email: string, environment = process.env.NODE_ENV, deployed = process.env.REPLIT_DEPLOYMENT) {
  return (environment === "production" || deployed === "1") && TEST_EMAILS.has(email.trim().toLowerCase());
}
