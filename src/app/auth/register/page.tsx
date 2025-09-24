'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Eye, EyeOff, Lock, Mail, User, Phone, AlertCircle, UserPlus } from 'lucide-react';

import { createBrowserClient } from '@/lib/supabase/client';
import { SwissValidation } from '@/lib/utils/swiss-validation';
import { useToast } from '@/hooks/use-toast';

const registerSchema = z.object({
  firstName: z
    .string()
    .min(2, 'Vorname muss mindestens 2 Zeichen haben')
    .max(50, 'Vorname zu lang')
    .refine(SwissValidation.validateName, 'Ungültiger Vorname'),
  lastName: z
    .string()
    .min(2, 'Nachname muss mindestens 2 Zeichen haben')
    .max(50, 'Nachname zu lang')
    .refine(SwissValidation.validateName, 'Ungültiger Nachname'),
  email: z
    .string()
    .min(1, 'E-Mail ist erforderlich')
    .email('Ungültige E-Mail-Adresse')
    .refine(SwissValidation.validateEmail, 'Ungültige E-Mail-Adresse'),
  phone: z
    .string()
    .min(1, 'Telefonnummer ist erforderlich')
    .refine(
      (phone) => SwissValidation.validatePhoneNumber(phone).isValid,
      'Ungültige Schweizer Telefonnummer'
    ),
  password: z
    .string()
    .min(8, 'Passwort muss mindestens 8 Zeichen haben')
    .max(128, 'Passwort zu lang')
    .refine(
      (password) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password),
      'Passwort muss mindestens einen Kleinbuchstaben, einen Großbuchstaben und eine Zahl enthalten'
    ),
  confirmPassword: z
    .string()
    .min(1, 'Passwort bestätigen ist erforderlich'),
  acceptTerms: z
    .boolean()
    .refine(val => val === true, 'Sie müssen die AGB akzeptieren'),
  marketingConsent: z.boolean().default(false)
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: 'Passwörter stimmen nicht überein',
    path: ['confirmPassword'],
  }
);

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const redirectTo = searchParams.get('redirect') || '/portal';

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
      marketingConsent: false
    }
  });

  useEffect(() => {
    // Check if user is already logged in
    checkExistingSession();
  }, []);

  const checkExistingSession = async () => {
    const supabase = createBrowserClient();

    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (session) {
        // User is already logged in, redirect
        router.replace(redirectTo);
      }
    } catch (error) {
      console.error('Session check failed:', error);
    }
  };

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true);
    setError('');

    try {
      const supabase = createBrowserClient();

      // Format phone number
      const phoneValidation = SwissValidation.validatePhoneNumber(data.phone);

      // Check if email already exists
      const { data: existingUser } = await supabase
        .from('profiles')
        .select('email')
        .eq('email', data.email.toLowerCase().trim())
        .single();

      if (existingUser) {
        setError('Ein Konto mit dieser E-Mail-Adresse existiert bereits.');
        return;
      }

      // Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email.toLowerCase().trim(),
        password: data.password,
        options: {
          data: {
            first_name: data.firstName.trim(),
            last_name: data.lastName.trim(),
            phone: phoneValidation.formatted || data.phone,
            marketing_consent: data.marketingConsent
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`
        }
      });

      if (authError) {
        switch (authError.message) {
          case 'User already registered':
            setError('Ein Konto mit dieser E-Mail-Adresse existiert bereits.');
            break;
          case 'Password should be at least 6 characters':
            setError('Das Passwort muss mindestens 6 Zeichen lang sein.');
            break;
          case 'Signup is disabled':
            setError('Registrierungen sind momentan deaktiviert.');
            break;
          default:
            setError('Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.');
        }
        return;
      }

      if (!authData.user) {
        setError('Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.');
        return;
      }

      // Create user profile (this might also be handled by a database trigger)
      const { error: profileError } = await supabase
        .from('profiles')
        .insert({
          id: authData.user.id,
          email: data.email.toLowerCase().trim(),
          first_name: data.firstName.trim(),
          last_name: data.lastName.trim(),
          phone: phoneValidation.formatted || data.phone,
          role: 'CUSTOMER',
          active: true,
          marketing_consent: data.marketingConsent,
          created_at: new Date().toISOString()
        });

      if (profileError) {
        console.error('Profile creation failed:', profileError);
        // Don't show error to user if profile creation fails
        // The trigger should handle this, and we can recover later
      }

      // Show success message
      toast.success({
        title: 'Registrierung erfolgreich!',
        description: 'Bitte bestätigen Sie Ihre E-Mail-Adresse, um sich anzumelden.'
      });

      // Redirect to login with success message
      router.push(`/auth/login?message=${encodeURIComponent('Registrierung erfolgreich! Bitte bestätigen Sie Ihre E-Mail-Adresse.')}`);

    } catch (error) {
      console.error('Registration failed:', error);
      setError('Ein unerwarteter Fehler ist aufgetreten. Bitte versuchen Sie es erneut.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setIsLoading(true);
    setError('');

    try {
      const supabase = createBrowserClient();

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(redirectTo)}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          }
        }
      });

      if (error) {
        setError('Google-Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.');
      }
    } catch (error) {
      console.error('Google registration failed:', error);
      setError('Google-Registrierung fehlgeschlagen. Bitte versuchen Sie es erneut.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Konto erstellen</CardTitle>
          <CardDescription>
            Registrieren Sie sich für Ihren persönlichen Terminbereich
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Error Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Registration Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Name Fields */}
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Vorname</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Max"
                            className="pl-10"
                            disabled={isLoading}
                            {...field}
                            onChange={(e) => {
                              const sanitized = SwissValidation.sanitizeSwissInput(e.target.value, 'name');
                              field.onChange(sanitized);
                            }}
                          />
                        </div>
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
                      <FormLabel>Nachname</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Mustermann"
                            className="pl-10"
                            disabled={isLoading}
                            {...field}
                            onChange={(e) => {
                              const sanitized = SwissValidation.sanitizeSwissInput(e.target.value, 'name');
                              field.onChange(sanitized);
                            }}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Email Field */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-Mail-Adresse</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="email"
                          placeholder="max@example.com"
                          className="pl-10"
                          disabled={isLoading}
                          {...field}
                          onChange={(e) => {
                            const sanitized = SwissValidation.sanitizeSwissInput(e.target.value, 'email');
                            field.onChange(sanitized);
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Phone Field */}
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefonnummer</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="tel"
                          placeholder="+41 79 123 45 67"
                          className="pl-10"
                          disabled={isLoading}
                          {...field}
                          onChange={(e) => {
                            const sanitized = SwissValidation.sanitizeSwissInput(e.target.value, 'phone');
                            field.onChange(sanitized);
                          }}
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Schweizer Telefonnummer für Terminbestätigungen
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Password Fields */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Passwort</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type={showPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          className="pl-10 pr-10"
                          disabled={isLoading}
                          {...field}
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 transform -translate-y-1/2"
                          onClick={() => setShowPassword(!showPassword)}
                          disabled={isLoading}
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormDescription>
                      Mindestens 8 Zeichen mit Groß-, Kleinbuchstaben und Zahl
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Passwort bestätigen</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="••••••••"
                          className="pl-10 pr-10"
                          disabled={isLoading}
                          {...field}
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 transform -translate-y-1/2"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          disabled={isLoading}
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Terms and Marketing Consent */}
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
                          disabled={isLoading}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="text-sm">
                          Ich akzeptiere die{' '}
                          <Link href="/terms" target="_blank" className="text-primary hover:underline">
                            Allgemeinen Geschäftsbedingungen
                          </Link>{' '}
                          und{' '}
                          <Link href="/privacy" target="_blank" className="text-primary hover:underline">
                            Datenschutzerklärung
                          </Link>
                        </FormLabel>
                        <FormMessage />
                      </div>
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
                          disabled={isLoading}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="text-sm">
                          Ich möchte über Angebote und News per E-Mail informiert werden (optional)
                        </FormLabel>
                        <FormDescription>
                          Sie können sich jederzeit abmelden
                        </FormDescription>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  'Wird erstellt...'
                ) : (
                  <>
                    Konto erstellen
                    <UserPlus className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </Form>

          <Separator />

          {/* Google OAuth */}
          <Button
            variant="outline"
            className="w-full"
            onClick={handleGoogleRegister}
            disabled={isLoading}
          >
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Mit Google registrieren
          </Button>

          <div className="text-center text-sm text-muted-foreground">
            Bereits ein Konto?{' '}
            <Link
              href={`/auth/login${redirectTo !== '/portal' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}
              className="text-primary hover:underline"
            >
              Hier anmelden
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}