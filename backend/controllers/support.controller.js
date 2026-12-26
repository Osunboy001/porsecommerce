import { z } from 'zod'
import { env } from '../config/env.js'
import { askGemini, isGeminiConfigured } from '../lib/gemini.js'
import { SUPPORT_PROMPT } from '../lib/support-prompt.js'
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
    message: z.string().trim().min(1, 'Type a question first').max(1500, 'Keep your message under 1500 characters').optional(),
    audio: audioSchema.optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().trim().min(1).max(1500),
        }),
      )
      .max(14)
      .optional(),
  })
  .refine((data) => Boolean(data.message || data.audio), { message: 'Type a message or record a voice note' })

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

    const reply = await askGemini({ system: SUPPORT_PROMPT, messages })
    res.json({ reply })
  } catch (error) {
    next(error)
  }
}
