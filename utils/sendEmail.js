import "dotenv/config";
import nodemailer from "nodemailer";

const requiredEmailConfig = ["EMAIL_HOST", "EMAIL_PORT", "EMAIL_USER", "EMAIL_PASS"];
let cachedTransporter = null;

const getTransporter = () => {
    for (const key of requiredEmailConfig) {
        if (!process.env[key]) {
            throw new Error(`${key} is not configured`);
        }
    }

    const port = Number(process.env.EMAIL_PORT);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
        throw new Error("Invalid EMAIL_PORT configuration");
    }

    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port,
            secure: port === 465,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
    }

    return cachedTransporter;
};

export const verifyEmailConnection = async () => {
    const transporter = getTransporter();
    console.log({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT),
        userConfigured: Boolean(process.env.EMAIL_USER),
        passConfigured: Boolean(process.env.EMAIL_PASS)
    });

    await transporter.verify();
    console.log("Email connection verified successfully");
};

const sendEmail = async ({ to, subject, text }) => {
    const cleanPass = (process.env.EMAIL_PASS || "").trim();
    const looksLikeGmailAppPassword = /^[a-zA-Z0-9]{16}$/.test(cleanPass);

    if (process.env.NODE_ENV !== "production" && !looksLikeGmailAppPassword) {
        console.log("========== [DEV MOCK EMAIL] ==========");
        console.log("To:", to);
        console.log("Subject:", subject);
        console.log("======================================");
        return { accepted: [to], mocked: true };
    }

    const transporter = getTransporter();
    return transporter.sendMail({
        from: process.env.EMAIL_USER,
        to,
        subject,
        text
    });
};
export default sendEmail;