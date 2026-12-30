import nodemailer from 'nodemailer';

import { envConfig } from '../configs/env';
import { CircuitBreakerOpenError, getCircuitBreaker } from '../utils/circuitBreaker';

const smtpBreaker = getCircuitBreaker('smtp-email', {
  callTimeoutMs: 15_000,
  failureThreshold: 3,
  resetTimeoutMs: 45_000,
});

const sendEmail = async (email: string, subject: string, htmlContent: string): Promise<void> => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USERNAME, EMAIL_PASSWORD } = envConfig;

  if (!EMAIL_HOST?.trim() || !EMAIL_USERNAME?.trim() || !EMAIL_PASSWORD?.trim()) {
    throw new Error('Email service is not connected: SMTP configuration is missing.');
  }

  try {
    const transporter = nodemailer.createTransport({
      host: EMAIL_HOST,
      port: EMAIL_PORT,
      secure: Number(EMAIL_PORT) === 465,
      auth: {
        user: EMAIL_USERNAME,
        pass: EMAIL_PASSWORD,
      },
      tls: {
        rejectUnauthorized: false,
      },
      debug: true,
      connectionTimeout: 30000,
      socketTimeout: 30000,
    });

    const mailOptions = {
      from: `"The One Branding" <no-reply@theonebranding.com>`,
      to: email,
      subject: subject,
      html: htmlContent,
    };

    await smtpBreaker.execute(() => transporter.sendMail(mailOptions));
  } catch (error) {
    if (error instanceof CircuitBreakerOpenError) {
      throw error;
    }
    const raw = error instanceof Error ? error.message : 'Unknown error';
    if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|ECONNRESET/i.test(raw)) {
      throw new Error(`Email service is not connected: unable to reach SMTP server (${raw})`);
    }
    if (/EAUTH|Invalid login|535/i.test(raw)) {
      throw new Error(`Email authentication failed: check SMTP username and password (${raw})`);
    }
    throw new Error(`Email could not be sent: ${raw}`);
  }
};

export default sendEmail;
