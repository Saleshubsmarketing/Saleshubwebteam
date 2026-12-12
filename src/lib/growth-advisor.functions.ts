import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  url: z.string().trim().min(3).max(2048),
  niche: z.string().trim().min(2).max(120),
  goal: z.string().trim().max(500).optional().default(""),
});

type Section = { title: string; items: string[] };
type AdvisorOk = { ok: true; summary: string; sections: Section[] };
type AdvisorErr = { ok: false; error: string };

export const growthAdvisor = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<AdvisorOk | AdvisorErr> => {
    const key = process.env["OPENAI_API_KEY"];
    if (!key) return { ok: false, error: "Saleshubs AI ADVISOR is not configured yet." };

    const prompt = `You are a senior eCommerce growth strategist. Analyze the store and produce concrete, prioritized recommendations.

Store URL: ${data.url}
Niche: ${data.niche}
Goal: ${data.goal || "Increase revenue and conversion rate"}

Return ONLY valid JSON in this exact shape (no markdown, no commentary):
{
  "summary": "2-3 sentence strategic summary",
  "sections": [
    { "title": "SEO", "items": ["...", "..."] },
    { "title": "Conversion Funnel", "items": ["...", "..."] },
    { "title": "Email Marketing", "items": ["...", "..."] },
    { "title": "Paid Ads", "items": ["...", "..."] },
    { "title": "Pinterest & Social", "items": ["...", "..."] }
  ]
}
Each section must have 4-6 concrete, store-specific action items.`;

    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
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
      if (!content) return { ok: false, error: "Empty AI response." };
      if (typeof content !== "string") return { ok: false, error: "The advisor returned an invalid response. Please try again." };
      const parsed: unknown = JSON.parse(content);
      const result = z.object({
        summary: z.string().min(1),
        sections: z.array(z.object({ title: z.string().min(1), items: z.array(z.string().min(1)) })).min(1),
      }).safeParse(parsed);
      if (!result.success) return { ok: false, error: "The advisor returned an incomplete result. Please try again." };
      return {
        ok: true,
        summary: result.data.summary,
        sections: result.data.sections,
      };
    } catch (e: any) {
      console.error("Saleshubs AI ADVISOR request failed.", e);
      return { ok: false, error: "Could not reach OpenAI. Please try again shortly." };
    }
  });