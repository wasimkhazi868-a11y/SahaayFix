import React from 'react';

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
    return {
      hasError: true,
      message: error?.message || 'Something went wrong while rendering the page.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('SahaayFix ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            maxWidth: 520,
            margin: '60px auto',
            padding: 28,
            background: '#fff',
            border: '1px solid #e5ebf3',
            borderRadius: 20,
            textAlign: 'center',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          <div style={{ fontSize: 44 }}>⚠️</div>
          <h2 style={{ margin: '10px 0 8px' }}>Something went wrong</h2>
          <p style={{ color: '#718096', fontSize: 13, lineHeight: 1.6, wordBreak: 'break-word' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginTop: 14 }}
            onClick={() => window.location.reload()}
          >
            Reload SahaayFix
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
