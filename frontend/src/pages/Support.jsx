import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, ChevronRight, MessageCircle, Mic, RotateCcw, Send, Sparkles, Square, X } from 'lucide-react'
import { askSupport, getSupportStatus } from '../lib/api'
import TurnstileWidget from '../components/TurnstileWidget'

const GREETING = {
  role: 'assistant',
  content:
    'Hi! I’m the porsecommerce AI assistant. Tell me what’s going on — a question, an order problem, a return, or a seller application — and we’ll work through it together. You can type or send a voice message.',
}

const SUGGESTIONS = [
  'How do I track my order?',
  'What is your return policy?',
  'How can I become a seller?',
  'How do I contact a real person?',
]

const MAX_RECORD_SECONDS = 30
const MAX_AUDIO_BYTES = 4 * 1024 * 1024
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('Could not read the recording'))
    reader.readAsDataURL(blob)
  })
}

function toChatHistory(messages) {
  return messages
    .filter((item) => !item.audioUrl && (item.role === 'user' || item.role === 'assistant'))
    .slice(-14)
    .map(({ role, content }) => ({ role, content }))
}

function formatDuration(seconds) {
  return `0:${String(seconds).padStart(2, '0')}`
}

export default function Support() {
  const [messages, setMessages] = useState([GREETING])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [available, setAvailable] = useState(true)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [micError, setMicError] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const bottomRef = useRef(null)
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const stopTimerRef = useRef(null)
  const cancelledRef = useRef(false)
  const urlsRef = useRef([])

  useEffect(() => {
    let cancelled = false
    getSupportStatus()
      .then((status) => {
        if (!cancelled) setAvailable(Boolean(status.available))
      })
      .catch(() => {
        if (!cancelled) setAvailable(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy, error, recording])

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current)
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      streamRef.current?.getTracks().forEach((track) => track.stop())
      urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    },
    [],
  )

  function clearRecordingTimers() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current)
    timerRef.current = null
    stopTimerRef.current = null
  }

  function cleanupRecording() {
    clearRecordingTimers()
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    recorderRef.current = null
    setRecording(false)
  }

  async function sendVoice(audioUrl, base64, mimeType) {
    const history = toChatHistory(messages)
    setMessages((current) => [...current, { role: 'user', content: 'Voice message', audioUrl }])
    setError('')
    setBusy(true)
    try {
      const reply = await askSupport({ audio: { mimeType, data: base64 } }, history, turnstileToken)
      setMessages((current) => [...current, { role: 'assistant', content: reply }])
    } catch (err) {
      setError(err.message)
    } finally {
      setTurnstileToken('')
      setTurnstileResetKey((key) => key + 1)
      setBusy(false)
    }
  }

  async function startRecording() {
    if (busy || recording || !available) return
    setMicError('')

    const mimeType = pickMimeType()
    if (!navigator.mediaDevices?.getUserMedia || !mimeType) {
      setMicError('Voice recording is not supported in this browser. You can type your question instead.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, { mimeType })
      streamRef.current = stream
      recorderRef.current = recorder
      chunksRef.current = []
      cancelledRef.current = false

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType })
        chunksRef.current = []
        cleanupRecording()
        if (cancelledRef.current) return
        if (blob.size < 100) {
          setMicError('That recording was too short. Try again.')
          return
        }
        if (blob.size > MAX_AUDIO_BYTES) {
          setMicError('Voice message is too long (max 30 seconds).')
          return
        }
        try {
          const base64 = await blobToBase64(blob)
          const url = URL.createObjectURL(blob)
          urlsRef.current.push(url)
          await sendVoice(url, base64, mimeType.split(';')[0])
        } catch {
          setMicError('Could not read that recording. Please try again.')
        }
      }

      recorder.start(250)
      setRecordSeconds(0)
      setRecording(true)
      timerRef.current = window.setInterval(() => setRecordSeconds((seconds) => seconds + 1), 1000)
      stopTimerRef.current = window.setTimeout(() => {
        if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      }, MAX_RECORD_SECONDS * 1000)
    } catch {
      cleanupRecording()
      setMicError('Microphone access was blocked. Allow the mic in your browser settings and try again.')
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  function cancelRecording() {
    cancelledRef.current = true
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    else cleanupRecording()
    setMicError('')
  }

  async function sendMessage(text) {
    const message = String(text ?? '').trim()
    if (!message || busy || recording) return

    const history = toChatHistory(messages)
    setMessages((current) => [...current, { role: 'user', content: message }])
    setInput('')
    setError('')
    setBusy(true)

    try {
      const reply = await askSupport(message, history, turnstileToken)
      setMessages((current) => [...current, { role: 'assistant', content: reply }])
    } catch (err) {
      setError(err.message)
    } finally {
      setTurnstileToken('')
      setTurnstileResetKey((key) => key + 1)
      setBusy(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage(input)
  }

  function resetChat() {
    if (recording) cancelRecording()
    setMessages([GREETING])
    setInput('')
    setError('')
    setMicError('')
  }

  return (
    <main className="mx-auto max-w-7xl px-5 pb-24 pt-6 sm:px-8 sm:pt-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
        <Link to="/" className="transition hover:text-ink">Home</Link>
        <ChevronRight size={13} />
        <span className="font-medium text-ink">AI Support</span>
      </nav>

      <div className="mt-8 overflow-hidden rounded-[2rem] bg-purple-700 px-6 py-10 text-white sm:px-12 sm:py-14">
        <span className="inline-flex items-center gap-2 rounded-full bg-ember-500 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white">
          <Sparkles size={13} /> Powered by Gemini
        </span>
        <h1 className="mt-5 max-w-2xl font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Ask porse AI anything.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-purple-100 sm:text-base">
          Quick answers about shopping, delivery, returns, and selling — type or send a voice message, any time.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_300px] lg:items-start">
        <section className="flex min-h-[540px] flex-col rounded-4xl border border-black/[0.06] bg-white shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-purple-600 text-white">
                <MessageCircle size={18} />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-ink">Support chat</h2>
                <p className="text-xs text-muted">
                  {available ? 'Online · Text & voice powered by Gemini' : 'AI key not configured yet'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetChat}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-purple-300 hover:text-ink"
            >
              <RotateCcw size={13} /> New chat
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-6" aria-live="polite">
            {messages.map((item, index) => (
              <div
                key={index}
                className={`flex ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    item.role === 'user'
                      ? 'bg-ink text-white'
                      : 'border border-black/[0.06] bg-canvas text-ink'
                  }`}
                >
                  {item.audioUrl ? (
                    <div className="space-y-1.5">
                      <audio controls src={item.audioUrl} className="h-9 w-56 max-w-full" />
                      <p className="text-[11px] opacity-70">Voice message</p>
                    </div>
                  ) : (
                    item.content
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-black/[0.06] bg-canvas px-4 py-3 text-sm text-muted">
                  Thinking…
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {messages.length <= 1 && (
            <div className="flex flex-wrap gap-2 px-6 pb-3">
              {SUGGESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={busy || recording}
                  onClick={() => sendMessage(question)}
                  className="rounded-full border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-800 transition hover:bg-purple-100 disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="border-t border-black/[0.06] p-4 sm:p-5">
            {recording && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-purple-50 px-3.5 py-2.5 text-xs font-semibold text-purple-800">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-ember-500" />
                  Recording {formatDuration(recordSeconds)} / {formatDuration(MAX_RECORD_SECONDS)}
                </span>
                <button type="button" onClick={cancelRecording} className="inline-flex items-center gap-1 text-muted hover:text-ink">
                  <X size={13} /> Cancel
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-2xl border border-black/10 bg-canvas px-3 py-2 focus-within:border-purple-400 focus-within:ring-4 focus-within:ring-purple-100">
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={available ? 'Write your question…' : 'AI support is unavailable right now'}
                disabled={!available || busy || recording}
                maxLength={1500}
                className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-ink outline-none placeholder:text-muted/70"
              />
              <button
                type="button"
                onClick={recording ? stopRecording : startRecording}
                disabled={!available || busy}
                aria-label={recording ? 'Stop and send voice message' : 'Record a voice message'}
                title={recording ? 'Stop and send' : 'Send a voice message (max 30s)'}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  recording ? 'bg-ember-500 text-white hover:bg-ember-600' : 'bg-purple-100 text-purple-700 hover:bg-purple-200'
                }`}
              >
                {recording ? <Square size={15} fill="currentColor" /> : <Mic size={18} />}
              </button>
              <button
                type="submit"
                disabled={!available || busy || recording || !input.trim()}
                aria-label="Send message"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ember-500 text-white transition hover:bg-ember-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp size={18} />
              </button>
            </div>

            <div className="mt-3">
              <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />
            </div>

            {micError && (
              <div className="mt-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {micError}
              </div>
            )}
            <p className="mt-2 text-center text-[11px] text-muted">
              Type a question or tap the mic for a voice message (max 30s). For order-specific help, email hello@porsecommerce.com.
            </p>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-soft">
            <Send size={20} className="text-purple-600" />
            <h2 className="mt-4 font-display text-lg font-bold text-ink">Talk to a human</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Need help with a specific order or account? Our team replies within one business day.
            </p>
            <Link to="/contact" className="btn-primary mt-5 w-full py-2.5 text-center text-xs">
              Contact support
            </Link>
          </div>
          <div className="rounded-3xl border border-black/[0.06] bg-white p-6 shadow-soft">
            <h2 className="font-display text-lg font-bold text-ink">Support hours</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">Monday to Friday, 9:00–18:00.</p>
            <p className="mt-3 font-accent text-sm font-semibold text-ink">hello@porsecommerce.com</p>
            <p className="mt-1 font-accent text-sm font-semibold text-ink">+1 555 123 4567</p>
          </div>
        </aside>
      </div>
    </main>
  )
}
