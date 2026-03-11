const nodemailer = require('nodemailer');

// ── CONFIGURATION ──
// For real emails, use environment variables.
// If not provided, it will dynamically create an Ethereal test account.
let transporter = null;

async function getTransporter() {
    if (transporter) return transporter;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
        console.log("Using Real Gmail SMTP Configuration.");
        transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS // 16-character App Password
            }
        });
    } else {
        console.warn("No Email Credentials in .env. Falling back to Mock Ethereal System.");
        const testAccount = await nodemailer.createTestAccount();
        transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            auth: {
                user: testAccount.user,
                pass: testAccount.pass
            }
        });
    }
    return transporter;
}

async function sendNotification(email, title, status) {
    if (!email) return;

    const mailer = await getTransporter();

    const isResolved = status === 'Resolved';
    const isNew = status.includes('Pending');
    const isFlagged = status.includes('Flagged');

    console.log(`Sending email to ${email} for status update: ${status}`);

    const mailOptions = {
        from: '"CivicSense Dispatch" <no-reply@civicsense.gov>',
        to: email,
        subject: `CivicSense Update: [${status.toUpperCase()}] ${title}`,
        text: `Hello,\n\nThe status of your civic report "${title}" is now: ${status}.\n\nThank you for helping keep our city safe.\n- CivicSense AI System`,
        html: `
            <div style="font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; border-radius: 20px; border: 1px solid #e0e7ff; max-width: 600px; background: #ffffff; color: #1e293b; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
                <div style="border-bottom: 2px solid #0078d4; padding-bottom: 20px; margin-bottom: 30px; text-align: center;">
                    <h1 style="color: #0078d4; margin: 0; font-size: 24px; letter-spacing: -1px;">CIVICSENSE <span style="font-weight: 400; color: #64748b;">INTELLIGENCE</span></h1>
                </div>
                
                <p>Hello Citizen,</p>
                <p>You are receiving this update regarding your civic report:</p>
                
                <div style="padding: 24px; background: #f8fafc; border-radius: 12px; border-left: 6px solid ${isResolved ? '#10b981' : isFlagged ? '#ef4444' : '#0078d4'}; margin: 25px 0;">
                    <div style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-weight: 700; margin-bottom: 8px;">Subject</div>
                    <div style="font-size: 18px; font-weight: 700; margin-bottom: 15px; color: #0f172a;">${title}</div>
                    
                    <div style="font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; font-weight: 700; margin-bottom: 8px;">Current Status</div>
                    <div style="display: inline-block; padding: 6px 14px; background: ${isResolved ? '#dcfce7' : isFlagged ? '#fee2e2' : '#e0f2fe'}; color: ${isResolved ? '#166534' : isFlagged ? '#991b1b' : '#075985'}; border-radius: 20px; font-weight: 800; font-size: 14px; border: 1px solid ${isResolved ? '#10b98133' : isFlagged ? '#ef444433' : '#0078d433'};">
                        ${status.toUpperCase()}
                    </div>
                </div>

                <div style="padding: 20px; background: ${isResolved ? '#f0fdf4' : '#f8fafc'}; border-radius: 12px; margin-bottom: 30px;">
                    <p style="margin: 0; font-size: 15px; line-height: 1.6;">
                        ${isResolved
                ? "✅ <strong>Good news!</strong> The authorities have marked this issue as <strong>RESOLVED</strong>. Your contribution has directly improved the infrastructure of our city. We have credited 50 points to your citizen account."
                : isNew
                    ? "📡 Your report has been successfully hashed into the city ledger and is currently <strong>PENDING</strong> review by the AI Verification Engine and department dispatch."
                    : isFlagged
                        ? "⚠️ Our AI system detected inconsistencies in your report. It has been flagged for manual review by an auditor."
                        : `The status of your report has changed to: <strong>${status}</strong>.`
            }
                    </p>
                </div>
                
                <p style="font-size: 14px; color: #64748b; text-align: center;">Thank you for being a part of the future of city management.</p>
                <div style="text-align: center; margin-top: 30px; border-top: 1px solid #f1f5f9; padding-top: 20px;">
                    <small style="color: #94a3b8;">&copy; 2026 CivicSense AI Operations • Secured by Blockchain</small>
                </div>
            </div>
        `
    };

    try {
        const info = await mailer.sendMail(mailOptions);
        console.log("-----------------------------------------");
        console.log(`📨 EMAIL DISPATCHED TO: ${email}`);
        if (!process.env.EMAIL_USER) {
            const previewUrl = nodemailer.getTestMessageUrl(info);
            console.log("🔗 Preview URL:", previewUrl);
        }
        console.log("-----------------------------------------");
        return info;
    } catch (err) {
        console.error("Email send error:", err.message);
    }
}

module.exports = { sendNotification };
