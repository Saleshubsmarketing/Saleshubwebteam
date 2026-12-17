import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateAdvisorCompletion } from "@/lib/ai-fallback.server";

const Input = z.object({
  url: z.string().trim().min(3).max(2048),
  niche: z.string().trim().min(2).max(120),
  goal: z.string().trim().max(500).optional().default(""),
});

type Section = { title: string; items: string[] };
type AdvisorOk = { ok: true; summary: string; sections: Section[]; provider: "openai" | "built-in" };
type AdvisorErr = { ok: false; error: string };

export const growthAdvisor = createServerFn({ method: "POST" })
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data }): Promise<AdvisorOk | AdvisorErr> => {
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

    const completion = await generateAdvisorCompletion([
      { role: "user", content: prompt },
    ], { jsonMode: true });
    if (!completion.ok) return completion;

    let parsed: unknown;
    try {
      parsed = JSON.parse(completion.content);
    } catch {
      return { ok: false, error: "The advisor returned an unreadable result. Please try again." };
    }

    const result = z.object({
      summary: z.string().min(1),
      sections: z.array(z.object({ title: z.string().min(1), items: z.array(z.string().min(1)) })).min(1),
    }).safeParse(parsed);
    if (!result.success) return { ok: false, error: "The advisor returned an incomplete result. Please try again." };

    return {
      ok: true,
      summary: result.data.summary,
      sections: result.data.sections,
      provider: completion.provider,
    };
  });