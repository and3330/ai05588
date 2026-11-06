import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { initFunnelJourney } from "./lib/funnelTracking";

// First-party journey_id + first-touch UTM (no network calls, no PII).
initFunnelJourney();

createRoot(document.getElementById("root")!).render(<App />);
