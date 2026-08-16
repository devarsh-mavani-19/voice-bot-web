"use client";

import { useRef, useState, useCallback, useEffect } from "react";

type AgentState =
  | "idle"
  | "connecting"
  | "listening"
  | "user_speaking"
  | "thinking"
  | "speaking";

export default function VoiceAgent() {
  const [state, setState] = useState<AgentState>("idle");
  const [transcript, setTranscript] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Audio playback queue
  const playbackTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const stopAllPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSourcesRef.current.clear();
    playbackTimeRef.current = 0;
  }, []);

  const playAudioChunk = useCallback((pcmInt16: ArrayBuffer) => {
    const ctx = audioContextRef.current;
    if (!ctx || ctx.state === "closed") return;

    // Convert Int16 to Float32
    const int16 = new Int16Array(pcmInt16);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768.0;
    }

    // TTS output sample rate — Sarvam with linear16
    // Adjust if audio sounds pitched wrong
    const ttsSampleRate = 22050;
    const audioBuffer = new AudioBuffer({
      length: float32.length,
      numberOfChannels: 1,
      sampleRate: ttsSampleRate,
    });
    audioBuffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startTime = Math.max(now, playbackTimeRef.current);
    source.start(startTime);
    playbackTimeRef.current = startTime + audioBuffer.duration;

    // Track source for barge-in cancellation
    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const handleServerEvent = useCallback((data: string) => {
    try {
      const msg = JSON.parse(data);

      switch (msg.event) {
        case "speech_start":
          setState("user_speaking");
          stopAllPlayback();
          break;
        case "speech_end":
          // VAD detected end of speech, about to transcribe
          break;
        case "thinking":
          setState("thinking");
          break;
        case "speaking":
          setState("speaking");
          break;
        case "listening":
          setState("listening");
          setTranscript("");
          break;
        case "transcript":
          setTranscript(msg.text);
          break;
      }
    } catch {
      // Not JSON, ignore
    }
  }, [stopAllPlayback]);

  const start = useCallback(async () => {
    setState("connecting");

    try {
      // Create AudioContext at 16kHz for mic capture
      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      // Load AudioWorklet processor
      await audioContext.audioWorklet.addModule("/audio-processor.js");

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Create source and worklet node
      const source = audioContext.createMediaStreamSource(stream);
      const workletNode = new AudioWorkletNode(
        audioContext,
        "audio-capture-processor",
      );
      workletNodeRef.current = workletNode;

      // Connect: mic -> worklet (for capturing only, not playback)
      source.connect(workletNode);
      workletNode.connect(audioContext.destination);

      // Connect WebSocket to server
      const ws = new WebSocket("ws://localhost:8080");
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("[Frontend] WebSocket connected");
        setState("listening");

        // Forward audio from worklet to WebSocket
        workletNode.port.onmessage = (event: MessageEvent) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(event.data);
          }
        };
      };

      ws.onmessage = (event: MessageEvent) => {
        if (event.data instanceof ArrayBuffer) {
          // Binary = PCM audio from TTS
          playAudioChunk(event.data);
        } else {
          // Text = JSON event from server
          handleServerEvent(event.data);
        }
      };

      ws.onclose = () => {
        console.log("[Frontend] WebSocket closed");
        setState("idle");
      };

      ws.onerror = (err) => {
        console.error("[Frontend] WebSocket error:", err);
        setState("idle");
      };
    } catch (err) {
      console.error("[Frontend] Failed to start:", err);
      setState("idle");
    }
  }, [playAudioChunk, handleServerEvent]);

  const stop = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (workletNodeRef.current) {
      workletNodeRef.current.disconnect();
      workletNodeRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    playbackTimeRef.current = 0;
    setTranscript("");
    setState("idle");
  }, []);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  const stateConfig: Record<AgentState, { color: string; label: string }> = {
    idle: { color: "#6b7280", label: "Ready" },
    connecting: { color: "#f59e0b", label: "Connecting..." },
    listening: { color: "#3b82f6", label: "Listening" },
    user_speaking: { color: "#8b5cf6", label: "You're speaking" },
    thinking: { color: "#f59e0b", label: "Thinking..." },
    speaking: { color: "#10b981", label: "Speaking" },
  };

  const { color, label } = stateConfig[state];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "24px",
        padding: "48px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Status indicator */}
      <div
        style={{
          width: 120,
          height: 120,
          borderRadius: "50%",
          backgroundColor: color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "background-color 0.3s",
          boxShadow: state !== "idle" ? `0 0 30px ${color}40` : "none",
        }}
      >
        <span style={{ color: "white", fontSize: "14px", fontWeight: 500 }}>
          {label}
        </span>
      </div>

      {/* Transcript */}
      {transcript && (
        <p
          style={{
            color: "#d1d5db",
            fontSize: "14px",
            maxWidth: "400px",
            textAlign: "center",
            fontStyle: "italic",
          }}
        >
          "{transcript}"
        </p>
      )}

      {/* Controls */}
      {state === "idle" ? (
        <button
          onClick={start}
          style={{
            padding: "12px 32px",
            fontSize: "16px",
            borderRadius: "8px",
            border: "none",
            backgroundColor: "#3b82f6",
            color: "white",
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          Start Voice Agent
        </button>
      ) : (
        <button
          onClick={stop}
          style={{
            padding: "12px 32px",
            fontSize: "16px",
            borderRadius: "8px",
            border: "none",
            backgroundColor: "#ef4444",
            color: "white",
            cursor: "pointer",
            fontWeight: 500,
          }}
        >
          Stop
        </button>
      )}
    </div>
  );
}
