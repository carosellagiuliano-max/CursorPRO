// Utility functions for the application
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility function to merge Tailwind CSS classes
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Swiss phone number formatting
export function formatSwissPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');

  if (cleaned.length === 9) {
    // Add +41 prefix if missing
    return `+41 ${cleaned.substring(0, 2)} ${cleaned.substring(2, 5)} ${cleaned.substring(5, 7)} ${cleaned.substring(7)}`;
  } else if (cleaned.length === 11 && cleaned.startsWith('41')) {
    // Format with +41 prefix
    return `+${cleaned.substring(0, 2)} ${cleaned.substring(2, 4)} ${cleaned.substring(4, 7)} ${cleaned.substring(7, 9)} ${cleaned.substring(9)}`;
  } else if (cleaned.length === 10 && cleaned.startsWith('0')) {
    // Convert from 0xx to +41 xx
    return `+41 ${cleaned.substring(1, 3)} ${cleaned.substring(3, 6)} ${cleaned.substring(6, 8)} ${cleaned.substring(8)}`;
  }

  return phone; // Return original if format doesn't match
}

// Swiss currency formatting
export function formatCHF(amount: number, options: {
  showCurrency?: boolean;
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
} = {}): string {
  const {
    showCurrency = true,
    minimumFractionDigits = 2,
    maximumFractionDigits = 2,
  } = options;

  const formatter = new Intl.NumberFormat('de-CH', {
    style: showCurrency ? 'currency' : 'decimal',
    currency: 'CHF',
    minimumFractionDigits,
    maximumFractionDigits,
  });

  return formatter.format(amount);
}

// Convert CHF to Rappen (for Stripe)
export function chfToRappen(chf: number): number {
  return Math.round(chf * 100);
}

// Convert Rappen to CHF
export function rappenToChf(rappen: number): number {
  return Math.round(rappen) / 100;
}

// Date formatting for Swiss locale
export function formatDate(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options,
  };

  return new Intl.DateTimeFormat('de-CH', defaultOptions).format(dateObj);
}

// Time formatting for Swiss locale
export function formatTime(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;

  const defaultOptions: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  };

  return new Intl.DateTimeFormat('de-CH', defaultOptions).format(dateObj);
}

// Duration formatting (minutes to human readable)
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} Min.`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours} Std.`;
  }

  return `${hours} Std. ${remainingMinutes} Min.`;
}

// Truncate text with ellipsis
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

// Generate initials from name
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2);
}

// Debounce function
export function debounce<T extends (...args: any[]) => void>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

// Check if email is valid
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$/;
  return emailRegex.test(email);
}

// Generate random ID
export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) +
         Math.random().toString(36).substring(2, 15);
}

// Calculate age from birthday
export function calculateAge(birthday: Date | string): number {
  const birthDate = typeof birthday === 'string' ? new Date(birthday) : birthday;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }

  return age;
}

// Get relative time (e.g., "2 hours ago")
export function getRelativeTime(date: Date | string): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000);

  const intervals = [
    { label: 'Jahr', seconds: 31536000, plural: 'Jahren' },
    { label: 'Monat', seconds: 2592000, plural: 'Monaten' },
    { label: 'Woche', seconds: 604800, plural: 'Wochen' },
    { label: 'Tag', seconds: 86400, plural: 'Tagen' },
    { label: 'Stunde', seconds: 3600, plural: 'Stunden' },
    { label: 'Minute', seconds: 60, plural: 'Minuten' },
  ];

  for (const interval of intervals) {
    const count = Math.floor(diffInSeconds / interval.seconds);
    if (count > 0) {
      return `vor ${count} ${count === 1 ? interval.label : interval.plural}`;
    }
  }

  return 'gerade eben';
}

// Sleep/delay function
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Safe JSON parsing
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

// Format file size
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Validate Swiss postal code
export function isValidSwissPostalCode(postalCode: string): boolean {
  return /^\d{4}$/.test(postalCode);
}

// Get browser language preference
export function getBrowserLanguage(): string {
  if (typeof window === 'undefined') return 'de-CH';

  const language = navigator.language || (navigator as any).userLanguage;

  // Map common languages to Swiss variants
  if (language.startsWith('de')) return 'de-CH';
  if (language.startsWith('fr')) return 'fr-CH';
  if (language.startsWith('it')) return 'it-CH';

  return 'de-CH'; // Default to German-Swiss
}

// Format business hours
export function formatBusinessHours(hours: {
  open?: string;
  close?: string;
  closed?: boolean;
}): string {
  if (hours.closed) return 'Geschlossen';
  if (!hours.open || !hours.close) return 'Keine Angabe';

  return `${hours.open} - ${hours.close}`;
}

// Check if current time is within business hours
export function isWithinBusinessHours(
  currentTime: Date,
  businessHours: { open: string; close: string }
): boolean {
  const current = currentTime.getHours() * 60 + currentTime.getMinutes();
  const [openHour, openMinute] = businessHours.open.split(':').map(Number);
  const [closeHour, closeMinute] = businessHours.close.split(':').map(Number);

  const openTime = openHour * 60 + openMinute;
  const closeTime = closeHour * 60 + closeMinute;

  return current >= openTime && current < closeTime;
}