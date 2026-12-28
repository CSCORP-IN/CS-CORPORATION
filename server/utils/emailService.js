/**
 * Email Service for Sending 6-Digit OTP Verification, Contact Inquiries, and Course Enquiries
 * Primary: Hostinger Mail API (https://api.mail.hostinger.com)
 * Fallback: Brevo Transactional Email API (when HOSTINGER_MAIL_API_TOKEN is not configured)
 */

const HOSTINGER_MAIL_API_BASE = 'https://api.mail.hostinger.com';

const escapeHtml = (value) => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Cache resolved mailboxResourceId per token + senderEmail so /api/v1/me is called once per process
let cachedMailboxLookup = {
    cacheKey: null,
    resourceId: null
};

const getEmailConfig = () => {
    const senderEmail = process.env.EMAIL_FROM || 'support@cscorp.in';
    return {
        hostingerMailToken: process.env.HOSTINGER_MAIL_API_TOKEN?.trim(),
        hostingerMailboxId: process.env.HOSTINGER_MAILBOX_ID?.trim(),
        brevoApiKey: process.env.BREVO_API_KEY?.trim(),
        adminEmail: process.env.ADMIN_EMAIL || senderEmail,
        senderEmail,
        senderName: process.env.EMAIL_FROM_NAME || 'Chaudhary & Sons'
    };
};

/**
 * Resolve Hostinger Mail API mailboxResourceId (uses HOSTINGER_MAILBOX_ID env or auto-discovers via GET /api/v1/me)
 */
const resolveHostingerMailboxId = async (token, senderEmail, configuredMailboxId) => {
    if (configuredMailboxId) {
        return configuredMailboxId;
    }

    const cacheKey = `${token.slice(0, 12)}:${senderEmail.toLowerCase()}`;
    if (cachedMailboxLookup.cacheKey === cacheKey && cachedMailboxLookup.resourceId) {
        return cachedMailboxLookup.resourceId;
    }

    const response = await fetch(`${HOSTINGER_MAIL_API_BASE}/api/v1/me`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
        }
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Hostinger Mail API /api/v1/me failed (${response.status}): ${errText}`);
    }

    const json = await response.json();
    const mailboxes = json?.data?.mailboxes || json?.mailboxes || [];

    if (!Array.isArray(mailboxes) || mailboxes.length === 0) {
        throw new Error('Hostinger Mail API returned no accessible mailboxes for this token.');
    }

    const matched =
        mailboxes.find((m) => m?.address?.toLowerCase() === senderEmail.toLowerCase()) ||
        mailboxes[0];

    const resourceId = matched?.resourceId || matched?.id;
    if (!resourceId) {
        throw new Error('Hostinger Mail API mailbox object is missing resourceId.');
    }

    cachedMailboxLookup = { cacheKey, resourceId };
    console.log(`[HOSTINGER MAIL API] Resolved mailbox ${matched.address || senderEmail} -> ${resourceId}`);
    return resourceId;
};

/**
 * Send email via Hostinger Mail API (POST /api/v1/mailboxes/{mailboxResourceId}/send)
 */
const sendViaHostingerMailApi = async ({ to, subject, html, text, senderName, senderEmail, token, configuredMailboxId }) => {
    const mailboxResourceId = await resolveHostingerMailboxId(token, senderEmail, configuredMailboxId);

    const payload = {
        to: Array.isArray(to) ? to : [to],
        displayName: senderName,
        subject,
        html
    };

    if (text) {
        payload.text = text;
    }

    const response = await fetch(
        `${HOSTINGER_MAIL_API_BASE}/api/v1/mailboxes/${encodeURIComponent(mailboxResourceId)}/send`,
        {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        }
    );

    if (!response.ok) {
        const errorText = await response.text();
        // Reset cached mailbox ID on auth/not-found errors so next request re-resolves
        if (response.status === 404 || response.status === 401 || response.status === 403) {
            cachedMailboxLookup = { cacheKey: null, resourceId: null };
        }
        throw new Error(`Hostinger Mail API send failed (${response.status}): ${errorText}`);
    }

    return true;
};

/**
 * Send email via Brevo Transactional Email API (legacy/fallback provider)
 */
const sendViaBrevoApi = async ({ toEmail, toName, subject, html, senderEmail, senderName, replyTo, brevoApiKey }) => {
    const payload = {
        sender: {
            name: senderName,
            email: senderEmail
        },
        to: [
            {
                email: toEmail,
                name: toName || toEmail
            }
        ],
        subject,
        htmlContent: html
    };

    if (replyTo?.email) {
        payload.replyTo = replyTo;
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
            'api-key': brevoApiKey,
            'Content-Type': 'application/json',
            'accept': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Brevo API failed (${response.status}): ${errorText}`);
    }

    return true;
};

/**
 * Unified dispatcher: uses Hostinger Mail API when HOSTINGER_MAIL_API_TOKEN is set,
 * otherwise falls back to Brevo if BREVO_API_KEY is configured.
 */
const dispatchEmail = async ({ toEmail, toName, subject, html, text, replyTo, logLabel }) => {
    const {
        hostingerMailToken,
        hostingerMailboxId,
        brevoApiKey,
        senderEmail,
        senderName
    } = getEmailConfig();

    if (hostingerMailToken) {
        try {
            await sendViaHostingerMailApi({
                to: [toEmail],
                subject,
                html,
                text,
                senderName,
                senderEmail,
                token: hostingerMailToken,
                configuredMailboxId: hostingerMailboxId
            });
            console.log(`[HOSTINGER MAIL API] ${logLabel} sent to: ${toEmail}`);
            return { sent: true, provider: 'hostinger' };
        } catch (err) {
            console.error(`[HOSTINGER MAIL API ERROR] ${logLabel}:`, err.message);
            // Fall through to Brevo only if configured as backup
            if (!brevoApiKey) {
                return { sent: false, provider: 'hostinger', error: err.message };
            }
            console.warn(`[EMAIL FALLBACK] Attempting Brevo fallback for ${logLabel}...`);
        }
    }

    if (brevoApiKey) {
        try {
            await sendViaBrevoApi({
                toEmail,
                toName,
                subject,
                html,
                senderEmail,
                senderName,
                replyTo,
                brevoApiKey
            });
            console.log(`[BREVO API] ${logLabel} sent to: ${toEmail}`);
            return { sent: true, provider: 'brevo' };
        } catch (err) {
            console.error(`[BREVO API ERROR] ${logLabel}:`, err.message);
            return { sent: false, provider: 'brevo', error: err.message };
        }
    }

    return { sent: false, provider: 'none', error: 'No email provider configured' };
};

