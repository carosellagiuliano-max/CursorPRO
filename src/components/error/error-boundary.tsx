'use client';

import * as React from 'react';
import { Component, ErrorInfo, ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, RefreshCw, Home, Bug, Copy, Check } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  errorId: string;
  copied: boolean;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, errorInfo: ErrorInfo, retry: () => void) => ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  isolate?: boolean;
  level?: 'page' | 'component' | 'critical';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private retryTimeoutId: number | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);

    this.state = {
      hasError: false,
      errorId: this.generateErrorId(),
      copied: false
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
      errorId: ErrorBoundary.generateErrorId()
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { onError, level = 'component' } = this.props;

    // Update state with error info
    this.setState({
      error,
      errorInfo,
      errorId: this.generateErrorId()
    });

    // Log error to console in development
    if (process.env.NODE_ENV === 'development') {
      console.group(`🚨 Error Boundary Caught Error (${level})`);
      console.error('Error:', error);
      console.error('Error Info:', errorInfo);
      console.error('Component Stack:', errorInfo.componentStack);
      console.groupEnd();
    }

    // Report to error tracking service
    this.reportError(error, errorInfo);

    // Call custom error handler if provided
    if (onError) {
      onError(error, errorInfo);
    }

    // Auto-retry for component-level errors after delay
    if (level === 'component' && !this.retryTimeoutId) {
      this.retryTimeoutId = window.setTimeout(() => {
        this.handleRetry();
      }, 5000);
    }
  }

  componentWillUnmount() {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }
  }

  private static generateErrorId(): string {
    return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateErrorId(): string {
    return ErrorBoundary.generateErrorId();
  }

  private reportError(error: Error, errorInfo: ErrorInfo) {
    const errorReport = {
      errorId: this.state.errorId,
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      level: this.props.level || 'component',
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
      userId: this.getUserId(),
      props: this.props.isolate ? 'isolated' : 'included'
    };

    // Send to error tracking service (Sentry, LogRocket, etc.)
    if (process.env.NODE_ENV === 'production') {
      this.sendToErrorService(errorReport);
    }

    // Store locally for debugging
    this.storeErrorLocally(errorReport);
  }

  private getUserId(): string | null {
    try {
      // Try to get user ID from auth context or local storage
      const authData = localStorage.getItem('auth-storage');
      if (authData) {
        const parsed = JSON.parse(authData);
        return parsed.user?.id || null;
      }
    } catch {
      // Ignore errors when accessing auth data
    }
    return null;
  }

  private sendToErrorService(errorReport: any) {
    // In a real app, you would send this to your error tracking service
    // Example implementations:

    // Sentry
    // if (window.Sentry) {
    //   window.Sentry.captureException(errorReport);
    // }

    // Custom API endpoint
    fetch('/api/errors/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(errorReport)
    }).catch(err => {
      console.warn('Failed to report error to service:', err);
    });
  }

  private storeErrorLocally(errorReport: any) {
    try {
      const errors = JSON.parse(localStorage.getItem('app-errors') || '[]');
      errors.push(errorReport);

      // Keep only last 10 errors
      if (errors.length > 10) {
        errors.splice(0, errors.length - 10);
      }

      localStorage.setItem('app-errors', JSON.stringify(errors));
    } catch (error) {
      console.warn('Failed to store error locally:', error);
    }
  }

  private handleRetry = () => {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
      this.retryTimeoutId = null;
    }

    this.setState({
      hasError: false,
      error: undefined,
      errorInfo: undefined,
      errorId: this.generateErrorId(),
      copied: false
    });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  private handleCopyError = async () => {
    const { error, errorInfo, errorId } = this.state;

    const errorText = `
Error ID: ${errorId}
Error: ${error?.message}
Stack: ${error?.stack}
Component Stack: ${errorInfo?.componentStack}
URL: ${window.location.href}
Timestamp: ${new Date().toISOString()}
    `.trim();

    try {
      await navigator.clipboard.writeText(errorText);
      this.setState({ copied: true });

      setTimeout(() => {
        this.setState({ copied: false });
      }, 2000);
    } catch (err) {
      console.warn('Failed to copy error to clipboard:', err);
    }
  };

  render() {
    const { hasError, error, errorInfo, errorId, copied } = this.state;
    const { children, fallback, level = 'component', isolate = false } = this.props;

    if (!hasError) {
      return children;
    }

    // Use custom fallback if provided
    if (fallback && error && errorInfo) {
      return fallback(error, errorInfo, this.handleRetry);
    }

    // Critical level errors get full page treatment
    if (level === 'critical') {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950 dark:to-red-900 px-4">
          <Card className="w-full max-w-2xl">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
                <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
              </div>
              <CardTitle className="text-2xl text-red-900 dark:text-red-100">
                Kritischer Fehler aufgetreten
              </CardTitle>
              <CardDescription>
                Die Anwendung ist auf einen schwerwiegenden Fehler gestoßen und kann nicht fortfahren.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
              <Alert variant="destructive">
                <Bug className="h-4 w-4" />
                <AlertTitle>Fehler-ID: {errorId}</AlertTitle>
                <AlertDescription>
                  Bitte teilen Sie diese ID dem Support-Team mit, um bei der Problemlösung zu helfen.
                </AlertDescription>
              </Alert>

              {process.env.NODE_ENV === 'development' && error && (
                <div className="space-y-4">
                  <Alert>
                    <AlertTitle>Entwicklungsmodus - Fehlerdetails:</AlertTitle>
                    <AlertDescription>
                      <pre className="text-xs mt-2 p-2 bg-muted rounded overflow-auto max-h-40">
                        {error.message}
                        {'\n\n'}
                        {error.stack}
                      </pre>
                    </AlertDescription>
                  </Alert>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={this.handleCopyError}
                    className="w-full"
                  >
                    {copied ? (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Kopiert!
                      </>
                    ) : (
                      <>
                        <Copy className="mr-2 h-4 w-4" />
                        Fehlerdetails kopieren
                      </>
                    )}
                  </Button>
                </div>
              )}

              <div className="flex gap-3">
                <Button onClick={this.handleReload} className="flex-1">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Seite neu laden
                </Button>
                <Button onClick={this.handleGoHome} variant="outline" className="flex-1">
                  <Home className="mr-2 h-4 w-4" />
                  Zur Startseite
                </Button>
              </div>

              <div className="text-center text-sm text-muted-foreground">
                Wenn das Problem weiterhin besteht, kontaktieren Sie uns unter{' '}
                <a href="mailto:support@salon-excellence.ch" className="text-primary hover:underline">
                  support@salon-excellence.ch
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // Page level errors get a prominent treatment
    if (level === 'page') {
      return (
        <div className="min-h-[50vh] flex items-center justify-center px-4">
          <Card className="w-full max-w-lg">
            <CardHeader className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900">
                <AlertTriangle className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
              </div>
              <CardTitle>Seite konnte nicht geladen werden</CardTitle>
              <CardDescription>
                Ein Fehler ist beim Laden dieser Seite aufgetreten.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <Alert>
                <Bug className="h-4 w-4" />
                <AlertDescription>
                  Fehler-ID: <code className="text-xs">{errorId}</code>
                </AlertDescription>
              </Alert>

              <div className="flex gap-3">
                <Button onClick={this.handleRetry} className="flex-1">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Erneut versuchen
                </Button>
                <Button onClick={this.handleGoHome} variant="outline">
                  <Home className="mr-2 h-4 w-4" />
                  Startseite
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    // Component level errors get a minimal treatment
    return (
      <div className={`p-4 rounded-lg border border-destructive/20 bg-destructive/5 ${isolate ? 'my-2' : ''}`}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
          <div className="flex-1 space-y-2">
            <div>
              <h4 className="text-sm font-medium text-destructive">
                Komponente konnte nicht geladen werden
              </h4>
              <p className="text-xs text-muted-foreground">
                Fehler-ID: {errorId}
              </p>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={this.handleRetry}
              className="h-7 text-xs"
            >
              <RefreshCw className="mr-1 h-3 w-3" />
              Erneut versuchen
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

// Convenience components for different error levels
export const CriticalErrorBoundary: React.FC<{ children: ReactNode }> = ({ children }) => (
  <ErrorBoundary level="critical">
    {children}
  </ErrorBoundary>
);

export const PageErrorBoundary: React.FC<{ children: ReactNode }> = ({ children }) => (
  <ErrorBoundary level="page">
    {children}
  </ErrorBoundary>
);

export const ComponentErrorBoundary: React.FC<{
  children: ReactNode;
  isolate?: boolean;
}> = ({ children, isolate = false }) => (
  <ErrorBoundary level="component" isolate={isolate}>
    {children}
  </ErrorBoundary>
);