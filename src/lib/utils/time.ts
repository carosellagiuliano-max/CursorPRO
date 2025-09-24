import { DateTime } from 'luxon';

/**
 * Swiss time utilities with proper timezone and DST handling
 */
export class SwissTimeUtils {
  private static readonly TIMEZONE = 'Europe/Zurich';
  private static readonly LOCALE = 'de-CH';

  /**
   * Get current time in Swiss timezone
   */
  static now(): DateTime {
    return DateTime.now().setZone(this.TIMEZONE);
  }

  /**
   * Convert any date to Swiss timezone
   */
  static toSwissTime(date: Date | string): DateTime {
    return DateTime.fromJSDate(new Date(date)).setZone(this.TIMEZONE);
  }

  /**
   * Format time for display in Swiss locale
   */
  static formatTime(date: Date | DateTime, includeSeconds = false): string {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const format = includeSeconds ? 'HH:mm:ss' : 'HH:mm';
    return dt.toFormat(format);
  }

  /**
   * Format date for display in Swiss locale
   */
  static formatDate(date: Date | DateTime, format = 'dd.MM.yyyy'): string {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    return dt.toFormat(format);
  }

  /**
   * Format full date and time for display
   */
  static formatDateTime(date: Date | DateTime, includeSeconds = false): string {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const timeFormat = includeSeconds ? 'HH:mm:ss' : 'HH:mm';
    return dt.toFormat(`dd.MM.yyyy ${timeFormat}`);
  }

  /**
   * Format date in a human-readable way (heute, morgen, etc.)
   */
  static formatRelativeDate(date: Date | DateTime): string {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const now = this.now();

    const diffDays = Math.floor(dt.diff(now, 'days').days);

    if (diffDays === 0) {
      return 'Heute';
    } else if (diffDays === 1) {
      return 'Morgen';
    } else if (diffDays === -1) {
      return 'Gestern';
    } else if (diffDays > 1 && diffDays <= 7) {
      return dt.toFormat('cccc'); // Weekday name
    } else {
      return this.formatDate(dt);
    }
  }

  /**
   * Get duration between two times in minutes
   */
  static getDurationMinutes(start: Date | DateTime, end: Date | DateTime): number {
    const startDt = start instanceof DateTime ? start : this.toSwissTime(start);
    const endDt = end instanceof DateTime ? end : this.toSwissTime(end);

    return Math.floor(endDt.diff(startDt, 'minutes').minutes);
  }

  /**
   * Add minutes to a date/time
   */
  static addMinutes(date: Date | DateTime, minutes: number): DateTime {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    return dt.plus({ minutes });
  }

  /**
   * Check if a date is today
   */
  static isToday(date: Date | DateTime): boolean {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const now = this.now();

    return dt.hasSame(now, 'day');
  }

  /**
   * Check if a date is in the past
   */
  static isPast(date: Date | DateTime): boolean {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const now = this.now();

    return dt < now;
  }

  /**
   * Check if time is within business hours (configurable)
   */
  static isBusinessHours(
    date: Date | DateTime,
    startHour = 8,
    endHour = 18
  ): boolean {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    const hour = dt.hour;

    return hour >= startHour && hour < endHour;
  }

  /**
   * Get start of business day
   */
  static startOfBusinessDay(date: Date | DateTime, startHour = 8): DateTime {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    return dt.startOf('day').plus({ hours: startHour });
  }

  /**
   * Get end of business day
   */
  static endOfBusinessDay(date: Date | DateTime, endHour = 18): DateTime {
    const dt = date instanceof DateTime ? date : this.toSwissTime(date);
    return dt.startOf('day').plus({ hours: endHour });
  }

  /**
   * Format duration in a human-readable way
   */
  static formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    if (hours === 0) {
      return `${mins} Min.`;
    } else if (mins === 0) {
      return `${hours} Std.`;
    } else {
      return `${hours} Std. ${mins} Min.`;
    }
  }

  /**
   * Parse time string (HH:mm) to DateTime
   */
  static parseTimeString(timeString: string, date?: Date | DateTime): DateTime {
    const baseDate = date ?
      (date instanceof DateTime ? date : this.toSwissTime(date)) :
      this.now().startOf('day');

    const [hours, minutes] = timeString.split(':').map(n => parseInt(n, 10));

    return baseDate.set({ hour: hours, minute: minutes, second: 0, millisecond: 0 });
  }

  /**
   * Check if two time periods overlap
   */
  static timePeriodsOverlap(
    start1: Date | DateTime,
    end1: Date | DateTime,
    start2: Date | DateTime,
    end2: Date | DateTime
  ): boolean {
    const s1 = start1 instanceof DateTime ? start1 : this.toSwissTime(start1);
    const e1 = end1 instanceof DateTime ? end1 : this.toSwissTime(end1);
    const s2 = start2 instanceof DateTime ? start2 : this.toSwissTime(start2);
    const e2 = end2 instanceof DateTime ? end2 : this.toSwissTime(end2);

    return s1 < e2 && s2 < e1;
  }

  /**
   * Get next available business day
   */
  static getNextBusinessDay(
    date: Date | DateTime = new Date(),
    excludeWeekends = true
  ): DateTime {
    let dt = date instanceof DateTime ? date : this.toSwissTime(date);
    dt = dt.plus({ days: 1 }).startOf('day');

    if (excludeWeekends) {
      // Skip weekends (Saturday = 6, Sunday = 7)
      while (dt.weekday >= 6) {
        dt = dt.plus({ days: 1 });
      }
    }

    return dt;
  }

  /**
   * Generate time range for calendar views
   */
  static generateTimeRange(
    startTime: string, // HH:mm
    endTime: string,   // HH:mm
    intervalMinutes = 15
  ): string[] {
    const times: string[] = [];
    const [startHour, startMin] = startTime.split(':').map(n => parseInt(n, 10));
    const [endHour, endMin] = endTime.split(':').map(n => parseInt(n, 10));

    let current = startHour * 60 + startMin;
    const end = endHour * 60 + endMin;

    while (current < end) {
      const hours = Math.floor(current / 60);
      const minutes = current % 60;
      times.push(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`);
      current += intervalMinutes;
    }

    return times;
  }

  /**
   * Convert CHF to Rappen (for Stripe)
   */
  static chfToRappen(chfAmount: number): number {
    return Math.round(chfAmount * 100);
  }

  /**
   * Convert Rappen to CHF
   */
  static rappenToChf(rappenAmount: number): number {
    return rappenAmount / 100;
  }

  /**
   * Format CHF amount for display
   */
  static formatCHF(amount: number, showCurrency = true): string {
    const formatter = new Intl.NumberFormat(this.LOCALE, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

    const formatted = formatter.format(amount);
    return showCurrency ? `CHF ${formatted}` : formatted;
  }
}