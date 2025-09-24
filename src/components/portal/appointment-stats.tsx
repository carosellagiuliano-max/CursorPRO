'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, Clock, Euro, TrendingUp } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface AppointmentStatsData {
  totalAppointments: number;
  upcomingAppointments: number;
  totalSpent: number;
  averagePerVisit: number;
  favoriteService?: string;
  thisMonthAppointments: number;
}

export function AppointmentStats() {
  const [stats, setStats] = useState<AppointmentStatsData>({
    totalAppointments: 0,
    upcomingAppointments: 0,
    totalSpent: 0,
    averagePerVisit: 0,
    thisMonthAppointments: 0
  });
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user]);

  const loadStats = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get all appointments for the user
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          status,
          start_time,
          services (
            id,
            name,
            price
          )
        `)
        .eq('customer_id', user.id);

      if (error) throw error;

      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      // Calculate statistics
      const totalAppointments = appointments?.length || 0;

      const upcomingAppointments = appointments?.filter(apt =>
        new Date(apt.start_time) > now && ['PENDING', 'CONFIRMED'].includes(apt.status)
      ).length || 0;

      const completedAppointments = appointments?.filter(apt =>
        apt.status === 'COMPLETED'
      ) || [];

      const totalSpent = completedAppointments.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0
      );

      const averagePerVisit = completedAppointments.length > 0
        ? totalSpent / completedAppointments.length
        : 0;

      const thisMonthAppointments = appointments?.filter(apt =>
        new Date(apt.start_time) >= startOfMonth && apt.status === 'COMPLETED'
      ).length || 0;

      // Find favorite service (most frequently booked completed service)
      const serviceCount = completedAppointments.reduce((acc, apt) => {
        if (apt.services?.name) {
          acc[apt.services.name] = (acc[apt.services.name] || 0) + 1;
        }
        return acc;
      }, {} as Record<string, number>);

      const favoriteService = Object.entries(serviceCount).length > 0
        ? Object.entries(serviceCount).reduce((a, b) => a[1] > b[1] ? a : b)[0]
        : undefined;

      setStats({
        totalAppointments,
        upcomingAppointments,
        totalSpent,
        averagePerVisit,
        favoriteService,
        thisMonthAppointments
      });

    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
              <div className="h-4 w-4 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-8 w-12 bg-muted animate-pulse rounded mb-1" />
              <div className="h-3 w-24 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Kommende Termine
          </CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.upcomingAppointments}</div>
          <p className="text-xs text-muted-foreground">
            Bestätigte Termine
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Diesen Monat
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.thisMonthAppointments}</div>
          <p className="text-xs text-muted-foreference">
            Abgeschlossene Termine
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Gesamt ausgegeben
          </CardTitle>
          <Euro className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.totalSpent)}
          </div>
          <p className="text-xs text-muted-foreground">
            Bei {stats.totalAppointments} Terminen
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Durchschnitt pro Besuch
          </CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.averagePerVisit)}
          </div>
          <p className="text-xs text-muted-foreground">
            {stats.favoriteService ? `Favorit: ${stats.favoriteService}` : 'Noch keine Termine'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}