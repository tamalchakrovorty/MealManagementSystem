import { loadSmtpConfig, sendMail, SmtpError } from "./smtp";

export type OtpPurpose = "register" | "password-reset";

export const OTP_TTL_MINUTES = 10;

const PURPOSE_COPY: Record<OtpPurpose, { title: string; body: string }> = {
  register: {
    title: "Verify your email",
    body: "Enter this code to verify your email address and activate your MMS account.",
  },
  "password-reset": {
    title: "Reset your password",
    body: "Enter this code to confirm it is you, then you can set a new password.",
  },
};

function codeBoxes(code: string): string {
  return code
    .split("")
    .map(
      (digit) =>
        `<span style="display:inline-block;width:44px;height:54px;line-height:54px;margin:0 4px;border-radius:12px;background:#F1EFFB;color:#3B2E9B;font-size:26px;font-weight:700;text-align:center;font-family:Arial,Helvetica,sans-serif;">${digit}</span>`
    )
    .join("");
}

export function buildOtpEmailHtml(name: string, code: string, purpose: OtpPurpose): string {
  const copy = PURPOSE_COPY[purpose];
  const greeting = name ? `Hi ${name},` : "Hi,";
  return `
<div style="margin:0;padding:0;background:#F5F5FA;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F5FA;padding:24px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#FFFFFF;border-radius:18px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
          <tr>
            <td style="background:#6C5DD3;padding:22px 28px;">
              <div style="color:#FFFFFF;font-size:20px;font-weight:700;letter-spacing:0.5px;">MMS</div>
              <div style="color:#D9D3FA;font-size:13px;margin-top:4px;">Meal Management System</div>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 10px;">
              <div style="font-size:22px;font-weight:700;color:#1B1B23;">${copy.title}</div>
              <div style="font-size:14px;line-height:1.6;color:#6E6E80;margin-top:12px;">${greeting}<br />${copy.body}</div>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 12px 14px;">
              <div style="font-size:12px;letter-spacing:2px;color:#8A8A9E;text-transform:uppercase;margin-bottom:14px;">Your verification code</div>
              <div style="white-space:nowrap;">${codeBoxes(code)}</div>
              <div style="font-size:13px;color:#8A8A9E;margin-top:18px;">Valid for ${OTP_TTL_MINUTES} minutes</div>
            </td>
          </tr>
          <tr>
            <td style="padding:6px 28px 28px;">
              <div style="background:#F7F7FB;border-radius:12px;padding:14px 16px;font-size:12.5px;line-height:1.6;color:#77778A;">
                Never share this code with anyone. If you did not request this email, you can safely ignore it — your account stays secure.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</div>`.trim();
}

export async function sendOtpEmail(input: {
  to: string;
  name?: string;
  code: string;
  purpose: OtpPurpose;
}): Promise<void> {
  const { to, code, purpose } = input;
  const copy = PURPOSE_COPY[purpose];
  const config = loadSmtpConfig();

  if (!config) {
    if (process.env.NODE_ENV === "production") {
      throw new SmtpError("SMTP is not configured. Set SMTP_USER and SMTP_PASS in .env.local");
    }
    console.log(`[mailer] SMTP not configured — ${purpose} OTP for ${to}: ${code}`);
    return;
  }

  await sendMail(config, {
    to,
    subject: `${copy.title} — MMS`,
    html: buildOtpEmailHtml(input.name || "", code, purpose),
  });
}
