import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Voice Agent",
  description: "Real-time voice agent with VAD, STT, LLM, and TTS",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
