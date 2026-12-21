import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Catches a crash anywhere in the app and shows a plain message instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("[app error]", error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div role="alert" className="w-full max-w-md rounded-xl border bg-card p-6 text-center">
          <h1 className="text-xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-muted-foreground">Your saved permits are safe. Please reload the page.</p>
          <button
            type="button"
            className="mt-4 min-h-12 w-full rounded-lg bg-primary px-5 text-base font-bold text-primary-foreground"
            onClick={() => window.location.assign("/")}
            data-testid="button-reload"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
