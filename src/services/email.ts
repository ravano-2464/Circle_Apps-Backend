import nodemailer from "nodemailer";
import path from "path";

export const sendResetPasswordEmail = async (email: string, token: string) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
  const logoPath = path.resolve(__dirname, "../assets/circle.png");

  const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Reset Your Circle Password</title>
</head>
<body style="margin:0;padding:0;background-color:#0f1115;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e5e7eb;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#0f1115;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#181a20;border:1px solid #2a2e39;border-radius:16px;overflow:hidden;box-shadow:0 20px 45px rgba(0,0,0,0.45);">
          <!-- Top Accent Bar -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#00a013,#22c55e,#00a013);"></td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td style="padding:32px 36px 20px 36px;border-bottom:1px solid #252832;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td valign="middle" style="padding-right:10px;">
                          <img src="cid:circle-logo" alt="Circle Logo" width="32" height="32" style="display:block;border-radius:8px;" />
                        </td>
                        <td valign="middle">
                          <span style="font-size:22px;font-weight:700;letter-spacing:-0.4px;color:#00c818;">circle</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;font-size:11px;font-weight:600;letter-spacing:0.8px;text-transform:uppercase;color:#4ade80;background-color:rgba(0,160,19,0.14);border:1px solid rgba(74,222,128,0.28);border-radius:999px;">
                      Security
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:32px 36px;">
              <h1 style="margin:0 0 12px 0;font-size:24px;line-height:1.3;font-weight:700;color:#ffffff;">
                Reset your password
              </h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#9ca3af;">
                We received a request to reset the password for your <strong style="color:#ffffff;">Circle App</strong> account associated with <span style="color:#d1d5db;">${email}</span>. Click the button below to choose a new password.
              </p>

              <!-- CTA Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 28px 0;">
                <tr>
                  <td align="center" style="border-radius:999px;background-color:#00a013;">
                    <a href="${resetLink}" target="_blank" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;letter-spacing:0.2px;">
                      Reset Password &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Security Notice Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#121419;border:1px solid #262a34;border-radius:10px;margin-bottom:24px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;line-height:1.6;color:#9ca3af;">
                    &#9203; <strong style="color:#e5e7eb;">This link expires in 15 minutes.</strong><br />
                    If you did not request a password reset, no action is needed and your account remains secure.
                  </td>
                </tr>
              </table>

              <!-- Fallback URL -->
              <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;">
                Button not working? Copy and paste this URL into your browser:
              </p>
              <p style="margin:0;padding:10px 12px;background-color:#121419;border:1px solid #232730;border-radius:8px;font-family:Consolas,Monaco,'Courier New',monospace;font-size:11px;line-height:1.5;color:#60a5fa;word-break:break-all;">
                ${resetLink}
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 36px;background-color:#13151a;border-top:1px solid #252832;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#6b7280;">
                Sent by <strong style="color:#9ca3af;">Circle App</strong> &bull; Automated Account Security
              </p>
              <p style="margin:0;font-size:11px;color:#4b5563;">
                &copy; ${new Date().getFullYear()} Circle App. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  await transporter.sendMail({
    from: `"Circle Security" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Reset your Circle App password",
    text: `Reset your Circle App password\n\nWe received a request to reset your password. Open this link within 15 minutes:\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`,
    html: htmlTemplate,
    attachments: [
      {
        filename: "circle.png",
        path: logoPath,
        cid: "circle-logo",
      },
    ],
  });
};


export const sendVerificationEmail = async (email: string, token: string) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    return;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  const verifyLink = `${process.env.FRONTEND_URL || "http://localhost:5173"}/verify-email?token=${token}`;

  await transporter.sendMail({
    from: `"Circle Security" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Verify your Circle App email address",
    text: `Welcome to Circle App! Verify your email address within 24 hours:\n${verifyLink}`,
    html: `
      <div style="font-family:Arial,sans-serif;background:#0f1115;color:#e5e7eb;padding:32px;">
        <div style="max-width:520px;margin:0 auto;background:#181a20;border:1px solid #2a2e39;border-radius:14px;padding:28px;">
          <h2 style="color:#00c818;margin-top:0;">Verify your email</h2>
          <p style="line-height:1.6;">Click the button below to verify your Circle App email address. This link expires in 24 hours.</p>
          <p style="margin:24px 0;">
            <a href="${verifyLink}" style="background:#04a51e;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold;">
              Verify Email
            </a>
          </p>
          <p style="font-size:12px;color:#9ca3af;">If you did not create an account, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  });
};
