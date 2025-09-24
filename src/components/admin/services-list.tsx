'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Clock,
  Euro,
  MoreVertical,
  Edit,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Star,
  TrendingUp,
  AlertTriangle,
  Info,
  Calendar
} from 'lucide-react';
import { formatSwissPrice } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import type { Database } from '@/lib/types/database';

type ServiceWithStats = Database['public']['Tables']['services']['Row'] & {
  _count?: {
    appointments: number;
  };
  _stats?: {
    totalRevenue: number;
    averageRating: number;
    lastBooking?: string;
  };
};

export function ServicesList() {
  const [services, setServices] = useState<ServiceWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('services')
        .select('*')
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      if (error) throw error;

      // Get statistics for each service
      const servicesWithStats = await Promise.all(
        (data || []).map(async (service) => {
          // Get appointment count
          const { count } = await supabase
            .from('appointments')
            .select('*', { count: 'exact', head: true })
            .eq('service_id', service.id)
            .eq('status', 'COMPLETED');

          // Get revenue and last booking
          const { data: appointments } = await supabase
            .from('appointments')
            .select('start_time, services(price)')
            .eq('service_id', service.id)
            .eq('status', 'COMPLETED')
            .order('start_time', { ascending: false })
            .limit(1);

          const totalRevenue = (count || 0) * service.price;
          const lastBooking = appointments?.[0]?.start_time;

          // Mock average rating (in real app, this would come from reviews table)
          const averageRating = Math.random() * 2 + 3; // 3.0 to 5.0

          return {
            ...service,
            _count: {
              appointments: count || 0,
            },
            _stats: {
              totalRevenue,
              averageRating,
              lastBooking,
            },
          };
        })
      );

      setServices(servicesWithStats);
    } catch (err) {
      console.error('Error loading services:', err);
      setError('Fehler beim Laden der Services');
    } finally {
      setLoading(false);
    }
  };

  const toggleServiceStatus = async (serviceId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('services')
        .update({
          is_active: !currentStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', serviceId);

      if (error) throw error;

      // Reload services
      await loadServices();
    } catch (error) {
      console.error('Error updating service status:', error);
      setError('Fehler beim Aktualisieren des Status');
    }
  };

  const duplicateService = async (service: ServiceWithStats) => {
    try {
      const { error } = await supabase
        .from('services')
        .insert({
          name: `${service.name} (Kopie)`,
          description: service.description,
          price: service.price,
          duration: service.duration,
          category: service.category,
          is_active: false, // Start as inactive
          created_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Reload services
      await loadServices();
    } catch (error) {
      console.error('Error duplicating service:', error);
      setError('Fehler beim Kopieren des Services');
    }
  };

  const getCategoryBadge = (category: string) => {
    const categoryConfig = {
      'Haarschnitte': { variant: 'default' as const, color: 'bg-blue-100 text-blue-800' },
      'Färben': { variant: 'secondary' as const, color: 'bg-purple-100 text-purple-800' },
      'Styling': { variant: 'outline' as const, color: 'bg-green-100 text-green-800' },
      'Behandlungen': { variant: 'secondary' as const, color: 'bg-orange-100 text-orange-800' },
      'Pflege': { variant: 'outline' as const, color: 'bg-pink-100 text-pink-800' },
    };

    const config = categoryConfig[category as keyof typeof categoryConfig] || {
      variant: 'outline' as const,
      color: 'bg-gray-100 text-gray-800'
    };

    return (
      <Badge variant={config.variant} className={config.color}>
        {category}
      </Badge>
    );
  };

  const getPopularityBadge = (appointmentCount: number) => {
    if (appointmentCount >= 50) {
      return (
        <Badge variant="outline" className="text-yellow-600 border-yellow-200">
          <Star className="h-3 w-3 mr-1" />
          Bestseller
        </Badge>
      );
    } else if (appointmentCount >= 20) {
      return (
        <Badge variant="outline" className="text-green-600 border-green-200">
          <TrendingUp className="h-3 w-3 mr-1" />
          Beliebt
        </Badge>
      );
    }
    return null;
  };

  const getRatingStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;

    return (
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-3 w-3 ${
              i < fullStars
                ? 'text-yellow-400 fill-current'
                : i === fullStars && hasHalfStar
                ? 'text-yellow-400 fill-current opacity-50'
                : 'text-gray-300'
            }`}
          />
        ))}
        <span className="text-xs text-muted-foreground ml-1">
          {rating.toFixed(1)}
        </span>
      </div>
    );
  };

  if (loading) {
    return <div className="text-center py-4">Lade Services...</div>;
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (services.length === 0) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Noch keine Services angelegt.{' '}
          <Button variant="link" className="p-0 h-auto" asChild>
            <a href="/admin/services/new">Ersten Service hinzufügen</a>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {services.map((service) => (
        <Card key={service.id} className="hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              {/* Service Info */}
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <h3 className="font-semibold text-lg">{service.name}</h3>
                  <Badge variant={service.is_active ? 'default' : 'secondary'}>
                    {service.is_active ? 'Aktiv' : 'Inaktiv'}
                  </Badge>
                  {getCategoryBadge(service.category)}
                  {getPopularityBadge(service._count?.appointments || 0)}
                </div>

                {service.description && (
                  <p className="text-sm text-muted-foreground mb-3">
                    {service.description}
                  </p>
                )}

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Euro className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-semibold">{formatSwissPrice(service.price)}</p>
                      <p className="text-muted-foreground text-xs">Preis</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-semibold">{service.duration} min</p>
                      <p className="text-muted-foreground text-xs">Dauer</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-semibold">{service._count?.appointments || 0}</p>
                      <p className="text-muted-foreground text-xs">Buchungen</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-primary" />
                    <div>
                      <p className="font-semibold">{formatSwissPrice(service._stats?.totalRevenue || 0)}</p>
                      <p className="text-muted-foreground text-xs">Umsatz</p>
                    </div>
                  </div>
                </div>

                {/* Rating and Last Booking */}
                <div className="flex items-center justify-between mt-4 pt-3 border-t">
                  <div className="flex items-center gap-4">
                    {service._stats?.averageRating && (
                      <div>
                        {getRatingStars(service._stats.averageRating)}
                      </div>
                    )}
                  </div>

                  {service._stats?.lastBooking && (
                    <p className="text-xs text-muted-foreground">
                      Zuletzt gebucht: {new Date(service._stats.lastBooking).toLocaleDateString('de-CH')}
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a href={`/admin/services/${service.id}/edit`}>
                      <Edit className="mr-2 h-4 w-4" />
                      Bearbeiten
                    </a>
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => duplicateService(service)}>
                    <Copy className="mr-2 h-4 w-4" />
                    Kopieren
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    onClick={() => toggleServiceStatus(service.id, service.is_active)}
                    className={service.is_active ? 'text-red-600' : 'text-green-600'}
                  >
                    {service.is_active ? (
                      <>
                        <EyeOff className="mr-2 h-4 w-4" />
                        Deaktivieren
                      </>
                    ) : (
                      <>
                        <Eye className="mr-2 h-4 w-4" />
                        Aktivieren
                      </>
                    )}
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem asChild>
                    <a href={`/admin/services/${service.id}/analytics`}>
                      <TrendingUp className="mr-2 h-4 w-4" />
                      Analytics
                    </a>
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="text-red-600"
                    onClick={() => {
                      if (confirm(`Service "${service.name}" wirklich löschen?`)) {
                        // Delete service logic would go here
                        console.log('Delete service:', service.id);
                      }
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Löschen
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}