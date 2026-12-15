import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error?.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Cloud Sync (${parsed.operationType || 'op'} ${parsed.path || ''}): ${parsed.error}`;
      }
    } catch {
      // plain string message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('GuardianShield ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center px-4 text-slate-900">
          <div className="crystal-panel w-full max-w-md rounded-[28px] p-6 text-center">
            <div className="airdroid-badge-rose mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
              <AlertTriangle className="h-6 w-6 text-white" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-slate-900">
              Connection or Permission Notice
            </h2>
            <p className="mt-2 break-words text-xs leading-relaxed text-slate-600">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="crystal-btn-primary mt-5 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              Reload GuardianShield
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
