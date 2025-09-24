import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, Plus, History } from 'lucide-react';
import Link from 'next/link';
import { BookingSessionsList } from '@/components/portal/booking-sessions-list';
import { BookingSessionStats } from '@/components/portal/booking-session-stats';

export const metadata: Metadata = {
  title: 'Booking Sessions | Salon Excellence',
  description: 'Verwalten Sie Ihre Buchungssitzungen und unvollständigen Buchungen.',
};

export default function BookingSessionsPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Booking Sessions</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihre Buchungssitzungen und setzen Sie unterbrochene Buchungen fort
          </p>
        </div>
        <Button asChild>
          <Link href="/booking">
            <Plus className="mr-2 h-4 w-4" />
            Neue Buchung
          </Link>
        </Button>
      </div>

      {/* Statistics */}
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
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
        <BookingSessionStats />
      </Suspense>

      {/* Active Sessions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Aktive Buchungssitzungen
          </CardTitle>
          <CardDescription>
            Unvollständige Buchungen, die Sie fortsetzen können
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="space-y-4">
                {Array.from({ length: 2 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-48" />
                      </div>
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-8 w-24" />
                      <Skeleton className="h-8 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            }
          >
            <BookingSessionsList type="active" />
          </Suspense>
        </CardContent>
      </Card>

      {/* Completed Sessions History */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Buchungshistorie
              </CardTitle>
              <CardDescription>
                Abgeschlossene und abgebrochene Buchungssitzungen
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-4 opacity-60">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-48" />
                      </div>
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <Skeleton className="h-4 w-full" />
                  </div>
                ))}
              </div>
            }
          >
            <BookingSessionsList type="completed" />
          </Suspense>
        </CardContent>
      </Card>

      {/* Help Information */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-lg">Was sind Booking Sessions?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Booking Sessions speichern Ihren Fortschritt während des Buchungsprozesses automatisch.
            Falls Sie den Buchungsvorgang unterbrechen müssen, können Sie später genau dort weitermachen,
            wo Sie aufgehört haben.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="p-3 border rounded-lg">
              <h4 className="font-medium text-sm mb-1">Aktive Sessions</h4>
              <p className="text-xs text-muted-foreground">
                Unvollständige Buchungen, die innerhalb der letzten 24 Stunden gestartet wurden
              </p>
            </div>

            <div className="p-3 border rounded-lg">
              <h4 className="font-medium text-sm mb-1">Abgelaufene Sessions</h4>
              <p className="text-xs text-muted-foreground">
                Sessions älter als 24 Stunden werden automatisch archiviert
              </p>
            </div>
          </div>

          <div className="pt-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/contact">
                Haben Sie Fragen?
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}