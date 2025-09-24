'use client';

import * as React from 'react';
import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ChevronLeft, ChevronRight, Calendar, Clock, User, CreditCard } from 'lucide-react';

import { ServiceSelection } from './service-selection';
import { StaffSelection } from './staff-selection';
import { TimeSelection } from './time-selection';
import { PaymentSelection } from './payment-selection';

import type { Service, StaffMember, TimeSlot, BookingSession } from '@/types/database.types';
import { SwissTimeUtils } from '@/lib/utils/time';
import { useToast } from '@/hooks/use-toast';

interface BookingWizardProps {
  onBookingComplete?: (booking: BookingSession) => void;
  onCancel?: () => void;
  initialService?: string;
  className?: string;
}

export interface BookingState {
  step: 1 | 2 | 3 | 4;
  service?: Service;
  staff?: StaffMember;
  timeSlot?: TimeSlot;
  paymentMethod?: 'stripe' | 'sumup' | 'cash';
  customerInfo?: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
}

export function BookingWizard({
  onBookingComplete,
  onCancel,
  initialService,
  className
}: BookingWizardProps) {
  const { toast } = useToast();

  const [bookingState, setBookingState] = useState<BookingState>({
    step: 1,
  });

  const [isLoading, setIsLoading] = useState(false);

  // Step configuration
  const steps = [
    {
      number: 1,
      title: 'Service auswählen',
      description: 'Wählen Sie die gewünschte Dienstleistung',
      icon: <User className="h-4 w-4" />,
      component: ServiceSelection
    },
    {
      number: 2,
      title: 'Mitarbeiter wählen',
      description: 'Wählen Sie Ihren bevorzugten Stylisten',
      icon: <User className="h-4 w-4" />,
      component: StaffSelection
    },
    {
      number: 3,
      title: 'Termin wählen',
      description: 'Wählen Sie Datum und Uhrzeit',
      icon: <Calendar className="h-4 w-4" />,
      component: TimeSelection
    },
    {
      number: 4,
      title: 'Bezahlung',
      description: 'Bestätigen Sie Ihre Buchung',
      icon: <CreditCard className="h-4 w-4" />,
      component: PaymentSelection
    }
  ];

  const currentStep = steps.find(s => s.number === bookingState.step)!;
  const progress = (bookingState.step / steps.length) * 100;

  // Navigation handlers
  const goToNextStep = useCallback(() => {
    if (bookingState.step < 4) {
      setBookingState(prev => ({
        ...prev,
        step: (prev.step + 1) as 1 | 2 | 3 | 4
      }));
    }
  }, [bookingState.step]);

  const goToPreviousStep = useCallback(() => {
    if (bookingState.step > 1) {
      setBookingState(prev => ({
        ...prev,
        step: (prev.step - 1) as 1 | 2 | 3 | 4
      }));
    }
  }, [bookingState.step]);

  // Step completion handlers
  const handleServiceSelected = useCallback((service: Service) => {
    setBookingState(prev => ({
      ...prev,
      service,
      staff: undefined, // Reset staff selection when service changes
      timeSlot: undefined // Reset time slot when service changes
    }));
    goToNextStep();
  }, [goToNextStep]);

  const handleStaffSelected = useCallback((staff: StaffMember) => {
    setBookingState(prev => ({
      ...prev,
      staff,
      timeSlot: undefined // Reset time slot when staff changes
    }));
    goToNextStep();
  }, [goToNextStep]);

  const handleTimeSlotSelected = useCallback((timeSlot: TimeSlot) => {
    setBookingState(prev => ({
      ...prev,
      timeSlot
    }));
    goToNextStep();
  }, [goToNextStep]);

  const handlePaymentSelected = useCallback(async (
    paymentMethod: 'stripe' | 'sumup' | 'cash',
    customerInfo: BookingState['customerInfo']
  ) => {
    setIsLoading(true);

    try {
      const bookingSession: BookingSession = {
        id: crypto.randomUUID(),
        serviceId: bookingState.service!.id,
        staffId: bookingState.staff!.id,
        startTime: bookingState.timeSlot!.startTime,
        endTime: bookingState.timeSlot!.endTime,
        paymentMethod,
        customerInfo: customerInfo!,
        totalPrice: bookingState.service!.price,
        status: 'PENDING',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000) // 15 minutes
      };

      setBookingState(prev => ({
        ...prev,
        paymentMethod,
        customerInfo
      }));

      onBookingComplete?.(bookingSession);

      toast.success({
        title: 'Buchung erfolgreich!',
        description: 'Sie werden zur Bezahlung weitergeleitet.'
      });
    } catch (error) {
      console.error('Booking creation failed:', error);
      toast.error({
        title: 'Fehler bei der Buchung',
        description: 'Bitte versuchen Sie es erneut oder kontaktieren Sie uns.'
      });
    } finally {
      setIsLoading(false);
    }
  }, [bookingState, onBookingComplete, toast]);

  // Validation for step navigation
  const canGoToNextStep = useCallback(() => {
    switch (bookingState.step) {
      case 1:
        return !!bookingState.service;
      case 2:
        return !!bookingState.staff;
      case 3:
        return !!bookingState.timeSlot;
      case 4:
        return false; // Payment is handled separately
      default:
        return false;
    }
  }, [bookingState]);

  const CurrentStepComponent = currentStep.component;

  return (
    <div className={`max-w-4xl mx-auto ${className || ''}`}>
      {/* Progress Header */}
      <Card className="mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                {currentStep.icon}
                Schritt {bookingState.step} von {steps.length}
              </CardTitle>
              <p className="text-muted-foreground">{currentStep.description}</p>
            </div>
            <Badge variant="outline" className="text-lg px-3 py-1">
              {currentStep.title}
            </Badge>
          </div>
          <Progress value={progress} className="mt-4" />

          {/* Step indicators */}
          <div className="flex justify-between mt-4">
            {steps.map((step, index) => (
              <div
                key={step.number}
                className={`flex items-center ${index < steps.length - 1 ? 'flex-1' : ''}`}
              >
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium ${
                    step.number === bookingState.step
                      ? 'bg-primary text-primary-foreground'
                      : step.number < bookingState.step
                      ? 'bg-green-500 text-white'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {step.number}
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`flex-1 h-px mx-2 ${
                      step.number < bookingState.step ? 'bg-green-500' : 'bg-muted'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </CardHeader>
      </Card>

      {/* Booking Summary */}
      {(bookingState.service || bookingState.staff || bookingState.timeSlot) && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Ihre Auswahl</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {bookingState.service && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Service:</span>
                <div className="text-right">
                  <div className="font-medium">{bookingState.service.name}</div>
                  <div className="text-sm text-muted-foreground">
                    {SwissTimeUtils.formatDuration(bookingState.service.duration_minutes)} •
                    {SwissTimeUtils.formatCHF(bookingState.service.price)}
                  </div>
                </div>
              </div>
            )}

            {bookingState.staff && (
              <>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Mitarbeiter:</span>
                  <span className="font-medium">
                    {bookingState.staff.first_name} {bookingState.staff.last_name}
                  </span>
                </div>
              </>
            )}

            {bookingState.timeSlot && (
              <>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Termin:</span>
                  <div className="text-right">
                    <div className="font-medium">
                      {SwissTimeUtils.formatRelativeDate(bookingState.timeSlot.startTime)}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {SwissTimeUtils.formatTime(bookingState.timeSlot.startTime)} -
                      {SwissTimeUtils.formatTime(bookingState.timeSlot.endTime)}
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Content */}
      <Card>
        <CardContent className="p-6">
          <CurrentStepComponent
            bookingState={bookingState}
            onServiceSelected={handleServiceSelected}
            onStaffSelected={handleStaffSelected}
            onTimeSlotSelected={handleTimeSlotSelected}
            onPaymentSelected={handlePaymentSelected}
            initialService={initialService}
            isLoading={isLoading}
          />
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between mt-6">
        <Button
          variant="outline"
          onClick={bookingState.step === 1 ? onCancel : goToPreviousStep}
          disabled={isLoading}
        >
          <ChevronLeft className="h-4 w-4 mr-2" />
          {bookingState.step === 1 ? 'Abbrechen' : 'Zurück'}
        </Button>

        {bookingState.step < 4 && (
          <Button
            onClick={goToNextStep}
            disabled={!canGoToNextStep() || isLoading}
          >
            Weiter
            <ChevronRight className="h-4 w-4 ml-2" />
          </Button>
        )}
      </div>
    </div>
  );
}