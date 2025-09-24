'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, UserCheck, UserX, TrendingUp, Clock, Star } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';

interface StaffStatsData {
  totalStaff: number;
  activeStaff: number;
  inactiveStaff: number;
  newThisMonth: number;
  averageAppointments: number;
  topPerformers: number;
}

export function StaffStats() {
  const [stats, setStats] = useState<StaffStatsData>({
    totalStaff: 0,
    activeStaff: 0,
    inactiveStaff: 0,
    newThisMonth: 0,
    averageAppointments: 0,
    topPerformers: 0,
  });
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadStaffStats();
  }, []);

  const loadStaffStats = async () => {
    try {
      setLoading(true);

      // Get all staff members
      const { data: allStaff, error: staffError } = await supabase
        .from('staff')
        .select('id, is_active, created_at');

      if (staffError) throw staffError;

      const totalStaff = allStaff?.length || 0;
      const activeStaff = allStaff?.filter(s => s.is_active).length || 0;
      const inactiveStaff = totalStaff - activeStaff;

      // Calculate new staff this month
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const newThisMonth = allStaff?.filter(s =>
        new Date(s.created_at) >= startOfMonth
      ).length || 0;

      // Get appointment counts for active staff
      let averageAppointments = 0;
      let topPerformers = 0;

      if (activeStaff > 0) {
        const appointmentPromises = allStaff
          ?.filter(s => s.is_active)
          .map(async (staff) => {
            const { count } = await supabase
              .from('appointments')
              .select('*', { count: 'exact', head: true })
              .eq('staff_id', staff.id)
              .eq('status', 'COMPLETED')
              .gte('start_time', new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString());

            return count || 0;
          }) || [];

        const appointmentCounts = await Promise.all(appointmentPromises);
        const totalAppointments = appointmentCounts.reduce((sum, count) => sum + count, 0);

        averageAppointments = activeStaff > 0 ? Math.round(totalAppointments / activeStaff) : 0;

        // Top performers: staff with above-average appointments (minimum 20 in last 30 days)
        topPerformers = appointmentCounts.filter(count => count > averageAppointments && count >= 20).length;
      }

      setStats({
        totalStaff,
        activeStaff,
        inactiveStaff,
        newThisMonth,
        averageAppointments,
        topPerformers,
      });

    } catch (error) {
      console.error('Error loading staff stats:', error);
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
            Gesamt Mitarbeiter
          </CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalStaff}</div>
          <p className="text-xs text-muted-foreground">
            {stats.newThisMonth > 0 && `+${stats.newThisMonth} diesen Monat`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Aktive Mitarbeiter
          </CardTitle>
          <UserCheck className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">{stats.activeStaff}</div>
          <p className="text-xs text-muted-foreground">
            {stats.totalStaff > 0 && `${Math.round((stats.activeStaff / stats.totalStaff) * 100)}% vom Team`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            ⌀ Termine pro Monat
          </CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.averageAppointments}</div>
          <p className="text-xs text-muted-foreground">
            Pro aktivem Mitarbeiter
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Top Performer
          </CardTitle>
          <Star className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-yellow-600">{stats.topPerformers}</div>
          <p className="text-xs text-muted-foreground">
            Überdurchschnittliche Leistung
          </p>
        </CardContent>
      </Card>
    </div>
  );
}