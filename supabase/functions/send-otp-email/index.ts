import nodemailer from 'npm:nodemailer@^9';

type OtpPurpose = 'verify_email' | 'reset_password';

type SendOtpBody = {
  to?: string;
  otp?: string;
  purpose?: OtpPurpose;
};

const corsHeaders = {
  'Content-Type': 'application/json',
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const expectedSecret = Deno.env.get('MAIL_FUNCTION_SECRET') ?? '';
  const providedSecret = req.headers.get('x-mail-function-secret') ?? '';
  if (!expectedSecret || providedSecret !== expectedSecret) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: SendOtpBody;
  try {
    body = (await req.json()) as SendOtpBody;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const to = body.to?.trim() ?? '';
  const otp = body.otp?.trim() ?? '';
  const purpose = body.purpose;
  if (!to || !/^\d{6}$/.test(otp) || !isPurpose(purpose)) {
    return Response.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const hostname = Deno.env.get('SMTP_HOSTNAME') ?? 'smtp.gmail.com';
  const port = Number(Deno.env.get('SMTP_PORT') ?? '465');
  const username = Deno.env.get('SMTP_USERNAME') ?? '';
  const password = Deno.env.get('SMTP_PASSWORD') ?? '';
  const from = Deno.env.get('SMTP_FROM') ?? username;

  if (!username || !password || !from) {
    return Response.json(
      { error: 'SMTP is not configured' },
      { status: 503, headers: corsHeaders },
    );
  }

  const copy = messageFor(purpose, otp);
  const transport = nodemailer.createTransport({
    host: hostname,
    port,
    secure: port === 465,
    auth: {
      user: username,
      pass: password,
    },
  });

  try {
    await transport.sendMail({
      from,
      to,
      subject: copy.subject,
      text: copy.text,
    });
  } catch {
    return Response.json({ error: 'Could not send email' }, { status: 502 });
  }

  return Response.json({ ok: true });
});

function isPurpose(value: unknown): value is OtpPurpose {
  return value === 'verify_email' || value === 'reset_password';
}

function messageFor(purpose: OtpPurpose, otp: string) {
  if (purpose === 'reset_password') {
    return {
      subject: 'Reset your Elevate password',
      text: `Your Elevate password reset code is ${otp}. It expires in 10 minutes.`,
    };
  }
  return {
    subject: 'Verify your Elevate email',
    text: `Your Elevate verification code is ${otp}. It expires in 10 minutes.`,
  };
}
