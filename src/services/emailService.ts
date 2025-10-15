import nodemailer from 'nodemailer';

type EmailOptions = {
  to: string;
  subject: string;
  html: string;
};

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false') === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    console.warn('[email] SMTP credentials not configured; emails disabled');
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
  }

  return transporter;
}

async function sendMail({ to, subject, html }: EmailOptions): Promise<void> {
  const tx = getTransporter();
  if (!tx) return; // silently skip if not configured

  const from = process.env.EMAIL_FROM || process.env.SMTP_USER!;
  await tx.sendMail({ from, to, subject, html });
}

function fmtDate(d: Date): string {
  return new Date(d).toLocaleString();
}

export const EmailService = {
  async bookingConfirmed(params: {
    to: string;
    resourceName: string;
    startTime: Date;
    endTime: Date;
  }): Promise<void> {
    const { to, resourceName, startTime, endTime } = params;
    const subject = `Booking confirmed: ${resourceName}`;
    const html = `
      <h2>Booking Confirmed</h2>
      <p>Your booking is confirmed for <strong>${resourceName}</strong>.</p>
      <p><strong>When:</strong> ${fmtDate(startTime)} - ${fmtDate(endTime)}</p>
      <p>If you need to cancel, please do so from your dashboard.</p>
    `;
    await sendMail({ to, subject, html });
  },

  async waitlistPromoted(params: {
    to: string;
    resourceName: string;
    startTime: Date;
    endTime: Date;
    previousPosition: number;
  }): Promise<void> {
    const { to, resourceName, startTime, endTime, previousPosition } = params;
    const subject = `You're in! Waitlist promotion for ${resourceName}`;
    const html = `
      <h2>Waitlist Promotion</h2>
      <p>Good news! You've been promoted from the waitlist for <strong>${resourceName}</strong>.</p>
      <p><strong>When:</strong> ${fmtDate(startTime)} - ${fmtDate(endTime)}</p>
      <p>Previous waitlist position: ${previousPosition}</p>
    `;
    await sendMail({ to, subject, html });
  },

  async bookingCancelled(params: {
    to: string;
    resourceName: string;
    startTime: Date;
    endTime: Date;
  }): Promise<void> {
    const { to, resourceName, startTime, endTime } = params;
    const subject = `Booking cancelled: ${resourceName}`;
    const html = `
      <h2>Booking Cancelled</h2>
      <p>Your booking for <strong>${resourceName}</strong> has been cancelled.</p>
      <p><strong>When:</strong> ${fmtDate(startTime)} - ${fmtDate(endTime)}</p>
    `;
    await sendMail({ to, subject, html });
  },
};
