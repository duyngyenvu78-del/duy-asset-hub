import { Starfield3DBackground } from "./components/Starfield3DBackground";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initCloudSync } from "./lib/supabaseSync";
// Chờ dữ liệu cloud (tối đa 6 giây) rồi mới vẽ, tránh dữ liệu mẫu ghi đè dữ liệu thật trên máy mới.
const ready = Promise.race([initCloudSync(), new Promise((r) => setTimeout(r, 6000))]);

void ready.finally(() => createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <>
      <Starfield3DBackground />
      <App />
    </>
  </StrictMode>
));
