import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mailer";
import { getTenantSecrets } from "@/lib/platform/tenants";
import { requireTenantContext, withCors } from "@/lib/tenant-context";

export async function POST(req: NextRequest) {
    try {
        const { ctx, error } = await requireTenantContext(req);
        if (error) return error;
        const body = await req.json();
        const { name, email, phone, subject, message } = body;

        if (!name || !email || !message) {
            return NextResponse.json(
                { error: "Name, email, and message are required." },
                { status: 400 }
            );
        }

        // Prepare email content
        const mailSubject = `New Contact Form Submission: ${subject || "No Subject"}`;
        const mailText = `
Name: ${name}
Email: ${email}
Phone: ${phone || "N/A"}
Subject: ${subject || "N/A"}

Message:
${message}
    `;

        const mailHtml = `
      <h2>New Contact Form Submission</h2>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Phone:</strong> ${phone || "N/A"}</p>
      <p><strong>Subject:</strong> ${subject || "N/A"}</p>
      <br/>
      <h3>Message:</h3>
      <p>${message.replace(/\n/g, "<br>")}</p>
    `;

        // Send email to admin (using the SMTP_USER as receiver/admin email)
        // You can change the 'to' address if you have a specific admin email env var
        const adminEmail = getTenantSecrets(ctx.tenant).smtpUser;

        if (!adminEmail) {
            console.error(`[contact] ${ctx.tenant.slug}: no SMTP user configured`);
            return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
        }

        await sendMail(ctx.tenant, adminEmail, mailSubject, mailHtml, mailText);

        return NextResponse.json({ success: true, message: "Message sent successfully" });
    } catch (error) {
        console.error("Error sending contact email:", error);
        return NextResponse.json(
            { error: "Failed to send message." },
            { status: 500 }
        );
    }
}
