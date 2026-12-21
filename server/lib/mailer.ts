import fs from "fs";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

function getFromAddress(): string | null {
  return process.env.EMAIL_FROM || null;
}

/**
 * How account emails (password reset) leave the server:
 *  - EMAIL_OUTBOX_FILE set  -> appended to that file as JSON lines, nothing is sent.
 *    Used by the automated tests and for local development.
 *  - SENDGRID_API_KEY + EMAIL_FROM set -> sent through SendGrid.
 *  - otherwise -> not sent; isEmailConfigured() is false and callers say so.
 */
export function isEmailConfigured(): boolean {
  if (process.env.EMAIL_OUTBOX_FILE) return true;
  return Boolean(process.env.SENDGRID_API_KEY && getFromAddress());
}

export async function sendEmail(message: OutgoingEmail): Promise<boolean> {
  const outbox = process.env.EMAIL_OUTBOX_FILE;
  if (outbox) {
    fs.appendFileSync(outbox, JSON.stringify({ ...message, at: new Date().toISOString() }) + "\n");
    return true;
  }

  const from = getFromAddress();
  if (!process.env.SENDGRID_API_KEY || !from) {
    console.warn("[mailer] Email is not configured (SENDGRID_API_KEY and EMAIL_FROM). Message not sent.");
    return false;
  }

  const mod = await import("@sendgrid/mail");
  const sgMail = mod.default;
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  await sgMail.send({ to: message.to, from, subject: message.subject, text: message.text });
  return true;
}

export function getAppBaseUrl(): string {
  const raw = process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 5000}`;
  return raw.replace(/\/+$/, "");
}
