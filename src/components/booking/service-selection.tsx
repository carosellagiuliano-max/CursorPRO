'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, Clock, Star, Scissors } from 'lucide-react';

import type { Service } from '@/types/database.types';
import type { BookingState } from './booking-wizard';
import { SwissTimeUtils } from '@/lib/utils/time';
import { createBrowserClient } from '@/lib/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface ServiceSelectionProps {
  bookingState: BookingState;
  onServiceSelected: (service: Service) => void;
  initialService?: string;
  isLoading?: boolean;
}

interface ServiceCategory {
  id: string;
  name: string;
  services: Service[];
}

export function ServiceSelection({
  bookingState,
  onServiceSelected,
  initialService,
  isLoading: parentLoading = false
}: ServiceSelectionProps) {
  const { toast } = useToast();
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      const supabase = createBrowserClient();

      const { data: servicesData, error } = await supabase
        .from('services')
        .select(`
          *,
          service_categories(
            id,
            name,
            description
          )
        `)
        .eq('active', true)
        .order('name');

      if (error) throw error;

      const loadedServices = servicesData as Service[];
      setServices(loadedServices);

      // Group services by category
      const categoryMap = new Map<string, ServiceCategory>();

      loadedServices.forEach(service => {
        const category = service.service_categories;
        if (category) {
          if (!categoryMap.has(category.id)) {
            categoryMap.set(category.id, {
              id: category.id,
              name: category.name,
              services: []
            });
          }
          categoryMap.get(category.id)!.services.push(service);
        }
      });

      setCategories(Array.from(categoryMap.values()));

      // Auto-select initial service if provided
      if (initialService) {
        const service = loadedServices.find(s => s.id === initialService || s.name.toLowerCase().includes(initialService.toLowerCase()));
        if (service) {
          onServiceSelected(service);
        }
      }
    } catch (error) {
      console.error('Failed to load services:', error);
      toast.error({
        title: 'Fehler beim Laden',
        description: 'Die Services konnten nicht geladen werden.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Filter services based on search and category
  const filteredServices = services.filter(service => {
    const matchesSearch = searchQuery === '' ||
      service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      service.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === 'all' ||
      service.category_id === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const handleServiceSelect = (service: Service) => {
    onServiceSelected(service);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full mb-3" />
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-16" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Wählen Sie Ihre Dienstleistung</h2>
        <p className="text-muted-foreground">
          Entdecken Sie unser vielfältiges Angebot an professionellen Salon-Services
        </p>
      </div>

      {/* Search and Filter */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Service suchen..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={selectedCategory === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedCategory('all')}
          >
            Alle Services
          </Button>
          {categories.map(category => (
            <Button
              key={category.id}
              variant={selectedCategory === category.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory(category.id)}
            >
              {category.name} ({category.services.length})
            </Button>
          ))}
        </div>
      </div>

      {/* Services Grid */}
      {filteredServices.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Scissors className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">Keine Services gefunden</h3>
            <p className="text-muted-foreground">
              Versuchen Sie einen anderen Suchbegriff oder wählen Sie eine andere Kategorie.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredServices.map(service => (
            <Card
              key={service.id}
              className={`cursor-pointer transition-all hover:shadow-md hover:scale-105 ${
                bookingState.service?.id === service.id
                  ? 'ring-2 ring-primary bg-primary/5'
                  : ''
              }`}
              onClick={() => handleServiceSelect(service)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg leading-tight">
                    {service.name}
                  </CardTitle>
                  {service.is_popular && (
                    <Badge variant="secondary" className="ml-2">
                      <Star className="h-3 w-3 mr-1" />
                      Beliebt
                    </Badge>
                  )}
                </div>
                <CardDescription className="line-clamp-2">
                  {service.description}
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-0">
                <div className="space-y-3">
                  {/* Service Details */}
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {SwissTimeUtils.formatDuration(service.duration_minutes)}
                    </div>
                  </div>

                  {/* Price */}
                  <div className="flex items-center justify-between">
                    <div className="text-2xl font-bold text-primary">
                      {SwissTimeUtils.formatCHF(service.price)}
                    </div>

                    {service.price_range_min && service.price_range_max &&
                     service.price_range_min !== service.price_range_max && (
                      <div className="text-sm text-muted-foreground">
                        ab {SwissTimeUtils.formatCHF(service.price_range_min)}
                      </div>
                    )}
                  </div>

                  {/* Additional Info */}
                  {service.requires_consultation && (
                    <Badge variant="outline" className="text-xs">
                      Beratung erforderlich
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Selected Service Summary */}
      {bookingState.service && (
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold">Ausgewählt: {bookingState.service.name}</h4>
                <p className="text-sm text-muted-foreground">
                  {SwissTimeUtils.formatDuration(bookingState.service.duration_minutes)} •
                  {SwissTimeUtils.formatCHF(bookingState.service.price)}
                </p>
              </div>
              <Button
                onClick={() => handleServiceSelect(bookingState.service!)}
                disabled={parentLoading}
              >
                Bestätigen
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}