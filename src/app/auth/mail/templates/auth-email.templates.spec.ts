import {
  renderConfirmEmail,
  renderResetPasswordEmail,
} from './auth-email.templates';

describe('auth email templates', () => {
  it('renders the confirm email with expiry, button, and escaped url', () => {
    const url = 'http://localhost:5173/verify-email?token=abc&next=<script>"\'';
    const email = renderConfirmEmail(url);

    expect(email.subject).toBe('Confirm your Elevate email');
    expect(email.html).toContain('Confirm email address');
    expect(email.html).toContain('This link expires in 24 hours');
    expect(email.html).toContain(
      'If you did not create an Elevate account, ignore this email',
    );
    expect(email.html).toContain(
      'Elevate will not ask for a password by email',
    );
    expect(email.html).toContain(
      'http://localhost:5173/verify-email?token=abc&amp;next=&lt;script&gt;&quot;&#39;',
    );
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain(url);
    expect(email.text).toContain('This link expires in 24 hours');
  });

  it('renders the reset email with expiry, button, and escaped url', () => {
    const url = 'http://localhost:5173/reset-password?token=abc&x=1';
    const email = renderResetPasswordEmail(url);

    expect(email.subject).toBe('Reset your Elevate password');
    expect(email.html).toContain('Reset password');
    expect(email.html).toContain('This link expires in 1 hour');
    expect(email.html).toContain(
      'If you did not request a reset, ignore this email',
    );
    expect(email.html).toContain(
      'Elevate will not ask for a password by email',
    );
    expect(email.html).toContain(
      'http://localhost:5173/reset-password?token=abc&amp;x=1',
    );
    expect(email.text).toContain(url);
    expect(email.text).toContain('This link expires in 1 hour');
  });
});
