import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from 'dotenv'

const here = path.dirname(fileURLToPath(import.meta.url))
config({ path: path.resolve(here, '../../.env') })

const ngnPerUsd = Number(process.env.VITE_NGN_PER_USD ?? process.env.NGN_PER_USD ?? 1500)

export const env = {
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/porsecommerce',
  mongoDbName: process.env.MONGODB_DB,
  webUrl: process.env.WEB_URL ?? 'http://localhost:5173',
  appUrl: (process.env.APP_URL ?? process.env.WEB_URL ?? 'http://localhost:5173').replace(/\/$/, ''),
  port: Number(process.env.PORT ?? 4000),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  adminApiKey: process.env.ADMIN_API_KEY ?? '',
  jwtSecret: process.env.JWT_SECRET ?? '',
  seedAdminEmail: process.env.ADMIN_SEED_EMAIL ?? 'admin@example.com',
  seedAdminPassword: process.env.ADMIN_SEED_PASSWORD ?? '',
  mailFromEmail: process.env.MAIL_FROM_EMAIL ?? '',
  mailFromName: process.env.MAIL_FROM_NAME ?? 'Porse Commerce',
  // Brevo REST API key (starts with "xkeysib-").
  brevoApiKey: process.env.BREVO_API_KEY ?? '',
  // Google Gemini API key for the AI support chat.
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  // Cloudflare Turnstile secret key for server-side bot checks.
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY ?? '',
  // Flutterwave Standard payment gateway.
  flutterwaveSecretKey: process.env.FLUTTERWAVE_SECRET_KEY ?? '',
  flutterwaveWebhookHash: process.env.FLUTTERWAVE_WEBHOOK_HASH ?? '',
  // NGN per 1 USD, shared with the frontend display conversion.
  ngnPerUsd: Number.isFinite(ngnPerUsd) && ngnPerUsd > 0 ? ngnPerUsd : 1500,
}
