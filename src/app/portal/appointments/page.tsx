import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Clock, User, MapPin, Phone, Euro, Plus } from 'lucide-react';
import Link from 'next/link';
import { AppointmentsList } from '@/components/portal/appointments-list';
import { AppointmentStats } from '@/components/portal/appointment-stats';

export const metadata: Metadata = {
  title: 'Meine Termine | Salon Excellence',
  description: 'Verwalten Sie Ihre Termine und sehen Sie Ihre Buchungshistorie ein.',
};

export default function AppointmentsPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Meine Termine</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihre aktuellen und vergangenen Termine
          </p>
        </div>
        <Button asChild>
          <Link href="/booking">
            <Plus className="mr-2 h-4 w-4" />
            Neuer Termin
          </Link>
        </Button>
      </div>

      {/* Statistics */}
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

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/booking" className="block">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Calendar className="h-8 w-8 text-primary" />
                <Badge variant="secondary">Schnell</Badge>
              </div>
              <CardTitle className="text-lg">Neuer Termin</CardTitle>
              <CardDescription>
                Buchen Sie Ihren nächsten Termin in wenigen Schritten
              </CardDescription>
            </CardHeader>
          </Link>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/portal/appointments/history" className="block">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Clock className="h-8 w-8 text-primary" />
                <Badge variant="outline">Historie</Badge>
              </div>
              <CardTitle className="text-lg">Terminhistorie</CardTitle>
              <CardDescription>
                Sehen Sie alle vergangenen Termine ein
              </CardDescription>
            </CardHeader>
          </Link>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/portal/profile" className="block">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <User className="h-8 w-8 text-primary" />
                <Badge variant="outline">Profil</Badge>
              </div>
              <CardTitle className="text-lg">Profil bearbeiten</CardTitle>
              <CardDescription>
                Aktualisieren Sie Ihre Kontaktdaten
              </CardDescription>
            </CardHeader>
          </Link>
        </Card>
      </div>

      {/* Current and Upcoming Appointments */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Aktuelle & Kommende Termine
          </CardTitle>
          <CardDescription>
            Ihre bestätigten Termine für die nächsten 3 Monate
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-8 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            }
          >
            <AppointmentsList type="upcoming" />
          </Suspense>
        </CardContent>
      </Card>

      {/* Recent Appointments */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Letzte Termine
              </CardTitle>
              <CardDescription>
                Ihre 5 letzten abgeschlossenen Termine
              </CardDescription>
            </div>
            <Button variant="outline" asChild>
              <Link href="/portal/appointments/history">
                Alle anzeigen
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Suspense
            fallback={
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-4 opacity-60">
                    <div className="flex justify-between items-start mb-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-6 w-20" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            }
          >
            <AppointmentsList type="recent" limit={5} />
          </Suspense>
        </CardContent>
      </Card>

      {/* Contact Information */}
      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-lg">Haben Sie Fragen?</CardTitle>
          <CardDescription>
            Kontaktieren Sie uns bei Fragen zu Ihren Terminen
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-primary" />
              <div>
                <p className="font-medium">Telefon</p>
                <p className="text-sm text-muted-foreground">+41 44 123 45 67</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-primary" />
              <div>
                <p className="font-medium">Adresse</p>
                <p className="text-sm text-muted-foreground">
                  Bahnhofstrasse 123<br />
                  8001 Zürich
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}