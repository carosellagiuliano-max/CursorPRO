import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Home, ArrowLeft, Calendar, Phone } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
      <div className="w-full max-w-2xl space-y-8">
        {/* Main Not Found Card */}
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 text-8xl font-bold text-primary/20">
              404
            </div>
            <CardTitle className="text-2xl">Seite nicht gefunden</CardTitle>
            <CardDescription>
              Die von Ihnen gesuchte Seite existiert nicht oder wurde verschoben.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Search */}
            <div className="space-y-2">
              <label htmlFor="search" className="text-sm font-medium">
                Suchen Sie etwas Bestimmtes?
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Haarschnitt, Färben, Termin..."
                  className="pl-10"
                />
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Button asChild className="w-full">
                <Link href="/">
                  <Home className="mr-2 h-4 w-4" />
                  Zur Startseite
                </Link>
              </Button>

              <Button asChild variant="outline" className="w-full">
                <Link href="/booking">
                  <Calendar className="mr-2 h-4 w-4" />
                  Termin buchen
                </Link>
              </Button>

              <Button asChild variant="secondary" className="w-full">
                <Link href="/services">
                  Unsere Services
                </Link>
              </Button>

              <Button asChild variant="secondary" className="w-full">
                <Link href="/contact">
                  <Phone className="mr-2 h-4 w-4" />
                  Kontakt
                </Link>
              </Button>
            </div>

            <div className="text-center">
              <Button onClick={() => window.history.back()} variant="ghost">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Zurück zur vorherigen Seite
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Popular Links */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Beliebte Seiten</CardTitle>
            <CardDescription>
              Vielleicht finden Sie hier, was Sie suchen
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href="/services/haircuts"
                className="block p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <h3 className="font-medium">Haarschnitte</h3>
                <p className="text-sm text-muted-foreground">
                  Professionelle Schnitte für jeden Typ
                </p>
              </Link>

              <Link
                href="/services/coloring"
                className="block p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <h3 className="font-medium">Färben & Strähnchen</h3>
                <p className="text-sm text-muted-foreground">
                  Farb-Expertise für Ihren Look
                </p>
              </Link>

              <Link
                href="/portal"
                className="block p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <h3 className="font-medium">Kundenportal</h3>
                <p className="text-sm text-muted-foreground">
                  Termine verwalten und Historie einsehen
                </p>
              </Link>

              <Link
                href="/about"
                className="block p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <h3 className="font-medium">Über uns</h3>
                <p className="text-sm text-muted-foreground">
                  Lernen Sie unser Team kennen
                </p>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Help Text */}
        <div className="text-center text-sm text-muted-foreground">
          <p>
            Haben Sie Probleme mit der Website?{' '}
            <Link href="/contact" className="text-primary hover:underline">
              Kontaktieren Sie uns
            </Link>
            {' '}und wir helfen Ihnen gerne weiter.
          </p>
        </div>
      </div>
    </div>
  );
}