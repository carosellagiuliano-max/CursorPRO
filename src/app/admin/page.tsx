import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart3,
  Calendar,
  Users,
  Euro,
  TrendingUp,
  Clock,
  AlertTriangle,
  CheckCircle,
  Settings,
  Bell
} from 'lucide-react';
import { AdminOverviewStats } from '@/components/admin/admin-overview-stats';
import { RecentAppointments } from '@/components/admin/recent-appointments';
import { RevenueChart } from '@/components/admin/revenue-chart';
import { PopularServices } from '@/components/admin/popular-services';
import { StaffPerformance } from '@/components/admin/staff-performance';
import { SystemAlerts } from '@/components/admin/system-alerts';

export const metadata: Metadata = {
  title: 'Admin Dashboard | Salon Excellence',
  description: 'Übersicht über Termine, Umsätze und Salon-Performance.',
};

export default function AdminDashboard() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Übersicht über Salon-Performance und wichtige Kennzahlen
          </p>
        </div>
        <div className="flex gap-2">
          <Suspense fallback={<div className="h-10 w-10 bg-muted animate-pulse rounded" />}>
            <SystemAlerts />
          </Suspense>
        </div>
      </div>

      {/* Key Metrics */}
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
                  <Skeleton className="h-8 w-16 mb-1" />
                  <Skeleton className="h-3 w-28" />
                </CardContent>
              </Card>
            ))}
          </div>
        }
      >
        <AdminOverviewStats />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-7">
        {/* Main Content */}
        <div className="lg:col-span-4 space-y-6">
          {/* Revenue Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Umsatzentwicklung
              </CardTitle>
              <CardDescription>
                Tägliche Umsätze der letzten 30 Tage
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="h-80 bg-muted animate-pulse rounded" />
                }
              >
                <RevenueChart />
              </Suspense>
            </CardContent>
          </Card>

          {/* Recent Appointments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Aktuelle Termine
              </CardTitle>
              <CardDescription>
                Heutige und morgige Termine im Überblick
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="space-y-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex items-center space-x-4 p-3 border rounded">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-32 mb-2" />
                          <Skeleton className="h-3 w-48" />
                        </div>
                        <Skeleton className="h-6 w-20" />
                      </div>
                    ))}
                  </div>
                }
              >
                <RecentAppointments />
              </Suspense>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-3 space-y-6">
          {/* Popular Services */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Beliebte Services
              </CardTitle>
              <CardDescription>
                Meistgebuchte Services diese Woche
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex justify-between items-center">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-12" />
                      </div>
                    ))}
                  </div>
                }
              >
                <PopularServices />
              </Suspense>
            </CardContent>
          </Card>

          {/* Staff Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Mitarbeiter Performance
              </CardTitle>
              <CardDescription>
                Leistung der letzten 7 Tage
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between p-3 border rounded">
                        <div className="flex items-center space-x-3">
                          <Skeleton className="h-8 w-8 rounded-full" />
                          <Skeleton className="h-4 w-20" />
                        </div>
                        <Skeleton className="h-4 w-16" />
                      </div>
                    ))}
                  </div>
                }
              >
                <StaffPerformance />
              </Suspense>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Schnellaktionen
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <a
                href="/admin/appointments"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Calendar className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Termine verwalten</p>
                  <p className="text-xs text-muted-foreground">Alle Termine einsehen und bearbeiten</p>
                </div>
              </a>

              <a
                href="/admin/staff"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Mitarbeiter verwalten</p>
                  <p className="text-xs text-muted-foreground">Personal und Verfügbarkeiten</p>
                </div>
              </a>

              <a
                href="/admin/services"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Settings className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Services verwalten</p>
                  <p className="text-xs text-muted-foreground">Dienstleistungen und Preise</p>
                </div>
              </a>

              <a
                href="/admin/customers"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Kunden verwalten</p>
                  <p className="text-xs text-muted-foreground">Kundendatenbank und Profile</p>
                </div>
              </a>

              <a
                href="/admin/analytics"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <BarChart3 className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Detaillierte Analysen</p>
                  <p className="text-xs text-muted-foreground">Berichte und Statistiken</p>
                </div>
              </a>

              <a
                href="/admin/settings"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Settings className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">System-Einstellungen</p>
                  <p className="text-xs text-muted-foreground">Konfiguration und Präferenzen</p>
                </div>
              </a>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Today's Overview */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Heute
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span>Termine geplant:</span>
                <span className="font-semibold">12</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Abgeschlossen:</span>
                <span className="font-semibold text-green-600">8</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Ausstehend:</span>
                <span className="font-semibold text-blue-600">4</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Storniert:</span>
                <span className="font-semibold text-red-600">0</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Euro className="h-5 w-5" />
              Heutiger Umsatz
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="text-2xl font-bold">CHF 1,240.00</div>
              <div className="flex items-center gap-2 text-sm text-green-600">
                <TrendingUp className="h-4 w-4" />
                +12% vs. gestern
              </div>
              <div className="text-xs text-muted-foreground">
                Durchschnitt: CHF 1,100.00
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              System Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span>Online Booking:</span>
                <span className="text-green-600 font-medium">Aktiv</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Zahlungen:</span>
                <span className="text-green-600 font-medium">Funktional</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>E-Mail Service:</span>
                <span className="text-green-600 font-medium">Aktiv</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span>Backup:</span>
                <span className="text-green-600 font-medium">Aktuell</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}