export const RESEND_COOLDOWN_SECONDS = 45;
export const OTP_LENGTH = 6;

/** Keeps only ASCII digits and caps the code at OTP_LENGTH characters. */
export function sanitizeOtpInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, OTP_LENGTH);
}

/** A valid OTP is exactly OTP_LENGTH ASCII digits (leading zeros allowed). */
export function isValidOtp(value: string): boolean {
  return /^\d{6}$/.test(value);
}
