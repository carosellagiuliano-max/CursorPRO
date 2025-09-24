import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowLeft, Home } from 'lucide-react';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900">
            <AlertTriangle className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
          </div>
          <CardTitle className="text-2xl">Zugriff verweigert</CardTitle>
          <CardDescription>
            Sie haben keine Berechtigung, auf diese Seite zuzugreifen
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="text-center text-sm text-muted-foreground">
            <p>
              Diese Seite erfordert spezielle Berechtigungen, die Ihrem Konto nicht zugeordnet sind.
            </p>
            <p className="mt-2">
              Falls Sie glauben, dass dies ein Fehler ist, kontaktieren Sie bitte den Administrator.
            </p>
          </div>

          <div className="space-y-3">
            <Button className="w-full" asChild>
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Zur Startseite
              </Link>
            </Button>

            <Button variant="outline" className="w-full" onClick={() => window.history.back()}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Zurück
            </Button>
          </div>

          <div className="text-center text-sm text-muted-foreground">
            Haben Sie Fragen?{' '}
            <Link href="/contact" className="text-primary hover:underline">
              Kontaktieren Sie uns
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}