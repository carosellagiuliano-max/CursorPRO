'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Euro,
  MapPin,
  ExternalLink,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info
} from 'lucide-react';
import { formatSwissDateTime, formatSwissPrice } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';
import type { Database } from '@/lib/types/database';

type Appointment = Database['public']['Tables']['appointments']['Row'] & {
  services: Database['public']['Tables']['services']['Row'] | null;
  staff: Database['public']['Tables']['staff']['Row'] | null;
  customers: Database['public']['Tables']['customers']['Row'] | null;
};

interface AppointmentsListProps {
  type: 'upcoming' | 'recent' | 'all';
  limit?: number;
}

export function AppointmentsList({ type, limit }: AppointmentsListProps) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadAppointments();
    }
  }, [user, type, limit]);

  const loadAppointments = async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('appointments')
        .select(`
          *,
          services (
            id,
            name,
            duration,
            price,
            category
          ),
          staff (
            id,
            first_name,
            last_name,
            phone
          ),
          customers (
            id,
            first_name,
            last_name,
            phone
          )
        `)
        .eq('customer_id', user.id);

      // Filter by type
      const now = new Date().toISOString();
      if (type === 'upcoming') {
        query = query
          .gte('start_time', now)
          .in('status', ['PENDING', 'CONFIRMED'])
          .order('start_time', { ascending: true });
      } else if (type === 'recent') {
        query = query
          .lt('start_time', now)
          .in('status', ['COMPLETED', 'CANCELLED'])
          .order('start_time', { ascending: false });
      } else {
        query = query.order('start_time', { ascending: false });
      }

      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) throw error;

      setAppointments(data || []);
    } catch (err) {
      console.error('Error loading appointments:', err);
      setError('Fehler beim Laden der Termine');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      const { error } = await supabase
        .from('appointments')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('id', appointmentId);

      if (error) throw error;

      // Reload appointments
      await loadAppointments();
    } catch (err) {
      console.error('Error cancelling appointment:', err);
      setError('Fehler beim Stornieren des Termins');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: {
        variant: 'secondary' as const,
        icon: Info,
        label: 'Ausstehend',
        color: 'text-blue-600'
      },
      CONFIRMED: {
        variant: 'default' as const,
        icon: CheckCircle,
        label: 'Bestätigt',
        color: 'text-green-600'
      },
      COMPLETED: {
        variant: 'outline' as const,
        icon: CheckCircle,
        label: 'Abgeschlossen',
        color: 'text-green-600'
      },
      CANCELLED: {
        variant: 'destructive' as const,
        icon: XCircle,
        label: 'Storniert',
        color: 'text-red-600'
      },
      NO_SHOW: {
        variant: 'destructive' as const,
        icon: AlertTriangle,
        label: 'Nicht erschienen',
        color: 'text-orange-600'
      },
    };

    const config = statusConfig[status as keyof typeof statusConfig];
    if (!config) return <Badge variant="outline">{status}</Badge>;

    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className={`h-3 w-3 ${config.color}`} />
        {config.label}
      </Badge>
    );
  };

  const canCancel = (appointment: Appointment): boolean => {
    if (!['PENDING', 'CONFIRMED'].includes(appointment.status)) return false;

    const appointmentTime = new Date(appointment.start_time);
    const now = new Date();
    const hoursDiff = (appointmentTime.getTime() - now.getTime()) / (1000 * 60 * 60);

    // Can cancel if appointment is more than 24 hours away
    return hoursDiff > 24;
  };

  if (loading) {
    return <div className="text-center py-4">Lade Termine...</div>;
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (appointments.length === 0) {
    const emptyMessage = {
      upcoming: 'Sie haben keine kommenden Termine.',
      recent: 'Sie haben noch keine abgeschlossenen Termine.',
      all: 'Sie haben noch keine Termine gebucht.'
    };

    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          {emptyMessage[type]}
          {type === 'upcoming' && (
            <span>
              {' '}
              <Button variant="link" className="p-0 h-auto" asChild>
                <a href="/booking">Jetzt Termin buchen</a>
              </Button>
            </span>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {appointments.map((appointment) => (
        <Card key={appointment.id} className="hover:shadow-md transition-shadow">
          <CardContent className="p-4">
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="font-semibold text-lg">
                  {appointment.services?.name || 'Service nicht verfügbar'}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {appointment.services?.category}
                </p>
              </div>
              {getStatusBadge(appointment.status)}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-primary" />
                  <span className="font-medium">Datum & Zeit:</span>
                  {formatSwissDateTime(new Date(appointment.start_time))}
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-medium">Dauer:</span>
                  {appointment.services?.duration || 0} Minuten
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <User className="h-4 w-4 text-primary" />
                  <span className="font-medium">Mitarbeiter:</span>
                  {appointment.staff
                    ? `${appointment.staff.first_name} ${appointment.staff.last_name}`
                    : 'Nicht zugewiesen'
                  }
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Euro className="h-4 w-4 text-primary" />
                  <span className="font-medium">Preis:</span>
                  {formatSwissPrice(appointment.services?.price || 0)}
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-primary" />
                  <span className="font-medium">Salon:</span>
                  Bahnhofstrasse 123, 8001 Zürich
                </div>

                {appointment.staff?.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-primary" />
                    <span className="font-medium">Kontakt:</span>
                    <a
                      href={`tel:${appointment.staff.phone}`}
                      className="text-primary hover:underline"
                    >
                      {appointment.staff.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {appointment.notes && (
              <div className="mt-3 p-3 bg-muted/50 rounded-md">
                <p className="text-sm">
                  <span className="font-medium">Notizen:</span> {appointment.notes}
                </p>
              </div>
            )}

            {type === 'upcoming' && (
              <div className="flex gap-2 mt-4 pt-3 border-t">
                {canCancel(appointment) ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCancelAppointment(appointment.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Stornieren
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Stornierung nur bis 24h vor dem Termin möglich
                  </p>
                )}

                <Button variant="outline" size="sm" asChild>
                  <a href="/contact">
                    <Phone className="mr-2 h-4 w-4" />
                    Kontakt
                  </a>
                </Button>
              </div>
            )}

            {appointment.status === 'COMPLETED' && (
              <div className="flex gap-2 mt-4 pt-3 border-t">
                <Button variant="outline" size="sm" asChild>
                  <a href="/booking">
                    <Calendar className="mr-2 h-4 w-4" />
                    Wieder buchen
                  </a>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}