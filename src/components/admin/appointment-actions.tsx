'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { format, addMinutes } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Plus,
  ChevronDown,
  Calendar as CalendarIcon,
  Clock,
  User,
  Scissors,
  Phone,
  Mail,
  CreditCard,
  AlertTriangle,
  CheckCircle,
  RefreshCw,
} from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { toast } from '@/hooks/use-toast';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
}

interface Staff {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
}

interface Service {
  id: string;
  name: string;
  price: number;
  duration: number;
  category: string;
}

interface QuickAppointmentForm {
  customer_id: string;
  staff_member_id: string;
  service_id: string;
  date: Date | undefined;
  time: string;
  notes: string;
  status: 'PENDING' | 'CONFIRMED';
  payment_method: 'ONLINE' | 'IN_PERSON';
}

export function AppointmentActions() {
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchCustomer, setSearchCustomer] = useState('');

  const [form, setForm] = useState<QuickAppointmentForm>({
    customer_id: '',
    staff_member_id: '',
    service_id: '',
    date: undefined,
    time: '',
    notes: '',
    status: 'CONFIRMED',
    payment_method: 'IN_PERSON',
  });

  const supabase = createBrowserClient();

  useEffect(() => {
    if (quickCreateOpen) {
      loadFormData();
    }
  }, [quickCreateOpen]);

  const loadFormData = async () => {
    try {
      setLoading(true);

      // Load customers
      const { data: customersData } = await supabase
        .from('customers')
        .select('id, first_name, last_name, email, phone')
        .order('last_name');

      // Load active staff
      const { data: staffData } = await supabase
        .from('staff_members')
        .select('id, first_name, last_name, is_active')
        .eq('is_active', true)
        .order('first_name');

      // Load active services
      const { data: servicesData } = await supabase
        .from('services')
        .select('id, name, price, duration, category')
        .eq('is_active', true)
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      setCustomers(customersData || []);
      setStaff(staffData || []);
      setServices(servicesData || []);
    } catch (error) {
      console.error('Error loading form data:', error);
      toast({
        title: "Fehler beim Laden",
        description: "Formulardaten konnten nicht geladen werden.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 8; hour <= 19; hour++) {
      for (let minute = 0; minute < 60; minute += 15) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push(timeString);
      }
    }
    return slots;
  };

  const filteredCustomers = customers.filter(customer =>
    searchCustomer === '' ||
    `${customer.first_name} ${customer.last_name}`.toLowerCase().includes(searchCustomer.toLowerCase()) ||
    customer.email.toLowerCase().includes(searchCustomer.toLowerCase())
  );

  const selectedService = services.find(s => s.id === form.service_id);
  const selectedStaff = staff.find(s => s.id === form.staff_member_id);

  const handleQuickCreate = async () => {
    if (!form.customer_id || !form.staff_member_id || !form.service_id || !form.date || !form.time) {
      toast({
        title: "Unvollständige Angaben",
        description: "Bitte füllen Sie alle Pflichtfelder aus.",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);

      // Combine date and time
      const [hours, minutes] = form.time.split(':').map(Number);
      const appointmentDate = new Date(form.date);
      appointmentDate.setHours(hours, minutes, 0, 0);

      // Check for conflicts
      const { data: existingAppointments } = await supabase
        .from('appointments')
        .select('id, start_time')
        .eq('staff_member_id', form.staff_member_id)
        .gte('start_time', appointmentDate.toISOString())
        .lt('start_time', addMinutes(appointmentDate, selectedService?.duration || 60).toISOString())
        .in('status', ['PENDING', 'CONFIRMED', 'IN_PROGRESS']);

      if (existingAppointments && existingAppointments.length > 0) {
        toast({
          title: "Terminkonflikt",
          description: "Zu dieser Zeit ist bereits ein Termin gebucht.",
          variant: "destructive",
        });
        return;
      }

      // Create appointment
      const { data: appointment, error } = await supabase
        .from('appointments')
        .insert({
          customer_id: form.customer_id,
          staff_member_id: form.staff_member_id,
          service_id: form.service_id,
          start_time: appointmentDate.toISOString(),
          status: form.status,
          notes: form.notes || null,
          created_by: 'admin', // This would be the actual admin user ID in production
        })
        .select()
        .single();

      if (error) throw error;

      // Create booking session for tracking
      await supabase
        .from('booking_sessions')
        .insert({
          customer_id: form.customer_id,
          selected_service_ids: [form.service_id],
          selected_staff_id: form.staff_member_id,
          selected_date: form.date.toISOString().split('T')[0],
          selected_time: form.time,
          total_price: selectedService?.price || 0,
          status: 'COMPLETED',
          payment_method: form.payment_method,
          appointment_id: appointment.id,
        });

      toast({
        title: "Termin erstellt",
        description: `Termin wurde erfolgreich für ${format(appointmentDate, 'dd.MM.yyyy HH:mm', { locale: de })} erstellt.`,
      });

      // Reset form and close dialog
      setForm({
        customer_id: '',
        staff_member_id: '',
        service_id: '',
        date: undefined,
        time: '',
        notes: '',
        status: 'CONFIRMED',
        payment_method: 'IN_PERSON',
      });
      setSearchCustomer('');
      setQuickCreateOpen(false);

      // Refresh the appointments list (would need to implement a global state or callback)
      window.location.reload(); // Simple solution for now

    } catch (error) {
      console.error('Error creating appointment:', error);
      toast({
        title: "Fehler",
        description: "Termin konnte nicht erstellt werden.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkAction = async (action: string) => {
    // These would be implemented based on selected appointments
    // For now, just show what actions are available
    toast({
      title: "Bulk-Aktion",
      description: `${action} würde auf ausgewählte Termine angewendet.`,
    });
  };

  const quickActions = [
    {
      label: 'Heute ansehen',
      action: () => {
        // Navigate to today's view
        const today = new Date();
        window.location.hash = `date=${today.toISOString().split('T')[0]}`;
      },
      icon: CalendarIcon,
    },
    {
      label: 'Konflikte lösen',
      action: () => handleBulkAction('resolve_conflicts'),
      icon: AlertTriangle,
    },
    {
      label: 'Termine bestätigen',
      action: () => handleBulkAction('confirm_pending'),
      icon: CheckCircle,
    },
    {
      label: 'Warteliste verarbeiten',
      action: () => handleBulkAction('process_waitlist'),
      icon: RefreshCw,
    },
  ];

  return (
    <div className="flex gap-2">
      {/* Quick Create Button */}
      <Dialog open={quickCreateOpen} onOpenChange={setQuickCreateOpen}>
        <DialogTrigger asChild>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Neuer Termin
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Termin erstellen</DialogTitle>
          </DialogHeader>

          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : (
            <div className="grid gap-6 py-4">
              {/* Customer Selection */}
              <div className="space-y-2">
                <Label htmlFor="customer">Kunde *</Label>
                <div className="space-y-2">
                  <Input
                    placeholder="Kunde suchen..."
                    value={searchCustomer}
                    onChange={(e) => setSearchCustomer(e.target.value)}
                  />
                  <Select
                    value={form.customer_id}
                    onValueChange={(value) => setForm(prev => ({ ...prev, customer_id: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Kunde auswählen" />
                    </SelectTrigger>
                    <SelectContent className="max-h-48">
                      {filteredCustomers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {customer.first_name} {customer.last_name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {customer.email} • {customer.phone}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Service Selection */}
              <div className="space-y-2">
                <Label htmlFor="service">Service *</Label>
                <Select
                  value={form.service_id}
                  onValueChange={(value) => setForm(prev => ({ ...prev, service_id: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Service auswählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {services.reduce((groups: Record<string, Service[]>, service) => {
                      const category = service.category || 'Andere';
                      if (!groups[category]) groups[category] = [];
                      groups[category].push(service);
                      return groups;
                    }, {})}
                    {Object.entries(services.reduce((groups: Record<string, Service[]>, service) => {
                      const category = service.category || 'Andere';
                      if (!groups[category]) groups[category] = [];
                      groups[category].push(service);
                      return groups;
                    }, {})).map(([category, categoryServices]) => (
                      <div key={category}>
                        <div className="px-2 py-1 text-sm font-medium text-muted-foreground bg-muted">
                          {category}
                        </div>
                        {categoryServices.map((service) => (
                          <SelectItem key={service.id} value={service.id}>
                            <div className="flex justify-between items-center w-full">
                              <span>{service.name}</span>
                              <div className="flex gap-2 text-xs text-muted-foreground">
                                <span>{formatSwissPrice(service.price)}</span>
                                <span>•</span>
                                <span>{service.duration}min</span>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
                {selectedService && (
                  <div className="text-sm text-muted-foreground">
                    Dauer: {selectedService.duration} Minuten • Preis: {formatSwissPrice(selectedService.price)}
                  </div>
                )}
              </div>

              {/* Staff Selection */}
              <div className="space-y-2">
                <Label htmlFor="staff">Mitarbeiter *</Label>
                <Select
                  value={form.staff_member_id}
                  onValueChange={(value) => setForm(prev => ({ ...prev, staff_member_id: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Mitarbeiter auswählen" />
                  </SelectTrigger>
                  <SelectContent>
                    {staff.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          {member.first_name} {member.last_name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Date and Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Datum *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "justify-start text-left font-normal",
                          !form.date && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {form.date ? format(form.date, "dd.MM.yyyy", { locale: de }) : "Datum wählen"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={form.date}
                        onSelect={(date) => setForm(prev => ({ ...prev, date }))}
                        disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                        initialFocus
                        locale={de}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="time">Zeit *</Label>
                  <Select
                    value={form.time}
                    onValueChange={(value) => setForm(prev => ({ ...prev, time: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Zeit wählen" />
                    </SelectTrigger>
                    <SelectContent className="max-h-48">
                      {generateTimeSlots().map((time) => (
                        <SelectItem key={time} value={time}>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            {time}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Status and Payment */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={form.status}
                    onValueChange={(value: 'PENDING' | 'CONFIRMED') =>
                      setForm(prev => ({ ...prev, status: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">
                        <Badge variant="secondary">Ausstehend</Badge>
                      </SelectItem>
                      <SelectItem value="CONFIRMED">
                        <Badge variant="default">Bestätigt</Badge>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Zahlungsart</Label>
                  <Select
                    value={form.payment_method}
                    onValueChange={(value: 'ONLINE' | 'IN_PERSON') =>
                      setForm(prev => ({ ...prev, payment_method: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN_PERSON">
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-4 w-4" />
                          Vor Ort
                        </div>
                      </SelectItem>
                      <SelectItem value="ONLINE">
                        <div className="flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Online
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes">Notizen</Label>
                <Textarea
                  id="notes"
                  placeholder="Besondere Wünsche oder Anmerkungen..."
                  value={form.notes}
                  onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
                  rows={3}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setQuickCreateOpen(false)}
              disabled={loading}
            >
              Abbrechen
            </Button>
            <Button onClick={handleQuickCreate} disabled={loading}>
              {loading ? 'Erstelle...' : 'Termin erstellen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Actions Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            Schnellaktionen
            <ChevronDown className="ml-2 h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Termine verwalten</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {quickActions.map((action, index) => (
            <DropdownMenuItem key={index} onClick={action.action}>
              <action.icon className="mr-2 h-4 w-4" />
              {action.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handleBulkAction('export')}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Termine exportieren
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}