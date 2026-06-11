import { tracking } from "./tracking";

const SEMINAR_REGISTER_URL = "https://ictaorg.ewebinar.com/webinar/23759";

/**
 * Open the same free seminar (eWebinar) registration as the homepage.
 *
 * Prefers clicking the embedded widget's register button (so the in-page modal
 * opens); falls back to opening the webinar URL in a new tab when the widget
 * has not mounted (e.g. routes where the widget script is suppressed).
 */
export function openSeminarRegistration(source = "register") {
  tracking.ctaClick("免費報名課前說明會", source);

  const ewButton =
    document.querySelector<HTMLElement>("#w1775097737885 .ewebinar__RegisterButton") ??
    document.querySelector<HTMLElement>(".ewebinar__RegisterButton");

  if (ewButton) {
    ewButton.click();
    return;
  }

  window.open(SEMINAR_REGISTER_URL, "_blank", "noopener,noreferrer");
}
