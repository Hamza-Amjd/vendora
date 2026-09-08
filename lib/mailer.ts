import nodemailer from "nodemailer";

const host = process.env.SMTP_HOST;
const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : undefined;
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const from = process.env.SMTP_FROM || `no-reply@${process.env.NEXT_PUBLIC_APP_HOST || "example.com"}`;

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!host || !port || !user || !pass) {
    // Fallback to ethereal-like test account when not configured (useful in dev)
    transporter = nodemailer.createTransport({
      jsonTransport: true,
    });
  } else {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass,
      },
    });
  }

  return transporter;
}

export async function sendMail(to: string | string[], subject: string, html: string, text?: string) {
  const t = getTransporter();

  const info = await t.sendMail({
    from,
    to,
    subject,
    html,
    text,
  } as any);

  // If using jsonTransport, log the message for dev visibility
  if ((info as any).message) {
    console.log("mailer info:", info);
  }

  return info;
}

export default sendMail;
