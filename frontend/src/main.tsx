import { Starfield3DBackground } from "./components/Starfield3DBackground";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initCloudSync } from "./lib/supabaseSync";
void initCloudSync();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <>
      <Starfield3DBackground />
      <App />
    </>
  </StrictMode>
);
