# Voice Agent — Frontend

Browser client for the voice agent. Captures microphone audio, sends it to the backend over WebSocket, and plays back the agent's spoken response.

## How it works

1. User clicks "Start Voice Agent"
2. Browser captures mic audio at 16kHz mono using an AudioWorklet
3. Raw PCM audio is streamed to the backend via WebSocket
4. Backend processes speech and streams back audio + state events
5. Frontend plays TTS audio and shows current state (listening, thinking, speaking, etc.)

Supports barge-in — if the user starts talking while the agent is speaking, playback stops immediately and the agent processes the new input.

## Setup

```bash
npm install
```

## Run

```bash
npm run dev
```

Opens at [http://localhost:3000](http://localhost:3000).

Make sure the backend server is running on port 8080 (or whatever you configured).

## Build

```bash
npm run build
npm start
```

## Project structure

```
src/
  app/
    page.tsx                — main page
    layout.tsx              — root layout
    components/
      VoiceAgent.tsx        — voice agent component (mic capture, WebSocket, audio playback)
public/
  audio-processor.js        — AudioWorklet processor for mic capture
```

## Requirements

- A modern browser with AudioWorklet support (Chrome, Edge, Firefox)
- Microphone access
- Backend server running and reachable at `ws://localhost:8080`
