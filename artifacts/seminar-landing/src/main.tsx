import { createRoot } from "react-dom/client";
import App from "./App";
import { captureAdTouch } from "./lib/adAttribution";
import { captureAiReferral } from "./lib/aiReferral";
import "./index.css";

// Remember ad parameters (utm_*, fbclid) from the landing URL before any SPA redirect drops them.
try { captureAdTouch(); } catch { /* attribution must never block the page */ }
try { captureAiReferral(); } catch { /* same */ }

createRoot(document.getElementById("root")!).render(<App />);
