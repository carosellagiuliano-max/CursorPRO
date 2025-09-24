'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, Clock, AlertTriangle, CheckCircle, XCircle, TrendingUp, Users, Euro } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface AppointmentStatsData {
  todayTotal: number;
  todayCompleted: number;
  todayPending: number;
  todayConfirmed: number;
  todayInProgress: number;
  todayCancelled: number;
  todayRevenue: number;
  weekTotal: number;
  weekRevenue: number;
  averageAppointmentValue: number;
  utilizationRate: number;
  conflictsCount: number;
  waitlistCount: number;
  noShowRate: number;
  trends: {
    appointments: number; // vs yesterday
    revenue: number; // vs yesterday
  };
}

export function AppointmentStats() {
  const [stats, setStats] = useState<AppointmentStatsData>({
    todayTotal: 0,
    todayCompleted: 0,
    todayPending: 0,
    todayConfirmed: 0,
    todayInProgress: 0,
    todayCancelled: 0,
    todayRevenue: 0,
    weekTotal: 0,
    weekRevenue: 0,
    averageAppointmentValue: 0,
    utilizationRate: 0,
    conflictsCount: 0,
    waitlistCount: 0,
    noShowRate: 0,
    trends: {
      appointments: 0,
      revenue: 0,
    },
  });
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadAppointmentStats();
  }, []);

  const loadAppointmentStats = async () => {
    try {
      setLoading(true);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(todayStart);
      todayEnd.setDate(todayEnd.getDate() + 1);

      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setDate(yesterdayStart.getDate() - 1);

      const weekStart = new Date(todayStart);
      weekStart.setDate(weekStart.getDate() - 7);

      // Get today's appointments
      const { data: todayAppointments, error: todayError } = await supabase
        .from('appointments')
        .select(`
          id,
          status,
          start_time,
          services (
            price
          )
        `)
        .gte('start_time', todayStart.toISOString())
        .lt('start_time', todayEnd.toISOString());

      if (todayError) throw todayError;

      // Get yesterday's appointments for trend comparison
      const { data: yesterdayAppointments } = await supabase
        .from('appointments')
        .select(`
          id,
          status,
          services (
            price
          )
        `)
        .gte('start_time', yesterdayStart.toISOString())
        .lt('start_time', todayStart.toISOString());

      // Get this week's appointments
      const { data: weekAppointments } = await supabase
        .from('appointments')
        .select(`
          id,
          status,
          services (
            price
          )
        `)
        .gte('start_time', weekStart.toISOString());

      // Calculate today's statistics
      const todayTotal = todayAppointments?.length || 0;
      const todayCompleted = todayAppointments?.filter(a => a.status === 'COMPLETED').length || 0;
      const todayPending = todayAppointments?.filter(a => a.status === 'PENDING').length || 0;
      const todayConfirmed = todayAppointments?.filter(a => a.status === 'CONFIRMED').length || 0;
      const todayInProgress = todayAppointments?.filter(a => a.status === 'IN_PROGRESS').length || 0;
      const todayCancelled = todayAppointments?.filter(a => a.status === 'CANCELLED').length || 0;

      const todayRevenue = todayAppointments?.reduce((sum, apt) => {
        return apt.status === 'COMPLETED' ? sum + (apt.services?.price || 0) : sum;
      }, 0) || 0;

      // Calculate week statistics
      const weekTotal = weekAppointments?.length || 0;
      const weekRevenue = weekAppointments?.reduce((sum, apt) => {
        return apt.status === 'COMPLETED' ? sum + (apt.services?.price || 0) : sum;
      }, 0) || 0;

      const completedThisWeek = weekAppointments?.filter(a => a.status === 'COMPLETED').length || 0;
      const averageAppointmentValue = completedThisWeek > 0 ? weekRevenue / completedThisWeek : 0;

      // Calculate trends (vs yesterday)
      const yesterdayTotal = yesterdayAppointments?.length || 0;
      const yesterdayRevenue = yesterdayAppointments?.reduce((sum, apt) => {
        return apt.status === 'COMPLETED' ? sum + (apt.services?.price || 0) : sum;
      }, 0) || 0;

      const appointmentTrend = yesterdayTotal > 0
        ? Math.round(((todayTotal - yesterdayTotal) / yesterdayTotal) * 100)
        : todayTotal > 0 ? 100 : 0;

      const revenueTrend = yesterdayRevenue > 0
        ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
        : todayRevenue > 0 ? 100 : 0;

      // Calculate utilization rate (mock - in real app would be based on available slots)
      const totalSlotsToday = 48; // 8 hours * 6 slots per hour (example)
      const utilizationRate = Math.round((todayTotal / totalSlotsToday) * 100);

      // Detect conflicts (simplified - same time slots)
      const timeSlots: Record<string, number> = {};
      todayAppointments?.forEach(apt => {
        if (['PENDING', 'CONFIRMED'].includes(apt.status)) {
          const timeSlot = apt.start_time.split('T')[1].substring(0, 5); // HH:MM
          timeSlots[timeSlot] = (timeSlots[timeSlot] || 0) + 1;
        }
      });
      const conflictsCount = Object.values(timeSlots).filter(count => count > 1).length;

      // Mock waitlist count
      const waitlistCount = Math.floor(Math.random() * 5) + 2; // 2-6 people waiting

      // Calculate no-show rate (last week)
      const lastWeekAppointments = weekAppointments?.filter(apt => {
        const aptDate = new Date(apt.start_time);
        return aptDate < todayStart;
      }) || [];

      const lastWeekNoShows = lastWeekAppointments.filter(a => a.status === 'NO_SHOW').length;
      const lastWeekTotal = lastWeekAppointments.length;
      const noShowRate = lastWeekTotal > 0 ? Math.round((lastWeekNoShows / lastWeekTotal) * 100) : 0;

      setStats({
        todayTotal,
        todayCompleted,
        todayPending,
        todayConfirmed,
        todayInProgress,
        todayCancelled,
        todayRevenue,
        weekTotal,
        weekRevenue,
        averageAppointmentValue,
        utilizationRate,
        conflictsCount,
        waitlistCount,
        noShowRate,
        trends: {
          appointments: appointmentTrend,
          revenue: revenueTrend,
        },
      });

    } catch (error) {
      console.error('Error loading appointment stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend: number) => {
    if (trend > 0) return <TrendingUp className="h-3 w-3 text-green-600" />;
    if (trend < 0) return <TrendingUp className="h-3 w-3 text-red-600 rotate-180" />;
    return <span className="h-3 w-3 text-gray-600">→</span>;
  };

  const getTrendColor = (trend: number) => {
    if (trend > 0) return 'text-green-600';
    if (trend < 0) return 'text-red-600';
    return 'text-gray-600';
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
            Heutige Termine
          </CardTitle>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.todayTotal}</div>
          <div className={`flex items-center text-xs ${getTrendColor(stats.trends.appointments)}`}>
            {getTrendIcon(stats.trends.appointments)}
            <span className="ml-1">
              {stats.trends.appointments > 0 ? '+' : ''}{stats.trends.appointments}% vs. gestern
            </span>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            <div className="flex justify-between">
              <span>Bestätigt: {stats.todayConfirmed}</span>
              <span>Ausstehend: {stats.todayPending}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Heutiger Umsatz
          </CardTitle>
          <Euro className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.todayRevenue)}
          </div>
          <div className={`flex items-center text-xs ${getTrendColor(stats.trends.revenue)}`}>
            {getTrendIcon(stats.trends.revenue)}
            <span className="ml-1">
              {stats.trends.revenue > 0 ? '+' : ''}{stats.trends.revenue}% vs. gestern
            </span>
          </div>
          <div className="mt-2 text-xs text-muted-foreground">
            ⌀ {formatSwissPrice(stats.averageAppointmentValue)} pro Termin
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Auslastung
          </CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.utilizationRate}%</div>
          <div className="text-xs text-muted-foreground">
            {stats.todayCompleted} abgeschlossen
          </div>
          <div className="mt-2">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(stats.utilizationRate, 100)}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Status Übersicht
          </CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-green-600">Abgeschlossen:</span>
              <span className="font-semibold">{stats.todayCompleted}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-orange-600">Laufend:</span>
              <span className="font-semibold">{stats.todayInProgress}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-red-600">Storniert:</span>
              <span className="font-semibold">{stats.todayCancelled}</span>
            </div>
          </div>
          {stats.conflictsCount > 0 && (
            <div className="mt-2 text-xs text-red-600 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              {stats.conflictsCount} Konflikte
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}