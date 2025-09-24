'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, Eye, EyeOff, TrendingUp, Euro, Star } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface ServicesStatsData {
  totalServices: number;
  activeServices: number;
  inactiveServices: number;
  averagePrice: number;
  totalRevenue: number;
  topRatedServices: number;
}

export function ServicesStats() {
  const [stats, setStats] = useState<ServicesStatsData>({
    totalServices: 0,
    activeServices: 0,
    inactiveServices: 0,
    averagePrice: 0,
    totalRevenue: 0,
    topRatedServices: 0,
  });
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadServicesStats();
  }, []);

  const loadServicesStats = async () => {
    try {
      setLoading(true);

      // Get all services
      const { data: services, error: servicesError } = await supabase
        .from('services')
        .select('id, is_active, price');

      if (servicesError) throw servicesError;

      const totalServices = services?.length || 0;
      const activeServices = services?.filter(s => s.is_active).length || 0;
      const inactiveServices = totalServices - activeServices;

      // Calculate average price of active services
      const activePrices = services?.filter(s => s.is_active).map(s => s.price) || [];
      const averagePrice = activePrices.length > 0
        ? activePrices.reduce((sum, price) => sum + price, 0) / activePrices.length
        : 0;

      // Calculate total revenue from completed appointments
      const { data: completedAppointments, error: appointmentsError } = await supabase
        .from('appointments')
        .select(`
          id,
          services (
            price
          )
        `)
        .eq('status', 'COMPLETED');

      if (appointmentsError) throw appointmentsError;

      const totalRevenue = completedAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0
      ) || 0;

      // Mock top-rated services count (in real app, this would be based on reviews)
      const topRatedServices = Math.floor(activeServices * 0.3); // Assume 30% are top-rated

      setStats({
        totalServices,
        activeServices,
        inactiveServices,
        averagePrice,
        totalRevenue,
        topRatedServices,
      });

    } catch (error) {
      console.error('Error loading services stats:', error);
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
            Gesamt Services
          </CardTitle>
          <Settings className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalServices}</div>
          <p className="text-xs text-muted-foreground">
            Alle Dienstleistungen
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Aktive Services
          </CardTitle>
          <Eye className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">{stats.activeServices}</div>
          <p className="text-xs text-muted-foreground">
            {stats.totalServices > 0 && `${Math.round((stats.activeServices / stats.totalServices) * 100)}% verfügbar`}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            ⌀ Preis
          </CardTitle>
          <Euro className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.averagePrice)}
          </div>
          <p className="text-xs text-muted-foreground">
            Pro Service
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Gesamt-Umsatz
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatSwissPrice(stats.totalRevenue)}
          </div>
          <p className="text-xs text-muted-foreground">
            Aus allen Services
          </p>
        </CardContent>
      </Card>
    </div>
  );
}