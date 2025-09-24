'use client';

import * as React from 'react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  CreditCard,
  Smartphone,
  Banknote,
  Shield,
  Clock,
  MapPin,
  User,
  Mail,
  Phone
} from 'lucide-react';

import type { BookingState } from './booking-wizard';
import { SwissTimeUtils } from '@/lib/utils/time';
import { SwissValidation } from '@/lib/utils/swiss-validation';
import { useToast } from '@/hooks/use-toast';

interface PaymentSelectionProps {
  bookingState: BookingState;
  onPaymentSelected: (
    paymentMethod: 'stripe' | 'sumup' | 'cash',
    customerInfo: BookingState['customerInfo']
  ) => void;
  isLoading?: boolean;
}

const customerInfoSchema = z.object({
  firstName: z
    .string()
    .min(2, 'Vorname muss mindestens 2 Zeichen haben')
    .refine(SwissValidation.validateName, 'Ungültiger Vorname'),
  lastName: z
    .string()
    .min(2, 'Nachname muss mindestens 2 Zeichen haben')
    .refine(SwissValidation.validateName, 'Ungültiger Nachname'),
  email: z
    .string()
    .email('Ungültige E-Mail-Adresse')
    .refine(SwissValidation.validateEmail, 'Ungültige E-Mail-Adresse'),
  phone: z
    .string()
    .min(1, 'Telefonnummer ist erforderlich')
    .refine(
      (phone) => SwissValidation.validatePhoneNumber(phone).isValid,
      'Ungültige Schweizer Telefonnummer'
    ),
  acceptTerms: z.boolean().refine(val => val === true, 'Sie müssen die AGB akzeptieren'),
  marketingConsent: z.boolean().optional()
});

type CustomerInfoForm = z.infer<typeof customerInfoSchema>;

