import { Component, type ErrorInfo, type PropsWithChildren } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "./ui";

type State = { failed: boolean };

export class GlobalErrorBoundary extends Component<PropsWithChildren, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Component details may contain user data; keep this boundary quiet by default.
  }

  render() {
    if (this.state.failed) {
      return <main className="error-boundary"><div><span><TriangleAlert size={21} /></span><p className="eyebrow">WORKSPACE ERROR</p><h1>This view hit a snag.</h1><p>Reload this page to return to your workspace.</p><Button onClick={() => window.location.reload()}><RefreshCw size={15} />Refresh workspace</Button></div></main>;
    }
    return this.props.children;
  }
}
