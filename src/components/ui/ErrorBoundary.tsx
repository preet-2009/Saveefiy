import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Saveefiy ErrorBoundary]', error, info.componentStack);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="card-surface rounded-2xl p-6 text-center flex flex-col items-center gap-3 border border-coral/40"
        >
          <div className="w-11 h-11 rounded-full bg-coral/15 text-coral flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="font-display text-lg font-semibold text-ink">
            {this.props.fallbackTitle ?? 'Something hiccuped while drawing this panel'}
          </h3>
          <p className="text-sm text-ink-secondary max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-glacial/15 text-glacial border border-glacial/30 hover:bg-glacial/25 text-sm font-semibold transition"
          >
            <RotateCcw className="w-4 h-4" />
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
