import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";

export type AdvisorChatMessage = {
  role: "system" | "assistant" | "user";
  content: string;
};

type BuiltInReply =
  | { ok: true; content: string }
  | { ok: false; error: string };

export async function generateBuiltInReply(
  messages: AdvisorChatMessage[],
): Promise<BuiltInReply> {
  let content = "";

  try {
    const stream = await streamChatCompletion({
      model: "google/gemini-3-flash-preview",
      messages,
    });

    for await (const event of stream) {
      for (const choice of event.choices) {
        const delta = choice.delta.content;
        if (typeof delta === "string") content += delta;
      }
    }

    if (!content.trim()) {
      return { ok: false, error: "The built-in AI returned no answer." };
    }

    return { ok: true, content: content.trim() };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Built-in Saleshubs AI request failed.", {
        code: error.code,
        httpStatus: error.httpStatus,
        outcome: error.outcome,
        ids: error.ids,
      });

      if (error.code === "payment_required") {
        return {
          ok: false,
          error: "OpenAI could not respond, and built-in AI credits are unavailable right now.",
        };
      }
      if (error.code === "rate_limited") {
        return {
          ok: false,
          error: "Both AI services are at their usage limit. Please wait before trying again.",
        };
      }
      if (error.code === "configuration_error" || error.code === "authentication_error") {
        return {
          ok: false,
          error: "OpenAI could not respond, and built-in AI is not configured yet.",
        };
      }
    } else {
      console.error(
        "Built-in Saleshubs AI request failed outside the gateway.",
        error instanceof Error ? error.name : "UnknownError",
      );
    }

    return {
      ok: false,
      error: "OpenAI could not respond, and built-in AI could not finish the request.",
    };
  }
}