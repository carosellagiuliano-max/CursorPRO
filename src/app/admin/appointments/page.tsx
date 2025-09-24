import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Calendar,
  Clock,
  Users,
  Filter,
  Download,
  Plus,
  Search,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle
} from 'lucide-react';
import Link from 'next/link';
import { AppointmentCalendar } from '@/components/admin/appointment-calendar';
import { AppointmentsList } from '@/components/admin/appointments-list';
import { AppointmentStats } from '@/components/admin/appointment-stats';
import { AppointmentFilters } from '@/components/admin/appointment-filters';
import { AppointmentActions } from '@/components/admin/appointment-actions';

export const metadata: Metadata = {
  title: 'Termine verwalten | Admin Dashboard',
  description: 'Verwalten Sie alle Termine, Buchungen und Verfügbarkeiten.',
};

export default function AppointmentsManagementPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Termine verwalten</h1>
          <p className="text-muted-foreground">
            Vollständige Kontrolle über alle Termine, Buchungen und Verfügbarkeiten
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Aktualisieren
          </Button>
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Suspense fallback={<Button disabled><Plus className="mr-2 h-4 w-4" />Laden...</Button>}>
            <AppointmentActions />
          </Suspense>
        </div>
      </div>

      {/* Quick Stats */}
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-12 mb-1" />
                  <Skeleton className="h-3 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>
        }
      >
        <AppointmentStats />
      </Suspense>

      <div className="grid gap-8 lg:grid-cols-5">
        {/* Main Content - Calendar & List */}
        <div className="lg:col-span-3 space-y-6">
          {/* Calendar View */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Terminkalender
                  </CardTitle>
                  <CardDescription>
                    Drag & Drop für einfache Terminverwaltung
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">Heute</Button>
                  <Button variant="outline" size="sm">Woche</Button>
                  <Button variant="outline" size="sm">Monat</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="h-96 bg-muted animate-pulse rounded" />
                }
              >
                <AppointmentCalendar />
              </Suspense>
            </CardContent>
          </Card>

          {/* Appointments List */}
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Terminliste
                  </CardTitle>
                  <CardDescription>
                    Detaillierte Ansicht aller Termine
                  </CardDescription>
                </div>
                <Suspense fallback={<Skeleton className="h-10 w-32" />}>
                  <AppointmentFilters />
                </Suspense>
              </div>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="space-y-4">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="flex items-center space-x-4 p-4 border rounded-lg">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-5 w-32 mb-2" />
                          <Skeleton className="h-4 w-48" />
                        </div>
                        <div className="flex gap-2">
                          <Skeleton className="h-8 w-20" />
                          <Skeleton className="h-8 w-8" />
                        </div>
                      </div>
                    ))}
                  </div>
                }
              >
                <AppointmentsList />
              </Suspense>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Status Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Status Übersicht</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-950 rounded-lg">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Ausstehend</span>
                </div>
                <span className="font-bold text-blue-600">12</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="font-medium">Bestätigt</span>
                </div>
                <span className="font-bold text-green-600">24</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-950 rounded-lg">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-orange-600" />
                  <span className="font-medium">Laufend</span>
                </div>
                <span className="font-bold text-orange-600">3</span>
              </div>

              <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-950 rounded-lg">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <span className="font-medium">Probleme</span>
                </div>
                <span className="font-bold text-red-600">2</span>
              </div>
            </CardContent>
          </Card>

          {/* Waiting List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5" />
                Warteliste
              </CardTitle>
              <CardDescription>
                Kunden warten auf freie Termine
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">Maria Schmidt</p>
                    <p className="text-sm text-muted-foreground">Haarschnitt + Färben</p>
                  </div>
                  <Button size="sm" variant="outline">
                    Zuweisen
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">Thomas Weber</p>
                    <p className="text-sm text-muted-foreground">Herren Styling</p>
                  </div>
                  <Button size="sm" variant="outline">
                    Zuweisen
                  </Button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium">Lisa Müller</p>
                    <p className="text-sm text-muted-foreground">Braut Styling</p>
                  </div>
                  <Button size="sm" variant="outline">
                    Zuweisen
                  </Button>
                </div>
              </div>

              <Button variant="outline" className="w-full mt-4">
                Alle Wartelisten anzeigen
              </Button>
            </CardContent>
          </Card>

          {/* Today's Conflicts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-orange-500" />
                Konflikte heute
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="p-3 border border-orange-200 bg-orange-50 dark:bg-orange-950 rounded-lg">
                  <p className="font-medium text-sm">Doppelbuchung</p>
                  <p className="text-xs text-muted-foreground">
                    Sarah M. - 14:00 Uhr (2 Termine)
                  </p>
                  <Button size="sm" variant="outline" className="mt-2">
                    Lösen
                  </Button>
                </div>

                <div className="p-3 border border-red-200 bg-red-50 dark:bg-red-950 rounded-lg">
                  <p className="font-medium text-sm">Mitarbeiter fehlt</p>
                  <p className="text-xs text-muted-foreground">
                    Anna K. krank - 3 Termine betroffen
                  </p>
                  <Button size="sm" variant="outline" className="mt-2">
                    Umbuchen
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Schnellaktionen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/admin/appointments/new">
                  <Plus className="mr-2 h-4 w-4" />
                  Neuer Termin
                </Link>
              </Button>

              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/admin/appointments/bulk">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Bulk Aktionen
                </Link>
              </Button>

              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/admin/appointments/conflicts">
                  <AlertTriangle className="mr-2 h-4 w-4" />
                  Konflikte lösen
                </Link>
              </Button>

              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/admin/appointments/waitlist">
                  <Users className="mr-2 h-4 w-4" />
                  Warteliste
                </Link>
              </Button>

              <Button variant="outline" className="w-full justify-start" asChild>
                <Link href="/admin/appointments/analytics">
                  <Calendar className="mr-2 h-4 w-4" />
                  Termin Analytics
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}