/**
 * Send 6-Digit OTP Verification Email for User Signup
 */
export const sendOTPEmail = async (email, otp, recipientName = 'User') => {
    const { hostingerMailToken, brevoApiKey } = getEmailConfig();

    if (!hostingerMailToken && !brevoApiKey) {
        console.log('--------------------------------------------------');
        console.log(`[EMAIL DEV MOCK] Destination: ${email}`);
        console.log(`[EMAIL DEV MOCK] 6-Digit OTP: ${otp}`);
        console.log('--------------------------------------------------');
        return true;
    }

    const safeName = escapeHtml(recipientName);
    const safeOtp = escapeHtml(otp);
    const subject = "Your 6-Digit Verification Code | Chaudhary & Sons";
    const text = `Hello ${recipientName},\n\nYour 6-digit verification OTP for Chaudhary & Sons Knowledge Hub is: ${otp}\n\nThis code is valid for 10 minutes. Do not share this OTP with anyone.`;
    const html = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                <div style="background: #09090b; padding: 28px 24px; text-align: center;">
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; letter-spacing: 0.05em;">CHAUDHARY &amp; SONS</h1>
                    <p style="color: #ea580c; font-size: 11px; font-weight: 700; text-transform: uppercase; margin: 6px 0 0 0; letter-spacing: 0.15em;">Engineering &amp; Knowledge Hub</p>
                </div>
                
                <div style="padding: 32px 28px;">
                    <h2 style="color: #09090b; font-size: 20px; font-weight: 700; margin: 0 0 12px 0;">Verify Your Email Address</h2>
                    <p style="color: #52525b; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
                        Hello <strong>${safeName}</strong>,<br/>
                        Thank you for registering on the <strong>Chaudhary &amp; Sons Knowledge Hub</strong>. Please use the following 6-digit One-Time Password (OTP) to activate your account.
                    </p>

                    <div style="background: #f4f4f5; border: 1.5px dashed #ea580c; border-radius: 12px; padding: 18px; text-align: center; margin: 0 0 24px 0;">
                        <span style="display: block; font-size: 11px; font-weight: 700; color: #71717a; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px;">One-Time Password</span>
                        <span style="font-family: monospace; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #ea580c;">${safeOtp}</span>
                    </div>

                    <p style="color: #71717a; font-size: 12px; line-height: 1.5; margin: 0 0 12px 0;">
                        ⏱️ This verification code is valid for <strong>10 minutes</strong>. Do not share this OTP with anyone.
                    </p>
                    <p style="color: #a1a1aa; font-size: 11px; line-height: 1.4; margin: 0;">
                        If you did not initiate this registration request, please ignore this email.
                    </p>
                </div>

                <div style="background: #fafafa; border-top: 1px solid #f4f4f5; padding: 16px 28px; text-align: center;">
                    <p style="color: #a1a1aa; font-size: 11px; margin: 0;">
                        &copy; ${new Date().getFullYear()} Chaudhary &amp; Sons Corporation. All rights reserved.
                    </p>
                </div>
            </div>
        `;

    const result = await dispatchEmail({
        toEmail: email,
        toName: recipientName,
        subject,
        html,
        text,
        logLabel: 'Signup OTP'
    });

    if (!result.sent) {
        console.log('--------------------------------------------------');
        console.log(`[EMAIL BACKUP LOG] Destination: ${email}`);
        console.log(`[EMAIL BACKUP LOG] 6-Digit OTP: ${otp}`);
        console.log('--------------------------------------------------');
    }

    return true;
};

/**
 * Send 6-Digit Password Reset OTP Email for Forgot Password Flow
 */
export const sendPasswordResetOTPEmail = async (email, otp, recipientName = 'User') => {
    const { hostingerMailToken, brevoApiKey } = getEmailConfig();

    if (!hostingerMailToken && !brevoApiKey) {
        console.log('--------------------------------------------------');
        console.log(`[PASSWORD RESET OTP DEV MOCK] Destination: ${email}`);
        console.log(`[PASSWORD RESET OTP DEV MOCK] 6-Digit OTP: ${otp}`);
        console.log('--------------------------------------------------');
        return true;
    }

    const safeName = escapeHtml(recipientName);
    const safeEmail = escapeHtml(email);
    const safeOtp = escapeHtml(otp);
    const subject = "Password Reset OTP Code | Chaudhary & Sons";
    const text = `Hello ${recipientName},\n\nWe received a request to reset the password for your Chaudhary & Sons account (${email}).\nYour 6-digit password reset OTP is: ${otp}\n\nThis code is valid for 10 minutes. If you did not request a password reset, please ignore this email.`;
    const html = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                <div style="background: #09090b; padding: 28px 24px; text-align: center;">
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; letter-spacing: 0.05em;">CHAUDHARY &amp; SONS</h1>
                    <p style="color: #ea580c; font-size: 11px; font-weight: 700; text-transform: uppercase; margin: 6px 0 0 0; letter-spacing: 0.15em;">Account Security &amp; Recovery</p>
                </div>
                
                <div style="padding: 32px 28px;">
                    <h2 style="color: #09090b; font-size: 20px; font-weight: 700; margin: 0 0 12px 0;">Reset Your Account Password</h2>
                    <p style="color: #52525b; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
                        Hello <strong>${safeName}</strong>,<br/>
                        We received a request to reset the password for your <strong>Chaudhary &amp; Sons</strong> account (<strong>${safeEmail}</strong>). Enter the following 6-digit OTP code to verify your email and set a new password:
                    </p>

                    <div style="background: #f4f4f5; border: 1.5px dashed #ea580c; border-radius: 12px; padding: 18px; text-align: center; margin: 0 0 24px 0;">
                        <span style="display: block; font-size: 11px; font-weight: 700; color: #71717a; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px;">Password Reset OTP</span>
                        <span style="font-family: monospace; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #ea580c;">${safeOtp}</span>
                    </div>

                    <p style="color: #71717a; font-size: 12px; line-height: 1.5; margin: 0 0 12px 0;">
                        ⏱️ This code is valid for <strong>10 minutes</strong>. Do not share this OTP with anyone.
                    </p>
                    <p style="color: #a1a1aa; font-size: 11px; line-height: 1.4; margin: 0;">
                        If you did not request a password reset, you can safely ignore this email — your current password will remain unchanged.
                    </p>
                </div>

                <div style="background: #fafafa; border-top: 1px solid #f4f4f5; padding: 16px 28px; text-align: center;">
                    <p style="color: #a1a1aa; font-size: 11px; margin: 0;">
                        &copy; ${new Date().getFullYear()} Chaudhary &amp; Sons Corporation. All rights reserved.
                    </p>
                </div>
            </div>
        `;

    const result = await dispatchEmail({
        toEmail: email,
        toName: recipientName,
        subject,
        html,
        text,
        logLabel: 'Password Reset OTP'
    });

    if (!result.sent) {
        console.log('--------------------------------------------------');
        console.log(`[PASSWORD RESET BACKUP LOG] Destination: ${email}`);
        console.log(`[PASSWORD RESET BACKUP LOG] 6-Digit OTP: ${otp}`);
        console.log('--------------------------------------------------');
    }

    return true;
};

