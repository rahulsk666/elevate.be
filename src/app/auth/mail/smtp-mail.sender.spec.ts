import { Logger, ServiceUnavailableException } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { SmtpMailSender } from './smtp-mail.sender';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(),
  },
}));

describe('SmtpMailSender', () => {
  const sendMail = jest.fn();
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
      url: 'http://localhost:5173/verify-email?token=abc',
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
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Elevate <noreply@example.com>',
        to: 'ada@example.com',
        subject: 'Verify your Elevate email',
      }),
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
