import { Logger, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { SmtpMailSender } from './smtp-mail.sender';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(),
  },
}));

type SmtpMessage = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};

describe('SmtpMailSender', () => {
  const sendMail = jest.fn<Promise<{ messageId: string }>, [SmtpMessage]>();
  const createTransport = nodemailer.createTransport as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    sendMail.mockResolvedValue({ messageId: 'test' });
    createTransport.mockReturnValue({ sendMail });
  });

  it('sends through Brevo SMTP on port 587', async () => {
    const sender = new SmtpMailSender({
      host: 'smtp-relay.brevo.com',
      port: 587,
      user: 'smtp-user',
      pass: 'smtp-key',
      from: 'Elevate <noreply@example.com>',
      frontendUrl: 'http://localhost:5173',
    });

    await sender.sendVerificationEmail({
      to: 'ada@example.com',
      url: 'http://localhost:5173/verify-email?token=abc&next=1',
    });

    expect(createTransport).toHaveBeenCalledWith({
      host: 'smtp-relay.brevo.com',
      port: 587,
      secure: false,
      requireTLS: true,
      auth: {
        user: 'smtp-user',
        pass: 'smtp-key',
      },
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const verificationMail = sendMail.mock.calls[0][0];
    expect(verificationMail.from).toBe('Elevate <noreply@example.com>');
    expect(verificationMail.to).toBe('ada@example.com');
    expect(verificationMail.subject).toBe('Confirm your Elevate email');
    expect(verificationMail.html).toContain('Confirm email address');
    expect(verificationMail.html).toContain('This link expires in 24 hours');
    expect(verificationMail.html).toContain(
      'http://localhost:5173/verify-email?token=abc&amp;next=1',
    );
    expect(verificationMail.text).toContain(
      'http://localhost:5173/verify-email?token=abc&next=1',
    );
  });

  it('sends the reset template through Brevo SMTP', async () => {
    const sender = new SmtpMailSender({
      host: 'smtp-relay.brevo.com',
      port: 587,
      user: 'smtp-user',
      pass: 'smtp-key',
      from: 'Elevate <noreply@example.com>',
      frontendUrl: 'http://localhost:5173',
    });

    await sender.sendPasswordResetEmail({
      to: 'ada@example.com',
      url: 'http://localhost:5173/reset-password?token=abc&next=1',
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const resetMail = sendMail.mock.calls[0][0];
    expect(resetMail.from).toBe('Elevate <noreply@example.com>');
    expect(resetMail.to).toBe('ada@example.com');
    expect(resetMail.subject).toBe('Reset your Elevate password');
    expect(resetMail.html).toContain('Reset password');
    expect(resetMail.html).toContain('This link expires in 1 hour');
    expect(resetMail.html).toContain(
      'http://localhost:5173/reset-password?token=abc&amp;next=1',
    );
    expect(resetMail.text).toContain(
      'http://localhost:5173/reset-password?token=abc&next=1',
    );
  });

  it('does not open an SMTP connection when mail is unconfigured outside production', async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'test';
    const logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const sender = new SmtpMailSender({
      host: 'smtp-relay.brevo.com',
      port: 587,
      user: '',
      pass: '',
      from: '',
      frontendUrl: 'http://localhost:5173',
    });

    await sender.sendPasswordResetEmail({
      to: 'ada@example.com',
      url: 'http://localhost:5173/reset-password?token=abc',
    });

    expect(createTransport).not.toHaveBeenCalled();
    process.env.NODE_ENV = previousEnv;
    logSpy.mockRestore();
  });

  it('rejects unconfigured mail in production', async () => {
    const previousEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const sender = new SmtpMailSender({
      host: 'smtp-relay.brevo.com',
      port: 587,
      user: '',
      pass: '',
      from: '',
      frontendUrl: 'http://localhost:5173',
    });

    await expect(
      sender.sendVerificationEmail({
        to: 'ada@example.com',
        url: 'http://localhost:5173/verify-email?token=abc',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(createTransport).not.toHaveBeenCalled();
    process.env.NODE_ENV = previousEnv;
  });
});