/**
 * Send Contact Notification Email to Admin (support@cscorp.in) + Confirmation to User
 */
export const sendContactEmail = async ({ name, email, phone, subject, message }) => {
    const { hostingerMailToken, brevoApiKey, adminEmail } = getEmailConfig();
    const formattedSubject = subject || 'New General Inquiry';
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    console.log(`[CONTACT INQUIRY] New contact from ${name} (${email}): ${formattedSubject}`);

    if (!hostingerMailToken && !brevoApiKey) {
        console.log('==================================================');
        console.log(`[CONTACT DEV MOCK] To Admin: ${adminEmail}`);
        console.log(`[CONTACT DEV MOCK] From: ${name} <${email}>`);
        if (phone) console.log(`[CONTACT DEV MOCK] Phone: ${phone}`);
        console.log(`[CONTACT DEV MOCK] Subject: ${formattedSubject}`);
        console.log(`[CONTACT DEV MOCK] Message: ${message}`);
        console.log('==================================================');
        return true;
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone || '');
    const safeSubject = escapeHtml(formattedSubject);
    const safeMessage = escapeHtml(message);
    const safeAdminEmail = escapeHtml(adminEmail);
    const safeSummary = escapeHtml(message.length > 200 ? message.slice(0, 200) + '...' : message);

    const adminSubject = `📬 [New Inquiry] ${formattedSubject} - ${name}`;
    const adminText = `New Contact Inquiry (${timestamp} IST)\n\nName: ${name}\nEmail: ${email}\n${phone ? `Phone: ${phone}\n` : ''}Subject: ${formattedSubject}\n\nMessage:\n${message}`;
    const adminHtml = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
                <div style="background: linear-gradient(135deg, #09090b 0%, #1c1917 100%); padding: 30px 26px; border-bottom: 3px solid #ea580c;">
                    <span style="display: inline-block; background: rgba(234, 88, 12, 0.15); border: 1px solid rgba(234, 88, 12, 0.35); color: #ea580c; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;">
                        New Portal Message
                    </span>
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 800; margin: 0; letter-spacing: -0.02em;">
                        Connect with Us Form Submission
                    </h1>
                    <p style="color: #a1a1aa; font-size: 12px; margin: 6px 0 0 0;">Received on ${timestamp} IST</p>
                </div>
                
                <div style="padding: 28px 26px;">
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
                        <h3 style="margin: 0 0 14px 0; font-size: 13px; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">Sender Details</h3>
                        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; width: 110px; font-weight: 600;">Full Name:</td>
                                <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${safeName}</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Email:</td>
                                <td style="padding: 6px 0;"><a href="mailto:${safeEmail}" style="color: #ea580c; text-decoration: none; font-weight: 600;">${safeEmail}</a></td>
                            </tr>
                            ${phone ? `
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone / WA:</td>
                                <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${safePhone}</td>
                            </tr>` : ''}
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Subject:</td>
                                <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${safeSubject}</td>
                            </tr>
                        </table>
                    </div>

                    <div style="margin-bottom: 26px;">
                        <h3 style="margin: 0 0 10px 0; font-size: 13px; color: #475569; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">Message Content</h3>
                        <div style="background: #ffffff; border: 1px solid #cbd5e1; border-left: 4px solid #ea580c; border-radius: 8px; padding: 18px 20px; font-size: 14px; line-height: 1.7; color: #1e293b; white-space: pre-wrap;">${safeMessage}</div>
                    </div>

                    <div style="text-align: center; padding-top: 8px;">
                        <a href="mailto:${safeEmail}?subject=Re: ${encodeURIComponent(formattedSubject)}" style="display: inline-block; background: #ea580c; color: #ffffff; font-weight: 700; font-size: 14px; padding: 12px 28px; border-radius: 8px; text-decoration: none; box-shadow: 0 4px 12px rgba(234,88,12,0.3);">
                            ✉️ Direct Reply to ${safeName}
                        </a>
                    </div>
                </div>

                <div style="background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 16px 26px; text-align: center;">
                    <p style="color: #64748b; font-size: 11px; margin: 0;">
                        Chaudhary &amp; Sons Automated Inbound Dispatch • Delivered to <strong>${safeAdminEmail}</strong>
                    </p>
                </div>
            </div>
        `;

    const userAckSubject = `Thank you for contacting Chaudhary & Sons | Inquiry Received`;
    const userAckText = `Dear ${name},\n\nThank you for reaching out to us. We have received your inquiry regarding "${formattedSubject}".\nA member of our team will review your message and get in touch with you shortly.\n\nFor urgent inquiries, contact us at ${adminEmail}.`;
    const userAckHtml = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                <div style="background: #09090b; padding: 26px 24px; text-align: center;">
                    <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0; letter-spacing: 0.05em;">CHAUDHARY &amp; SONS</h1>
                    <p style="color: #ea580c; font-size: 11px; font-weight: 700; text-transform: uppercase; margin: 5px 0 0 0; letter-spacing: 0.15em;">Strategic Solutions &amp; Knowledge Hub</p>
                </div>
                
                <div style="padding: 30px 26px;">
                    <h2 style="color: #09090b; font-size: 18px; font-weight: 700; margin: 0 0 12px 0;">We have received your message!</h2>
                    <p style="color: #52525b; font-size: 14px; line-height: 1.6; margin: 0 0 20px 0;">
                        Dear <strong>${safeName}</strong>,<br/><br/>
                        Thank you for reaching out to us. We have successfully received your inquiry regarding <em>"${safeSubject}"</em>.
                    </p>

                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 0 0 20px 0;">
                        <span style="display: block; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px;">Your Message Summary</span>
                        <p style="color: #334155; font-size: 13px; line-height: 1.5; margin: 0; font-style: italic;">"${safeSummary}"</p>
                    </div>

                    <p style="color: #52525b; font-size: 13px; line-height: 1.5; margin: 0 0 8px 0;">
                        A member of our team will review your message and get in touch with you shortly.
                    </p>
                    <p style="color: #71717a; font-size: 12px; margin: 0;">
                        For urgent inquiries, feel free to reply directly to this email or contact us at <a href="mailto:${safeAdminEmail}" style="color: #ea580c;">${safeAdminEmail}</a>.
                    </p>
                </div>

                <div style="background: #fafafa; border-top: 1px solid #f4f4f5; padding: 16px 26px; text-align: center;">
                    <p style="color: #a1a1aa; font-size: 11px; margin: 0;">
                        &copy; ${new Date().getFullYear()} Chaudhary &amp; Sons Corporation. All rights reserved.
                    </p>
                </div>
            </div>
        `;

    await dispatchEmail({
        toEmail: adminEmail,
        toName: "Chaudhary & Sons Admin",
        subject: adminSubject,
        html: adminHtml,
        text: adminText,
        replyTo: { email, name },
        logLabel: 'Contact Inquiry (Admin)'
    });

    await dispatchEmail({
        toEmail: email,
        toName: name,
        subject: userAckSubject,
        html: userAckHtml,
        text: userAckText,
        logLabel: 'Contact Inquiry (User Ack)'
    });

    return true;
};

