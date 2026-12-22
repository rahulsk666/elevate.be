export const OTP_PURPOSES = ['verify_email', 'reset_password'] as const;

export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export type EmailOtpRecord = {
  id: string;
  userId: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: Date;
  attemptCount: number;
  consumedAt: Date | null;
  createdAt: Date;
};
