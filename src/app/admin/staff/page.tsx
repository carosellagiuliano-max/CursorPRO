import { Suspense } from 'react';
import { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Users,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  Clock,
  UserCheck,
  UserX
} from 'lucide-react';
import Link from 'next/link';
import { StaffList } from '@/components/admin/staff-list';
import { StaffStats } from '@/components/admin/staff-stats';
import { StaffFilters } from '@/components/admin/staff-filters';

export const metadata: Metadata = {
  title: 'Mitarbeiter verwalten | Admin Dashboard',
  description: 'Verwalten Sie Mitarbeiter, Verfügbarkeiten und Berechtigungen.',
};

export default function StaffManagementPage() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Mitarbeiter verwalten</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihr Team, Verfügbarkeiten und Berechtigungen
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button asChild>
            <Link href="/admin/staff/new">
              <Plus className="mr-2 h-4 w-4" />
              Neuer Mitarbeiter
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
        <StaffStats />
      </Suspense>

      {/* Search and Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Team-Übersicht
          </CardTitle>
          <CardDescription>
            Suchen und filtern Sie Ihre Mitarbeiter
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Nach Name, E-Mail oder Telefon suchen..."
                  className="pl-10"
                />
              </div>
            </div>
            <Suspense fallback={<Skeleton className="h-10 w-40" />}>
              <StaffFilters />
            </Suspense>
          </div>

          {/* Staff List */}
          <Suspense
            fallback={
              <div className="space-y-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center space-x-4 p-4 border rounded-lg">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-5 w-32 mb-2" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-8 w-20" />
                      <Skeleton className="h-8 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            }
          >
            <StaffList />
          </Suspense>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/admin/staff/schedules" className="block">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Dienstpläne
                  </p>
                  <p className="text-2xl font-bold">Verwalten</p>
                </div>
                <Calendar className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Link>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/admin/staff/availability" className="block">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Verfügbarkeiten
                  </p>
                  <p className="text-2xl font-bold">Bearbeiten</p>
                </div>
                <Clock className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Link>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/admin/staff/permissions" className="block">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Berechtigungen
                  </p>
                  <p className="text-2xl font-bold">Rollen</p>
                </div>
                <UserCheck className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Link>
        </Card>

        <Card className="hover:shadow-md transition-shadow cursor-pointer">
          <Link href="/admin/staff/performance" className="block">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    Performance
                  </p>
                  <p className="text-2xl font-bold">Analysen</p>
                </div>
                <Users className="h-8 w-8 text-primary" />
              </div>
            </CardContent>
          </Link>
        </Card>
      </div>
    </div>
  );
}