/**
 * Send Course / Training Enquiry Notification Email
 */
export const sendEnquiryEmail = async ({ name, email, phone, selectedItem, itemType, message }) => {
    const { hostingerMailToken, brevoApiKey, adminEmail } = getEmailConfig();
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    console.log(`[COURSE ENQUIRY] New enquiry from ${name} (${email}) for: ${selectedItem}`);

    if (!hostingerMailToken && !brevoApiKey) {
        console.log('==================================================');
        console.log(`[ENQUIRY DEV MOCK] To Admin: ${adminEmail}`);
        console.log(`[ENQUIRY DEV MOCK] Student: ${name} <${email}>, Phone: ${phone || 'N/A'}`);
        console.log(`[ENQUIRY DEV MOCK] Course: ${selectedItem} (${itemType || 'module'})`);
        console.log(`[ENQUIRY DEV MOCK] Message: ${message || 'N/A'}`);
        console.log('==================================================');
        return true;
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone || 'Not provided');
    const safeItem = escapeHtml(selectedItem);
    const safeItemType = escapeHtml(itemType || 'module');
    const safeMessage = escapeHtml(message || '');
    const safeAdminEmail = escapeHtml(adminEmail);

    const subject = `🎓 [New Course Lead] ${selectedItem} - ${name}`;
    const text = `New Course Enquiry (${timestamp} IST)\n\nStudent: ${name}\nEmail: ${email}\nPhone: ${phone || 'Not provided'}\nCourse: ${selectedItem} (${itemType || 'module'})\n${message ? `\nMessage:\n${message}` : ''}`;
    const html = `
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
                <div style="background: #09090b; padding: 26px 24px; border-bottom: 3px solid #06b6d4;">
                    <span style="display: inline-block; background: rgba(6, 182, 212, 0.15); border: 1px solid rgba(6, 182, 212, 0.35); color: #06b6d4; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;">
                        Training &amp; Course Lead
                    </span>
                    <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0;">
                        New Course Enquiry Received
                    </h1>
                    <p style="color: #a1a1aa; font-size: 12px; margin: 4px 0 0 0;">Received on ${timestamp} IST</p>
                </div>
                
                <div style="padding: 26px 24px;">
                    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; width: 120px; font-weight: 600;">Student Name:</td>
                                <td style="padding: 6px 0; color: #0f172a; font-weight: 700;">${safeName}</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Email:</td>
                                <td style="padding: 6px 0;"><a href="mailto:${safeEmail}" style="color: #0284c7; text-decoration: none; font-weight: 600;">${safeEmail}</a></td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone / WA:</td>
                                <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${safePhone}</td>
                            </tr>
                            <tr>
                                <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Course / Bundle:</td>
                                <td style="padding: 6px 0; color: #0284c7; font-weight: 700;">${safeItem} (${safeItemType})</td>
                            </tr>
                        </table>
                    </div>

                    ${message ? `
                    <div style="margin-bottom: 20px;">
                        <h4 style="margin: 0 0 8px 0; font-size: 12px; color: #64748b; text-transform: uppercase;">Message / Note:</h4>
                        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #334155; white-space: pre-wrap;">${safeMessage}</div>
                    </div>` : ''}

                    <div style="text-align: center;">
                        <a href="mailto:${safeEmail}?subject=ChaudharyConnect%20Course%20Details%20-%20${encodeURIComponent(selectedItem)}" style="display: inline-block; background: #0284c7; color: #ffffff; font-weight: 700; font-size: 13px; padding: 11px 24px; border-radius: 8px; text-decoration: none;">
                            ✉️ Reply to Student
                        </a>
                    </div>
                </div>

                <div style="background: #f1f5f9; border-top: 1px solid #e2e8f0; padding: 14px 24px; text-align: center;">
                    <p style="color: #64748b; font-size: 11px; margin: 0;">
                        Chaudhary &amp; Sons Course Engine • Lead forwarded to <strong>${safeAdminEmail}</strong>
                    </p>
                </div>
            </div>
        `;

    await dispatchEmail({
        toEmail: adminEmail,
        toName: "Chaudhary & Sons Admin",
        subject,
        html,
        text,
        replyTo: { email, name },
        logLabel: 'Course Enquiry'
    });

    return true;
};

