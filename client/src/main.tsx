import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import App from "./App";
import "./index.css";

// An earlier version installed a caching service worker. Remove it so people
// always get the current app.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((regs) => regs.forEach((reg) => reg.unregister()))
    .catch(() => {});
}

createRoot(document.getElementById("root")!).render(<App />);
