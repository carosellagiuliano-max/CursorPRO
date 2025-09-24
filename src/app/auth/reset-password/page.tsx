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
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Eye, EyeOff, Lock, AlertCircle, CheckCircle, Key } from 'lucide-react';

import { createBrowserClient } from '@/lib/supabase/client';
import { useToast } from '@/hooks/use-toast';

const resetPasswordSchema = z.object({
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
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: 'Passwörter stimmen nicht überein',
    path: ['confirmPassword'],
  }
);

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);

  const form = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: ''
    }
  });

  useEffect(() => {
    checkTokenValidity();
  }, []);

  const checkTokenValidity = async () => {
    try {
      const supabase = createBrowserClient();

      // Check if we have auth tokens from the URL
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error || !session) {
        setIsValidToken(false);
        setError('Ungültiger oder abgelaufener Reset-Link. Bitte fordern Sie einen neuen an.');
        return;
      }

      // Check if this is actually a password recovery session
      const user = session.user;
      if (!user || user.recovery_sent_at === null) {
        setIsValidToken(false);
        setError('Ungültiger Reset-Link. Bitte verwenden Sie den Link aus der E-Mail.');
        return;
      }

      setIsValidToken(true);
    } catch (error) {
      console.error('Token validation failed:', error);
      setIsValidToken(false);
      setError('Fehler bei der Validierung des Reset-Links.');
    }
  };

  const onSubmit = async (data: ResetPasswordForm) => {
    if (!isValidToken) return;

    setIsLoading(true);
    setError('');

    try {
      const supabase = createBrowserClient();

      const { error: updateError } = await supabase.auth.updateUser({
        password: data.password
      });

      if (updateError) {
        switch (updateError.message) {
          case 'New password should be different from the old password':
            setError('Das neue Passwort muss sich vom alten unterscheiden.');
            break;
          case 'Password should be at least 6 characters':
            setError('Das Passwort muss mindestens 6 Zeichen lang sein.');
            break;
          default:
            setError('Passwort konnte nicht aktualisiert werden. Bitte versuchen Sie es erneut.');
        }
        return;
      }

      setSuccess(true);

      toast.success({
        title: 'Passwort erfolgreich geändert',
        description: 'Sie können sich jetzt mit Ihrem neuen Passwort anmelden.'
      });

      // Redirect to login after success
      setTimeout(() => {
        router.push('/auth/login?message=' + encodeURIComponent('Passwort erfolgreich geändert. Sie können sich jetzt anmelden.'));
      }, 3000);

    } catch (error) {
      console.error('Password reset failed:', error);
      setError('Ein unerwarteter Fehler ist aufgetreten. Bitte versuchen Sie es erneut.');
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading while checking token validity
  if (isValidToken === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
        <Card className="w-full max-w-md">
          <CardContent className="py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
              <p className="text-muted-foreground">Reset-Link wird validiert...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show error if token is invalid
  if (!isValidToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
              <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />
            </div>
            <CardTitle className="text-2xl">Ungültiger Link</CardTitle>
            <CardDescription>
              Der Reset-Link ist ungültig oder abgelaufen
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>

            <div className="space-y-4">
              <Button className="w-full" asChild>
                <Link href="/auth/forgot-password">
                  Neuen Reset-Link anfordern
                </Link>
              </Button>

              <Button variant="outline" className="w-full" asChild>
                <Link href="/auth/login">
                  Zurück zur Anmeldung
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show success message
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl">Passwort geändert</CardTitle>
            <CardDescription>
              Ihr Passwort wurde erfolgreich aktualisiert
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                Ihr Passwort wurde erfolgreich geändert. Sie werden in wenigen Sekunden zur Anmeldung weitergeleitet.
              </AlertDescription>
            </Alert>

            <Button className="w-full" asChild>
              <Link href="/auth/login">
                Jetzt anmelden
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show password reset form
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Key className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">Neues Passwort setzen</CardTitle>
          <CardDescription>
            Geben Sie Ihr neues Passwort ein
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

          {/* Reset Password Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Neues Passwort</FormLabel>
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

              <div className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                <strong>Passwort-Anforderungen:</strong>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Mindestens 8 Zeichen</li>
                  <li>Mindestens ein Kleinbuchstabe</li>
                  <li>Mindestens ein Großbuchstabe</li>
                  <li>Mindestens eine Zahl</li>
                </ul>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? 'Wird gespeichert...' : 'Passwort ändern'}
              </Button>
            </form>
          </Form>

          <div className="text-center text-sm text-muted-foreground">
            Zurück zur{' '}
            <Link href="/auth/login" className="text-primary hover:underline">
              Anmeldung
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}