// ==========================================================
// CS STORE — DIGITAL SERVICES ORDER LIFECYCLE EMAILS
// ==========================================================
const getPrimaryFrontendUrl = () => {
    if (process.env.FRONTEND_URL) {
        return process.env.FRONTEND_URL.split(',')[0].trim().replace(/\/$/, '');
    }
    return 'https://cscorp.in';
};

const formatInr = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

const buildStoreEmailShell = ({ badgeText, badgeColor, title, subtitle, bodyHtml, ctaLabel, ctaUrl, footerText }) => {
    const safeBadge = escapeHtml(badgeText);
    const safeTitle = escapeHtml(title);
    const safeSub = escapeHtml(subtitle);
    const safeFooter = escapeHtml(footerText || 'Chaudhary & Sons • ChaudharyStore Order Engine');

    return `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06);">
            <div style="background: #09090b; padding: 26px 24px; border-bottom: 3px solid ${badgeColor};">
                <span style="display: inline-block; background: rgba(255,255,255,0.08); border: 1px solid ${badgeColor}; color: ${badgeColor}; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 10px;">
                    ${safeBadge}
                </span>
                <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0;">${safeTitle}</h1>
                <p style="color: #a1a1aa; font-size: 12px; margin: 6px 0 0 0;">${safeSub}</p>
            </div>
            <div style="padding: 26px 24px; color: #18181b; font-size: 14px; line-height: 1.6;">
                ${bodyHtml}
                ${ctaLabel && ctaUrl ? `
                <div style="text-align: center; margin-top: 24px;">
                    <a href="${ctaUrl}" style="display: inline-block; background: ${badgeColor}; color: #ffffff; font-weight: 700; font-size: 13px; padding: 12px 26px; border-radius: 10px; text-decoration: none;">
                        ${escapeHtml(ctaLabel)}
                    </a>
                </div>` : ''}
            </div>
            <div style="background: #f4f4f5; border-top: 1px solid #e4e4e7; padding: 14px 24px; text-align: center;">
                <p style="color: #71717a; font-size: 11px; margin: 0;">${safeFooter}</p>
            </div>
        </div>
    `;
};

const renderOrderSummaryCard = (order) => {
    const safeOrderNo = escapeHtml(order.orderNumber);
    const safeProduct = escapeHtml(order.productTitle);
    const safeTotal = escapeHtml(formatInr(order.totalAmount));
    const safeQty = escapeHtml(String(order.quantity || 1));
    const safeBuyer = escapeHtml(order.userName || order.userEmail);
    const safeEmail = escapeHtml(order.userEmail);
    const safePhone = escapeHtml(order.userPhone || 'Not provided');

    return `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr>
                    <td style="padding: 5px 0; color: #64748b; width: 130px; font-weight: 600;">Order Number:</td>
                    <td style="padding: 5px 0; color: #0f172a; font-weight: 700;">${safeOrderNo}</td>
                </tr>
                <tr>
                    <td style="padding: 5px 0; color: #64748b; font-weight: 600;">Service:</td>
                    <td style="padding: 5px 0; color: #0f172a; font-weight: 700;">${safeProduct} (x${safeQty})</td>
                </tr>
                <tr>
                    <td style="padding: 5px 0; color: #64748b; font-weight: 600;">Total Amount:</td>
                    <td style="padding: 5px 0; color: #ea580c; font-weight: 800; font-size: 15px;">${safeTotal}</td>
                </tr>
                <tr>
                    <td style="padding: 5px 0; color: #64748b; font-weight: 600;">Customer:</td>
                    <td style="padding: 5px 0; color: #0f172a;">${safeBuyer} (${safeEmail})</td>
                </tr>
                <tr>
                    <td style="padding: 5px 0; color: #64748b; font-weight: 600;">Phone:</td>
                    <td style="padding: 5px 0; color: #0f172a;">${safePhone}</td>
                </tr>
            </table>
        </div>
    `;
};

const safeDispatchStoreEmail = async (params) => {
    const { hostingerMailToken, brevoApiKey } = getEmailConfig();
    if (!hostingerMailToken && !brevoApiKey) {
        console.log(`[CS STORE EMAIL DEV MOCK] (${params.logLabel}) To: ${params.toEmail} | Subject: ${params.subject}`);
        return true;
    }
    try {
        await dispatchEmail(params);
        return true;
    } catch (err) {
        console.error(`[CS STORE EMAIL ERROR] (${params.logLabel}):`, err.message);
        return false;
    }
};

