import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Settings,
  Plus,
  Search,
  Filter,
  Download,
  BarChart3,
  Euro,
  Clock,
  Star
} from 'lucide-react';
import Link from 'next/link';
import { ServicesList } from '@/components/admin/services-list';
import { ServicesStats } from '@/components/admin/services-stats';
import { ServicesFilters } from '@/components/admin/services-filters';
import { ServicesCategoryChart } from '@/components/admin/services-category-chart';

export const metadata: Metadata = {
  title: 'Services verwalten | Admin Dashboard',
  description: 'Verwalten Sie Dienstleistungen, Preise und Kategorien.',
};

export default function ServicesManagementPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Services verwalten</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihre Dienstleistungen, Preise und Kategorien
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button asChild>
            <Link href="/admin/services/new">
              <Plus className="mr-2 h-4 w-4" />
              Neuer Service
            </Link>
          </Button>
        </div>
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
        <ServicesStats />
      </Suspense>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Search and Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Service-Übersicht
              </CardTitle>
              <CardDescription>
                Suchen und filtern Sie Ihre Services
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-6">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nach Service-Name oder Kategorie suchen..."
                      className="pl-10"
                    />
                  </div>
                </div>
                <Suspense fallback={<Skeleton className="h-10 w-40" />}>
                  <ServicesFilters />
                </Suspense>
              </div>

              {/* Services List */}
              <Suspense
                fallback={
                  <div className="space-y-4">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="flex items-center space-x-4 p-4 border rounded-lg">
                        <Skeleton className="h-12 w-12 rounded" />
                        <div className="flex-1">
                          <Skeleton className="h-5 w-32 mb-2" />
                          <Skeleton className="h-4 w-48" />
                        </div>
                        <div className="text-right">
                          <Skeleton className="h-6 w-16 mb-1" />
                          <Skeleton className="h-4 w-12" />
                        </div>
                      </div>
                    ))}
                  </div>
                }
              >
                <ServicesList />
              </Suspense>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Category Performance */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Kategorie Performance
              </CardTitle>
              <CardDescription>
                Umsatz nach Service-Kategorien
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Suspense
                fallback={<div className="h-64 bg-muted animate-pulse rounded" />}
              >
                <ServicesCategoryChart />
              </Suspense>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Schnellaktionen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <a
                href="/admin/services/categories"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Settings className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Kategorien verwalten</p>
                  <p className="text-xs text-muted-foreground">Service-Kategorien bearbeiten</p>
                </div>
              </a>

              <a
                href="/admin/services/pricing"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Euro className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Preise anpassen</p>
                  <p className="text-xs text-muted-foreground">Bulk-Preisänderungen</p>
                </div>
              </a>

              <a
                href="/admin/services/durations"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Clock className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Zeiten verwalten</p>
                  <p className="text-xs text-muted-foreground">Service-Dauern anpassen</p>
                </div>
              </a>

              <a
                href="/admin/services/packages"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <Star className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Pakete erstellen</p>
                  <p className="text-xs text-muted-foreground">Service-Kombinationen</p>
                </div>
              </a>

              <a
                href="/admin/services/analytics"
                className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted transition-colors"
              >
                <BarChart3 className="h-4 w-4 text-primary" />
                <div>
                  <p className="font-medium text-sm">Detaillierte Analysen</p>
                  <p className="text-xs text-muted-foreground">Performance und Trends</p>
                </div>
              </a>
            </CardContent>
          </Card>

          {/* Popular Services This Week */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Top Services diese Woche</CardTitle>
              <CardDescription>
                Meistgebuchte Services
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-yellow-500" />
                    <span className="text-sm font-medium">Damen Haarschnitt</span>
                  </div>
                  <span className="text-sm font-semibold">24</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <span className="text-sm font-medium">Färben + Schnitt</span>
                  </div>
                  <span className="text-sm font-semibold">18</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-sm font-medium">Herren Styling</span>
                  </div>
                  <span className="text-sm font-semibold">15</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-purple-500" />
                    <span className="text-sm font-medium">Braut Styling</span>
                  </div>
                  <span className="text-sm font-semibold">8</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-orange-500" />
                    <span className="text-sm font-medium">Strähnchen</span>
                  </div>
                  <span className="text-sm font-semibold">12</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}