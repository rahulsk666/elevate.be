import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import mailConfig from 'src/config/mail.config';
import { MailSender, SendOtpEmailInput } from './mail-sender';

@Injectable()
export class EdgeMailSender implements MailSender {
  private readonly logger = new Logger(EdgeMailSender.name);

  constructor(
    @Inject(mailConfig.KEY)
    private readonly config: ConfigType<typeof mailConfig>,
  ) {}

  async sendOtpEmail(input: SendOtpEmailInput): Promise<void> {
    if (!this.config.functionUrl || !this.config.functionSecret) {
      throw new ServiceUnavailableException('Mail delivery is not configured');
    }

    let response: Response;
    try {
      response = await fetch(this.config.functionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-mail-function-secret': this.config.functionSecret,
        },
        body: JSON.stringify({
          to: input.to,
          otp: input.otp,
          purpose: input.purpose,
        }),
      });
    } catch {
      this.logger.error('OTP email request failed');
      throw new ServiceUnavailableException('Could not send email');
    }

    if (!response.ok) {
      this.logger.error(`OTP email request failed with ${response.status}`);
      throw new ServiceUnavailableException('Could not send email');
    }
  }
}
