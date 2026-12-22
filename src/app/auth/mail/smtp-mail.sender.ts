import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import nodemailer from 'nodemailer';
import mailConfig from 'src/config/mail.config';
import { MailSender, SendLinkEmailInput } from './mail-sender';

@Injectable()
export class SmtpMailSender implements MailSender {
  private readonly logger = new Logger(SmtpMailSender.name);

  constructor(
    @Inject(mailConfig.KEY)
    private readonly config: ConfigType<typeof mailConfig>,
  ) {}

  sendVerificationEmail(input: SendLinkEmailInput): Promise<void> {
    return this.send({
      ...input,
      subject: 'Verify your Elevate email',
      html: `<p>Confirm your email to finish creating your Elevate account.</p><p><a href="${input.url}">Verify email</a></p>`,
    });
  }

  sendPasswordResetEmail(input: SendLinkEmailInput): Promise<void> {
    return this.send({
      ...input,
      subject: 'Reset your Elevate password',
      html: `<p>Use this link to choose a new Elevate password.</p><p><a href="${input.url}">Reset password</a></p>`,
    });
  }

  private async send(
    input: SendLinkEmailInput & { subject: string; html: string },
  ) {
    if (!this.config.user || !this.config.pass || !this.config.from) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException(
          'Mail delivery is not configured',
        );
      }
      this.logger.log(`Mail not configured. ${input.subject}: ${input.url}`);
      return;
    }

    const transport = nodemailer.createTransport({
      host: this.config.host,
      port: this.config.port,
      secure: false,
      requireTLS: true,
      auth: {
        user: this.config.user,
        pass: this.config.pass,
      },
    });

    try {
      await transport.sendMail({
        from: this.config.from,
        to: input.to,
        subject: input.subject,
        html: input.html,
      });
    } catch {
      this.logger.error('SMTP email request failed');
      throw new ServiceUnavailableException('Could not send email');
    }
  }
}
