'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Calendar, Users, Euro, TrendingUp, Clock, AlertTriangle } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface AdminStatsData {
  todayAppointments: number;
  todayRevenue: number;
  totalCustomers: number;
  monthlyRevenue: number;
  appointmentTrend: number;
  revenueTrend: number;
  customerTrend: number;
  averageAppointmentValue: number;
}

export function AdminOverviewStats() {
  const [stats, setStats] = useState<AdminStatsData>({
    todayAppointments: 0,
    todayRevenue: 0,
    totalCustomers: 0,
    monthlyRevenue: 0,
    appointmentTrend: 0,
    revenueTrend: 0,
    customerTrend: 0,
    averageAppointmentValue: 0,
  });
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const todayEnd = new Date(todayStart);
      todayEnd.setDate(todayEnd.getDate() + 1);

      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);

      const yesterdayStart = new Date(todayStart);
      yesterdayStart.setDate(yesterdayStart.getDate() - 1);

      // Today's appointments
      const { data: todayAppointments, error: todayError } = await supabase
        .from('appointments')
        .select('id, services(price)')
        .gte('start_time', todayStart.toISOString())
        .lt('start_time', todayEnd.toISOString())
        .eq('status', 'COMPLETED');

      if (todayError) throw todayError;

      // Yesterday's appointments for trend
      const { data: yesterdayAppointments } = await supabase
        .from('appointments')
        .select('id, services(price)')
        .gte('start_time', yesterdayStart.toISOString())
        .lt('start_time', todayStart.toISOString())
        .eq('status', 'COMPLETED');

      // This month's appointments
      const { data: monthlyAppointments, error: monthlyError } = await supabase
        .from('appointments')
        .select('id, services(price)')
        .gte('start_time', monthStart.toISOString())
        .eq('status', 'COMPLETED');

      if (monthlyError) throw monthlyError;

      // Last month's appointments for trend
      const { data: lastMonthAppointments } = await supabase
        .from('appointments')
        .select('id, services(price)')
        .gte('start_time', lastMonthStart.toISOString())
        .lt('start_time', lastMonthEnd.toISOString())
        .eq('status', 'COMPLETED');

      // Total customers
      const { count: totalCustomers, error: customersError } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true });

      if (customersError) throw customersError;

      // Last month's customer count for trend
      const { count: lastMonthCustomers } = await supabase
        .from('customers')
        .select('*', { count: 'exact', head: true })
        .lt('created_at', monthStart.toISOString());

      // Calculate statistics
      const todayAppointmentCount = todayAppointments?.length || 0;
      const yesterdayAppointmentCount = yesterdayAppointments?.length || 0;
      const monthlyAppointmentCount = monthlyAppointments?.length || 0;
      const lastMonthAppointmentCount = lastMonthAppointments?.length || 0;

      const todayRevenue = todayAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0) || 0;

      const yesterdayRevenue = yesterdayAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0) || 0;

      const monthlyRevenue = monthlyAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0) || 0;

      const lastMonthRevenue = lastMonthAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0) || 0;

      // Calculate trends
      const appointmentTrend = yesterdayAppointmentCount > 0
        ? Math.round(((todayAppointmentCount - yesterdayAppointmentCount) / yesterdayAppointmentCount) * 100)
        : todayAppointmentCount > 0 ? 100 : 0;

      const revenueTrend = yesterdayRevenue > 0
        ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
        : todayRevenue > 0 ? 100 : 0;

      const customerTrend = (lastMonthCustomers || 0) > 0
        ? Math.round((((totalCustomers || 0) - (lastMonthCustomers || 0)) / (lastMonthCustomers || 0)) * 100)
        : (totalCustomers || 0) > 0 ? 100 : 0;

      const averageAppointmentValue = monthlyAppointmentCount > 0
        ? monthlyRevenue / monthlyAppointmentCount
        : 0;

      setStats({
        todayAppointments: todayAppointmentCount,
        todayRevenue,
        totalCustomers: totalCustomers || 0,
        monthlyRevenue,
        appointmentTrend,
        revenueTrend,
        customerTrend,
        averageAppointmentValue,
      });

    } catch (error) {
      console.error('Error loading admin stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTrendIcon = (trend: number) => {
    if (trend > 0) return <TrendingUp className="h-3 w-3 text-green-600" />;
    if (trend < 0) return <TrendingUp className="h-3 w-3 text-red-600 rotate-180" />;
    return <Clock className="h-3 w-3 text-gray-600" />;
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
              <div className="h-8 w-16 bg-muted animate-pulse rounded mb-1" />
              <div className="h-3 w-28 bg-muted animate-pulse rounded" />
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
          <div className="text-2xl font-bold">{stats.todayAppointments}</div>
          <div className={`flex items-center text-xs ${getTrendColor(stats.appointmentTrend)}`}>
            {getTrendIcon(stats.appointmentTrend)}
            <span className="ml-1">
              {stats.appointmentTrend > 0 ? '+' : ''}{stats.appointmentTrend}% vs. gestern
            </span>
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
          <div className={`flex items-center text-xs ${getTrendColor(stats.revenueTrend)}`}>
            {getTrendIcon(stats.revenueTrend)}
            <span className="ml-1">
              {stats.revenueTrend > 0 ? '+' : ''}{stats.revenueTrend}% vs. gestern
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Gesamte Kunden
          </CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalCustomers}</div>
          <div className={`flex items-center text-xs ${getTrendColor(stats.customerTrend)}`}>
            {getTrendIcon(stats.customerTrend)}
            <span className="ml-1">
              {stats.customerTrend > 0 ? '+' : ''}{stats.customerTrend}% diesen Monat
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Monats-Umsatz
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.monthlyRevenue)}
          </div>
          <div className="text-xs text-muted-foreground">
            ⌀ {formatSwissPrice(stats.averageAppointmentValue)} pro Termin
          </div>
        </CardContent>
      </Card>
    </div>
  );
}