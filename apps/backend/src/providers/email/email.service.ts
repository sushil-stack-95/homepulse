import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../config/env';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendEmailResult {
  id: string;
  driver: 'resend_live' | 'email_dry_run';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  getDriverMode(): 'resend_live' | 'email_dry_run' {
    return env.resendApiKey ? 'resend_live' : 'email_dry_run';
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    if (!env.resendApiKey) {
      this.logger.log(
        `[EMAIL:DRY-RUN] to=${input.to} subject="${input.subject}" from="${env.emailFrom}"`,
      );
      return { id: `dryrun_${Date.now()}`, driver: 'email_dry_run' };
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      const errorBody = await res.text().catch(() => '');
      this.logger.error(
        `Resend API error (${res.status}): ${errorBody.slice(0, 300)}`,
      );
      throw new Error(`Email delivery failed (${res.status})`);
    }

    const data = (await res.json()) as { id?: string };
    return {
      id: data.id ?? `resend_${Date.now()}`,
      driver: 'resend_live',
    };
  }

  async sendAdminPasswordResetEmail(params: {
    to: string;
    fullName: string;
    resetUrl: string;
    expiresMinutes: number;
  }): Promise<SendEmailResult> {
    const safeName = escapeHtml(params.fullName);
    const safeUrl = escapeHtml(params.resetUrl);
    const supportEmail = escapeHtml(env.emailSupportAddress);

    const subject = 'Reset your HomePulse Admin password';
    const text = [
      `Hi ${params.fullName},`,
      '',
      'We received a request to reset your HomePulse Admin Console password.',
      `Open this link within ${params.expiresMinutes} minutes to choose a new password:`,
      params.resetUrl,
      '',
      'If you did not request this reset, you can safely ignore this email — your password has not been changed.',
      '',
      `Need help? Contact ${env.emailSupportAddress}`,
      '— HomePulse Security Team',
    ].join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="background:#0f766e;padding:24px 28px;color:#ffffff;">
          <div style="font-size:20px;font-weight:700;letter-spacing:-0.01em;">HomePulse Admin</div>
          <div style="font-size:12px;opacity:0.9;margin-top:4px;">Security &amp; Account Recovery</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:15px;">Hi ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
            We received a request to reset your HomePulse Admin Console password. Click the button below within <strong>${params.expiresMinutes} minutes</strong> to set a new password.
          </p>
          <p style="margin:0 0 24px;">
            <a href="${safeUrl}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:10px;">
              Reset Password
            </a>
          </p>
          <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#64748b;">
            Or copy and paste this link into your browser:<br />
            <a href="${safeUrl}" style="color:#0f766e;word-break:break-all;">${safeUrl}</a>
          </p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:22px 0;" />
          <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
            If you did not request this, you can safely ignore this email — your password will remain unchanged. For help, contact <a href="mailto:${supportEmail}" style="color:#0f766e;">${supportEmail}</a>.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return this.sendEmail({ to: params.to, subject, html, text });
  }

  async sendAdminPasswordChangedEmail(params: {
    to: string;
    fullName: string;
  }): Promise<SendEmailResult> {
    const safeName = escapeHtml(params.fullName);
    const supportEmail = escapeHtml(env.emailSupportAddress);

    const subject = 'Your HomePulse Admin password was changed';
    const text = [
      `Hi ${params.fullName},`,
      '',
      'Your HomePulse Admin Console password was just reset and all existing sessions have been signed out.',
      '',
      `If you did not make this change, contact ${env.emailSupportAddress} immediately.`,
      '',
      '— HomePulse Security Team',
    ].join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
      <tr>
        <td style="background:#0f766e;padding:20px 28px;color:#ffffff;">
          <div style="font-size:18px;font-weight:700;">HomePulse Admin</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 12px;font-size:15px;">Hi ${safeName},</p>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
            Your HomePulse Admin Console password was just reset. For your security, all previous admin sessions have been signed out.
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
            If you did not make this change, please contact <a href="mailto:${supportEmail}" style="color:#0f766e;">${supportEmail}</a> immediately.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return this.sendEmail({ to: params.to, subject, html, text });
  }
}
