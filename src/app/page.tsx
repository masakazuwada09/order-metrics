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
  input?: { start?: string; end?: string };
  output?: unknown;
  errorText?: string;
}

const RENDERED_TOOL_STATES = new Set(["input-streaming", "input-available", "output-available", "output-error"]);

function isVisiblePart(part: { type: string; text?: string; state?: string }): boolean {
  if (part.type === "text") return Boolean(part.text);
  if (part.type.startsWith("tool-")) {
    return RENDERED_TOOL_STATES.has(part.state ?? "");
  }
  return false;
}

export default function Home() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error } = useChat();
  const busy = status === "submitted" || status === "streaming";
  const lastMessage = messages[messages.length - 1];
  const hasVisibleAssistantPart =
    lastMessage?.role === "assistant" && lastMessage.parts.some((p) => isVisiblePart(p as ToolPart & { text?: string }));
  const showPendingStatus = status === "submitted" || (status === "streaming" && !hasVisibleAssistantPart);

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

      {messages.map((m) => {
        if (m.role === "assistant" && !m.parts.some((p) => isVisiblePart(p as ToolPart & { text?: string }))) {
          return null;
        }
        return (
          <div key={m.id} className={styles.msg}>
            <div className={styles.who}>{m.role === "user" ? "You" : "Assistant"}</div>
            {m.parts.map((p, i) => {
              if (p.type === "text") return p.text ? <div key={i}>{p.text}</div> : null;
              if (p.type.startsWith("tool-")) {
                const part = p as ToolPart;
                if (part.state === "input-streaming" || part.state === "input-available") {
                  return (
                    <MetricChart
                      key={i}
                      loading
                      metric={p.type.slice("tool-".length)}
                      start={part.input?.start}
                      end={part.input?.end}
                    />
                  );
                }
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
        );
      })}

      {showPendingStatus && (
        <p className={styles.loading} role="status" aria-live="polite">
          Looking up your store data…
        </p>
      )}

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
