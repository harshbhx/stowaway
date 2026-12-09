import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "./styles/brand.generated.css";
import "./styles/mark.generated.css";
import "./styles/app.css";
import "./styles/layout.css";
import "./styles/pip.css";
import "./styles/lit.css";
import "./styles/sidebar.css";
import { App } from "./App";
import { bootDone } from "./lib/boot";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
// a page normally clears the boot layer itself; this is the backstop if one never says it has painted
setTimeout(bootDone, 8000);
