import { GatewayError, streamChatCompletion } from "@lovable.dev/ai-gateway";

export type AdvisorChatMessage = {
  role: "system" | "assistant" | "user";
  content: string;
};

type BuiltInReply =
  | { ok: true; content: string }
  | { ok: false; error: string };

export type AdvisorProvider = "openai" | "built-in";
export type AdvisorCompletion =
  | { ok: true; content: string; provider: AdvisorProvider }
  | { ok: false; error: string };

export type AdvisorRequestOptions = {
  jsonMode?: boolean;
};

export async function generateAdvisorCompletion(
  messages: AdvisorChatMessage[],
  options: AdvisorRequestOptions = {},
): Promise<AdvisorCompletion> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) return useBuiltInFallback(messages);

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });
  } catch (error) {
    console.error(
      "OpenAI response could not be confirmed.",
      error instanceof Error ? error.name : "UnknownError",
    );
    return {
      ok: false,
      error: "The OpenAI response could not be confirmed. Please retry manually before using the backup model.",
    };
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      console.warn("OpenAI rejected or rate-limited the advisor request; using built-in AI fallback.", {
        status: response.status,
      });
      return useBuiltInFallback(messages);
    }

    console.error("OpenAI advisor request failed.", { status: response.status });
    return {
      ok: false,
      error: response.status >= 500
        ? "OpenAI is temporarily unavailable. Please try again later."
        : `OpenAI could not complete this request (${response.status}). Please try again.`,
    };
  }

  try {
    const result: unknown = await response.json();
    const content = (result as { choices?: { message?: { content?: unknown } }[] })
      .choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      return { ok: false, error: "OpenAI returned no answer. Please try again." };
    }
    return { ok: true, content: content.trim(), provider: "openai" };
  } catch (error) {
    console.error(
      "OpenAI returned an unreadable advisor response.",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { ok: false, error: "OpenAI returned an unreadable response. Please try again." };
  }
}

async function useBuiltInFallback(
  messages: AdvisorChatMessage[],
): Promise<AdvisorCompletion> {
  const fallback = await generateBuiltInReply(messages);
  return fallback.ok
    ? { ok: true, content: fallback.content, provider: "built-in" }
    : fallback;
}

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