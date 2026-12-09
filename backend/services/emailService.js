const nodemailer = require('nodemailer');

const getSmtpConfig = () => {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true';
  const from = (process.env.FROM_EMAIL || user).trim();

  if (!host || !user || !pass) {
    return null;
  }

  return { host, port, secure, user, pass, from };
};

const buildTransporter = ({ host, port, secure, user, pass }) =>
  nodemailer.createTransport({
    host,
    port,
    secure,
    family: 4, // Force IPv4 to avoid intermittent IPv6 timeouts on Windows/Node
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: { user, pass }
  });

const sendWithRetry = async (mailOptions) => {
  const cfg = getSmtpConfig();
  if (!cfg) return { configured: false, sent: false };

  const attempts = [cfg];
  // If Gmail on port 587 fails due to transient network/firewall issues, try SMTPS on port 465
  if (cfg.host === 'smtp.gmail.com' && cfg.port !== 465) {
    attempts.push({ ...cfg, port: 465, secure: true });
  } else {
    attempts.push(cfg);
  }

  let lastError = null;
  for (let i = 0; i < attempts.length; i += 1) {
    const transporter = buildTransporter(attempts[i]);
    try {
      const info = await transporter.sendMail({
        ...mailOptions,
        from: mailOptions.from || `"Urban Stay Hub" <${cfg.from}>`,
        replyTo: cfg.from
      });
      transporter.close();
      return { configured: true, sent: true, messageId: info.messageId };
    } catch (error) {
      lastError = error;
      transporter.close();
      console.error(
        `⚠️ SMTP attempt ${i + 1} (${attempts[i].host}:${attempts[i].port}) failed:`,
        error.code || '',
        error.message
      );
    }
  }

  throw lastError || new Error('Failed to send email');
};

const sendOTPEmail = async (to, otp, purpose = 'REGISTRATION') => {
  const isReset = purpose === 'PASSWORD_RESET';
  const cfg = getSmtpConfig();

  if (!cfg) {
    console.warn('[DEV ONLY - EMAIL NOT SENT] SMTP is not configured.');
    console.log('\n=============================================');
    console.log(`🔑 DEVELOPMENT ${purpose} OTP FOR ${to} IS: ${otp}`);
    console.log('=============================================\n');
    return false;
  }

  const mailOptions = {
    to,
    subject: isReset
      ? 'Reset Your Urban Stay Hub Password'
      : 'Your Urban Stay Hub Verification OTP',
    text: isReset
      ? `Your password reset OTP is: ${otp}. It expires in 5 minutes.`
      : `Your One-Time Password (OTP) for verification is: ${otp}. It will expire in 5 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #1e293b;">${isReset ? 'Password Reset Request' : 'Welcome to Urban Stay Hub'}</h2>
        <p style="color: #475569;">${isReset ? 'Use the following OTP to reset your password:' : 'Your One-Time Password (OTP) for account verification is:'}</p>
        <h1 style="color: #2563eb; letter-spacing: 4px; font-size: 32px; margin: 16px 0;">${otp}</h1>
        <p style="color: #64748b; font-size: 14px;">This code will expire in 5 minutes. Do not share it with anyone.</p>
      </div>
    `
  };

  try {
    const result = await sendWithRetry(mailOptions);
    if (result.sent) {
      console.log(`✅ Email sent to ${to}: ${result.messageId}`);
      return true;
    }
    return false;
  } catch (error) {
    console.error('❌ All SMTP attempts failed for OTP:', error.message);
    if (process.env.NODE_ENV !== 'production') {
      console.log(`🔑 FALLBACK DEV ${purpose} OTP FOR ${to}: ${otp}`);
      return false;
    }
    throw new Error('Failed to send verification email. Please try again.');
  }
};

