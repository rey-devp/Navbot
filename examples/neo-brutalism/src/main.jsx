import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "navbot/styles.css"; // Neo-Brutalism default

import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