export const sendStoreOrderRequestedEmails = async (order) => {
    const { adminEmail } = getEmailConfig();
    const frontendUrl = getPrimaryFrontendUrl();
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    const noteHtml = order.customerNote
        ? `<div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 12px; margin-top: 12px; font-size: 13px; color: #7c2d12;"><strong>Customer Brief:</strong><br/>${escapeHtml(order.customerNote)}</div>`
        : '';

    // 1. Alert Admin
    await safeDispatchStoreEmail({
        toEmail: adminEmail,
        toName: 'ChaudharyStore Admin',
        subject: `🛒 [New Order Request] ${order.orderNumber} — ${order.productTitle} (${formatInr(order.totalAmount)})`,
        html: buildStoreEmailShell({
            badgeText: 'New Order Request',
            badgeColor: '#f97316',
            title: `Order Requested: ${order.orderNumber}`,
            subtitle: `Received on ${timestamp} IST`,
            bodyHtml: `<p>A new digital service purchase request has arrived on <strong>ChaudharyStore</strong>. Review and Accept or Reject it from Admin Order Management.</p>${renderOrderSummaryCard(order)}${noteHtml}`,
            ctaLabel: 'Open Admin Order Management',
            ctaUrl: `${frontendUrl}/admin`
        }),
        text: `New ChaudharyStore Order Request: ${order.orderNumber} for ${order.productTitle} (${formatInr(order.totalAmount)}) by ${order.userName} (${order.userEmail}). Review at ${frontendUrl}/admin`,
        replyTo: { email: order.userEmail, name: order.userName || order.userEmail },
        logLabel: 'Store Order Requested (Admin)'
    });

    // 2. Confirmation to User
    await safeDispatchStoreEmail({
        toEmail: order.userEmail,
        toName: order.userName || order.userEmail,
        subject: `✅ Order Requested: ${order.orderNumber} — ${order.productTitle}`,
        html: buildStoreEmailShell({
            badgeText: 'Order Requested',
            badgeColor: '#f97316',
            title: 'Your Order Request Has Been Received!',
            subtitle: `Order ${order.orderNumber} • Status: Order Requested`,
            bodyHtml: `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>We have received your purchase request on <strong>ChaudharyStore</strong>. Our team will review it shortly. Once accepted, you will see the <strong>Pay via UPI QR</strong> option directly in your orders.</p>${renderOrderSummaryCard(order)}`,
            ctaLabel: 'Track My Order',
            ctaUrl: `${frontendUrl}/store`
        }),
        text: `Hi ${order.userName || 'Member'}, your order request ${order.orderNumber} for ${order.productTitle} (${formatInr(order.totalAmount)}) has been received. Status: Order Requested.`,
        logLabel: 'Store Order Requested (User)'
    });
};

export const sendStoreOrderDecisionEmail = async (order) => {
    const frontendUrl = getPrimaryFrontendUrl();
    const accepted = order.status === 'accepted';
    const noteBlock = order.adminNote
        ? `<div style="background: ${accepted ? '#ecfdf5' : '#fef2f2'}; border: 1px solid ${accepted ? '#a7f3d0' : '#fecaca'}; border-radius: 10px; padding: 12px; margin-top: 12px; font-size: 13px; color: ${accepted ? '#065f46' : '#991b1b'};"><strong>Admin Note:</strong> ${escapeHtml(order.adminNote)}</div>`
        : '';

    await safeDispatchStoreEmail({
        toEmail: order.userEmail,
        toName: order.userName || order.userEmail,
        subject: accepted
            ? `🎉 Order Accepted — Pay via UPI QR (${order.orderNumber})`
            : `❌ Order Request Rejected (${order.orderNumber})`,
        html: buildStoreEmailShell({
            badgeText: accepted ? 'Order Accepted • Ready to Pay' : 'Order Rejected',
            badgeColor: accepted ? '#10b981' : '#ef4444',
            title: accepted ? `Order ${order.orderNumber} Accepted!` : `Order ${order.orderNumber} Was Rejected`,
            subtitle: accepted ? 'Complete UPI QR payment to begin fulfillment' : 'Your purchase request could not be accepted',
            bodyHtml: accepted
                ? `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>Great news! Your order request has been <strong>Accepted</strong>. Please open <strong>ChaudharyStore → My Orders</strong> (or your Profile) to scan the UPI QR code and submit your UTR number.</p>${renderOrderSummaryCard(order)}${noteBlock}`
                : `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>Unfortunately, your order request for <strong>${escapeHtml(order.productTitle)}</strong> could not be accepted at this time.</p>${renderOrderSummaryCard(order)}${noteBlock}`,
            ctaLabel: accepted ? 'Pay Now via UPI QR' : 'View ChaudharyStore',
            ctaUrl: `${frontendUrl}/store`
        }),
        text: accepted
            ? `Order ${order.orderNumber} accepted! Pay ${formatInr(order.totalAmount)} via UPI QR at ${frontendUrl}/store`
            : `Order ${order.orderNumber} was rejected.${order.adminNote ? ` Reason: ${order.adminNote}` : ''}`,
        logLabel: accepted ? 'Store Order Accepted' : 'Store Order Rejected'
    });
};

export const sendStorePaymentSubmittedEmail = async (order) => {
    const { adminEmail } = getEmailConfig();
    const frontendUrl = getPrimaryFrontendUrl();
    const proofBlock = `
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px; margin-top: 12px; font-size: 13px; color: #1e3a8a;">
            <strong>Submitted UPI UTR / Ref ID:</strong> <span style="font-family: monospace; font-size: 15px;">${escapeHtml(order.paymentUtr)}</span>
            ${order.paymentProofUrl ? `<br/><strong>Payment Screenshot:</strong> Attached in Admin Order Management` : ''}
        </div>
    `;

    await safeDispatchStoreEmail({
        toEmail: adminEmail,
        toName: 'ChaudharyStore Admin',
        subject: `💳 [Verify UPI Payment] ${order.orderNumber} — UTR ${order.paymentUtr}`,
        html: buildStoreEmailShell({
            badgeText: 'UPI Payment Submitted',
            badgeColor: '#0284c7',
            title: `Verify Payment for ${order.orderNumber}`,
            subtitle: `${formatInr(order.totalAmount)} • UTR: ${order.paymentUtr}`,
            bodyHtml: `<p>The customer has submitted UPI payment details for <strong>${escapeHtml(order.productTitle)}</strong>. Please check your UPI/bank statement and verify the payment in Admin Order Management.</p>${renderOrderSummaryCard(order)}${proofBlock}`,
            ctaLabel: 'Verify Payment in Admin',
            ctaUrl: `${frontendUrl}/admin`
        }),
        text: `UPI Payment submitted for ${order.orderNumber} (${formatInr(order.totalAmount)}). UTR: ${order.paymentUtr}. Verify at ${frontendUrl}/admin`,
        replyTo: { email: order.userEmail, name: order.userName || order.userEmail },
        logLabel: 'Store Payment Submitted (Admin)'
    });
};

