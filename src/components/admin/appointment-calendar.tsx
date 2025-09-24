'use client';

import { useEffect, useState, useCallback } from 'react';
import { format, startOfWeek, addDays, isSameDay, parseISO, startOfDay, endOfDay } from 'date-fns';
import { de } from 'date-fns/locale';
import { createBrowserClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Settings, Clock, User } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface AppointmentEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: {
    id: string;
    status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
    customer_name: string;
    staff_member: string;
    service_name: string;
    price: number;
    notes?: string;
    is_priority: boolean;
    conflicts?: string[];
  };
}

interface ViewSettings {
  showStatus: Record<string, boolean>;
  showStaff: Record<string, boolean>;
  colorBy: 'status' | 'staff' | 'service';
}

export function AppointmentCalendar() {
  const [events, setEvents] = useState<AppointmentEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<AppointmentEvent | null>(null);
  const [view, setView] = useState<'week' | 'day'>('week');
  const [date, setDate] = useState(new Date());
  const [viewSettings, setViewSettings] = useState<ViewSettings>({
    showStatus: {
      PENDING: true,
      CONFIRMED: true,
      IN_PROGRESS: true,
      COMPLETED: true,
      CANCELLED: false,
      NO_SHOW: false,
    },
    showStaff: {},
    colorBy: 'status',
  });
  const [staffMembers, setStaffMembers] = useState<string[]>([]);

  const supabase = createBrowserClient();

  const loadAppointments = useCallback(async () => {
    try {
      setLoading(true);

      // Calculate date range based on current view
      let startDate: Date;
      let endDate: Date;

      if (view === 'week') {
        startDate = startOfWeek(date, { weekStartsOn: 1 });
        endDate = addDays(startDate, 7);
      } else {
        startDate = startOfDay(date);
        endDate = endOfDay(date);
      }

      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          start_time,
          status,
          notes,
          customers (
            id,
            first_name,
            last_name
          ),
          staff_members (
            id,
            first_name,
            last_name
          ),
          services (
            id,
            name,
            price,
            duration
          )
        `)
        .gte('start_time', startDate.toISOString())
        .lt('start_time', endDate.toISOString())
        .order('start_time', { ascending: true });

      if (error) throw error;

      // Extract unique staff members
      const uniqueStaff = Array.from(new Set(
        appointments?.map(apt => `${apt.staff_members?.first_name} ${apt.staff_members?.last_name}`) || []
      ));
      setStaffMembers(uniqueStaff);

      // Initialize staff visibility if not set
      setViewSettings(prev => ({
        ...prev,
        showStaff: uniqueStaff.reduce((acc, staff) => ({
          ...acc,
          [staff]: prev.showStaff[staff] ?? true
        }), {})
      }));

      // Transform to calendar events
      const calendarEvents: AppointmentEvent[] = appointments?.map(appointment => {
        const startTime = parseISO(appointment.start_time);
        const duration = appointment.services?.duration || 60;
        const endTime = new Date(startTime.getTime() + duration * 60000);
        const customerName = `${appointment.customers?.first_name} ${appointment.customers?.last_name}`;
        const staffName = `${appointment.staff_members?.first_name} ${appointment.staff_members?.last_name}`;

        // Check for conflicts (simplified)
        const conflicts = appointments.filter(other =>
          other.id !== appointment.id &&
          other.staff_members?.id === appointment.staff_members?.id &&
          parseISO(other.start_time).getTime() === startTime.getTime()
        ).map(conflict => `${conflict.customers?.first_name} ${conflict.customers?.last_name}`);

        return {
          id: appointment.id,
          title: `${customerName} - ${appointment.services?.name}`,
          start: startTime,
          end: endTime,
          resource: {
            id: appointment.id,
            status: appointment.status,
            customer_name: customerName,
            staff_member: staffName,
            service_name: appointment.services?.name || '',
            price: appointment.services?.price || 0,
            notes: appointment.notes,
            is_priority: appointment.services?.price && appointment.services.price > 150,
            conflicts: conflicts.length > 0 ? conflicts : undefined,
          }
        };
      }) || [];

      // Filter events based on view settings
      const filteredEvents = calendarEvents.filter(event =>
        viewSettings.showStatus[event.resource.status] &&
        viewSettings.showStaff[event.resource.staff_member]
      );

      setEvents(filteredEvents);
    } catch (error) {
      console.error('Error loading appointments:', error);
      toast({
        title: "Fehler beim Laden",
        description: "Termine konnten nicht geladen werden.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [date, view, viewSettings, supabase]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const getEventColor = (event: AppointmentEvent) => {
    const { resource } = event;

    switch (viewSettings.colorBy) {
      case 'status':
        const statusColors = {
          PENDING: 'bg-yellow-500 border-yellow-600',
          CONFIRMED: 'bg-green-500 border-green-600',
          IN_PROGRESS: 'bg-blue-500 border-blue-600',
          COMPLETED: 'bg-gray-500 border-gray-600',
          CANCELLED: 'bg-red-500 border-red-600',
          NO_SHOW: 'bg-red-700 border-red-800',
        };
        return statusColors[resource.status];

      case 'staff':
        const staffColors = ['bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-orange-500', 'bg-pink-500', 'bg-teal-500'];
        const staffIndex = staffMembers.indexOf(resource.staff_member);
        return staffColors[staffIndex % staffColors.length] || 'bg-gray-500';

      case 'service':
        return 'bg-indigo-500 border-indigo-600';

      default:
        return 'bg-blue-500 border-blue-600';
    }
  };

  const handleSelectEvent = (event: AppointmentEvent) => {
    setSelectedEvent(event);
  };

  const getWeekDays = () => {
    const weekStart = startOfWeek(date, { weekStartsOn: 1 });
    return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  };

  const getEventsForDay = (day: Date) => {
    return events.filter(event => isSameDay(event.start, day));
  };

  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 8; hour <= 19; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
    }
    return slots;
  };

  if (loading) {
    return (
      <div className="h-96 bg-muted animate-pulse rounded flex items-center justify-center">
        <CalendarIcon className="h-8 w-8 text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Calendar Controls */}
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDate(prev => addDays(prev, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDate(new Date())}
          >
            Heute
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setDate(prev => addDays(prev, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h3 className="text-lg font-semibold ml-4">
            {view === 'week'
              ? `${format(startOfWeek(date, { weekStartsOn: 1 }), 'dd.MM', { locale: de })} - ${format(addDays(startOfWeek(date, { weekStartsOn: 1 }), 6), 'dd.MM.yyyy', { locale: de })}`
              : format(date, 'dd.MM.yyyy', { locale: de })
            }
          </h3>
        </div>

        <div className="flex gap-2">
          <Button
            variant={view === 'day' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('day')}
          >
            Tag
          </Button>
          <Button
            variant={view === 'week' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setView('week')}
          >
            Woche
          </Button>

          {/* View Settings */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Settings className="mr-2 h-4 w-4" />
                Ansicht
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-64" align="end">
              <DropdownMenuLabel>Farbkodierung</DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={viewSettings.colorBy === 'status'}
                onCheckedChange={() => setViewSettings(prev => ({ ...prev, colorBy: 'status' }))}
              >
                Nach Status
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={viewSettings.colorBy === 'staff'}
                onCheckedChange={() => setViewSettings(prev => ({ ...prev, colorBy: 'staff' }))}
              >
                Nach Mitarbeiter
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={viewSettings.colorBy === 'service'}
                onCheckedChange={() => setViewSettings(prev => ({ ...prev, colorBy: 'service' }))}
              >
                Nach Service
              </DropdownMenuCheckboxItem>

              <DropdownMenuSeparator />
              <DropdownMenuLabel>Status Filter</DropdownMenuLabel>
              {Object.entries(viewSettings.showStatus).map(([status, visible]) => (
                <DropdownMenuCheckboxItem
                  key={status}
                  checked={visible}
                  onCheckedChange={(checked) =>
                    setViewSettings(prev => ({
                      ...prev,
                      showStatus: { ...prev.showStatus, [status]: checked }
                    }))
                  }
                >
                  {status}
                </DropdownMenuCheckboxItem>
              ))}

              <DropdownMenuSeparator />
              <DropdownMenuLabel>Mitarbeiter Filter</DropdownMenuLabel>
              {staffMembers.map((staff) => (
                <DropdownMenuCheckboxItem
                  key={staff}
                  checked={viewSettings.showStaff[staff]}
                  onCheckedChange={(checked) =>
                    setViewSettings(prev => ({
                      ...prev,
                      showStaff: { ...prev.showStaff, [staff]: checked }
                    }))
                  }
                >
                  {staff}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="outline">★ = Premium Service</Badge>
        <Badge variant="outline">🔴 Border = Konflikt</Badge>
        {viewSettings.colorBy === 'status' && (
          <>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-yellow-500 rounded"></div>
              <span>Ausstehend</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-green-500 rounded"></div>
              <span>Bestätigt</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span>Laufend</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-gray-500 rounded"></div>
              <span>Abgeschlossen</span>
            </div>
          </>
        )}
      </div>

      {/* Calendar Views */}
      {view === 'week' ? (
        <div className="border rounded-lg overflow-hidden">
          {/* Week Header */}
          <div className="grid grid-cols-8 bg-muted/50">
            <div className="p-2 border-r text-sm font-medium">Zeit</div>
            {getWeekDays().map((day) => (
              <div key={day.toISOString()} className="p-2 border-r text-sm font-medium text-center">
                <div>{format(day, 'EEE', { locale: de })}</div>
                <div className="text-xs text-muted-foreground">{format(day, 'dd.MM', { locale: de })}</div>
              </div>
            ))}
          </div>

          {/* Week Body */}
          <div className="grid grid-cols-8 min-h-[400px]">
            {/* Time Column */}
            <div className="border-r">
              {generateTimeSlots().map((time) => (
                <div key={time} className="h-12 p-2 border-b text-xs text-muted-foreground">
                  {time}
                </div>
              ))}
            </div>

            {/* Day Columns */}
            {getWeekDays().map((day) => (
              <div key={day.toISOString()} className="border-r relative">
                {generateTimeSlots().map((time, index) => (
                  <div key={time} className="h-12 border-b border-border/50"></div>
                ))}

                {/* Events for this day */}
                {getEventsForDay(day).map((event) => (
                  <Card
                    key={event.id}
                    className={cn(
                      "absolute left-1 right-1 cursor-pointer transition-all hover:scale-105 text-white border-2",
                      getEventColor(event),
                      event.resource.conflicts && "border-red-500",
                      event.resource.is_priority && "shadow-lg"
                    )}
                    style={{
                      top: `${((event.start.getHours() - 8) * 48) + (event.start.getMinutes() * 48 / 60) + 2}px`,
                      height: `${Math.max(((event.end.getTime() - event.start.getTime()) / (1000 * 60)) * 48 / 60, 24)}px`,
                      opacity: event.resource.status === 'CANCELLED' ? 0.6 : 1,
                    }}
                    onClick={() => handleSelectEvent(event)}
                  >
                    <CardContent className="p-1 text-xs">
                      <div className="font-medium truncate">
                        {event.resource.customer_name}
                        {event.resource.is_priority && <span className="ml-1">★</span>}
                      </div>
                      <div className="truncate opacity-90">{event.resource.service_name}</div>
                      <div className="truncate opacity-75">
                        <User className="inline h-3 w-3 mr-1" />
                        {event.resource.staff_member}
                      </div>
                      {event.resource.conflicts && (
                        <div className="text-red-200 font-bold">⚠ Konflikt</div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* Day View */
        <div className="space-y-4">
          {events.length === 0 ? (
            <Card className="p-8 text-center">
              <CalendarIcon className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Keine Termine für diesen Tag</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {events
                .sort((a, b) => a.start.getTime() - b.start.getTime())
                .map((event) => (
                  <Card
                    key={event.id}
                    className={cn(
                      "cursor-pointer transition-all hover:scale-[1.02] border-l-4",
                      event.resource.conflicts && "border-red-500",
                      event.resource.is_priority && "shadow-md"
                    )}
                    style={{
                      borderLeftColor: getEventColor(event).includes('yellow') ? '#EAB308' :
                        getEventColor(event).includes('green') ? '#22C55E' :
                        getEventColor(event).includes('blue') ? '#3B82F6' :
                        getEventColor(event).includes('gray') ? '#6B7280' :
                        getEventColor(event).includes('red') ? '#EF4444' : '#3B82F6',
                      opacity: event.resource.status === 'CANCELLED' ? 0.6 : 1,
                    }}
                    onClick={() => handleSelectEvent(event)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-semibold flex items-center gap-2">
                            {event.resource.customer_name}
                            {event.resource.is_priority && <span className="text-yellow-500">★</span>}
                            {event.resource.conflicts && <span className="text-red-500">⚠</span>}
                          </h4>
                          <p className="text-sm text-muted-foreground">{event.resource.service_name}</p>
                        </div>
                        <Badge variant={event.resource.status === 'CONFIRMED' ? 'default' : 'secondary'}>
                          {event.resource.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            {format(event.start, 'HH:mm', { locale: de })} - {format(event.end, 'HH:mm', { locale: de })}
                          </div>
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4 text-muted-foreground" />
                            {event.resource.staff_member}
                          </div>
                        </div>
                        <div className="text-sm font-medium">
                          {formatSwissPrice(event.resource.price)}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Event Details Dialog */}
      {selectedEvent && (
        <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Termindetails</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <h4 className="font-medium">Kunde:</h4>
                <p>{selectedEvent.resource.customer_name}</p>
              </div>
              <div>
                <h4 className="font-medium">Service:</h4>
                <p>{selectedEvent.resource.service_name}</p>
              </div>
              <div>
                <h4 className="font-medium">Mitarbeiter:</h4>
                <p>{selectedEvent.resource.staff_member}</p>
              </div>
              <div>
                <h4 className="font-medium">Zeit:</h4>
                <p>{format(selectedEvent.start, 'dd.MM.yyyy HH:mm', { locale: de })} - {format(selectedEvent.end, 'HH:mm', { locale: de })}</p>
              </div>
              <div>
                <h4 className="font-medium">Preis:</h4>
                <p>{formatSwissPrice(selectedEvent.resource.price)}</p>
              </div>
              <div>
                <h4 className="font-medium">Status:</h4>
                <Badge variant={selectedEvent.resource.status === 'CONFIRMED' ? 'default' : 'secondary'}>
                  {selectedEvent.resource.status}
                </Badge>
              </div>
              {selectedEvent.resource.conflicts && (
                <div>
                  <h4 className="font-medium text-red-600">Konflikte:</h4>
                  <p className="text-red-600 text-sm">
                    {selectedEvent.resource.conflicts.join(', ')}
                  </p>
                </div>
              )}
              {selectedEvent.resource.notes && (
                <div>
                  <h4 className="font-medium">Notizen:</h4>
                  <p className="text-sm">{selectedEvent.resource.notes}</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setSelectedEvent(null)}>
                Schließen
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}