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
      return <main className="error-boundary"><div><span><TriangleAlert size={21} /></span><p className="eyebrow">A ROUGH EDGE</p><h1>This view hit a snag.</h1><p>Reload the desk and we’ll pick it up again.</p><Button onClick={() => window.location.reload()}><RefreshCw size={15} />Reload the desk</Button></div></main>;
    }
    return this.props.children;
  }
}
