export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

type AuthEmailContent = {
  subject: string;
  preview: string;
  heading: string;
  body: string;
  buttonLabel: string;
  expiry: string;
  ignore: string;
  url: string;
};

export function renderConfirmEmail(url: string): RenderedEmail {
  return renderAuthEmail({
    subject: 'Confirm your Elevate email',
    preview: 'Confirm your email to finish creating your Elevate account.',
    heading: 'Confirm your email address',
    body: 'Confirm your email to finish creating your Elevate account.',
    buttonLabel: 'Confirm email address',
    expiry: 'This link expires in 24 hours.',
    ignore: 'If you did not create an Elevate account, ignore this email.',
    url,
  });
}

export function renderResetPasswordEmail(url: string): RenderedEmail {
  return renderAuthEmail({
    subject: 'Reset your Elevate password',
    preview: 'Use this link to choose a new Elevate password.',
    heading: 'Reset your password',
    body: 'Use this link to choose a new Elevate password.',
    buttonLabel: 'Reset password',
    expiry: 'This link expires in 1 hour.',
    ignore: 'If you did not request a reset, ignore this email.',
    url,
  });
}

function renderAuthEmail(content: AuthEmailContent): RenderedEmail {
  const safeUrl = escapeHtml(content.url);

  return {
    subject: content.subject,
    html: `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:0;background:#faf9fc;color:#1a1c1e;font-family:Poppins,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(content.preview)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9fc;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
            <tr>
              <td style="font-family:Fredoka,Arial,sans-serif;font-size:28px;font-weight:600;color:#6d28d9;padding-bottom:24px;">
                Elevate
              </td>
            </tr>
            <tr>
              <td style="font-size:22px;font-weight:600;padding-bottom:12px;">${escapeHtml(content.heading)}</td>
            </tr>
            <tr>
              <td style="font-size:16px;line-height:24px;color:#4a4455;padding-bottom:24px;">${escapeHtml(content.body)}</td>
            </tr>
            <tr>
              <td style="padding-bottom:24px;">
                <a href="${safeUrl}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px;">
                  ${escapeHtml(content.buttonLabel)}
                </a>
              </td>
            </tr>
            <tr>
              <td style="font-size:14px;line-height:22px;color:#4a4455;padding-bottom:16px;">
                If the button does not work, copy and paste this link into your browser:<br />
                <a href="${safeUrl}" style="color:#6d28d9;word-break:break-all;">${safeUrl}</a>
              </td>
            </tr>
            <tr>
              <td style="font-size:14px;line-height:22px;color:#4a4455;padding-bottom:8px;">${escapeHtml(content.expiry)}</td>
            </tr>
            <tr>
              <td style="font-size:14px;line-height:22px;color:#4a4455;padding-bottom:24px;">${escapeHtml(content.ignore)}</td>
            </tr>
            <tr>
              <td style="font-size:12px;line-height:18px;color:#4a4455;border-top:1px solid #e5e7eb;padding-top:16px;">
                Elevate will not ask for a password by email.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: [
      'Elevate',
      '',
      content.heading,
      content.body,
      '',
      `${content.buttonLabel}: ${content.url}`,
      '',
      content.expiry,
      content.ignore,
      '',
      'Elevate will not ask for a password by email.',
    ].join('\n'),
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
