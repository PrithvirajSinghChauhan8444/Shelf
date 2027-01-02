import "@fontsource/figtree/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { OverlayStackProvider } from "./state/OverlayStackContext";
import { WorkspaceProvider } from "./state/WorkspaceContext";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/shell.css";
import "./styles/views.css";
import "./styles/manage.css";
import "./styles/manage-tiles.css";
import "./styles/manage-trash.css";
import "./styles/chat.css";
import "./styles/states.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Dashboard root element #root was not found");
}

createRoot(rootElement).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <OverlayStackProvider>
        <WorkspaceProvider>
          <ErrorBoundary label="Shelf">
            <App />
          </ErrorBoundary>
        </WorkspaceProvider>
      </OverlayStackProvider>
    </MotionConfig>
  </StrictMode>,
);
