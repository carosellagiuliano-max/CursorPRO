'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Filter,
  X,
  Search,
  Calendar as CalendarIcon,
  Clock,
  Users,
  Euro,
  AlertTriangle,
} from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';

interface FilterState {
  search: string;
  dateRange: {
    from: Date | undefined;
    to: Date | undefined;
  };
  status: string[];
  staffMembers: string[];
  services: string[];
  timeSlots: string[];
  priceRanges: string[];
  priorities: string[];
  paymentStatus: string[];
}

interface FilterCounts {
  status: Record<string, number>;
  staff: Record<string, number>;
  services: Record<string, number>;
  total: number;
}

export function AppointmentFilters() {
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    dateRange: {
      from: undefined,
      to: undefined,
    },
    status: [],
    staffMembers: [],
    services: [],
    timeSlots: [],
    priceRanges: [],
    priorities: [],
    paymentStatus: [],
  });

  const [filterCounts, setFilterCounts] = useState<FilterCounts>({
    status: {},
    staff: {},
    services: {},
    total: 0,
  });

  const [availableOptions, setAvailableOptions] = useState({
    staffMembers: [] as { value: string; label: string }[],
    services: [] as { value: string; label: string }[],
  });

  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  // Load available filter options
  useEffect(() => {
    loadFilterOptions();
    loadFilterCounts();
  }, []);

  const loadFilterOptions = async () => {
    try {
      // Load staff members
      const { data: staffData } = await supabase
        .from('staff_members')
        .select('id, first_name, last_name')
        .eq('is_active', true)
        .order('first_name');

      // Load services
      const { data: servicesData } = await supabase
        .from('services')
        .select('id, name, category')
        .eq('is_active', true)
        .order('name');

      setAvailableOptions({
        staffMembers: staffData?.map(staff => ({
          value: staff.id,
          label: `${staff.first_name} ${staff.last_name}`,
        })) || [],
        services: servicesData?.map(service => ({
          value: service.id,
          label: service.name,
        })) || [],
      });
    } catch (error) {
      console.error('Error loading filter options:', error);
    }
  };

  const loadFilterCounts = async () => {
    try {
      setLoading(true);

      // Get appointments with counts for each filter category
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          status,
          staff_members (
            id,
            first_name,
            last_name
          ),
          services (
            id,
            name,
            category
          )
        `);

      if (error) throw error;

      // Calculate counts
      const statusCounts: Record<string, number> = {};
      const staffCounts: Record<string, number> = {};
      const serviceCounts: Record<string, number> = {};

      appointments?.forEach(appointment => {
        // Status counts
        statusCounts[appointment.status] = (statusCounts[appointment.status] || 0) + 1;

        // Staff counts
        if (appointment.staff_members) {
          const staffName = `${appointment.staff_members.first_name} ${appointment.staff_members.last_name}`;
          staffCounts[appointment.staff_members.id] = (staffCounts[appointment.staff_members.id] || 0) + 1;
        }

        // Service counts
        if (appointment.services) {
          serviceCounts[appointment.services.id] = (serviceCounts[appointment.services.id] || 0) + 1;
        }
      });

      setFilterCounts({
        status: statusCounts,
        staff: staffCounts,
        services: serviceCounts,
        total: appointments?.length || 0,
      });
    } catch (error) {
      console.error('Error loading filter counts:', error);
    } finally {
      setLoading(false);
    }
  };

  const statusOptions = [
    { value: 'PENDING', label: 'Ausstehend', color: 'bg-yellow-500' },
    { value: 'CONFIRMED', label: 'Bestätigt', color: 'bg-green-500' },
    { value: 'IN_PROGRESS', label: 'Laufend', color: 'bg-blue-500' },
    { value: 'COMPLETED', label: 'Abgeschlossen', color: 'bg-gray-500' },
    { value: 'CANCELLED', label: 'Storniert', color: 'bg-red-500' },
    { value: 'NO_SHOW', label: 'Nicht erschienen', color: 'bg-red-700' },
  ];

  const timeSlotOptions = [
    { value: 'morning', label: 'Morgen (08:00-12:00)' },
    { value: 'afternoon', label: 'Nachmittag (12:00-17:00)' },
    { value: 'evening', label: 'Abend (17:00-20:00)' },
  ];

  const priceRangeOptions = [
    { value: '0-50', label: 'CHF 0-50' },
    { value: '50-100', label: 'CHF 50-100' },
    { value: '100-200', label: 'CHF 100-200' },
    { value: '200+', label: 'CHF 200+' },
  ];

  const priorityOptions = [
    { value: 'high_value', label: 'Hochwertige Services (CHF 200+)' },
    { value: 'vip_customer', label: 'VIP Kunden' },
    { value: 'first_time', label: 'Neukunden' },
    { value: 'repeat_customer', label: 'Stammkunden' },
  ];

  const paymentStatusOptions = [
    { value: 'pending', label: 'Zahlung ausstehend' },
    { value: 'paid', label: 'Bezahlt' },
    { value: 'failed', label: 'Fehlgeschlagen' },
    { value: 'refunded', label: 'Rückerstattet' },
  ];

  const updateFilter = (
    category: keyof FilterState,
    value: string,
    checked: boolean
  ) => {
    setFilters(prev => {
      if (category === 'search') {
        return { ...prev, search: value };
      }

      const currentArray = prev[category] as string[];
      return {
        ...prev,
        [category]: checked
          ? [...currentArray, value]
          : currentArray.filter(item => item !== value)
      };
    });
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      dateRange: { from: undefined, to: undefined },
      status: [],
      staffMembers: [],
      services: [],
      timeSlots: [],
      priceRanges: [],
      priorities: [],
      paymentStatus: [],
    });
  };

  const getActiveFilterCount = () => {
    return (
      (filters.search ? 1 : 0) +
      (filters.dateRange.from || filters.dateRange.to ? 1 : 0) +
      filters.status.length +
      filters.staffMembers.length +
      filters.services.length +
      filters.timeSlots.length +
      filters.priceRanges.length +
      filters.priorities.length +
      filters.paymentStatus.length
    );
  };

  const hasActiveFilters = getActiveFilterCount() > 0;

  // Quick filter presets
  const applyQuickFilter = (preset: string) => {
    switch (preset) {
      case 'today':
        const today = new Date();
        setFilters(prev => ({
          ...prev,
          dateRange: { from: today, to: today }
        }));
        break;
      case 'pending':
        setFilters(prev => ({
          ...prev,
          status: ['PENDING']
        }));
        break;
      case 'conflicts':
        // This would need additional logic to detect conflicts
        break;
      case 'high_value':
        setFilters(prev => ({
          ...prev,
          priceRanges: ['200+'],
          priorities: ['high_value']
        }));
        break;
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Quick Actions */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Kunde, Service, Mitarbeiter suchen..."
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value, true)}
            className="pl-9"
          />
        </div>

        <div className="flex gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyQuickFilter('today')}
          >
            Heute
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyQuickFilter('pending')}
          >
            Ausstehend
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => applyQuickFilter('high_value')}
          >
            Premium
          </Button>
        </div>
      </div>

      {/* Advanced Filters */}
      <div className="flex flex-wrap gap-2">
        {/* Date Range Filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "justify-start text-left font-normal",
                !filters.dateRange.from && !filters.dateRange.to && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.dateRange.from ? (
                filters.dateRange.to ? (
                  <>
                    {format(filters.dateRange.from, "dd.MM.yy", { locale: de })} -{" "}
                    {format(filters.dateRange.to, "dd.MM.yy", { locale: de })}
                  </>
                ) : (
                  format(filters.dateRange.from, "dd.MM.yy", { locale: de })
                )
              ) : (
                "Zeitraum wählen"
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={filters.dateRange.from}
              selected={filters.dateRange}
              onSelect={(range) =>
                setFilters(prev => ({ ...prev, dateRange: range || { from: undefined, to: undefined } }))
              }
              numberOfMonths={2}
              locale={de}
            />
          </PopoverContent>
        </Popover>

        {/* Status Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <Filter className="mr-2 h-4 w-4" />
              Status
              {filters.status.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
                >
                  {filters.status.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Termine Status</DropdownMenuLabel>
            {statusOptions.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={filters.status.includes(option.value)}
                onCheckedChange={(checked) => updateFilter('status', option.value, checked)}
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", option.color)} />
                    <span>{option.label}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    ({filterCounts.status[option.value] || 0})
                  </span>
                </div>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Staff Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <Users className="mr-2 h-4 w-4" />
              Mitarbeiter
              {filters.staffMembers.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
                >
                  {filters.staffMembers.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Mitarbeiter</DropdownMenuLabel>
            {availableOptions.staffMembers.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={filters.staffMembers.includes(option.value)}
                onCheckedChange={(checked) => updateFilter('staffMembers', option.value, checked)}
              >
                <div className="flex items-center justify-between w-full">
                  <span>{option.label}</span>
                  <span className="text-xs text-muted-foreground">
                    ({filterCounts.staff[option.value] || 0})
                  </span>
                </div>
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Time Slot Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <Clock className="mr-2 h-4 w-4" />
              Tageszeit
              {filters.timeSlots.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
                >
                  {filters.timeSlots.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Tageszeit</DropdownMenuLabel>
            {timeSlotOptions.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={filters.timeSlots.includes(option.value)}
                onCheckedChange={(checked) => updateFilter('timeSlots', option.value, checked)}
              >
                {option.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Price Range Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <Euro className="mr-2 h-4 w-4" />
              Preis
              {filters.priceRanges.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
                >
                  {filters.priceRanges.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Preisspanne</DropdownMenuLabel>
            {priceRangeOptions.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={filters.priceRanges.includes(option.value)}
                onCheckedChange={(checked) => updateFilter('priceRanges', option.value, checked)}
              >
                {option.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Priority Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="relative">
              <AlertTriangle className="mr-2 h-4 w-4" />
              Priorität
              {filters.priorities.length > 0 && (
                <Badge
                  variant="secondary"
                  className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
                >
                  {filters.priorities.length}
                </Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            <DropdownMenuLabel>Priorität</DropdownMenuLabel>
            {priorityOptions.map((option) => (
              <DropdownMenuCheckboxItem
                key={option.value}
                checked={filters.priorities.includes(option.value)}
                onCheckedChange={(checked) => updateFilter('priorities', option.value, checked)}
              >
                {option.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <Button
            variant="outline"
            size="sm"
            onClick={clearFilters}
            className="text-red-600 hover:text-red-700"
          >
            <X className="mr-2 h-4 w-4" />
            Zurücksetzen ({getActiveFilterCount()})
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-1">
          {filters.search && (
            <Badge variant="secondary" className="text-xs">
              Suche: "{filters.search}"
              <button
                onClick={() => updateFilter('search', '', true)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {(filters.dateRange.from || filters.dateRange.to) && (
            <Badge variant="secondary" className="text-xs">
              {filters.dateRange.from && filters.dateRange.to
                ? `${format(filters.dateRange.from, "dd.MM", { locale: de })} - ${format(filters.dateRange.to, "dd.MM", { locale: de })}`
                : filters.dateRange.from
                ? format(filters.dateRange.from, "dd.MM", { locale: de })
                : "Datum"}
              <button
                onClick={() => setFilters(prev => ({ ...prev, dateRange: { from: undefined, to: undefined } }))}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.status.map((status) => (
            <Badge key={status} variant="secondary" className="text-xs">
              {statusOptions.find(o => o.value === status)?.label}
              <button
                onClick={() => updateFilter('status', status, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {filters.staffMembers.map((staffId) => (
            <Badge key={staffId} variant="secondary" className="text-xs">
              {availableOptions.staffMembers.find(o => o.value === staffId)?.label}
              <button
                onClick={() => updateFilter('staffMembers', staffId, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Results Summary */}
      {!loading && (
        <div className="text-sm text-muted-foreground">
          {hasActiveFilters
            ? `Gefilterte Ergebnisse werden angezeigt`
            : `Alle ${filterCounts.total} Termine werden angezeigt`
          }
        </div>
      )}
    </div>
  );
}