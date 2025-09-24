'use client';

import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Calendar } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface RevenueData {
  date: string;
  revenue: number;
  appointments: number;
  averageValue: number;
}

export function RevenueChart() {
  const [data, setData] = useState<RevenueData[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const supabase = createBrowserClient();

  useEffect(() => {
    loadRevenueData();
  }, [period]);

  const loadRevenueData = async () => {
    try {
      setLoading(true);

      const now = new Date();
      const daysBack = period === '7d' ? 7 : period === '30d' ? 30 : 90;
      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - daysBack);

      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          start_time,
          status,
          services (
            price
          )
        `)
        .gte('start_time', startDate.toISOString())
        .eq('status', 'COMPLETED');

      if (error) throw error;

      // Group by date
      const dailyData: Record<string, { revenue: number; appointments: number }> = {};

      // Initialize all dates with zero values
      for (let i = 0; i < daysBack; i++) {
        const date = new Date(startDate);
        date.setDate(date.getDate() + i);
        const dateKey = date.toISOString().split('T')[0];
        dailyData[dateKey] = { revenue: 0, appointments: 0 };
      }

      // Fill with actual data
      appointments?.forEach(appointment => {
        const date = new Date(appointment.start_time).toISOString().split('T')[0];
        if (dailyData[date]) {
          dailyData[date].revenue += appointment.services?.price || 0;
          dailyData[date].appointments += 1;
        }
      });

      // Convert to chart format
      const chartData: RevenueData[] = Object.entries(dailyData).map(([date, data]) => ({
        date: new Date(date).toLocaleDateString('de-CH', {
          month: 'short',
          day: 'numeric'
        }),
        revenue: data.revenue,
        appointments: data.appointments,
        averageValue: data.appointments > 0 ? data.revenue / data.appointments : 0,
      }));

      setData(chartData);
    } catch (error) {
      console.error('Error loading revenue data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateTrend = () => {
    if (data.length < 7) return { value: 0, isPositive: true };

    const recent = data.slice(-7).reduce((sum, day) => sum + day.revenue, 0);
    const previous = data.slice(-14, -7).reduce((sum, day) => sum + day.revenue, 0);

    if (previous === 0) return { value: 0, isPositive: true };

    const trend = ((recent - previous) / previous) * 100;
    return { value: Math.abs(Math.round(trend)), isPositive: trend >= 0 };
  };

  const getTotalRevenue = () => {
    return data.reduce((sum, day) => sum + day.revenue, 0);
  };

  const getTotalAppointments = () => {
    return data.reduce((sum, day) => sum + day.appointments, 0);
  };

  const getAverageAppointmentValue = () => {
    const total = getTotalRevenue();
    const appointments = getTotalAppointments();
    return appointments > 0 ? total / appointments : 0;
  };

  const trend = calculateTrend();

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="h-64 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-medium">{label}</p>
          <p className="text-sm text-primary">
            Umsatz: {formatSwissPrice(payload[0].value)}
          </p>
          <p className="text-sm text-muted-foreground">
            Termine: {payload[0].payload.appointments}
          </p>
          {payload[0].payload.averageValue > 0 && (
            <p className="text-sm text-muted-foreground">
              ⌀ Wert: {formatSwissPrice(payload[0].payload.averageValue)}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button
            variant={period === '7d' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('7d')}
          >
            7 Tage
          </Button>
          <Button
            variant={period === '30d' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('30d')}
          >
            30 Tage
          </Button>
          <Button
            variant={period === '90d' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('90d')}
          >
            90 Tage
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            variant={chartType === 'area' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setChartType('area')}
          >
            Verlauf
          </Button>
          <Button
            variant={chartType === 'bar' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setChartType('bar')}
          >
            Balken
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-3">
          <div className="text-sm text-muted-foreground">Gesamt-Umsatz</div>
          <div className="text-xl font-bold">{formatSwissPrice(getTotalRevenue())}</div>
        </Card>

        <Card className="p-3">
          <div className="text-sm text-muted-foreground">Termine</div>
          <div className="text-xl font-bold">{getTotalAppointments()}</div>
        </Card>

        <Card className="p-3">
          <div className="text-sm text-muted-foreground">⌀ pro Termin</div>
          <div className="text-xl font-bold">{formatSwissPrice(getAverageAppointmentValue())}</div>
        </Card>

        <Card className="p-3">
          <div className="text-sm text-muted-foreground">7-Tage Trend</div>
          <div className="flex items-center gap-1">
            {trend.isPositive ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" />
            )}
            <span className={`text-sm font-medium ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
              {trend.isPositive ? '+' : '-'}{trend.value}%
            </span>
          </div>
        </Card>
      </div>

      {/* Chart */}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'area' ? (
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis
                dataKey="date"
                fontSize={12}
                className="text-muted-foreground"
              />
              <YAxis
                fontSize={12}
                className="text-muted-foreground"
                tickFormatter={(value) => `${value}.-`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="hsl(var(--primary))"
                fillOpacity={1}
                fill="url(#colorRevenue)"
                strokeWidth={2}
              />
            </AreaChart>
          ) : (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis
                dataKey="date"
                fontSize={12}
                className="text-muted-foreground"
              />
              <YAxis
                fontSize={12}
                className="text-muted-foreground"
                tickFormatter={(value) => `${value}.-`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="revenue"
                fill="hsl(var(--primary))"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}