import nodemailer from "npm:nodemailer@^9";

const htmlEntities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "'": "&#39;",
  '"': "&quot;",
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character] ?? character);
}

export type SendWelcomeEmailParams = {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
  recipient: string;
  fullName: string;
  mutuelleName: string;
  portalLink: string;
  phone?: string;
  temporaryCode?: string;
  comment?: string;
  subject?: string;
  trialDays?: number;
  trialMessage?: string;
  ctaText?: string;
  ctaLink?: string;
};

export async function sendWelcomeEmail({
  host,
  port,
  user,
  password,
  from,
  recipient,
  fullName,
  mutuelleName,
  portalLink,
  phone,
  temporaryCode,
  comment,
  subject,
  trialDays,
  trialMessage,
  ctaText,
  ctaLink,
}: SendWelcomeEmailParams) {
  const finalSubject = subject ?? `Bienvenue à la mutuelle ${mutuelleName}`;
  const trialText = trialMessage ?? (trialDays ? `Votre essai gratuit de ${trialDays} jours commence dès la création de votre espace.` : undefined);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: true,
    auth: { user, pass: password },
  });

  const details = [
    phone ? `Numéro de téléphone : ${phone}` : null,
    `Adresse mail : ${recipient}`,
    temporaryCode ? `Code provisoire : ${temporaryCode}` : null,
    trialText ? trialText : null,
    comment ?? null,
  ].filter(Boolean).join("\n");

  const htmlDetails = [
    phone ? `<li>Numéro de téléphone : <strong>${escapeHtml(phone)}</strong></li>` : "",
    `<li>Adresse mail : <strong>${escapeHtml(recipient)}</strong></li>`,
    temporaryCode ? `<li>Code provisoire : <strong>${escapeHtml(temporaryCode)}</strong></li>` : "",
    trialText ? `<li><strong>${escapeHtml(trialText)}</strong></li>` : "",
    comment ? `<li>${escapeHtml(comment)}</li>` : "",
  ].filter(Boolean).join("");

  const ctaButton = ctaText && ctaLink ? `
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(ctaLink)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;">${escapeHtml(ctaText)}</a>
      </p>
    ` : "";

  const info = await transporter.sendMail({
    from,
    to: [recipient],
    subject: finalSubject,
    text: `Bonjour ${fullName},\n\nBienvenue à la mutuelle ${mutuelleName}.\n\nVotre espace :\n${portalLink}\n\n${trialText ? `${trialText}\n\n` : ""}${details}\n\nNous vous souhaitons la bienvenue.`,
    html: `
      <p>Bonjour ${escapeHtml(fullName)},</p>
      <p>Bienvenue à la mutuelle <strong>${escapeHtml(mutuelleName)}</strong>.</p>
      <p>Votre espace :<br /><a href="${escapeHtml(portalLink)}">${escapeHtml(portalLink)}</a></p>
      ${trialText ? `<p><strong>${escapeHtml(trialText)}</strong></p>` : ""}
      ${ctaButton}
      <ul>${htmlDetails}</ul>
      <p>Nous vous souhaitons la bienvenue.</p>
    `,
  });

  if (!info.accepted?.includes(recipient)) {
    throw new Error("Le serveur SMTP n'a pas accepté le destinataire.");
  }

  return info;
}
