import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BoxdLens } from './BoxdLens';
import { I18nProvider } from './i18n/I18nContext';
import { DICTIONARIES } from './i18n/formatters';
import { loadLocale, STORAGE_KEYS } from './services/storage';
import './index.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const copy = DICTIONARIES[loadLocale()].errorBoundary;
    return {
      hasError: true,
      message: error?.message || copy.fallbackMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('BoxdLens render error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      const copy = DICTIONARIES[loadLocale()].errorBoundary;
      return (
        <div className="min-h-screen bg-[#14181c] text-[#eef2f6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-red-500/40 bg-[#1f262d] p-6 space-y-3">
            <h1 className="text-lg font-bold text-red-300">{copy.title}</h1>
            <p className="text-sm text-[#99aabb] break-words">{this.state.message}</p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-[#00e054] px-4 py-2 text-xs font-semibold text-[#14181c]"
              >
                {copy.reloadPage}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.removeItem(STORAGE_KEYS.DATA);
                    window.localStorage.removeItem(STORAGE_KEYS.META_CACHE);
                    window.localStorage.removeItem(STORAGE_KEYS.SETTINGS);
                  } catch {
                    window.localStorage.clear();
                  }
                  window.location.reload();
                }}
                className="rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-200"
              >
                {copy.resetLocalData}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <I18nProvider>
          <BoxdLens />
        </I18nProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
