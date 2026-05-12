import { useMemo, useRef, useState } from 'react'

const TARGET_LANGUAGES = [
  { key: 'bn', name: 'Bengali', native: 'বাংলা', dir: 'ltr' },
  { key: 'hi', name: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { key: 'ar', name: 'Arabic', native: 'العربية', dir: 'rtl' },
]

const initialTranslations = TARGET_LANGUAGES.reduce((acc, lang) => {
  acc[lang.key] = { interim: '', final: [] }
  return acc
}, {})

function App() {
  const [isRecording, setIsRecording] = useState(false)
  const [isConnected, setIsConnected] = useState(false)
  const [sourceInterim, setSourceInterim] = useState('')
  const [sourceFinal, setSourceFinal] = useState([])
  const [translations, setTranslations] = useState(initialTranslations)
  const [error, setError] = useState('')

  const socketRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const mediaStreamRef = useRef(null)

  const wsUrl = useMemo(
    () => import.meta.env.VITE_TRANSLATION_WS_URL || 'ws://localhost:8080/realtime-translate',
    [],
  )

  const connectSocket = () => {
    if (socketRef.current) return

    const socket = new WebSocket(wsUrl)

    socket.onopen = () => {
      setIsConnected(true)
      setError('')
      socket.send(
        JSON.stringify({
          type: 'session.start',
          source_language: 'en',
          target_languages: TARGET_LANGUAGES.map((lang) => lang.key),
          format: 'webm',
        }),
      )
    }

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)

        if (payload.type === 'source.interim') setSourceInterim(payload.text || '')

        if (payload.type === 'source.final') {
          setSourceInterim('')
          setSourceFinal((prev) => [...prev, payload.text || ''])
        }

        if (payload.type === 'translation.interim') {
          setTranslations((prev) => ({
            ...prev,
            [payload.language]: {
              ...prev[payload.language],
              interim: payload.text || '',
            },
          }))
        }

        if (payload.type === 'translation.final') {
          setTranslations((prev) => ({
            ...prev,
            [payload.language]: {
              interim: '',
              final: [...prev[payload.language].final, payload.text || ''],
            },
          }))
        }

        if (payload.type === 'error') setError(payload.message || 'Translation service error')
      } catch {
        setError('Invalid server event received')
      }
    }

    socket.onerror = () => setError('Socket connection failed')

    socket.onclose = () => {
      setIsConnected(false)
      socketRef.current = null
    }

    socketRef.current = socket
  }

  const disconnectSocket = () => {
    if (!socketRef.current) return
    socketRef.current.close()
  }

  const startRecording = async () => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      setError('Connect to the translation server before recording')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })

      mediaRecorder.ondataavailable = async (event) => {
        if (event.data.size === 0) return
        const buffer = await event.data.arrayBuffer()
        if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(buffer)
      }

      mediaRecorder.start(250)

      mediaStreamRef.current = stream
      mediaRecorderRef.current = mediaRecorder
      setIsRecording(true)
      setError('')
    } catch {
      setError('Microphone permission denied or unavailable')
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()

    if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach((track) => track.stop())

    mediaRecorderRef.current = null
    mediaStreamRef.current = null
    setIsRecording(false)
  }

  const clearSession = () => {
    setSourceInterim('')
    setSourceFinal([])
    setTranslations(initialTranslations)
    setError('')
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50 to-indigo-100 text-slate-900">
      <div className="mx-auto max-w-7xl px-5 py-8 md:py-10">
        <header className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
              English Live Input
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-5xl">Realtime Audio Translator</h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                isConnected
                  ? 'border-emerald-200 bg-emerald-100 text-emerald-800'
                  : 'border-amber-200 bg-amber-100 text-amber-800'
              }`}
            >
              {isConnected ? 'Server Connected' : 'Disconnected'}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                isRecording
                  ? 'border-rose-200 bg-rose-100 text-rose-800'
                  : 'border-slate-200 bg-slate-100 text-slate-700'
              }`}
            >
              {isRecording ? 'Listening' : 'Mic Idle'}
            </span>
          </div>
        </header>

        <section className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={connectSocket}
            disabled={isConnected}
          >
            Connect
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={disconnectSocket}
            disabled={!isConnected}
          >
            Disconnect
          </button>
          <button
            type="button"
            className="rounded-xl border border-blue-800 bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            onClick={startRecording}
            disabled={isRecording}
          >
            Start Mic
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={stopRecording}
            disabled={!isRecording}
          >
            Stop Mic
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900"
            onClick={clearSession}
          >
            Clear
          </button>
        </section>

        {error ? <p className="mb-4 text-sm font-semibold text-red-700">{error}</p> : null}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-slate-300 bg-white/85 p-4 shadow-sm backdrop-blur-sm">
            <h2 className="text-xl font-semibold">Source Transcript</h2>
            <p className="mt-1 text-sm text-slate-500">English</p>
            <div className="mt-3 h-[300px] overflow-auto rounded-xl border border-slate-200 bg-white p-3 lg:h-[320px]">
              {sourceFinal.map((line, index) => (
                <p key={`${line}-${index}`} className="mb-2 last:mb-0">
                  {line}
                </p>
              ))}
              {sourceInterim ? <p className="mb-0 text-blue-700 italic">{sourceInterim}</p> : null}
              {!sourceFinal.length && !sourceInterim ? (
                <p className="mb-0 text-slate-500">Waiting for speech...</p>
              ) : null}
            </div>
          </article>

          {TARGET_LANGUAGES.map((lang) => (
            <article
              key={lang.key}
              dir={lang.dir}
              className="rounded-2xl border border-slate-300 bg-white/85 p-4 shadow-sm backdrop-blur-sm"
            >
              <h2 className="text-xl font-semibold">{lang.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{lang.native}</p>
              <div className="mt-3 h-[300px] overflow-auto rounded-xl border border-slate-200 bg-white p-3 lg:h-[320px]">
                {translations[lang.key].final.map((line, index) => (
                  <p key={`${lang.key}-${line}-${index}`} className="mb-2 last:mb-0">
                    {line}
                  </p>
                ))}
                {translations[lang.key].interim ? (
                  <p className="mb-0 text-blue-700 italic">{translations[lang.key].interim}</p>
                ) : null}
                {!translations[lang.key].final.length && !translations[lang.key].interim ? (
                  <p className="mb-0 text-slate-500">No translation yet...</p>
                ) : null}
              </div>
            </article>
          ))}
        </section>

        <footer className="mt-4 text-sm text-slate-500">
          WebSocket endpoint:{' '}
          <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-xs text-slate-700">{wsUrl}</code>
        </footer>
      </div>
    </main>
  )
}

export default App
