'use client';

import * as React from 'react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
import { Mail, ArrowLeft, Send, CheckCircle, AlertCircle } from 'lucide-react';

import { createBrowserClient } from '@/lib/supabase/client';
import { SwissValidation } from '@/lib/utils/swiss-validation';
import { useToast } from '@/hooks/use-toast';

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, 'E-Mail ist erforderlich')
    .email('Ungültige E-Mail-Adresse')
    .refine(SwissValidation.validateEmail, 'Ungültige E-Mail-Adresse'),
});

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState(false);
  const [emailSent, setEmailSent] = useState<string>('');

  const form = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: ''
    }
  });

  const onSubmit = async (data: ForgotPasswordForm) => {
    setIsLoading(true);
    setError('');
    setSuccess(false);

    try {
      const supabase = createBrowserClient();

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        data.email.toLowerCase().trim(),
        {
          redirectTo: `${window.location.origin}/auth/reset-password`
        }
      );

      if (resetError) {
        switch (resetError.message) {
          case 'For security purposes, you can only request this once every 60 seconds':
            setError('Sie können nur einmal pro Minute ein Passwort-Reset anfordern.');
            break;
          default:
            // Don't reveal if email exists or not for security
            setSuccess(true);
            setEmailSent(data.email);
        }
        return;
      }

      // Always show success to prevent email enumeration
      setSuccess(true);
      setEmailSent(data.email);

      toast.success({
        title: 'E-Mail gesendet',
        description: 'Falls ein Konto mit dieser E-Mail existiert, haben Sie eine Passwort-Reset-E-Mail erhalten.'
      });

    } catch (error) {
      console.error('Password reset failed:', error);
      setError('Ein unerwarteter Fehler ist aufgetreten. Bitte versuchen Sie es erneut.');
    } finally {
      setIsLoading(false);
    }
  };

  const resendEmail = async () => {
    if (emailSent) {
      await onSubmit({ email: emailSent });
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl">E-Mail gesendet</CardTitle>
            <CardDescription>
              Falls ein Konto mit dieser E-Mail existiert, haben Sie eine Passwort-Reset-E-Mail erhalten
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <Alert>
              <Mail className="h-4 w-4" />
              <AlertDescription>
                <strong>E-Mail gesendet an:</strong> {emailSent}
                <br />
                <br />
                Prüfen Sie auch Ihren Spam-Ordner. Der Link ist 1 Stunde gültig.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <Button
                variant="outline"
                className="w-full"
                onClick={resendEmail}
                disabled={isLoading}
              >
                {isLoading ? 'Wird gesendet...' : 'E-Mail erneut senden'}
              </Button>

              <Button
                variant="ghost"
                className="w-full"
                asChild
              >
                <Link href="/auth/login">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Zurück zur Anmeldung
                </Link>
              </Button>
            </div>

            <div className="text-center text-sm text-muted-foreground">
              Haben Sie Probleme?{' '}
              <Link href="/contact" className="text-primary hover:underline">
                Kontaktieren Sie uns
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Passwort vergessen?</CardTitle>
          <CardDescription>
            Geben Sie Ihre E-Mail-Adresse ein und wir senden Ihnen einen Link zum Zurücksetzen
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

          {/* Forgot Password Form */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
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

              <Button
                type="submit"
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? (
                  'Wird gesendet...'
                ) : (
                  <>
                    Reset-Link senden
                    <Send className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </Form>

          <div className="space-y-4">
            <Button
              variant="ghost"
              className="w-full"
              asChild
            >
              <Link href="/auth/login">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Zurück zur Anmeldung
              </Link>
            </Button>
          </div>

          <div className="text-center text-sm text-muted-foreground">
            Noch kein Konto?{' '}
            <Link href="/auth/register" className="text-primary hover:underline">
              Hier registrieren
            </Link>
          </div>

          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Sicherheitshinweis:</strong> Aus Sicherheitsgründen zeigen wir immer eine Erfolgsmeldung an, unabhängig davon, ob die E-Mail-Adresse in unserem System existiert.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}