export function PaymentSelection({
  bookingState,
  onPaymentSelected,
  isLoading = false
}: PaymentSelectionProps) {
  const { toast } = useToast();
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'stripe' | 'sumup' | 'cash'>('stripe');

  const form = useForm<CustomerInfoForm>({
    resolver: zodResolver(customerInfoSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      acceptTerms: false,
      marketingConsent: false
    }
  });

  const onSubmit = async (data: CustomerInfoForm) => {
    // Format phone number
    const phoneValidation = SwissValidation.validatePhoneNumber(data.phone);

    const customerInfo = {
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      email: data.email.toLowerCase().trim(),
      phone: phoneValidation.formatted || data.phone
    };

    onPaymentSelected(selectedPaymentMethod, customerInfo);
  };

  const paymentMethods = [
    {
      id: 'stripe' as const,
      name: 'Online bezahlen',
      description: 'Kreditkarte, Debitkarte oder Twint',
      icon: <CreditCard className="h-6 w-6" />,
      badge: 'Empfohlen',
      features: ['Sofortige Bestätigung', 'Sicher mit SSL', 'Alle gängigen Karten'],
      processingTime: 'Sofort'
    },
    {
      id: 'sumup' as const,
      name: 'Mobile Zahlung',
      description: 'Zahlung per Link vor Ort',
      icon: <Smartphone className="h-6 w-6" />,
      badge: null,
      features: ['Zahlung per SMS-Link', 'Kontaktlos', 'Apple Pay / Google Pay'],
      processingTime: 'Bei Ankunft'
    },
    {
      id: 'cash' as const,
      name: 'Bar vor Ort',
      description: 'Barzahlung im Salon',
      icon: <Banknote className="h-6 w-6" />,
      badge: null,
      features: ['Bargeld', 'EC-Karte vor Ort', 'Keine Vorauszahlung'],
      processingTime: 'Nach dem Service'
    }
  ];

  if (!bookingState.service || !bookingState.staff || !bookingState.timeSlot) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Vervollständigen Sie Ihre Auswahl</h3>
          <p className="text-muted-foreground">
            Bitte wählen Sie zuerst Service, Mitarbeiter und Termin aus.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Buchung abschließen</h2>
        <p className="text-muted-foreground">
          Geben Sie Ihre Kontaktdaten ein und wählen Sie die Zahlungsart
        </p>
      </div>

      {/* Booking Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Ihre Buchung</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h3 className="font-semibold">{bookingState.service.name}</h3>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {SwissTimeUtils.formatDuration(bookingState.service.duration_minutes)}
                </span>
                <span className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  {bookingState.staff.first_name} {bookingState.staff.last_name}
                </span>
              </div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="h-4 w-4" />
                {SwissTimeUtils.formatDateTime(bookingState.timeSlot.startTime)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">
                {SwissTimeUtils.formatCHF(bookingState.service.price)}
              </div>
              <div className="text-sm text-muted-foreground">
                inkl. MwSt.
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle>Kontaktdaten</CardTitle>
            <CardDescription>
              Wir benötigen Ihre Daten für die Terminbestätigung
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>Vorname</FormLabel>
                        <FormControl>
                          <Input placeholder="Max" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>Nachname</FormLabel>
                        <FormControl>
                          <Input placeholder="Mustermann" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>E-Mail</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input placeholder="max@example.com" className="pl-10" {...field} />
                        </div>
                      </FormControl>
                      <FormDescription>
                        Für die Terminbestätigung und Erinnerungen
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Telefon</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="+41 79 123 45 67"
                            className="pl-10"
                            {...field}
                            onChange={(e) => {
                              const sanitized = SwissValidation.sanitizeSwissInput(e.target.value, 'phone');
                              field.onChange(sanitized);
                            }}
                          />
                        </div>
                      </FormControl>
                      <FormDescription>
                        Für Rückfragen und Terminänderungen
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Separator />

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="acceptTerms"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel required className="text-sm">
                            Ich akzeptiere die{' '}
                            <a href="/agb" target="_blank" className="text-primary hover:underline">
                              Allgemeinen Geschäftsbedingungen
                            </a>
                          </FormLabel>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="marketingConsent"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="text-sm">
                            Ich möchte über Angebote und News informiert werden
                          </FormLabel>
                          <FormDescription>
                            Optional - Sie können sich jederzeit abmelden
                          </FormDescription>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </Form>
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <Card>
          <CardHeader>
            <CardTitle>Zahlungsart</CardTitle>
            <CardDescription>
              Wählen Sie Ihre bevorzugte Zahlungsmethode
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {paymentMethods.map((method) => (
                <Card
                  key={method.id}
                  className={`cursor-pointer transition-all hover:shadow-sm ${
                    selectedPaymentMethod === method.id
                      ? 'ring-2 ring-primary bg-primary/5'
                      : ''
                  }`}
                  onClick={() => setSelectedPaymentMethod(method.id)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <div className="mt-1">{method.icon}</div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-semibold">{method.name}</h4>
                          {method.badge && (
                            <Badge variant="secondary" className="text-xs">
                              {method.badge}
                            </Badge>
                          )}
                        </div>

                        <p className="text-sm text-muted-foreground mb-2">
                          {method.description}
                        </p>

                        <div className="text-xs text-muted-foreground">
                          <div className="mb-1">
                            <strong>Verfügbar:</strong> {method.features.join(', ')}
                          </div>
                          <div>
                            <strong>Zahlung:</strong> {method.processingTime}
                          </div>
                        </div>
                      </div>

                      <div className="mt-1">
                        <div className={`w-4 h-4 rounded-full border-2 ${
                          selectedPaymentMethod === method.id
                            ? 'border-primary bg-primary'
                            : 'border-muted-foreground'
                        }`}>
                          {selectedPaymentMethod === method.id && (
                            <div className="w-full h-full rounded-full bg-primary" />
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Payment Security Info */}
            <div className="mt-6 p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <Shield className="h-4 w-4 text-green-600" />
                <span className="font-medium">Sichere Zahlung</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Alle Zahlungen werden verschlüsselt übertragen. Ihre Daten sind bei uns sicher.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Submit Button */}
      <Card>
        <CardContent className="py-6">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-lg">
                Gesamtbetrag: {SwissTimeUtils.formatCHF(bookingState.service.price)}
              </h4>
              <p className="text-sm text-muted-foreground">
                {selectedPaymentMethod === 'stripe' && 'Zahlung erfolgt nach der Bestätigung'}
                {selectedPaymentMethod === 'sumup' && 'Zahlung per Link vor Ihrem Termin'}
                {selectedPaymentMethod === 'cash' && 'Zahlung im Salon nach dem Service'}
              </p>
            </div>

            <Button
              size="lg"
              onClick={form.handleSubmit(onSubmit)}
              disabled={isLoading || !form.formState.isValid}
              className="min-w-[200px]"
            >
              {isLoading ? (
                'Wird verarbeitet...'
              ) : selectedPaymentMethod === 'stripe' ? (
                'Jetzt bezahlen'
              ) : (
                'Termin bestätigen'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}