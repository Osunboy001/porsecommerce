import { env } from '../config/env.js'
import { httpError } from './http-error.js'

const REQUEST_TIMEOUT_MS = 45_000

export function isGeminiConfigured() {
  return Boolean(env.geminiApiKey)
}

// Calls the Google Gemini generateContent API. The key stays on the server
// and is never sent to the browser. Messages may include inline audio parts.
export async function askGemini({ system, messages }) {
  if (!isGeminiConfigured()) {
    throw httpError(503, 'AI support is not configured yet. Please email hello@porsecommerce.com.')
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent`

  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.geminiApiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(({ role, content, audio }) => ({
          role: role === 'assistant' ? 'model' : 'user',
          parts: audio
            ? [
                { text: content || 'Listen to this customer voice message and answer their question.' },
                { inlineData: { mimeType: audio.mimeType, data: audio.data } },
              ]
            : [{ text: content }],
        })),
        generationConfig: {
          maxOutputTokens: 800,
          temperature: 0.7,
        },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch {
    throw httpError(502, 'AI support could not reach Gemini right now. Please try again shortly.')
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = payload?.error?.message ?? `Gemini responded ${response.status}`
    throw httpError(502, `AI support is temporarily unavailable: ${detail}`)
  }

  const reply = (payload?.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim()

  if (!reply) throw httpError(502, 'AI support returned an empty reply. Please try again.')
  return reply
}
