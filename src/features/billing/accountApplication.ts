import type { AccountApplication } from './paymentTermsTypes';

/** The 30-day account application form, validated as the portal does. */

export type ApplicationForm = {
  legalName: string;
  abn: string;
  accountsEmail: string;
  accountsPhone: string;
  poRequired: boolean;
  notes: string;
};

export type ApplicationErrors = Partial<Record<keyof ApplicationForm, string>>;

export const EMPTY_APPLICATION: ApplicationForm = {
  legalName: '',
  abn: '',
  accountsEmail: '',
  accountsPhone: '',
  poRequired: false,
  notes: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9 +()-]{8,20}$/;

export function validateApplication(form: ApplicationForm): ApplicationErrors {
  const errors: ApplicationErrors = {};
  if (!form.legalName.trim()) errors.legalName = 'Enter the legal name';
  if (!/^\d{11}$/.test(form.abn.replace(/\s/g, ''))) errors.abn = 'Enter an 11-digit ABN';
  if (!EMAIL.test(form.accountsEmail.trim())) errors.accountsEmail = 'Enter a valid email';
  if (!PHONE.test(form.accountsPhone.trim()))
    errors.accountsPhone = 'Enter 8–20 digits, spaces, +, ( ) or -';
  return errors;
}

/** The request body: trimmed, ABN without spaces, empty notes as null. */
export function applicationBody(form: ApplicationForm): AccountApplication {
  const notes = form.notes.trim();
  return {
    legalName: form.legalName.trim(),
    abn: form.abn.replace(/\s/g, ''),
    accountsEmail: form.accountsEmail.trim(),
    accountsPhone: form.accountsPhone.trim(),
    poRequired: form.poRequired,
    notes: notes || null,
  };
}
