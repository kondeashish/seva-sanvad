import { z } from 'zod';
import { CONSTANTS } from '@seva-sanvad/shared';

/**
 * Reusable, i18n-aware Zod field builders so validation rules live in one place
 * and stay consistent across every form. Pass a next-intl translator scoped to
 * the `validation` namespace, e.g. `const tv = useTranslations('validation')`.
 *
 * Rules mirror the backend (`express-validator` + `shared/src/types/validation.ts`)
 * so the client and server agree.
 */

// Loosely typed next-intl translator (messages are not key-augmented in this project).
export type ValidationT = (key: string, values?: Record<string, string | number>) => string;

const { INDIAN_MOBILE_REGEX } = CONSTANTS;

// Kiosk IDs look like `ASSK-AB-001` — uppercase letters/digits with dashes.
export const KIOSK_ID_REGEX = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

/** Required free-text name: trimmed, 2–100 chars by default. */
export const nameField = (t: ValidationT, { min = 2, max = 100 } = {}) =>
  z
    .string()
    .trim()
    .min(min, t('minLength', { min }))
    .max(max, t('maxLength', { max }));

/** Required email address. */
export const emailField = (t: ValidationT) =>
  z.string().trim().min(1, t('required')).email(t('invalidEmail'));

/** Optional email — empty string or undefined are allowed, otherwise must be valid. */
export const optionalEmailField = (t: ValidationT) =>
  z.string().email(t('invalidEmail')).optional().or(z.literal(''));

/** Indian mobile: 10 digits starting 6–9. */
export const mobileField = (t: ValidationT) =>
  z.string().trim().regex(INDIAN_MOBILE_REGEX, t('invalidMobile'));

/** A required <Select> value (non-empty). Pass a message key for a specific prompt. */
export const requiredSelect = (t: ValidationT, messageKey = 'selectOption') =>
  z.string().min(1, t(messageKey));

/** Required trimmed text with configurable bounds. min===1 shows the generic "required" message. */
export const requiredText = (
  t: ValidationT,
  { min = 1, max = 200 }: { min?: number; max?: number } = {}
) =>
  z
    .string()
    .trim()
    .min(min, min <= 1 ? t('required') : t('minLength', { min }))
    .max(max, t('maxLength', { max }));

/** Optional short code (e.g. district/taluka code). */
export const codeField = (t: ValidationT, max = 20) =>
  z.string().trim().max(max, t('maxLength', { max })).optional().or(z.literal(''));

/** Required kiosk ID matching the ASSK pattern. */
export const kioskIdField = (t: ValidationT) =>
  z
    .string()
    .trim()
    .min(1, t('required'))
    .regex(KIOSK_ID_REGEX, t('kioskId'));

/** Required latitude: numeric string within [-90, 90]. */
export const latitudeField = (t: ValidationT) =>
  z
    .string()
    .trim()
    .min(1, t('required'))
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= -90 && n <= 90;
    }, t('invalidLatitude'));

/** Required longitude: numeric string within [-180, 180]. */
export const longitudeField = (t: ValidationT) =>
  z
    .string()
    .trim()
    .min(1, t('required'))
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= -180 && n <= 180;
    }, t('invalidLongitude'));
