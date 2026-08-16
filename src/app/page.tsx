import VoiceAgent from "./components/VoiceAgent";

export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#111827",
        color: "white",
      }}
    >
      <h1 style={{ fontSize: "28px", marginBottom: "8px", fontWeight: 600 }}>
        Voice Agent
      </h1>
      <p style={{ color: "#9ca3af", marginBottom: "32px" }}>
        Speak and the agent will respond
      </p>
      <VoiceAgent />
    </main>
  );
}
