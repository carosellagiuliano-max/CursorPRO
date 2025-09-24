'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TrendingUp, Star, Clock, Euro, Info } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface PopularServiceData {
  serviceId: string;
  serviceName: string;
  category: string;
  bookingCount: number;
  totalRevenue: number;
  averagePrice: number;
  percentage: number;
  trend: number; // Week over week change
}

export function PopularServices() {
  const [services, setServices] = useState<PopularServiceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadPopularServices();
  }, []);

  const loadPopularServices = async () => {
    try {
      setLoading(true);
      setError(null);

      const now = new Date();
      const oneWeekAgo = new Date(now);
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const twoWeeksAgo = new Date(now);
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

      // Get this week's appointments
      const { data: thisWeekAppointments, error: thisWeekError } = await supabase
        .from('appointments')
        .select(`
          id,
          service_id,
          status,
          services (
            id,
            name,
            category,
            price
          )
        `)
        .gte('start_time', oneWeekAgo.toISOString())
        .eq('status', 'COMPLETED');

      if (thisWeekError) throw thisWeekError;

      // Get last week's appointments for trend comparison
      const { data: lastWeekAppointments, error: lastWeekError } = await supabase
        .from('appointments')
        .select(`
          id,
          service_id,
          services (
            id,
            name
          )
        `)
        .gte('start_time', twoWeeksAgo.toISOString())
        .lt('start_time', oneWeekAgo.toISOString())
        .eq('status', 'COMPLETED');

      if (lastWeekError) throw lastWeekError;

      // Calculate service statistics
      const serviceStats: Record<string, {
        name: string;
        category: string;
        count: number;
        revenue: number;
        price: number;
      }> = {};

      thisWeekAppointments?.forEach(appointment => {
        const serviceId = appointment.service_id;
        const service = appointment.services;

        if (service) {
          if (!serviceStats[serviceId]) {
            serviceStats[serviceId] = {
              name: service.name,
              category: service.category,
              count: 0,
              revenue: 0,
              price: service.price,
            };
          }

          serviceStats[serviceId].count += 1;
          serviceStats[serviceId].revenue += service.price;
        }
      });

      // Calculate last week's counts for trend
      const lastWeekStats: Record<string, number> = {};
      lastWeekAppointments?.forEach(appointment => {
        const serviceId = appointment.service_id;
        lastWeekStats[serviceId] = (lastWeekStats[serviceId] || 0) + 1;
      });

      // Convert to array and calculate percentages
      const totalBookings = Object.values(serviceStats).reduce((sum, stats) => sum + stats.count, 0);

      const servicesArray: PopularServiceData[] = Object.entries(serviceStats)
        .map(([serviceId, stats]) => {
          const lastWeekCount = lastWeekStats[serviceId] || 0;
          const trend = lastWeekCount > 0
            ? Math.round(((stats.count - lastWeekCount) / lastWeekCount) * 100)
            : stats.count > 0 ? 100 : 0;

          return {
            serviceId,
            serviceName: stats.name,
            category: stats.category,
            bookingCount: stats.count,
            totalRevenue: stats.revenue,
            averagePrice: stats.price,
            percentage: totalBookings > 0 ? Math.round((stats.count / totalBookings) * 100) : 0,
            trend,
          };
        })
        .sort((a, b) => b.bookingCount - a.bookingCount)
        .slice(0, 8); // Top 8 services

      setServices(servicesArray);
    } catch (err) {
      console.error('Error loading popular services:', err);
      setError('Fehler beim Laden der beliebten Services');
    } finally {
      setLoading(false);
    }
  };

  const getTrendBadge = (trend: number) => {
    if (trend > 0) {
      return (
        <Badge variant="outline" className="text-green-600 border-green-200">
          <TrendingUp className="h-3 w-3 mr-1" />
          +{trend}%
        </Badge>
      );
    } else if (trend < 0) {
      return (
        <Badge variant="outline" className="text-red-600 border-red-200">
          <TrendingUp className="h-3 w-3 mr-1 rotate-180" />
          {trend}%
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="text-gray-600">
          Gleich
        </Badge>
      );
    }
  };

  const getCategoryColor = (category: string) => {
    const colors = {
      'Haarschnitte': 'bg-blue-100 text-blue-800',
      'Färben': 'bg-purple-100 text-purple-800',
      'Styling': 'bg-green-100 text-green-800',
      'Behandlungen': 'bg-orange-100 text-orange-800',
      'Pflege': 'bg-pink-100 text-pink-800',
    };
    return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="flex justify-between">
              <div className="h-4 w-24 bg-muted animate-pulse rounded" />
              <div className="h-4 w-12 bg-muted animate-pulse rounded" />
            </div>
            <div className="h-2 bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <Info className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (services.length === 0) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Keine Service-Daten für diese Woche verfügbar.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {services.map((service, index) => (
        <div key={service.serviceId} className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="text-sm font-medium">#{index + 1}</span>
                {index === 0 && <Star className="h-3 w-3 text-yellow-500" />}
              </div>
              <span className="font-medium text-sm">{service.serviceName}</span>
              <Badge
                variant="secondary"
                className={`text-xs ${getCategoryColor(service.category)}`}
              >
                {service.category}
              </Badge>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold">{service.bookingCount}</div>
              <div className="text-xs text-muted-foreground">
                {service.percentage}%
              </div>
            </div>
          </div>

          <Progress value={service.percentage} className="h-2" />

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Euro className="h-3 w-3" />
                {formatSwissPrice(service.totalRevenue)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                ⌀ {formatSwissPrice(service.averagePrice)}
              </span>
            </div>
            {getTrendBadge(service.trend)}
          </div>
        </div>
      ))}

      {services.length > 0 && (
        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground">
            Basiert auf abgeschlossenen Terminen der letzten 7 Tage
          </div>
        </div>
      )}
    </div>
  );
}