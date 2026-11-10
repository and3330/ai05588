import { tracking } from "./tracking";

export const SEMINAR_WEBINAR_ID = "f9c686d9-1a2c-47aa-bccf-8bcc3af2dc98";
export const SEMINAR_REGISTER_URL = `https://icta-webinar.com/register/${SEMINAR_WEBINAR_ID}`;
export const OPEN_SEMINAR_REGISTRATION = "ai-university:open-entrepreneur-registration";

/**
 * Open the approved SellCase form-only embed in the shared registration dialog.
 * Only attribution fields are forwarded, never arbitrary query credentials.
 */
export function openSeminarRegistration(source = "register") {
  tracking.ctaClick("免費報名課前說明會", source);

  const url = new URL(SEMINAR_REGISTER_URL);
  const params = new URLSearchParams(window.location.search);
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
    const value = params.get(key);
    if (value) url.searchParams.set(key, value.slice(0, 500));
  }
  window.dispatchEvent(new CustomEvent(OPEN_SEMINAR_REGISTRATION, { detail: { registrationUrl: url.href } }));
}
