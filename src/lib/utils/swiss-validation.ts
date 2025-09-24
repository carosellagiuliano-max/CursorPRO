/**
 * Swiss-specific validation utilities
 */
export class SwissValidation {
  /**
   * Validate Swiss phone number
   * Supports formats: +41 XX XXX XX XX, 0XX XXX XX XX, +41XXXXXXXXX, etc.
   */
  static validatePhoneNumber(phone: string): { isValid: boolean; formatted?: string } {
    if (!phone) return { isValid: false };

    // Remove all non-digit characters except +
    const cleaned = phone.replace(/[^\d+]/g, '');

    // Swiss phone number patterns
    const patterns = [
      /^\+41\d{9}$/, // +41XXXXXXXXX
      /^0\d{9}$/, // 0XXXXXXXXX
      /^\d{10}$/, // XXXXXXXXXX (assuming Swiss)
    ];

    let isValid = false;
    let formatted = '';

    if (patterns[0].test(cleaned)) {
      // International format
      isValid = true;
      const number = cleaned.slice(3); // Remove +41
      formatted = `+41 ${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 7)} ${number.slice(7)}`;
    } else if (patterns[1].test(cleaned)) {
      // National format starting with 0
      isValid = true;
      const number = cleaned.slice(1); // Remove leading 0
      formatted = `+41 ${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5, 7)} ${number.slice(7)}`;
    } else if (patterns[2].test(cleaned) && !cleaned.startsWith('0')) {
      // 10 digits without country code or leading 0
      isValid = true;
      formatted = `+41 ${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 7)} ${cleaned.slice(7)}`;
    }

    return { isValid, formatted: isValid ? formatted : undefined };
  }

  /**
   * Validate Swiss postal code (PLZ)
   * Swiss postal codes are 4 digits: 1000-9999
   */
  static validatePostalCode(postalCode: string): boolean {
    if (!postalCode) return false;

    const cleaned = postalCode.replace(/\s/g, '');
    const plzRegex = /^[1-9]\d{3}$/;

    return plzRegex.test(cleaned);
  }

