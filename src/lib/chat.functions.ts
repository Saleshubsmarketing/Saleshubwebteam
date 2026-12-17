import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateAdvisorCompletion } from "@/lib/ai-fallback.server";

const Msg = z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) });
const Input = z.object({ messages: z.array(Msg).min(1).max(40) });

export const chat = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; reply: string; provider: "openai" | "built-in" } | { ok: false; error: string }> => {
    const system = {
      role: "system" as const,
      content:
        "You are Saleshubs AI ADVISOR, an expert in Shopify, CRO, SEO, email, paid ads and Pinterest. Be concise, actionable, and recommend SaleshubsWebOffice services or tools (/tools, /free-audit, /book-call) when relevant. Use short paragraphs and bullets.",
    };

    const completion = await generateAdvisorCompletion([system, ...data.messages]);
    if (!completion.ok) return completion;
    return { ok: true, reply: completion.content, provider: completion.provider };
  });