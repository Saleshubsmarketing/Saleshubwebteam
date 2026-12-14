import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Msg = z.object({ role: z.enum(["user", "assistant", "system"]), content: z.string().min(1).max(4000) });
const Input = z.object({ messages: z.array(Msg).min(1).max(40) });

export const chat = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; reply: string } | { ok: false; error: string }> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) return { ok: false, error: "Saleshubs AI ADVISOR is not configured yet." };

    const system = {
      role: "system" as const,
      content:
        "You are Saleshubs AI ADVISOR, an expert in Shopify, CRO, SEO, email, paid ads and Pinterest. Be concise, actionable, and recommend SaleshubsWebOffice services or tools (/tools, /free-audit, /book-call) when relevant. Use short paragraphs and bullets.",
    };

    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [system, ...data.messages],
        }),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          return { ok: false, error: "OpenAI did not accept the saved API key. Check that it is active and has API access." };
        }
        if (res.status === 429) {
          return { ok: false, error: "OpenAI usage limit reached. Check your OpenAI API billing and try again." };
        }
        if (res.status >= 500) return { ok: false, error: "OpenAI is temporarily unavailable. Please try again shortly." };
        return { ok: false, error: `AI request failed (${res.status}).` };
      }
      const j: unknown = await res.json();
      const content = (j as { choices?: { message?: { content?: unknown } }[] })
        .choices?.[0]?.message?.content;
      const reply = typeof content === "string" ? content.trim() : "";
      if (!reply) return { ok: false, error: "Empty response." };
      return { ok: true, reply };
    } catch (error) {
      console.error("Saleshubs AI ADVISOR chat request failed.", error);
      return { ok: false, error: "Could not reach OpenAI. Please try again shortly." };
    }
  });