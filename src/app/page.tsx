"use client";

import { useChat } from "@ai-sdk/react";
import { useState } from "react";
import { MetricChart } from "@/components/Charts";
import type { MetricResult } from "@/lib/tools";
import styles from "./chat.module.css";

const QUESTIONS = [
  "How were sales last week?",
  "What are our best sellers this month?",
  "Which products got sent back last week?",
  "Are repeat customers growing?",
];

interface ToolPart {
  type: string;
  state?: string;
  output?: unknown;
  errorText?: string;
}

export default function Home() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error } = useChat();
  const busy = status === "submitted" || status === "streaming";

  const ask = (text: string) => {
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setInput("");
  };

  return (
    <main className={styles.page}>
      <h1>Ask about your store</h1>
      <p className={styles.note}>Order data, May to October 2025. Today is fixed at 27 October 2025.</p>

      <div className={styles.chips}>
        {QUESTIONS.map((q) => (
          <button key={q} className={styles.chip} disabled={busy} onClick={() => ask(q)}>
            {q}
          </button>
        ))}
      </div>

      {messages.map((m) => (
        <div key={m.id} className={styles.msg}>
          <div className={styles.who}>{m.role === "user" ? "You" : "Assistant"}</div>
          {m.parts.map((p, i) => {
            if (p.type === "text") return <div key={i}>{p.text}</div>;
            if (p.type.startsWith("tool-")) {
              const part = p as ToolPart;
              if (part.state === "output-available" && part.output) {
                return <MetricChart key={i} result={part.output as MetricResult} />;
              }
              if (part.state === "output-error") {
                return (
                  <p key={i} className={styles.error}>
                    Tool error: {part.errorText}
                  </p>
                );
              }
            }
            return null;
          })}
        </div>
      ))}

      {error && <p className={styles.error}>{error.message}</p>}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          className={styles.input}
          value={input}
          placeholder="Ask a question about sales, products, customers or returns"
          onChange={(e) => setInput(e.currentTarget.value)}
        />
        <button className={styles.send} disabled={busy || !input.trim()}>
          Send
        </button>
      </form>
    </main>
  );
}
