'use client';

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  Euro,
  MoreVertical,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RefreshCw,
  MessageCircle,
  MapPin,
  Info,
  Eye,
  Copy,
  Send
} from 'lucide-react';
import { formatSwissDateTime, formatSwissPrice, formatSwissPhone } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import type { Database } from '@/lib/types/database';

type AppointmentWithDetails = Database['public']['Tables']['appointments']['Row'] & {
  services: Database['public']['Tables']['services']['Row'] | null;
  staff: Database['public']['Tables']['staff']['Row'] | null;
  customers: Database['public']['Tables']['customers']['Row'] | null;
};

interface AppointmentsListProps {
  selectedDate?: Date;
  statusFilter?: string[];
  staffFilter?: string[];
  limit?: number;
}

export function AppointmentsList({
  selectedDate,
  statusFilter,
  staffFilter,
  limit
}: AppointmentsListProps) {
  const [appointments, setAppointments] = useState<AppointmentWithDetails[]>([]);
  const [selectedAppointments, setSelectedAppointments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bulkAction, setBulkAction] = useState<string | null>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadAppointments();
  }, [selectedDate, statusFilter, staffFilter]);

  const loadAppointments = async () => {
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
            phone,
            profile_image_url
          ),
          customers (
            id,
            first_name,
            last_name,
            phone,
            email,
            date_of_birth
          )
        `)
        .order('start_time', { ascending: true });

      // Apply date filter
      if (selectedDate) {
        const startOfDay = new Date(selectedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(selectedDate);
        endOfDay.setHours(23, 59, 59, 999);

        query = query
          .gte('start_time', startOfDay.toISOString())
          .lte('start_time', endOfDay.toISOString());
      }

      // Apply status filter
      if (statusFilter && statusFilter.length > 0) {
        query = query.in('status', statusFilter);
      }

      // Apply staff filter
      if (staffFilter && staffFilter.length > 0) {
        query = query.in('staff_id', staffFilter);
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

      await loadAppointments();
    } catch (error) {
      console.error('Error updating appointment status:', error);
      setError('Fehler beim Aktualisieren des Status');
    }
  };

  const deleteAppointment = async (appointmentId: string) => {
    if (!confirm('Termin wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('id', appointmentId);

      if (error) throw error;

      await loadAppointments();
    } catch (error) {
      console.error('Error deleting appointment:', error);
      setError('Fehler beim Löschen des Termins');
    }
  };

  const duplicateAppointment = async (appointment: AppointmentWithDetails) => {
    try {
      const newStartTime = new Date(appointment.start_time);
      newStartTime.setDate(newStartTime.getDate() + 7); // Next week

      const { error } = await supabase
        .from('appointments')
        .insert({
          customer_id: appointment.customer_id,
          staff_id: appointment.staff_id,
          service_id: appointment.service_id,
          start_time: newStartTime.toISOString(),
          status: 'PENDING',
          notes: `Kopie von ${appointment.id.slice(0, 8)}`,
          created_at: new Date().toISOString(),
        });

      if (error) throw error;

      await loadAppointments();
    } catch (error) {
      console.error('Error duplicating appointment:', error);
      setError('Fehler beim Kopieren des Termins');
    }
  };

  const handleBulkAction = async (action: string) => {
    if (selectedAppointments.length === 0) return;

    try {
      let updateData: any = { updated_at: new Date().toISOString() };

      switch (action) {
        case 'confirm':
          updateData.status = 'CONFIRMED';
          break;
        case 'cancel':
          updateData.status = 'CANCELLED';
          break;
        case 'complete':
          updateData.status = 'COMPLETED';
          break;
        case 'delete':
          if (!confirm(`${selectedAppointments.length} Termine wirklich löschen?`)) return;

          const { error: deleteError } = await supabase
            .from('appointments')
            .delete()
            .in('id', selectedAppointments);

          if (deleteError) throw deleteError;
          break;
        default:
          return;
      }

      if (action !== 'delete') {
        const { error } = await supabase
          .from('appointments')
          .update(updateData)
          .in('id', selectedAppointments);

        if (error) throw error;
      }

      setSelectedAppointments([]);
      setBulkAction(null);
      await loadAppointments();
    } catch (error) {
      console.error('Error performing bulk action:', error);
      setError('Fehler bei der Bulk-Aktion');
    }
  };

  const toggleAppointmentSelection = (appointmentId: string) => {
    setSelectedAppointments(prev =>
      prev.includes(appointmentId)
        ? prev.filter(id => id !== appointmentId)
        : [...prev, appointmentId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedAppointments.length === appointments.length) {
      setSelectedAppointments([]);
    } else {
      setSelectedAppointments(appointments.map(apt => apt.id));
    }
  };

  const getStatusBadge = (status: string, startTime: string) => {
    const now = new Date();
    const appointmentTime = new Date(startTime);
    const isOverdue = appointmentTime < now && status === 'CONFIRMED';
    const isToday = appointmentTime.toDateString() === now.toDateString();

    const statusConfig = {
      PENDING: {
        variant: 'secondary' as const,
        label: 'Ausstehend',
        color: 'bg-blue-500',
        textColor: 'text-blue-600'
      },
      CONFIRMED: {
        variant: 'default' as const,
        label: isOverdue ? 'Überfällig' : 'Bestätigt',
        color: isOverdue ? 'bg-red-500' : 'bg-green-500',
        textColor: isOverdue ? 'text-red-600' : 'text-green-600'
      },
      IN_PROGRESS: {
        variant: 'default' as const,
        label: 'Läuft',
        color: 'bg-orange-500',
        textColor: 'text-orange-600'
      },
      COMPLETED: {
        variant: 'outline' as const,
        label: 'Abgeschlossen',
        color: 'bg-green-600',
        textColor: 'text-green-600'
      },
      CANCELLED: {
        variant: 'destructive' as const,
        label: 'Storniert',
        color: 'bg-red-500',
        textColor: 'text-red-600'
      },
      NO_SHOW: {
        variant: 'destructive' as const,
        label: 'Nicht erschienen',
        color: 'bg-red-600',
        textColor: 'text-red-600'
      },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;

    return (
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${config.color}`} />
        <Badge variant={config.variant} className={`text-xs ${config.textColor}`}>
          {config.label}
        </Badge>
        {isToday && !['COMPLETED', 'CANCELLED'].includes(status) && (
          <Badge variant="outline" className="text-xs">
            Heute
          </Badge>
        )}
      </div>
    );
  };

  const getPriorityIndicator = (appointment: AppointmentWithDetails) => {
    const now = new Date();
    const appointmentTime = new Date(appointment.start_time);
    const hoursUntil = (appointmentTime.getTime() - now.getTime()) / (1000 * 60 * 60);

    // High priority: within next 2 hours, or VIP customer, or high-value service
    const isUrgent = hoursUntil > 0 && hoursUntil <= 2;
    const isHighValue = (appointment.services?.price || 0) >= 200;

    if (isUrgent || isHighValue) {
      return (
        <div className="w-1 h-full bg-red-500 rounded-full" />
      );
    }

    return null;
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
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Keine Termine gefunden für die ausgewählten Filter.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {/* Bulk Actions Bar */}
      {selectedAppointments.length > 0 && (
        <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg border">
          <span className="text-sm font-medium">
            {selectedAppointments.length} Termine ausgewählt
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => handleBulkAction('confirm')}>
              <CheckCircle className="mr-2 h-4 w-4" />
              Bestätigen
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkAction('cancel')}>
              <XCircle className="mr-2 h-4 w-4" />
              Stornieren
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkAction('complete')}>
              <CheckCircle className="mr-2 h-4 w-4" />
              Abschließen
            </Button>
            <Button size="sm" variant="destructive" onClick={() => handleBulkAction('delete')}>
              <Trash2 className="mr-2 h-4 w-4" />
              Löschen
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedAppointments([])}>
              Abbrechen
            </Button>
          </div>
        </div>
      )}

      {/* Select All Checkbox */}
      <div className="flex items-center gap-2 pb-2 border-b">
        <Checkbox
          checked={selectedAppointments.length === appointments.length}
          onCheckedChange={toggleSelectAll}
        />
        <span className="text-sm text-muted-foreground">
          Alle auswählen ({appointments.length} Termine)
        </span>
      </div>

      {/* Appointments List */}
      <div className="space-y-3">
        {appointments.map((appointment) => (
          <Card key={appointment.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-0">
              <div className="flex items-start">
                {/* Priority Indicator */}
                {getPriorityIndicator(appointment)}

                <div className="flex-1 p-4">
                  <div className="flex items-start justify-between mb-3">
                    {/* Selection and Basic Info */}
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={selectedAppointments.includes(appointment.id)}
                        onCheckedChange={() => toggleAppointmentSelection(appointment.id)}
                      />

                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={appointment.customers?.profile_image_url} />
                          <AvatarFallback>
                            {appointment.customers?.first_name?.[0]}
                            {appointment.customers?.last_name?.[0]}
                          </AvatarFallback>
                        </Avatar>

                        <div>
                          <h4 className="font-semibold">
                            {appointment.customers?.first_name} {appointment.customers?.last_name}
                          </h4>
                          <p className="text-sm text-muted-foreground">
                            {appointment.services?.name}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Status and Actions */}
                    <div className="flex items-center gap-3">
                      {getStatusBadge(appointment.status, appointment.start_time)}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a href={`/admin/appointments/${appointment.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              Details
                            </a>
                          </DropdownMenuItem>

                          <DropdownMenuItem asChild>
                            <a href={`/admin/appointments/${appointment.id}/edit`}>
                              <Edit className="mr-2 h-4 w-4" />
                              Bearbeiten
                            </a>
                          </DropdownMenuItem>

                          <DropdownMenuItem onClick={() => duplicateAppointment(appointment)}>
                            <Copy className="mr-2 h-4 w-4" />
                            Kopieren
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          {appointment.status === 'PENDING' && (
                            <DropdownMenuItem
                              onClick={() => updateAppointmentStatus(appointment.id, 'CONFIRMED')}
                              className="text-green-600"
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Bestätigen
                            </DropdownMenuItem>
                          )}

                          {['PENDING', 'CONFIRMED'].includes(appointment.status) && (
                            <DropdownMenuItem
                              onClick={() => updateAppointmentStatus(appointment.id, 'CANCELLED')}
                              className="text-red-600"
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Stornieren
                            </DropdownMenuItem>
                          )}

                          {appointment.status === 'CONFIRMED' && (
                            <DropdownMenuItem
                              onClick={() => updateAppointmentStatus(appointment.id, 'IN_PROGRESS')}
                              className="text-orange-600"
                            >
                              <RefreshCw className="mr-2 h-4 w-4" />
                              Starten
                            </DropdownMenuItem>
                          )}

                          {appointment.status === 'IN_PROGRESS' && (
                            <DropdownMenuItem
                              onClick={() => updateAppointmentStatus(appointment.id, 'COMPLETED')}
                              className="text-green-600"
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Abschließen
                            </DropdownMenuItem>
                          )}

                          <DropdownMenuSeparator />

                          <DropdownMenuItem asChild>
                            <a href={`mailto:${appointment.customers?.email}`}>
                              <Send className="mr-2 h-4 w-4" />
                              E-Mail senden
                            </a>
                          </DropdownMenuItem>

                          <DropdownMenuItem asChild>
                            <a href={`tel:${appointment.customers?.phone}`}>
                              <Phone className="mr-2 h-4 w-4" />
                              Anrufen
                            </a>
                          </DropdownMenuItem>

                          <DropdownMenuSeparator />

                          <DropdownMenuItem
                            onClick={() => deleteAppointment(appointment.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Löschen
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Appointment Details Grid */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          {formatSwissDateTime(new Date(appointment.start_time))}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {appointment.services?.duration} min
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          {appointment.staff?.first_name} {appointment.staff?.last_name}
                        </p>
                        <p className="text-muted-foreground text-xs">Stylist</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Euro className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          {formatSwissPrice(appointment.services?.price || 0)}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {appointment.services?.category}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          {formatSwissPhone(appointment.customers?.phone || '')}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {appointment.customers?.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  {appointment.notes && (
                    <div className="mt-3 p-3 bg-muted/50 rounded-md">
                      <p className="text-sm">
                        <MessageCircle className="h-4 w-4 inline mr-2" />
                        {appointment.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}