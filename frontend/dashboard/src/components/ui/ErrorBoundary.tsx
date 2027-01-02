import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Optional compact fallback for a single panel instead of the full stage. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
  label?: string;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Component-level error boundary so one broken panel never blanks the app.
 * Displays a calm fallback without stack traces and offers a safe reset.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep diagnostics in the console for developers without exposing them in the UI.
    console.error(`[Shelf] ${this.props.label ?? "Panel"} failed to render`, error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);
    return (
      <div className="empty-card empty-card--error" role="alert">
        <span className="empty-state-icon">
          <AlertTriangle size={22} aria-hidden="true" />
        </span>
        <h2>{this.props.label ? `${this.props.label} couldn’t load` : "Something went wrong"}</h2>
        <p>
          This panel hit an unexpected error. The rest of Shelf is still available — try reloading
          just this section.
        </p>
        <div className="empty-state-actions">
          <button type="button" className="btn btn--primary pressable" onClick={this.reset}>
            <RotateCcw size={13} aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }
}
