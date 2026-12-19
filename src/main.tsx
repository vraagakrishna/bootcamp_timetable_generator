import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initialiseAnalytics } from "./analytics";
import "./index.css";

initialiseAnalytics();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
