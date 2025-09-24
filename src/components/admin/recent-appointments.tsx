'use client';

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, Clock, User, Phone, AlertTriangle, Info } from 'lucide-react';
import { formatSwissDateTime, formatSwissPrice } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import type { Database } from '@/lib/types/database';

type AppointmentWithDetails = Database['public']['Tables']['appointments']['Row'] & {
  services: Database['public']['Tables']['services']['Row'] | null;
  staff: Database['public']['Tables']['staff']['Row'] | null;
  customers: Database['public']['Tables']['customers']['Row'] | null;
};

export function RecentAppointments() {
  const [appointments, setAppointments] = useState<AppointmentWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadRecentAppointments();
  }, []);

  const loadRecentAppointments = async () => {
    try {
      setLoading(true);
      setError(null);

      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(23, 59, 59, 999);

      const { data, error } = await supabase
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
            phone,
            profile_image_url
          ),
          customers (
            id,
            first_name,
            last_name,
            phone,
            email
          )
        `)
        .gte('start_time', now.toISOString())
        .lte('start_time', tomorrow.toISOString())
        .in('status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS'])
        .order('start_time', { ascending: true })
        .limit(10);

      if (error) throw error;

      setAppointments(data || []);
    } catch (err) {
      console.error('Error loading recent appointments:', err);
      setError('Fehler beim Laden der Termine');
    } finally {
      setLoading(false);
    }
  };

  const updateAppointmentStatus = async (appointmentId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('appointments')
        .update({
          status,
          updated_at: new Date().toISOString()
        })
        .eq('id', appointmentId);

      if (error) throw error;

      // Reload appointments
      await loadRecentAppointments();
    } catch (error) {
      console.error('Error updating appointment status:', error);
      setError('Fehler beim Aktualisieren des Status');
    }
  };

  const getStatusBadge = (status: string, startTime: string) => {
    const now = new Date();
    const appointmentTime = new Date(startTime);
    const isToday = appointmentTime.toDateString() === now.toDateString();
    const isPast = appointmentTime < now;

    const statusConfig = {
      PENDING: {
        variant: 'secondary' as const,
        label: 'Ausstehend',
        color: 'bg-blue-500'
      },
      CONFIRMED: {
        variant: 'default' as const,
        label: 'Bestätigt',
        color: 'bg-green-500'
      },
      IN_PROGRESS: {
        variant: 'default' as const,
        label: 'Läuft',
        color: 'bg-orange-500'
      },
      COMPLETED: {
        variant: 'outline' as const,
        label: 'Abgeschlossen',
        color: 'bg-green-600'
      },
      CANCELLED: {
        variant: 'destructive' as const,
        label: 'Storniert',
        color: 'bg-red-500'
      },
      NO_SHOW: {
        variant: 'destructive' as const,
        label: 'Nicht erschienen',
        color: 'bg-red-600'
      },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;

    return (
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${config.color}`} />
        <Badge variant={config.variant} className="text-xs">
          {config.label}
        </Badge>
        {isToday && !isPast && (
          <Badge variant="outline" className="text-xs">
            Heute
          </Badge>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="text-center py-4">Lade aktuelle Termine...</div>;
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
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Keine Termine für heute und morgen gefunden.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {appointments.map((appointment) => (
        <div
          key={appointment.id}
          className="flex items-center space-x-4 p-4 border rounded-lg hover:shadow-sm transition-shadow"
        >
          {/* Customer Avatar */}
          <Avatar>
            <AvatarFallback>
              {appointment.customers?.first_name?.[0]}{appointment.customers?.last_name?.[0]}
            </AvatarFallback>
          </Avatar>

          {/* Appointment Details */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-1">
              <h4 className="font-semibold">
                {appointment.customers?.first_name} {appointment.customers?.last_name}
              </h4>
              {getStatusBadge(appointment.status, appointment.start_time)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {appointment.services?.name}
              </div>

              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatSwissDateTime(new Date(appointment.start_time))}
              </div>

              <div className="flex items-center gap-1">
                <User className="h-3 w-3" />
                {appointment.staff?.first_name} {appointment.staff?.last_name}
              </div>

              <div className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {appointment.customers?.phone || 'Keine Nummer'}
              </div>
            </div>

            {appointment.notes && (
              <p className="text-xs text-muted-foreground mt-2 bg-muted/50 p-2 rounded">
                {appointment.notes}
              </p>
            )}
          </div>

          {/* Price and Actions */}
          <div className="text-right">
            <p className="font-semibold text-sm">
              {formatSwissPrice(appointment.services?.price || 0)}
            </p>
            <p className="text-xs text-muted-foreground">
              {appointment.services?.duration} min
            </p>

            {/* Quick Actions */}
            <div className="flex gap-1 mt-2">
              {appointment.status === 'PENDING' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => updateAppointmentStatus(appointment.id, 'CONFIRMED')}
                >
                  Bestätigen
                </Button>
              )}

              {appointment.status === 'CONFIRMED' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => updateAppointmentStatus(appointment.id, 'IN_PROGRESS')}
                >
                  Starten
                </Button>
              )}

              {appointment.status === 'IN_PROGRESS' && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs"
                  onClick={() => updateAppointmentStatus(appointment.id, 'COMPLETED')}
                >
                  Fertig
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}

      {appointments.length >= 10 && (
        <div className="text-center pt-4">
          <Button variant="outline" asChild>
            <a href="/admin/appointments">
              Alle Termine anzeigen
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}