  /**
   * Validate Swiss city name
   * Basic validation for Swiss city names (allowing umlauts and special characters)
   */
  static validateCity(city: string): boolean {
    if (!city || city.length < 2) return false;

    // Allow letters, spaces, hyphens, apostrophes, and Swiss umlauts
    const cityRegex = /^[a-zA-ZäöüÄÖÜß\s\-']{2,50}$/;
    return cityRegex.test(city.trim());
  }

  /**
   * Validate Swiss address
   * Basic format: Street Name Number, additional info optional
   */
  static validateAddress(address: string): boolean {
    if (!address || address.length < 3) return false;

    // Allow letters, numbers, spaces, hyphens, apostrophes, periods, and Swiss characters
    const addressRegex = /^[a-zA-ZäöüÄÖÜß0-9\s\-'.,/]{3,100}$/;
    return addressRegex.test(address.trim());
  }

  /**
   * Validate email address (general, but with stricter rules)
   */
  static validateEmail(email: string): boolean {
    if (!email) return false;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.toLowerCase()) && email.length <= 254;
  }

  /**
   * Validate Swiss IBAN
   * Swiss IBANs start with CH and have 21 characters total
   */
  static validateIBAN(iban: string): boolean {
    if (!iban) return false;

    const cleaned = iban.replace(/\s/g, '').toUpperCase();

    // Swiss IBAN format: CH + 2 check digits + 5 bank code + 12 account number
    if (!/^CH\d{19}$/.test(cleaned)) return false;

    // Simplified check digit validation (full IBAN validation is complex)
    return cleaned.length === 21 && cleaned.startsWith('CH');
  }

  /**
   * Validate Swiss name (first name or last name)
   * Allows Swiss characters and common name patterns
   */
  static validateName(name: string): boolean {
    if (!name || name.length < 1) return false;

    // Allow letters, spaces, hyphens, apostrophes, and Swiss umlauts
    // Names should start and end with letters
    const nameRegex = /^[a-zA-ZäöüÄÖÜß][a-zA-ZäöüÄÖÜß\s\-']{0,48}[a-zA-ZäöüÄÖÜß]$/;

    // Single character names are also valid
    if (name.length === 1) {
      return /^[a-zA-ZäöüÄÖÜß]$/.test(name);
    }

    return nameRegex.test(name.trim());
  }

  /**
   * Format Swiss postal code and city combination
   */
  static formatPostalCodeCity(postalCode: string, city: string): string {
    const cleanedCode = postalCode.replace(/\s/g, '');
    const cleanedCity = city.trim();

    if (this.validatePostalCode(cleanedCode) && this.validateCity(cleanedCity)) {
      return `${cleanedCode} ${cleanedCity}`;
    }

    return `${postalCode} ${city}`;
  }

  /**
   * Get canton from postal code (simplified mapping)
   * Note: This is a basic implementation. A complete mapping would require a comprehensive database
   */
  static getCantonFromPostalCode(postalCode: string): string | null {
    if (!this.validatePostalCode(postalCode)) return null;

    const code = parseInt(postalCode, 10);

    // Basic canton mapping (simplified)
    const cantonRanges = [
      { min: 1000, max: 1999, canton: 'VD' }, // Vaud
      { min: 2000, max: 2999, canton: 'NE' }, // Neuchâtel
      { min: 3000, max: 3999, canton: 'BE' }, // Bern
      { min: 4000, max: 4999, canton: 'BL/BS' }, // Basel
      { min: 5000, max: 5999, canton: 'AG' }, // Aargau
      { min: 6000, max: 6999, canton: 'LU/NW/OW' }, // Lucerne region
      { min: 7000, max: 7999, canton: 'GR' }, // Graubünden
      { min: 8000, max: 8999, canton: 'ZH' }, // Zürich
      { min: 9000, max: 9999, canton: 'SG/TG/AI/AR/SH' }, // Eastern Switzerland
    ];

    const range = cantonRanges.find(r => code >= r.min && code <= r.max);
    return range ? range.canton : null;
  }

  /**
   * Validate and format complete Swiss address
   */
  static validateFullAddress(address: {
    street?: string;
    postalCode?: string;
    city?: string;
    country?: string;
  }): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!address.street || !this.validateAddress(address.street)) {
      errors.push('Ungültige Strassenadresse');
    }

    if (!address.postalCode || !this.validatePostalCode(address.postalCode)) {
      errors.push('Ungültige Postleitzahl');
    }

    if (!address.city || !this.validateCity(address.city)) {
      errors.push('Ungültiger Ortsname');
    }

    if (address.country && address.country.toLowerCase() !== 'schweiz' && address.country.toLowerCase() !== 'switzerland' && address.country.toLowerCase() !== 'ch') {
      errors.push('Nur Schweizer Adressen werden akzeptiert');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Extract and validate contact information from a string
   */
  static extractContactInfo(text: string): {
    emails: string[];
    phones: string[];
  } {
    const emailRegex = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
    const phoneRegex = /(\+41\s?)?(\(0\)\s?)?[0-9]{2,3}\s?[0-9]{3}\s?[0-9]{2}\s?[0-9]{2}/g;

    const emails = (text.match(emailRegex) || []).filter(email => this.validateEmail(email));
    const phones = (text.match(phoneRegex) || []).filter(phone => this.validatePhoneNumber(phone).isValid);

    return { emails, phones };
  }

  /**
   * Sanitize and validate input for Swiss data
   */
  static sanitizeSwissInput(input: string, type: 'name' | 'address' | 'city' | 'postalCode' | 'phone' | 'email'): string {
    if (!input) return '';

    let sanitized = input.trim();

    switch (type) {
      case 'name':
      case 'city':
        // Remove excessive spaces and special characters
        sanitized = sanitized.replace(/\s+/g, ' ').replace(/[^a-zA-ZäöüÄÖÜß\s\-']/g, '');
        break;

      case 'address':
        // Keep numbers and common address characters
        sanitized = sanitized.replace(/\s+/g, ' ').replace(/[^a-zA-ZäöüÄÖÜß0-9\s\-'.,/]/g, '');
        break;

      case 'postalCode':
        // Keep only digits
        sanitized = sanitized.replace(/[^\d]/g, '');
        break;

      case 'phone':
        // Keep digits, spaces, parentheses, hyphens, and plus sign
        sanitized = sanitized.replace(/[^\d\s\-\(\)\+]/g, '');
        break;

      case 'email':
        // Keep email-valid characters and convert to lowercase
        sanitized = sanitized.toLowerCase().replace(/[^\w@.\-]/g, '');
        break;
    }

    return sanitized;
  }
}