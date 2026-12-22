export const MAIL_SENDER = 'MAIL_SENDER';

export type SendLinkEmailInput = {
  to: string;
  url: string;
};

export interface MailSender {
  sendVerificationEmail(input: SendLinkEmailInput): Promise<void>;
  sendPasswordResetEmail(input: SendLinkEmailInput): Promise<void>;
}
