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
  categories: string[];
  priceRanges: string[];
  popularity: string[];
}

export function ServicesFilters() {
  const [filters, setFilters] = useState<FilterState>({
    status: [],
    categories: [],
    priceRanges: [],
    popularity: [],
  });

  const statusOptions = [
    { value: 'active', label: 'Aktiv', count: 24 },
    { value: 'inactive', label: 'Inaktiv', count: 3 },
  ];

  const categoryOptions = [
    { value: 'Haarschnitte', label: 'Haarschnitte', count: 8 },
    { value: 'Färben', label: 'Färben', count: 6 },
    { value: 'Styling', label: 'Styling', count: 5 },
    { value: 'Behandlungen', label: 'Behandlungen', count: 4 },
    { value: 'Pflege', label: 'Pflege', count: 4 },
  ];

  const priceRangeOptions = [
    { value: '0-50', label: 'CHF 0-50', count: 5 },
    { value: '50-100', label: 'CHF 50-100', count: 12 },
    { value: '100-200', label: 'CHF 100-200', count: 8 },
    { value: '200+', label: 'CHF 200+', count: 2 },
  ];

  const popularityOptions = [
    { value: 'bestseller', label: 'Bestseller (50+ Buchungen)', count: 3 },
    { value: 'popular', label: 'Beliebt (20+ Buchungen)', count: 8 },
    { value: 'new', label: 'Neu (< 10 Buchungen)', count: 5 },
    { value: 'toprated', label: 'Top bewertet (4.5+ Sterne)', count: 6 },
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
      categories: [],
      priceRanges: [],
      popularity: [],
    });
  };

  const getActiveFilterCount = () => {
    return filters.status.length +
           filters.categories.length +
           filters.priceRanges.length +
           filters.popularity.length;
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
        <DropdownMenuContent className="w-72" align="end">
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

          {/* Category Filter */}
          <DropdownMenuLabel>Kategorien</DropdownMenuLabel>
          {categoryOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.categories.includes(option.value)}
              onCheckedChange={(checked) => updateFilter('categories', option.value, checked)}
            >
              <div className="flex items-center justify-between w-full">
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">({option.count})</span>
              </div>
            </DropdownMenuCheckboxItem>
          ))}

          <DropdownMenuSeparator />

          {/* Price Range Filter */}
          <DropdownMenuLabel>Preisspanne</DropdownMenuLabel>
          {priceRangeOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.priceRanges.includes(option.value)}
              onCheckedChange={(checked) => updateFilter('priceRanges', option.value, checked)}
            >
              <div className="flex items-center justify-between w-full">
                <span>{option.label}</span>
                <span className="text-xs text-muted-foreground">({option.count})</span>
              </div>
            </DropdownMenuCheckboxItem>
          ))}

          <DropdownMenuSeparator />

          {/* Popularity Filter */}
          <DropdownMenuLabel>Beliebtheit</DropdownMenuLabel>
          {popularityOptions.map((option) => (
            <DropdownMenuCheckboxItem
              key={option.value}
              checked={filters.popularity.includes(option.value)}
              onCheckedChange={(checked) => updateFilter('popularity', option.value, checked)}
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
        <div className="flex flex-wrap gap-1 max-w-md">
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

          {filters.categories.map((category) => (
            <Badge key={category} variant="secondary" className="text-xs">
              {category}
              <button
                onClick={() => updateFilter('categories', category, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {filters.priceRanges.map((range) => (
            <Badge key={range} variant="secondary" className="text-xs">
              {priceRangeOptions.find(o => o.value === range)?.label}
              <button
                onClick={() => updateFilter('priceRanges', range, false)}
                className="ml-1 hover:bg-muted-foreground/20 rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}

          {filters.popularity.map((pop) => (
            <Badge key={pop} variant="secondary" className="text-xs">
              {popularityOptions.find(o => o.value === pop)?.label}
              <button
                onClick={() => updateFilter('popularity', pop, false)}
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