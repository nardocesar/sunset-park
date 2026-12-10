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

export interface PurchaseDeliveryParams {
  to: string;
  url: string;
  founderNumber: number | null;
  lang: "pt" | "en";
  days: number;
  siteUrl: string;
}

/** Entrega do Pacote Fundador: escrito aqui, sem template no painel da Resend. */
export async function sendPurchaseDelivery(p: PurchaseDeliveryParams): Promise<void> {
  const pt = p.lang === "pt";
  const founder = p.founderNumber ? (pt ? ` Você é o Fundador #${p.founderNumber}.` : ` You are Founder #${p.founderNumber}.`) : "";
  const subject = pt ? "Seu Pacote Fundador está ativo" : "Your Founder Pack is active";
  const lines = pt
    ? [
        "Obrigado por apoiar o Sunset Park!",
        `Seu Pacote Fundador já está na sua conta (este e-mail).${founder}`,
        "Abra o link abaixo para entrar e usar os chapéus, cores e o rastro:",
        p.url,
        `O link vale ${p.days} dias e funciona uma vez. Depois disso, entre em ${p.siteUrl} com este e-mail e peça um novo link.`,
        "Reembolso em até 7 dias: responda este e-mail ou escreva para contato@playsunsetpark.com.",
      ]
    : [
        "Thanks for supporting Sunset Park!",
        `Your Founder Pack is on your account (this email).${founder}`,
        "Open the link below to sign in and use your hats, colors and trail:",
        p.url,
        `The link is valid for ${p.days} days and works once. After that, sign in at ${p.siteUrl} with this email to get a new link.`,
        "7-day refunds: reply to this email or write to contato@playsunsetpark.com.",
      ];
  const text = [...lines, "", "---", "Sunset Park - playsunsetpark.com"].join("\n\n");
  const cta = pt ? "Entrar e jogar" : "Sign in and play";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="font-family:sans-serif;line-height:1.6;color:#333">
<div style="max-width:600px;margin:0 auto;padding:20px">
<h2>${subject}</h2>
<p>${lines[0]}</p>
<p>${lines[1]}</p>
<p><a href="${p.url}" style="display:inline-block;padding:12px 24px;background:#d97706;color:#fff;text-decoration:none;border-radius:4px">${cta}</a></p>
<p style="font-size:13px;color:#666">${lines[4]}</p>
<p style="font-size:13px;color:#666">${lines[5]}</p>
<div style="margin-top:40px;padding-top:20px;border-top:1px solid #ddd;font-size:12px;color:#666">Sunset Park - playsunsetpark.com</div>
</div></body></html>`;
  await sendEmail({ to: p.to, subject, text, html });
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

export interface OwnerNotificationParams {
  eventType: "payment" | "refund" | "dispute_opened" | "dispute_won" | "dispute_lost";
  amountCents: number;
  currency: string;
  provider: "stripe" | "abacatepay";
  playerEmail: string;
  passGrantError?: string;
}

export async function sendOwnerNotification(params: OwnerNotificationParams): Promise<void> {
  const ownerEmail = process.env.OWNER_NOTIFY_EMAIL;

  if (!ownerEmail) {
    console.warn("OWNER_NOTIFY_EMAIL is not set - skipping owner notification");
    return;
  }

  const amount = (params.amountCents / 100).toFixed(2);

  // Event-specific emoji, name, status
  let eventEmoji: string;
  let eventName: string;
  let statusLine: string;
  let statusClass: "success" | "error" | "warning";

  switch (params.eventType) {
    case "payment":
      eventEmoji = "💰";
      eventName = "Payment Received";
      if (params.passGrantError) {
        statusLine = `❌ Sunset Pass grant failed: ${params.passGrantError}`;
        statusClass = "error";
      } else {
        statusLine = "✅ Sunset Pass granted";
        statusClass = "success";
      }
      break;
    case "refund":
      eventEmoji = "↩️";
      eventName = "Refund Processed";
      statusLine = "🔓 Sunset Pass revoked (refunded)";
      statusClass = "warning";
      break;
    case "dispute_opened":
      eventEmoji = "⚠️";
      eventName = "Dispute Filed";
      statusLine = "🔓 Sunset Pass revoked (dispute)";
      statusClass = "warning";
      break;
    case "dispute_won":
      eventEmoji = "✅";
      eventName = "Dispute Won";
      statusLine = "🔒 Sunset Pass restored";
      statusClass = "success";
      break;
    case "dispute_lost":
      eventEmoji = "❌";
      eventName = "Dispute Lost";
      statusLine = "🔓 Sunset Pass remains revoked";
      statusClass = "error";
      break;
  }

  const text = `
${eventEmoji} ${eventName}

Amount: ${params.currency} ${amount}
Provider: ${params.provider}
Player: ${params.playerEmail}

${statusLine}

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
    .header { font-size: 20px; font-weight: bold; margin-bottom: 20px; }
    .details { background: #f5f5f5; padding: 15px; border-radius: 4px; margin: 20px 0; }
    .detail-row { margin: 8px 0; }
    .label { font-weight: bold; display: inline-block; min-width: 100px; }
    .status { padding: 10px; border-radius: 4px; margin-top: 20px; }
    .status.success { background: #d1fae5; color: #065f46; }
    .status.error { background: #fee2e2; color: #991b1b; }
    .status.warning { background: #fef3c7; color: #92400e; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">${eventEmoji} ${eventName}</div>
    <div class="details">
      <div class="detail-row"><span class="label">Amount:</span> ${params.currency} ${amount}</div>
      <div class="detail-row"><span class="label">Provider:</span> ${params.provider}</div>
      <div class="detail-row"><span class="label">Player:</span> ${params.playerEmail}</div>
    </div>
    <div class="status ${statusClass}">
      ${statusLine}
    </div>
    <div class="footer">
      Sunset Park - playsunsetpark.com
    </div>
  </div>
</body>
</html>
`.trim();

  await sendEmail({
    to: ownerEmail,
    subject: `Sunset Park: ${eventName} - ${params.currency} ${amount}`,
    text,
    html,
  });
}
