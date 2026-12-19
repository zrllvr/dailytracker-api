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
    let displayMessage = error?.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(displayMessage) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        displayMessage = `Data sync error (${parsed.operationType || 'operation'}): ${parsed.error}`;
      }
    } catch {
      // plain error message
    }
    return { hasError: true, message: displayMessage };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] flex items-center justify-center bg-[#F8FAFC] dark:bg-[#111317] p-6 text-[#0F172A] dark:text-[#F8FAFC]">
          <div className="max-w-md w-full rounded-3xl border border-[#E2E8F0] dark:border-[#2E3542] bg-[#FFFFFF] dark:bg-[#1C2026] p-6 space-y-4 shadow-xl text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </span>
            <h1 className="text-lg font-extrabold">Something went wrong</h1>
            <p className="text-xs text-[#475569] dark:text-[#CBD5E1] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white dark:bg-[#10B981] dark:text-[#052E16] text-sm font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Try Again</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
