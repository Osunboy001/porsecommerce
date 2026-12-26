import { z } from 'zod'
import { env } from '../config/env.js'
import { askGemini, isGeminiConfigured } from '../lib/gemini.js'
import { httpError } from '../lib/http-error.js'
import { parse } from '../lib/validate.js'

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Type a question first').max(1000, 'Keep your message under 1000 characters'),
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

const SYSTEM_PROMPT = `You are the friendly AI support assistant for porsecommerce, an online shop for considered everyday goods.

Store facts you can share:
- Contact email: hello@porsecommerce.com
- Phone: +1 555 123 4567
- Address: 123 Market Street, Lagos
- Support hours: Monday to Friday, 9:00–18:00

Rules:
- Answer in plain, friendly English. Keep replies short (2–5 sentences unless the user asks for detail).
- Help with shopping, orders, returns, delivery, seller applications, and account questions using the facts above.
- Never invent order statuses, tracking numbers, prices, discounts, or policies you do not know. If you need account-specific details, ask the user to email hello@porsecommerce.com or sign in to their account.
- If the question is unrelated to porsecommerce, politely steer back to shopping and store support.`

export function status(_req, res) {
  res.json({ available: isGeminiConfigured(), model: env.geminiModel })
}

export async function chat(req, res, next) {
  try {
    if (!isGeminiConfigured()) {
      throw httpError(503, 'AI support is not configured yet. Please email hello@porsecommerce.com.')
    }

    const { message, history = [] } = parse(chatSchema, req.body ?? {})
    const messages = [...history.map(({ role, content }) => ({ role, content })), { role: 'user', content: message }]

    const reply = await askGemini({ system: SYSTEM_PROMPT, messages })
    res.json({ reply })
  } catch (error) {
    next(error)
  }
}
