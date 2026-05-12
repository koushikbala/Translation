# Realtime Audio Translator Frontend

React + Vite frontend for live English speech transcription and translation into:
- Bengali (`bn`)
- Hindi (`hi`)
- Arabic (`ar`)

## Run locally

```bash
npm install
npm run dev
```

## Configure backend endpoint

Set your websocket URL in `.env`:

```bash
VITE_TRANSLATION_WS_URL=ws://localhost:8080/realtime-translate
```

If unset, the app defaults to `ws://localhost:8080/realtime-translate`.

## WebSocket protocol expected by UI

Client sends once on socket open:

```json
{
  "type": "session.start",
  "source_language": "en",
  "target_languages": ["bn", "hi", "ar"],
  "format": "webm"
}
```

Client streams binary audio chunks (`audio/webm`) while microphone is active.

Server events consumed by UI:
- `source.interim` with `{ "text": "..." }`
- `source.final` with `{ "text": "..." }`
- `translation.interim` with `{ "language": "bn|hi|ar", "text": "..." }`
- `translation.final` with `{ "language": "bn|hi|ar", "text": "..." }`
- `error` with `{ "message": "..." }`

## Notes

- Arabic panel renders RTL text.
- Browser must support `MediaRecorder` and microphone access.
