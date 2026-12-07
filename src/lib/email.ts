// Abstract email sender - supports Resend via env, logs to console in dev

export interface EmailParams {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(params: EmailParams): Promise<void> {
  const resendApiKey = process.env.RESEND_API_KEY;

  if (!resendApiKey) {
    // Dev mode: log to console
    console.log("📧 [DEV MODE - Email would be sent]");
    console.log(`To: ${params.to}`);
    console.log(`Subject: ${params.subject}`);
    console.log(`Text:\n${params.text}`);
    if (params.html) {
      console.log(`HTML:\n${params.html}`);
    }
    return;
  }

  // Production: send via Resend
  const fromEmail = process.env.FROM_EMAIL || "noreply@playsunsetpark.com";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Resend API error: ${error}`);
    }
  } catch (error) {
    console.error("Failed to send email:", error);
    throw error;
  }
}

export async function sendMagicLink(email: string, magicLinkUrl: string): Promise<void> {
  const text = `
Hello!

Click the link below to sign in to your Sunset Park account:

${magicLinkUrl}

This link expires in 1 hour.

---
Sunset Park - playsunsetpark.com
`.trim();

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #d97706; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h2>Sunset Park - Sign In Link</h2>
    <p>Hello!</p>
    <p>Click the button below to sign in to your Sunset Park account:</p>
    <a href="${magicLinkUrl}" class="button">Sign In</a>
    <p>Or copy and paste this link in your browser:</p>
    <p><code>${magicLinkUrl}</code></p>
    <p>This link expires in 1 hour.</p>
    <div class="footer">
      Sunset Park - playsunsetpark.com
    </div>
  </div>
</body>
</html>
`.trim();

  await sendEmail({
    to: email,
    subject: "Sunset Park - Sign in link",
    text,
    html,
  });
}

/**
 * Inbox that receives the email: `ana+1@` and `ana+2@` go to the same place, and in
 * Gmail dots don't count. Only for rate limiting; registration uses the typed address.
 */
export function inboxKey(email: string): string {
  const [local, domain] = [email.slice(0, email.lastIndexOf("@")), email.slice(email.lastIndexOf("@") + 1)];
  let user = local.split("+")[0];
  if (domain === "gmail.com" || domain === "googlemail.com") user = user.replace(/\./g, "");
  return `${user}@${domain === "googlemail.com" ? "gmail.com" : domain}`;
}
