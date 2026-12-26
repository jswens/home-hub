import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HubProvider } from "./api/HubContext";
import { App } from "./components/App";
import "./styles/app.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HubProvider>
      <App />
    </HubProvider>
  </StrictMode>,
);
