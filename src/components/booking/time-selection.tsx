'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DatePicker } from '@/components/ui/date-picker';
import { Calendar, Clock, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';

import type { TimeSlot } from '@/types/database.types';
import type { BookingState } from './booking-wizard';
import { SlotEngine } from '@/lib/services/slot-engine';
import { SwissTimeUtils } from '@/lib/utils/time';
import { useToast } from '@/hooks/use-toast';

interface TimeSelectionProps {
  bookingState: BookingState;
  onTimeSlotSelected: (timeSlot: TimeSlot) => void;
  isLoading?: boolean;
}

export function TimeSelection({
  bookingState,
  onTimeSlotSelected,
  isLoading: parentLoading = false
}: TimeSelectionProps) {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);

  const slotEngine = new SlotEngine();

  useEffect(() => {
    // Set default date to tomorrow
    const tomorrow = SwissTimeUtils.getNextBusinessDay();
    setSelectedDate(tomorrow.toJSDate());
  }, []);

  useEffect(() => {
    if (selectedDate && bookingState.service) {
      loadAvailableSlots();
    }
  }, [selectedDate, bookingState.service, bookingState.staff]);

  const loadAvailableSlots = async () => {
    if (!selectedDate || !bookingState.service) return;

    setLoading(true);
    try {
      const slots = await slotEngine.getAvailableSlots({
        serviceId: bookingState.service.id,
        staffId: bookingState.staff?.id,
        date: selectedDate,
        canton: 'SG' // Default to St. Gallen
      });

      setAvailableSlots(slots);

      if (slots.length === 0) {
        toast.info({
          title: 'Keine Termine verfügbar',
          description: 'Für dieses Datum sind keine Termine verfügbar. Bitte wählen Sie ein anderes Datum.'
        });
      }
    } catch (error) {
      console.error('Failed to load available slots:', error);
      toast.error({
        title: 'Fehler beim Laden',
        description: 'Die verfügbaren Termine konnten nicht geladen werden.'
      });
      setAvailableSlots([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      setSelectedDate(date);
    }
  };

  const handleTimeSlotSelect = async (slot: TimeSlot) => {
    if (!bookingState.service || !bookingState.staff) return;

    // Validate slot is still available
    const validation = await slotEngine.validateSlot({
      staffId: slot.staffId,
      startTime: slot.startTime,
      endTime: slot.endTime,
      serviceId: bookingState.service.id
    });

    if (!validation.available) {
      toast.error({
        title: 'Termin nicht mehr verfügbar',
        description: validation.reason || 'Dieser Termin ist nicht mehr verfügbar.'
      });
      // Reload slots to refresh availability
      loadAvailableSlots();
      return;
    }

    onTimeSlotSelected(slot);
  };

  // Generate week view dates
  const getWeekDates = () => {
    const startOfWeek = SwissTimeUtils.now()
      .plus({ weeks: weekOffset })
      .startOf('week')
      .plus({ days: 1 }); // Start from Monday

    return Array.from({ length: 6 }, (_, i) => // Monday to Saturday
      startOfWeek.plus({ days: i })
    );
  };

  const weekDates = getWeekDates();
  const isDateDisabled = (date: Date) => {
    const dt = SwissTimeUtils.toSwissTime(date);
    const now = SwissTimeUtils.now();

    // Disable past dates
    if (dt < now.startOf('day')) return true;

    // Disable Sundays (weekday 7)
    if (dt.weekday === 7) return true;

    return false;
  };

  // Group slots by time for better visualization
  const groupSlotsByTime = (slots: TimeSlot[]) => {
    const grouped = new Map<string, TimeSlot[]>();

    slots.forEach(slot => {
      const timeKey = SwissTimeUtils.formatTime(slot.startTime);
      if (!grouped.has(timeKey)) {
        grouped.set(timeKey, []);
      }
      grouped.get(timeKey)!.push(slot);
    });

    return Array.from(grouped.entries()).sort(([a], [b]) => a.localeCompare(b));
  };

  const groupedSlots = groupSlotsByTime(availableSlots);

  if (!bookingState.service || !bookingState.staff) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Wählen Sie zuerst Service und Mitarbeiter</h3>
          <p className="text-muted-foreground">
            Um verfügbare Termine zu sehen, müssen Sie zuerst einen Service und einen Mitarbeiter auswählen.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Wählen Sie Ihren Wunschtermin</h2>
        <p className="text-muted-foreground">
          {bookingState.service.name} mit {bookingState.staff.first_name} {bookingState.staff.last_name}
        </p>
      </div>

      {/* Date Selection Methods */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Calendar Date Picker */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Datum auswählen
            </CardTitle>
            <CardDescription>
              Klicken Sie auf einen Tag um verfügbare Zeiten zu sehen
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DatePicker
              date={selectedDate}
              onDateChange={handleDateChange}
              disabledDates={isDateDisabled}
              placeholder="Wählen Sie ein Datum"
            />
          </CardContent>
        </Card>

        {/* Week View */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Wochenansicht
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWeekOffset(prev => prev - 1)}
                  disabled={weekOffset <= 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWeekOffset(prev => prev + 1)}
                  disabled={weekOffset >= 4} // Limit to 4 weeks ahead
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardTitle>
            <CardDescription>
              {weekDates[0].toFormat('dd.MM.yyyy')} - {weekDates[weekDates.length - 1].toFormat('dd.MM.yyyy')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-6 gap-2">
              {weekDates.map((date) => (
                <Button
                  key={date.toISO()}
                  variant={selectedDate && SwissTimeUtils.toSwissTime(selectedDate).hasSame(date, 'day') ? 'default' : 'outline'}
                  className="h-16 flex flex-col items-center justify-center"
                  onClick={() => handleDateChange(date.toJSDate())}
                  disabled={isDateDisabled(date.toJSDate())}
                >
                  <span className="text-xs">{date.toFormat('ccc')}</span>
                  <span className="text-lg font-bold">{date.toFormat('dd')}</span>
                  <span className="text-xs">{date.toFormat('MMM')}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Available Time Slots */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>
              Verfügbare Termine
              {selectedDate && (
                <span className="text-base font-normal text-muted-foreground ml-2">
                  für {SwissTimeUtils.formatRelativeDate(selectedDate)}
                </span>
              )}
            </span>
            {loading && <Skeleton className="h-6 w-20" />}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!selectedDate ? (
            <div className="text-center py-8">
              <AlertCircle className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-muted-foreground">Bitte wählen Sie zuerst ein Datum aus</p>
            </div>
          ) : loading ? (
            <div className="grid gap-4 md:grid-cols-4">
              {[...Array(12)].map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : availableSlots.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <h4 className="font-semibold mb-1">Keine Termine verfügbar</h4>
              <p className="text-muted-foreground text-sm">
                Für dieses Datum sind keine Termine verfügbar. Versuchen Sie es mit einem anderen Tag.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedSlots.map(([timeStr, slots]) => (
                <div key={timeStr} className="space-y-2">
                  <h4 className="font-medium text-sm text-muted-foreground">{timeStr} Uhr</h4>
                  <div className="grid gap-2 md:grid-cols-4">
                    {slots.map((slot, index) => (
                      <Button
                        key={`${slot.staffId}-${slot.startTime.getTime()}-${index}`}
                        variant={bookingState.timeSlot?.startTime.getTime() === slot.startTime.getTime() ? 'default' : 'outline'}
                        className="h-16 flex flex-col items-center justify-center"
                        onClick={() => handleTimeSlotSelect(slot)}
                        disabled={parentLoading || !slot.available}
                      >
                        <span className="font-medium">
                          {SwissTimeUtils.formatTime(slot.startTime)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {slot.staffName}
                        </span>
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Selected Time Slot Summary */}
      {bookingState.timeSlot && (
        <Card className="bg-muted/50">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-semibold">
                  Ausgewählter Termin: {SwissTimeUtils.formatRelativeDate(bookingState.timeSlot.startTime)}
                </h4>
                <p className="text-sm text-muted-foreground">
                  {SwissTimeUtils.formatTime(bookingState.timeSlot.startTime)} -
                  {SwissTimeUtils.formatTime(bookingState.timeSlot.endTime)} Uhr
                  mit {bookingState.timeSlot.staffName}
                </p>
              </div>
              <Button
                onClick={() => handleTimeSlotSelect(bookingState.timeSlot!)}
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