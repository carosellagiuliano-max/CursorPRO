'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';
import { swissPhoneSchema, swissPostalCodeSchema, swissNameSchema } from '@/lib/validations/swiss-validation';

const profileSchema = z.object({
  firstName: swissNameSchema('Vorname'),
  lastName: swissNameSchema('Nachname'),
  email: z.string().email('Ungültige E-Mail-Adresse'),
  phone: swissPhoneSchema.optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  streetAddress: z.string().max(200).optional(),
  postalCode: swissPostalCodeSchema.optional(),
  city: z.string().max(100).optional(),
  preferences: z.object({
    newsletter: z.boolean().default(false),
    smsReminders: z.boolean().default(true),
    emailReminders: z.boolean().default(true),
    marketing: z.boolean().default(false),
  }).optional(),
  notes: z.string().max(1000).optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export function ProfileForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: 'prefer_not_to_say',
      streetAddress: '',
      postalCode: '',
      city: '',
      preferences: {
        newsletter: false,
        smsReminders: true,
        emailReminders: true,
        marketing: false,
      },
      notes: '',
    },
  });

  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user]);

  const loadProfile = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Load customer profile
      const { data: customer, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (customerError && customerError.code !== 'PGRST116') {
        throw customerError;
      }

      if (customer) {
        form.reset({
          firstName: customer.first_name || '',
          lastName: customer.last_name || '',
          email: customer.email || user.email || '',
          phone: customer.phone || '',
          dateOfBirth: customer.date_of_birth || '',
          gender: customer.gender as any || 'prefer_not_to_say',
          streetAddress: customer.street_address || '',
          postalCode: customer.postal_code || '',
          city: customer.city || '',
          preferences: {
            newsletter: customer.preferences?.newsletter || false,
            smsReminders: customer.preferences?.sms_reminders ?? true,
            emailReminders: customer.preferences?.email_reminders ?? true,
            marketing: customer.preferences?.marketing || false,
          },
          notes: customer.notes || '',
        });
      } else {
        // Pre-fill email from auth
        form.setValue('email', user.email || '');
      }

    } catch (error) {
      console.error('Error loading profile:', error);
      setMessage({ type: 'error', text: 'Fehler beim Laden des Profils' });
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: ProfileFormData) => {
    if (!user) return;

    try {
      setSaving(true);
      setMessage(null);

      const customerData = {
        user_id: user.id,
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone || null,
        date_of_birth: data.dateOfBirth || null,
        gender: data.gender || null,
        street_address: data.streetAddress || null,
        postal_code: data.postalCode || null,
        city: data.city || null,
        preferences: {
          newsletter: data.preferences?.newsletter || false,
          sms_reminders: data.preferences?.smsReminders ?? true,
          email_reminders: data.preferences?.emailReminders ?? true,
          marketing: data.preferences?.marketing || false,
        },
        notes: data.notes || null,
        updated_at: new Date().toISOString(),
      };

      // Upsert customer profile
      const { error } = await supabase
        .from('customers')
        .upsert(customerData);

      if (error) throw error;

      setMessage({ type: 'success', text: 'Profil erfolgreich aktualisiert' });

      // Clear message after 3 seconds
      setTimeout(() => setMessage(null), 3000);

    } catch (error) {
      console.error('Error saving profile:', error);
      setMessage({ type: 'error', text: 'Fehler beim Speichern des Profils' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-4">Lade Profildaten...</div>;
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          {message.type === 'success' ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Personal Information */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="firstName">Vorname *</Label>
          <Input
            id="firstName"
            {...form.register('firstName')}
            disabled={saving}
          />
          {form.formState.errors.firstName && (
            <p className="text-sm text-destructive">
              {form.formState.errors.firstName.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">Nachname *</Label>
          <Input
            id="lastName"
            {...form.register('lastName')}
            disabled={saving}
          />
          {form.formState.errors.lastName && (
            <p className="text-sm text-destructive">
              {form.formState.errors.lastName.message}
            </p>
          )}
        </div>
      </div>

      {/* Contact Information */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="email">E-Mail-Adresse *</Label>
          <Input
            id="email"
            type="email"
            {...form.register('email')}
            disabled={saving}
          />
          {form.formState.errors.email && (
            <p className="text-sm text-destructive">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="phone">Telefonnummer</Label>
          <Input
            id="phone"
            type="tel"
            placeholder="+41 44 123 45 67"
            {...form.register('phone')}
            disabled={saving}
          />
          {form.formState.errors.phone && (
            <p className="text-sm text-destructive">
              {form.formState.errors.phone.message}
            </p>
          )}
        </div>
      </div>

      {/* Personal Details */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="dateOfBirth">Geburtsdatum</Label>
          <Input
            id="dateOfBirth"
            type="date"
            {...form.register('dateOfBirth')}
            disabled={saving}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="gender">Geschlecht</Label>
          <Select
            onValueChange={(value) => form.setValue('gender', value as any)}
            defaultValue={form.getValues('gender')}
            disabled={saving}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Männlich</SelectItem>
              <SelectItem value="female">Weiblich</SelectItem>
              <SelectItem value="other">Divers</SelectItem>
              <SelectItem value="prefer_not_to_say">Keine Angabe</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Address */}
      <div className="space-y-4">
        <h3 className="text-lg font-medium">Adresse</h3>

        <div className="space-y-2">
          <Label htmlFor="streetAddress">Strasse und Hausnummer</Label>
          <Input
            id="streetAddress"
            placeholder="Bahnhofstrasse 123"
            {...form.register('streetAddress')}
            disabled={saving}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="postalCode">PLZ</Label>
            <Input
              id="postalCode"
              placeholder="8001"
              {...form.register('postalCode')}
              disabled={saving}
            />
            {form.formState.errors.postalCode && (
              <p className="text-sm text-destructive">
                {form.formState.errors.postalCode.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="city">Ort</Label>
            <Input
              id="city"
              placeholder="Zürich"
              {...form.register('city')}
              disabled={saving}
            />
          </div>
        </div>
      </div>

      {/* Additional Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes">Zusätzliche Notizen</Label>
        <Textarea
          id="notes"
          placeholder="Besondere Wünsche oder Allergien..."
          rows={3}
          {...form.register('notes')}
          disabled={saving}
        />
        <p className="text-xs text-muted-foreground">
          Diese Informationen helfen uns, Sie besser zu betreuen
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Speichern...
            </>
          ) : (
            'Profil speichern'
          )}
        </Button>
      </div>
    </form>
  );
}