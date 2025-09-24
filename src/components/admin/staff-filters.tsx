'use client';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Filter, X } from 'lucide-react';
import { useState } from 'react';

interface FilterState {
  status: ('active' | 'inactive')[];
  roles: ('ADMIN' | 'MANAGER' | 'STYLIST' | 'JUNIOR' | 'TRAINEE')[];
  specializations: string[];
}

export function StaffFilters() {
  const [filters, setFilters] = useState<FilterState>({
    status: [],
    roles: [],
    specializations: [],
  });

  const statusOptions = [
    { value: 'active', label: 'Aktiv', count: 8 },
    { value: 'inactive', label: 'Inaktiv', count: 2 },
  ];

  const roleOptions = [
    { value: 'ADMIN', label: 'Admin', count: 1 },
    { value: 'MANAGER', label: 'Manager', count: 2 },
    { value: 'STYLIST', label: 'Stylist', count: 5 },
    { value: 'JUNIOR', label: 'Junior', count: 2 },
    { value: 'TRAINEE', label: 'Azubi', count: 0 },
  ];

  const specializationOptions = [
    { value: 'cutting', label: 'Schneiden', count: 7 },
    { value: 'coloring', label: 'Färben', count: 5 },
    { value: 'styling', label: 'Styling', count: 6 },
    { value: 'extensions', label: 'Extensions', count: 3 },
    { value: 'bridal', label: 'Braut-Styling', count: 2 },
  ];

  const updateFilter = (
    category: keyof FilterState,
    value: string,
    checked: boolean
  ) => {
    setFilters(prev => ({
      ...prev,
      [category]: checked
        ? [...prev[category], value]
        : prev[category].filter(item => item !== value)
    }));
  };

  const clearFilters = () => {
    setFilters({
      status: [],
      roles: [],
      specializations: [],
    });
  };

  const getActiveFilterCount = () => {
    return filters.status.length + filters.roles.length + filters.specializations.length;
  };

  const hasActiveFilters = getActiveFilterCount() > 0;

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="relative">
            <Filter className="mr-2 h-4 w-4" />
            Filter
            {hasActiveFilters && (
              <Badge
                variant="secondary"
                className="ml-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
              >
                {getActiveFilterCount()}
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64" align="end">
          {/* Status Filter */}
          <DropdownMenuLabel>Status</DropdownMenuLabel>
          {statusOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.status.includes(option.value as any)}
              onCheckedChange={(checked) => updateFilter('status', option.value, checked)}
            >
              <div className="flex items-center justify-between w-full">
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">({option.count})</span>
              </div>
            </DropdownMenuCheckboxItem>
          ))}

          <DropdownMenuSeparator />

          {/* Role Filter */}
          <DropdownMenuLabel>Rollen</DropdownMenuLabel>
          {roleOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.roles.includes(option.value as any)}
              onCheckedChange={(checked) => updateFilter('roles', option.value, checked)}
              disabled={option.count === 0}
            >
              <div className="flex items-center justify-between w-full">
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">({option.count})</span>
              </div>
            </DropdownMenuCheckboxItem>
          ))}

          <DropdownMenuSeparator />

          {/* Specializations Filter */}
          <DropdownMenuLabel>Spezialisierungen</DropdownMenuLabel>
          {specializationOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.specializations.includes(option.value)}
              onCheckedChange={(checked) => updateFilter('specializations', option.value, checked)}
            >
              <div className="flex items-center justify-between w-full">
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">({option.count})</span>
              </div>
            </DropdownMenuCheckboxItem>
          ))}

          {hasActiveFilters && (
            <>
              <DropdownMenuSeparator />
              <div className="p-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="w-full justify-center"
                >
                  <X className="mr-2 h-4 w-4" />
                  Filter zurücksetzen
                </Button>
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Active Filter Badges */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-1">
          {filters.status.map((status) => (
            <Badge key={status} variant="secondary" className="text-xs">
              Status: {statusOptions.find(o => o.value === status)?.label}
              <button
                onClick={() => updateFilter('status', status, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {filters.roles.map((role) => (
            <Badge key={role} variant="secondary" className="text-xs">
              Rolle: {roleOptions.find(o => o.value === role)?.label}
              <button
                onClick={() => updateFilter('roles', role, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {filters.specializations.map((spec) => (
            <Badge key={spec} variant="secondary" className="text-xs">
              {specializationOptions.find(o => o.value === spec)?.label}
              <button
                onClick={() => updateFilter('specializations', spec, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}