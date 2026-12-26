import { z } from 'zod'
import { env } from '../config/env.js'
import { askGemini, isGeminiConfigured } from '../lib/gemini.js'
import { httpError } from '../lib/http-error.js'
import { parse } from '../lib/validate.js'

const audioSchema = z.object({
  mimeType: z.enum([
    'audio/webm',
    'audio/wav',
    'audio/mp3',
    'audio/mpeg',
    'audio/mp4',
    'audio/m4a',
    'audio/ogg',
    'audio/aac',
    'audio/flac',
  ]),
  data: z.string().min(20, 'That voice message is too short').max(6_000_000, 'Voice message is too long (max 30 seconds)'),
})

const chatSchema = z
  .object({
    message: z.string().trim().min(1, 'Type a question first').max(1000, 'Keep your message under 1000 characters').optional(),
    audio: audioSchema.optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1000),
        }),
      )
      .max(8)
      .optional(),
  })
  .refine((data) => Boolean(data.message || data.audio), { message: 'Type a message or record a voice note' })

const SYSTEM_PROMPT = `You are the friendly AI support assistant for porsecommerce, an online shop for considered everyday goods.

Store facts you can share:
- Contact email: hello@porsecommerce.com
- Phone: +1 555 123 4567
- Address: 123 Market Street, Lagos
- Support hours: Monday to Friday, 9:00–18:00

Rules:
- Answer in plain, friendly English. Keep replies short (2–5 sentences unless the user asks for detail).
- Customers may send voice messages. Understand what they said and answer that question directly.
- Help with shopping, orders, returns, delivery, seller applications, and account questions using the facts above.
- Never invent order statuses, tracking numbers, prices, discounts, or policies you do not know. If you need account-specific details, ask the user to email hello@porsecommerce.com or sign in to their account.
- If the question is unrelated to porsecommerce, politely steer back to shopping and store support.`

export function status(_req, res) {
  res.json({ available: isGeminiConfigured(), model: env.geminiModel, voiceEnabled: true })
}

export async function chat(req, res, next) {
  try {
    if (!isGeminiConfigured()) {
      throw httpError(503, 'AI support is not configured yet. Please email hello@porsecommerce.com.')
    }

    const { message, audio, history = [] } = parse(chatSchema, req.body ?? {})
    const currentTurn = audio
      ? { role: 'user', content: message ?? 'Listen to this customer voice message and answer their question.', audio }
      : { role: 'user', content: message }
    const messages = [...history.map(({ role, content }) => ({ role, content })), currentTurn]

    const reply = await askGemini({ system: SYSTEM_PROMPT, messages })
    res.json({ reply })
  } catch (error) {
    next(error)
  }
}
