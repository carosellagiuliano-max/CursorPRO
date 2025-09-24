'use client';

import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, RefreshCw, Home, Bug, ArrowLeft } from 'lucide-react';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    // Log the error to console in development
    if (process.env.NODE_ENV === 'development') {
      console.group('🚨 Next.js Error Page');
      console.error('Error:', error);
      console.error('Error message:', error.message);
      console.error('Error digest:', error.digest);
      console.error('Error stack:', error.stack);
      console.groupEnd();
    }

    // Report error to monitoring service
    reportError(error);
  }, [error]);

  const reportError = (error: Error) => {
    const errorReport = {
      message: error.message,
      stack: error.stack,
      digest: error.digest,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userAgent: navigator.userAgent,
      type: 'next-js-error-page'
    };

    // Send to error tracking service in production
    if (process.env.NODE_ENV === 'production') {
      fetch('/api/errors/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorReport)
      }).catch(err => {
        console.warn('Failed to report error:', err);
      });
    }
  };

  const handleGoHome = () => {
    window.location.href = '/';
  };

  const handleGoBack = () => {
    window.history.back();
  };

  const isServerError = error.digest !== undefined;
  const isClientError = !isServerError;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950 dark:to-red-900 px-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
            <AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-400" />
          </div>
          <CardTitle className="text-2xl text-red-900 dark:text-red-100">
            {isServerError ? 'Server-Fehler aufgetreten' : 'Unerwarteter Fehler'}
          </CardTitle>
          <CardDescription>
            {isServerError
              ? 'Ein Problem auf dem Server verhindert das Laden der Seite.'
              : 'Die Anwendung ist auf einen unerwarteten Fehler gestoßen.'
            }
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Error Details */}
          <Alert variant="destructive">
            <Bug className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-2">
                <div>
                  <strong>Fehlertyp:</strong> {isServerError ? 'Server-Fehler' : 'Client-Fehler'}
                </div>
                {error.digest && (
                  <div>
                    <strong>Fehler-ID:</strong> <code className="text-xs">{error.digest}</code>
                  </div>
                )}
                <div>
                  <strong>Zeitpunkt:</strong> {new Date().toLocaleString('de-CH')}
                </div>
              </div>
            </AlertDescription>
          </Alert>

          {/* Development Details */}
          {process.env.NODE_ENV === 'development' && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-2">
                  <strong>Entwicklungsmodus - Fehlerdetails:</strong>
                  <pre className="text-xs mt-2 p-3 bg-muted rounded-md overflow-auto max-h-40 whitespace-pre-wrap">
                    {error.message}
                    {error.stack && (
                      <>
                        {'\n\nStack Trace:\n'}
                        {error.stack}
                      </>
                    )}
                  </pre>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* What to do next */}
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <strong>Was Sie tun können:</strong>
              <ul className="list-disc list-inside mt-2 space-y-1">
                <li>Versuchen Sie, die Seite neu zu laden</li>
                <li>Überprüfen Sie Ihre Internetverbindung</li>
                <li>Gehen Sie zurück zur vorherigen Seite</li>
                <li>Besuchen Sie unsere Startseite</li>
                {isServerError && <li>Warten Sie einen Moment und versuchen Sie es erneut</li>}
              </ul>
            </div>

            {/* Action Buttons */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Button onClick={reset} className="w-full">
                <RefreshCw className="mr-2 h-4 w-4" />
                Erneut versuchen
              </Button>

              <Button onClick={handleGoBack} variant="outline" className="w-full">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Zurück
              </Button>

              <Button onClick={handleGoHome} variant="secondary" className="w-full sm:col-span-2">
                <Home className="mr-2 h-4 w-4" />
                Zur Startseite
              </Button>
            </div>
          </div>

          {/* Contact Information */}
          <div className="text-center text-sm text-muted-foreground border-t pt-4">
            <p>
              Wenn das Problem weiterhin besteht, kontaktieren Sie uns:
            </p>
            <div className="mt-2 space-x-4">
              <a
                href="mailto:support@salon-excellence.ch"
                className="text-primary hover:underline"
              >
                support@salon-excellence.ch
              </a>
              <span>•</span>
              <a
                href="tel:+41441234567"
                className="text-primary hover:underline"
              >
                +41 44 123 45 67
              </a>
            </div>
            {error.digest && (
              <p className="mt-2 text-xs">
                Bitte geben Sie die Fehler-ID <code>{error.digest}</code> bei der Kontaktaufnahme an.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}