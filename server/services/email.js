const nodemailer = require('nodemailer');

let cachedTransporter = null;

function getBrevoConfig() {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '').trim();
  const fromName = (process.env.BREVO_SENDER_NAME || process.env.SMTP_FROM_NAME || 'ElevateHR Human Resources').trim();
  return { apiKey, senderEmail, fromName };
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const fromName = (process.env.SMTP_FROM_NAME || 'ElevateHR Human Resources').trim();
  return { user, pass, host, port, fromName };
}

function isBrevoConfigured() {
  const { apiKey, senderEmail } = getBrevoConfig();
  return Boolean(apiKey && senderEmail);
}

function isSmtpConfigured() {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

function isEmailConfigured() {
  return isBrevoConfigured() || isSmtpConfigured();
}

function getEmailStatus() {
  if (isBrevoConfigured()) {
    return { configured: true, provider: 'brevo-https' };
  }
  if (isSmtpConfigured()) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function getTransporter() {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    const { user, pass, host, port } = getSmtpConfig();
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 12000
    });
  }
  return cachedTransporter;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWelcomeTemplates({ firstName, employeeId, workEmail, temporaryPassword, loginUrl, fromName }) {
  const subject = 'Welcome to ElevateHR - Your Account Login Details';

  const text = [
    `Hi ${firstName},`,
    '',
    `Welcome to the team! Your ElevateHR account (${employeeId}) is now ready.`,
    '',
    `Sign-in URL: ${loginUrl}`,
    `Work Email (Login ID): ${workEmail}`,
    `Temporary Password: ${temporaryPassword}`,
    '',
    'For your security, please sign in and update your password from the top-right profile menu (Change password).',
    '',
    'Best regards,',
    fromName
  ].join('\n');

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #18181b; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden;">
      <div style="background: #0f172a; padding: 20px 24px; color: #ffffff;">
        <div style="font-size: 18px; font-weight: 700; letter-spacing: -0.01em;">ElevateHR</div>
        <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">Workforce &amp; Payroll Operations</div>
      </div>
      <div style="padding: 24px;">
        <p style="margin: 0 0 12px; font-size: 15px;">Hi <strong>${escapeHtml(firstName)}</strong>,</p>
        <p style="margin: 0 0 18px; font-size: 14px; color: #3f3f46; line-height: 1.55;">
          Welcome to the team! Your ElevateHR employee account (<strong>${escapeHtml(employeeId)}</strong>) has been created. Use the details below to sign in:
        </p>
        <table style="width: 100%; border-collapse: collapse; background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 8px; font-size: 13px; margin-bottom: 18px;">
          <tr>
            <td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #e7e5e4; width: 42%;">Sign-in URL</td>
            <td style="padding: 10px 14px; font-family: monospace; border-bottom: 1px solid #e7e5e4;">
              <a href="${escapeHtml(loginUrl)}" style="color: #047857; text-decoration: none;">${escapeHtml(loginUrl)}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; color: #71717a; border-bottom: 1px solid #e7e5e4;">Work Email (Login ID)</td>
            <td style="padding: 10px 14px; font-family: monospace; font-weight: 600; border-bottom: 1px solid #e7e5e4;">${escapeHtml(workEmail)}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; color: #71717a;">Temporary Password</td>
            <td style="padding: 10px 14px; font-family: monospace; font-weight: 700; color: #065f46;">${escapeHtml(temporaryPassword)}</td>
          </tr>
        </table>
        <div style="margin: 0 0 20px;">
          <a href="${escapeHtml(loginUrl)}" style="display: inline-block; background: #047857; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 13px; font-weight: 600;">
            Sign in to ElevateHR
          </a>
        </div>
        <p style="margin: 0; font-size: 12px; color: #71717a; line-height: 1.5;">
          For security, please update your password after signing in via the top-right profile menu (<strong>Change password</strong>).
        </p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function sendViaBrevo({ to, firstName, employeeId, workEmail, temporaryPassword, loginUrl }) {
  const { apiKey, senderEmail, fromName } = getBrevoConfig();
  const { subject, text, html } = buildWelcomeTemplates({
    firstName, employeeId, workEmail, temporaryPassword, loginUrl, fromName
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        sender: { name: fromName, email: senderEmail },
        to: [{ email: to, name: firstName || to }],
        subject,
        htmlContent: html,
        textContent: text
      }),
      signal: controller.signal
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data.message || `Brevo API returned HTTP ${resp.status}`;
      console.error('[Email/Brevo] Send failed:', msg);
      return { sent: false, provider: 'brevo-https', reason: msg };
    }
    return { sent: true, provider: 'brevo-https', messageId: data.messageId || null };
  } catch (err) {
    const msg = err.name === 'AbortError' ? 'Brevo API request timed out.' : (err.message || 'Brevo request failed.');
    console.error('[Email/Brevo] Request error:', msg);
    return { sent: false, provider: 'brevo-https', reason: msg };
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaSmtp({ to, firstName, employeeId, workEmail, temporaryPassword, loginUrl }) {
  const transporter = getTransporter();
  if (!transporter) {
    return { sent: false, provider: 'smtp', reason: 'SMTP is not configured on the server.' };
  }

  const { user, fromName } = getSmtpConfig();
  const { subject, text, html } = buildWelcomeTemplates({
    firstName, employeeId, workEmail, temporaryPassword, loginUrl, fromName
  });

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${user}>`,
      to,
      subject,
      text,
      html
    });
    return { sent: true, provider: 'smtp', messageId: info.messageId };
  } catch (err) {
    console.error('[Email/SMTP] Failed to send welcome email:', err.message);
    return { sent: false, provider: 'smtp', reason: err.message || 'SMTP send failed.' };
  }
}

async function sendWelcomeEmail(payload) {
  if (isBrevoConfigured()) {
    return sendViaBrevo(payload);
  }
  if (isSmtpConfigured()) {
    return sendViaSmtp(payload);
  }
  return { sent: false, provider: 'none', reason: 'Email delivery is not configured (set BREVO_API_KEY and BREVO_SENDER_EMAIL).' };
}

module.exports = {
  isEmailConfigured,
  getEmailStatus,
  sendWelcomeEmail
};