const sendEnquiryNotificationEmail = async ({ ownerEmail, ownerName, propertyTitle, visitorName, visitorEmail, visitorPhone, message }) => {
  if (!getSmtpConfig()) return false;

  try {
    const result = await sendWithRetry({
      to: ownerEmail,
      subject: `New Enquiry for "${propertyTitle}" - Urban Stay Hub`,
      text: `Hello ${ownerName},\n\nYou received a new enquiry from ${visitorName} (${visitorEmail}, ${visitorPhone}) for "${propertyTitle}":\n\n"${message}"\n\nLog in to your Owner Dashboard to manage enquiries.`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #1e293b;">New Property Enquiry</h2>
          <p>Hello <strong>${ownerName}</strong>,</p>
          <p>You have received a new enquiry for <strong>${propertyTitle}</strong>:</p>
          <div style="background: #f8fafc; padding: 14px; border-radius: 8px; margin: 14px 0;">
            <p style="margin: 4px 0;"><strong>Name:</strong> ${visitorName}</p>
            <p style="margin: 4px 0;"><strong>Email:</strong> ${visitorEmail}</p>
            <p style="margin: 4px 0;"><strong>Phone:</strong> ${visitorPhone}</p>
            <p style="margin: 8px 0 0;"><strong>Message:</strong><br/>${message}</p>
          </div>
          <p style="color: #64748b; font-size: 13px;">Log in to your Urban Stay Hub dashboard to respond and manage enquiries.</p>
        </div>
      `
    });
    return result.sent;
  } catch (error) {
    console.error('⚠️ Non-fatal enquiry email error:', error.message);
    return false;
  }
};

const sendAdminSupportEmail = async ({ senderName, senderEmail, senderPhone, subject, message }) => {
  const cfg = getSmtpConfig();
  if (!cfg) return false;

  const recipient = (process.env.ADMIN_EMAIL || cfg.from || '').trim();
  if (!recipient) return false;

  try {
    const result = await sendWithRetry({
      to: recipient,
      subject: `[Admin Support] ${subject || 'Visitor Message'} - Urban Stay Hub`,
      text: `New message from ${senderName} (${senderEmail}${senderPhone ? `, ${senderPhone}` : ''}):\n\nSubject: ${subject}\n\n${message}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #1e293b;">New Visitor Support / Scam Message</h2>
          <div style="background: #f8fafc; padding: 14px; border-radius: 8px; margin: 14px 0;">
            <p style="margin: 4px 0;"><strong>From:</strong> ${senderName}</p>
            <p style="margin: 4px 0;"><strong>Email:</strong> ${senderEmail}</p>
            ${senderPhone ? `<p style="margin: 4px 0;"><strong>Phone:</strong> ${senderPhone}</p>` : ''}
            <p style="margin: 4px 0;"><strong>Subject:</strong> ${subject || 'Support / Scam Report'}</p>
            <p style="margin: 8px 0 0;"><strong>Message:</strong><br/>${message}</p>
          </div>
          <p style="color: #64748b; font-size: 13px;">Open the Admin Dashboard Messages tab to view and respond.</p>
        </div>
      `
    });
    return result.sent;
  } catch (error) {
    console.error('⚠️ Non-fatal admin support email error:', error.message);
    return false;
  }
};

const sendAdminReplyEmail = async ({ to, senderName, originalMessage, reply }) => {
  if (!getSmtpConfig() || !to) return false;

  try {
    const result = await sendWithRetry({
      to,
      subject: 'Reply from Urban Stay Hub Support',
      text: `Hello ${senderName},\n\nThank you for contacting Urban Stay Hub.\n\nOur response:\n${reply}\n\nYour original message:\n"${originalMessage}"`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #1e293b;">Urban Stay Hub Support Reply</h2>
          <p>Hello <strong>${senderName}</strong>,</p>
          <p>Thank you for reaching out to us. Here is our response:</p>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 14px; border-radius: 8px; margin: 14px 0;">
            <p style="margin: 0; color: #166534;">${reply}</p>
          </div>
          <p style="color: #64748b; font-size: 13px;"><strong>Your message:</strong> "${originalMessage}"</p>
        </div>
      `
    });
    return result.sent;
  } catch (error) {
    console.error('⚠️ Non-fatal admin reply email error:', error.message);
    return false;
  }
};

module.exports = {
  sendOTPEmail,
  sendEnquiryNotificationEmail,
  sendAdminSupportEmail,
  sendAdminReplyEmail
};