export const sendStorePaymentDecisionEmail = async (order, approved) => {
    const frontendUrl = getPrimaryFrontendUrl();
    const noteBlock = order.adminNote
        ? `<div style="background: ${approved ? '#ecfdf5' : '#fef2f2'}; border: 1px solid ${approved ? '#a7f3d0' : '#fecaca'}; border-radius: 10px; padding: 12px; margin-top: 12px; font-size: 13px; color: ${approved ? '#065f46' : '#991b1b'};"><strong>Note:</strong> ${escapeHtml(order.adminNote)}</div>`
        : '';

    await safeDispatchStoreEmail({
        toEmail: order.userEmail,
        toName: order.userName || order.userEmail,
        subject: approved
            ? `✅ Payment Successful — ${order.orderNumber}`
            : `⚠️ Payment Verification Issue — ${order.orderNumber}`,
        html: buildStoreEmailShell({
            badgeText: approved ? 'Payment Success' : 'Payment Needs Re-Submission',
            badgeColor: approved ? '#10b981' : '#f59e0b',
            title: approved ? `Payment Verified for ${order.orderNumber}` : `Could Not Verify UTR for ${order.orderNumber}`,
            subtitle: approved ? `UTR ${order.paymentUtr} confirmed • Fulfillment underway` : 'Please review and re-submit your UPI payment details',
            bodyHtml: approved
                ? `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>Your UPI payment of <strong>${escapeHtml(formatInr(order.totalAmount))}</strong> (UTR: <code>${escapeHtml(order.paymentUtr)}</code>) has been verified! Our team is now preparing your order fulfillment.</p>${renderOrderSummaryCard(order)}${noteBlock}`
                : `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>We could not match the submitted UTR for order <strong>${escapeHtml(order.orderNumber)}</strong>. You can re-open the UPI QR payment option in your orders and submit the correct UTR / screenshot.</p>${renderOrderSummaryCard(order)}${noteBlock}`,
            ctaLabel: approved ? 'View Order Receipt' : 'Retry Payment Submission',
            ctaUrl: `${frontendUrl}/store`
        }),
        text: approved
            ? `Payment of ${formatInr(order.totalAmount)} verified for ${order.orderNumber} (UTR: ${order.paymentUtr}).`
            : `Payment verification failed for ${order.orderNumber}.${order.adminNote ? ` Note: ${order.adminNote}` : ''} Please retry at ${frontendUrl}/store`,
        logLabel: approved ? 'Store Payment Verified' : 'Store Payment Rejected'
    });
};

export const sendStoreOrderFulfilledEmail = async (order) => {
    const frontendUrl = getPrimaryFrontendUrl();
    const safeFulfillmentHref = /^https?:\/\//i.test(String(order.fulfillmentLink || '').trim())
        ? String(order.fulfillmentLink).trim()
        : '';
    const deliveryBlock = `
        <div style="background: #ecfdf5; border: 1px solid #6ee7b7; border-radius: 12px; padding: 16px; margin-top: 14px; font-size: 13px; color: #064e3b;">
            <strong style="display: block; margin-bottom: 6px; font-size: 14px;">📦 Fulfillment &amp; Delivery Details</strong>
            ${order.fulfillmentNote ? `<p style="margin: 0 0 8px 0; white-space: pre-wrap;">${escapeHtml(order.fulfillmentNote)}</p>` : ''}
            ${safeFulfillmentHref ? `<p style="margin: 0;"><strong>Access / Delivery Link:</strong> <a href="${escapeHtml(safeFulfillmentHref)}" style="color: #047857; font-weight: 700;">${escapeHtml(safeFulfillmentHref)}</a></p>` : ''}
        </div>
    `;

    await safeDispatchStoreEmail({
        toEmail: order.userEmail,
        toName: order.userName || order.userEmail,
        subject: `🚀 Order Fulfilled: ${order.orderNumber} — ${order.productTitle}`,
        html: buildStoreEmailShell({
            badgeText: 'Order Fulfilled',
            badgeColor: '#10b981',
            title: `Your Order ${order.orderNumber} Is Fulfilled!`,
            subtitle: 'Thank you for ordering from ChaudharyStore',
            bodyHtml: `<p>Hi <strong>${escapeHtml(order.userName || 'Member')}</strong>,</p><p>Your digital service order has been completed and fulfilled! You can access your delivery details below or anytime in your Orders dashboard.</p>${renderOrderSummaryCard(order)}${deliveryBlock}`,
            ctaLabel: 'View My Completed Orders',
            ctaUrl: `${frontendUrl}/store`
        }),
        text: `Order ${order.orderNumber} (${order.productTitle}) is fulfilled! ${order.fulfillmentNote || ''} ${order.fulfillmentLink || ''}`,
        logLabel: 'Store Order Fulfilled'
    });
};

/**
 * Send Branded Feature Announcement / Promotional Email (Supports Multiple Visual Templates)
 */
