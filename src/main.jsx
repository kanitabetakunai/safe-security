import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import AppRouter from "./AppRouter.jsx";

const isDevMode = !import.meta.env.PROD && new URLSearchParams(window.location.search).get("dev") === "1";

createRoot(document.getElementById("root")).render(
  isDevMode ? (
    <AppRouter />
  ) : (
    <StrictMode>
      <AppRouter />
    </StrictMode>
  )
);
