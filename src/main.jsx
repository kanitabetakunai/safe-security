import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import AppRouter from "./AppRouter.jsx";

const params = new URLSearchParams(window.location.search);
const isDev = params.get("dev") === "1";

createRoot(document.getElementById("root")).render(
  isDev ? (
    <AppRouter />
  ) : (
    <StrictMode>
      <AppRouter />
    </StrictMode>
  )
);