export const sendStoreAnnouncementEmail = async ({
    toEmail,
    recipientName = 'Member',
    subject,
    badgeText = 'NEW FEATURE LAUNCH',
    headline,
    message,
    highlights = [],
    highlightsTitle = "What's New on CS Corporation",
    emailTheme = 'launch-orange',
    ctaLabel = 'Explore Now',
    ctaUrl
}) => {
    const frontendUrl = getPrimaryFrontendUrl();
    const { hostingerMailToken, brevoApiKey } = getEmailConfig();
    const safeCtaUrl = /^https?:\/\//i.test(String(ctaUrl || '').trim())
        ? String(ctaUrl).trim()
        : `${frontendUrl}/cv-builder`;

    const safeName = escapeHtml(recipientName || 'Member');
    const safeBadge = escapeHtml(badgeText || 'NEW FEATURE LAUNCH');
    const safeHeadline = escapeHtml(headline || '');
    const safeMessage = escapeHtml(message || '').replace(/\n/g, '<br/>');
    const safeHighlightsTitle = escapeHtml(highlightsTitle || "What's New");
    const safeCtaLabel = escapeHtml(ctaLabel || 'Explore Now');
    const cleanHighlights = Array.isArray(highlights)
        ? highlights.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 8)
        : [];

    let html = '';

    if (emailTheme === 'dark-executive') {
        // TEMPLATE LAYOUT B: Dark Obsidian Executive Hero + Numbered Feature Bento
        const numberedHighlightsHtml = cleanHighlights.length > 0
            ? `
                <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 14px; padding: 18px 20px; margin: 20px 0;">
                    <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; color: #ea580c; margin-bottom: 12px;">
                        ${safeHighlightsTitle}
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        ${cleanHighlights.map((item, idx) => `
                            <tr>
                                <td width="28" valign="top" style="padding: 5px 0;">
                                    <span style="display: inline-block; width: 20px; height: 20px; line-height: 20px; text-align: center; border-radius: 999px; background: #09090b; color: #fb923c; font-size: 11px; font-weight: 800;">
                                        ${idx + 1}
                                    </span>
                                </td>
                                <td valign="top" style="padding: 5px 0 5px 8px; color: #18181b; font-size: 13.5px; line-height: 1.55;">
                                    ${escapeHtml(item)}
                                </td>
                            </tr>
                        `).join('')}
                    </table>
                </div>
            `
            : '';

        html = `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
            <body style="margin: 0; padding: 24px 12px; background: #f4f4f8; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #09090b;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; border: 1px solid #e4e4e7; box-shadow: 0 12px 32px rgba(9,9,11,0.08);">
                    <tr>
                        <td style="background: #09090b; padding: 30px 28px 26px; border-bottom: 4px solid #f97316;">
                            <div style="font-size: 10.5px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: #fb923c; margin-bottom: 10px;">
                                ● ${safeBadge}
                            </div>
                            <h1 style="margin: 0; font-size: 24px; line-height: 1.25; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">
                                ${safeHeadline}
                            </h1>
                            <div style="margin-top: 10px; font-size: 12px; color: #a1a1aa;">
                                CS Corporation (cscorp.in) • Career &amp; Productivity Ecosystem
                            </div>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 26px 28px 24px; font-size: 14.5px; line-height: 1.68; color: #27272a;">
                            <p style="margin: 0 0 12px 0;">Hi <strong style="color: #09090b;">${safeName}</strong>,</p>
                            <p style="margin: 0 0 14px 0;">${safeMessage}</p>
                            ${numberedHighlightsHtml}
                            <div style="text-align: center; margin: 26px 0 14px;">
                                <a href="${safeCtaUrl}" style="display: inline-block; padding: 14px 30px; border-radius: 999px; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); background-color: #ea580c; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 14px; letter-spacing: 0.01em;">
                                    ${safeCtaLabel} &rarr;
                                </a>
                            </div>
                            <p style="font-size: 12px; color: #71717a; text-align: center; margin: 18px 0 0;">
                                Questions or feedback? Reply directly or write to <a href="mailto:support@cscorp.in" style="color: #ea580c; font-weight: 700; text-decoration: none;">support@cscorp.in</a>.
                            </p>
                        </td>
                    </tr>
                    <tr>
                        <td style="background: #fafafc; padding: 16px 24px; border-top: 1px solid #ececef; text-align: center; font-size: 11.5px; color: #71717a;">
                            Chaudhary &amp; Sons Corporation (cscorp.in) • You received this product update because you have an account on cscorp.in.
                        </td>
                    </tr>
                </table>
            </body>
            </html>
        `;
    } else {
        // TEMPLATE LAYOUT A: Warm Branded Launch Spotlight Card
        const highlightsHtml = cleanHighlights.length > 0
            ? `
                <div style="background: #fff7ed; border: 1px solid #fed7aa; border-radius: 14px; padding: 16px 18px; margin: 18px 0;">
                    <div style="font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #c2410c; margin-bottom: 10px;">
                        ✨ ${safeHighlightsTitle}
                    </div>
                    <ul style="margin: 0; padding-left: 18px; color: #7c2d12; font-size: 13.5px; line-height: 1.7;">
                        ${cleanHighlights.map((item) => `<li style="margin-bottom: 4px;">${escapeHtml(item)}</li>`).join('')}
                    </ul>
                </div>
            `
            : '';

        html = buildStoreEmailShell({
            badgeText,
            badgeColor: '#f97316',
            title: headline,
            subtitle: 'Chaudhary & Sons (cscorp.in) • Product Update',
            bodyHtml: `
                <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
                <p style="margin: 0 0 12px 0;">${safeMessage}</p>
                ${highlightsHtml}
                <p style="font-size: 12.5px; color: #52525b; margin-top: 18px;">
                    Need help or have a custom requirement? Reply directly or write to <a href="mailto:support@cscorp.in" style="color: #ea580c; font-weight: 700; text-decoration: none;">support@cscorp.in</a>.
                </p>
            `,
            ctaLabel,
            ctaUrl: safeCtaUrl,
            footerText: 'Chaudhary & Sons (cscorp.in) • You received this feature update because you have an account on cscorp.in'
        });
    }

    const text = `Hi ${recipientName || 'Member'},\n\n${headline}\n\n${message}\n\n${cleanHighlights.map((h) => `- ${h}`).join('\n')}\n\n${ctaLabel}: ${safeCtaUrl}\n\nSupport: support@cscorp.in`;

    if (!hostingerMailToken && !brevoApiKey) {
        console.log(`[ANNOUNCEMENT DEV MOCK] To: ${toEmail} | Theme: ${emailTheme} | Subject: ${subject}`);
        return { sent: true, provider: 'mock' };
    }

    return await dispatchEmail({
        toEmail,
        toName: recipientName || toEmail,
        subject,
        html,
        text,
        logLabel: 'CSCorp Feature Announcement'
    });
};




