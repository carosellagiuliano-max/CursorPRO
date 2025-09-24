'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Star, User, Clock, Award, Shuffle } from 'lucide-react';

import type { StaffMember } from '@/types/database.types';
import type { BookingState } from './booking-wizard';
import { createBrowserClient } from '@/lib/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface StaffSelectionProps {
  bookingState: BookingState;
  onStaffSelected: (staff: StaffMember) => void;
  isLoading?: boolean;
}

export function StaffSelection({
  bookingState,
  onStaffSelected,
  isLoading: parentLoading = false
}: StaffSelectionProps) {
  const { toast } = useToast();
  const [availableStaff, setAvailableStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (bookingState.service) {
      loadAvailableStaff();
    }
  }, [bookingState.service]);

  const loadAvailableStaff = async () => {
    if (!bookingState.service) return;

    try {
      const supabase = createBrowserClient();

      const { data: staffData, error } = await supabase
        .from('staff_members')
        .select(`
          *,
          staff_services!inner(service_id),
          working_hours(*),
          staff_specializations(
            specialization
          )
        `)
        .eq('staff_services.service_id', bookingState.service.id)
        .eq('active', true)
        .order('name');

      if (error) throw error;

      // Add rating and experience data (would typically come from separate tables)
      const enrichedStaff = (staffData as StaffMember[]).map(staff => ({
        ...staff,
        rating: 4.5 + Math.random() * 0.5, // Mock rating between 4.5-5.0
        experience_years: Math.floor(Math.random() * 10) + 2, // Mock 2-12 years experience
        total_bookings: Math.floor(Math.random() * 500) + 50 // Mock booking count
      }));

      setAvailableStaff(enrichedStaff);
    } catch (error) {
      console.error('Failed to load available staff:', error);
      toast.error({
        title: 'Fehler beim Laden',
        description: 'Die verfügbaren Mitarbeiter konnten nicht geladen werden.'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSelect = (staff: StaffMember) => {
    onStaffSelected(staff);
  };

  const handleRandomSelection = () => {
    if (availableStaff.length > 0) {
      const randomStaff = availableStaff[Math.floor(Math.random() * availableStaff.length)];
      handleStaffSelect(randomStaff);
    }
  };

  const getStaffInitials = (staff: StaffMember): string => {
    return `${staff.first_name.charAt(0)}${staff.last_name.charAt(0)}`.toUpperCase();
  };

  const getExperienceLevel = (years: number): string => {
    if (years < 3) return 'Junior';
    if (years < 7) return 'Senior';
    return 'Expert';
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <Skeleton className="h-8 w-64 mx-auto" />
          <Skeleton className="h-4 w-96 mx-auto" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="flex items-center gap-4">
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!bookingState.service) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <User className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Kein Service ausgewählt</h3>
          <p className="text-muted-foreground">
            Bitte wählen Sie zuerst einen Service aus.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Wählen Sie Ihren Stylisten</h2>
        <p className="text-muted-foreground">
          Alle unsere Mitarbeiter sind für "{bookingState.service.name}" qualifiziert
        </p>
      </div>

      {/* Random Selection Option */}
      {availableStaff.length > 1 && (
        <Card className="bg-gradient-to-r from-primary/10 to-purple-500/10 border-primary/20">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold flex items-center gap-2">
                  <Shuffle className="h-4 w-4" />
                  Keine Präferenz?
                </h4>
                <p className="text-sm text-muted-foreground">
                  Lassen Sie uns den besten verfügbaren Stylisten für Sie auswählen
                </p>
              </div>
              <Button
                variant="outline"
                onClick={handleRandomSelection}
                disabled={parentLoading}
              >
                Zufällig auswählen
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Staff Grid */}
      {availableStaff.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <User className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">Keine Mitarbeiter verfügbar</h3>
            <p className="text-muted-foreground">
              Momentan ist kein Mitarbeiter für diesen Service verfügbar.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {availableStaff.map(staff => (
            <Card
              key={staff.id}
              className={`cursor-pointer transition-all hover:shadow-md hover:scale-105 ${
                bookingState.staff?.id === staff.id
                  ? 'ring-2 ring-primary bg-primary/5'
                  : ''
              }`}
              onClick={() => handleStaffSelect(staff)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center gap-4">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={staff.profile_image_url} alt={staff.first_name} />
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {getStaffInitials(staff)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1">
                    <CardTitle className="text-lg">
                      {staff.first_name} {staff.last_name}
                    </CardTitle>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Badge variant="outline" size="sm">
                        {getExperienceLevel((staff as any).experience_years)}
                      </Badge>
                      <span>• {(staff as any).experience_years} Jahre Erfahrung</span>
                    </div>
                  </div>

                  {/* Rating */}
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="font-medium">
                        {((staff as any).rating || 5.0).toFixed(1)}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      ({(staff as any).total_bookings || 0} Buchungen)
                    </div>
                  </div>
                </div>

                {staff.title && (
                  <CardDescription className="ml-16">
                    {staff.title}
                  </CardDescription>
                )}
              </CardHeader>

              <CardContent className="pt-0">
                <div className="space-y-3">
                  {/* Bio */}
                  {staff.bio && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {staff.bio}
                    </p>
                  )}

                  {/* Specializations */}
                  {(staff as any).staff_specializations && (staff as any).staff_specializations.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {(staff as any).staff_specializations.slice(0, 3).map((spec: any, index: number) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          <Award className="h-3 w-3 mr-1" />
                          {spec.specialization}
                        </Badge>
                      ))}
                      {(staff as any).staff_specializations.length > 3 && (
                        <Badge variant="secondary" className="text-xs">
                          +{(staff as any).staff_specializations.length - 3} weitere
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Working Hours Info */}
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>Mo-Sa verfügbar</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      <span>Nächste Termine verfügbar</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Selected Staff Summary */}
      {bookingState.staff && (
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={bookingState.staff.profile_image_url} alt={bookingState.staff.first_name} />
                  <AvatarFallback className="bg-primary text-primary-foreground">
                    {getStaffInitials(bookingState.staff)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h4 className="font-semibold">
                    Ausgewählt: {bookingState.staff.first_name} {bookingState.staff.last_name}
                  </h4>
                  <p className="text-sm text-muted-foreground">
                    {bookingState.staff.title || getExperienceLevel((bookingState.staff as any).experience_years || 5)}
                    {(bookingState.staff as any).rating && (
                      <>
                        {' • '}
                        <Star className="h-3 w-3 inline fill-yellow-400 text-yellow-400" />
                        {' '}{((bookingState.staff as any).rating).toFixed(1)}
                      </>
                    )}
                  </p>
                </div>
              </div>
              <Button
                onClick={() => handleStaffSelect(bookingState.staff!)}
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