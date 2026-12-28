import { NextRequest } from "next/server";
import { runAgentStream } from "@/lib/ai/agent";

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0 || messages.length > 12) {
      return new Response(
        JSON.stringify({ error: "Send between 1 and 12 recent messages" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const recentMessages = messages.slice(-8);
    if (recentMessages.some((m) => !m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string")) {
      return new Response(JSON.stringify({ error: "Invalid message format" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (recentMessages.some((m) => m.content.length > 1200) || recentMessages.reduce((total, m) => total + m.content.length, 0) > 6000) {
      return new Response(JSON.stringify({ error: "Recent chat history is too long" }), {
        status: 413,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (recentMessages.at(-1)?.role !== "user") {
      return new Response(
        JSON.stringify({ error: "The latest message must be from the user" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const chatMessages = recentMessages.map(
      (m: { role: string; content: string }) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })
    );

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of runAgentStream(chatMessages)) {
            controller.enqueue(encoder.encode(chunk));
          }
        } catch (error) {
          console.error("AI chat error:", error);
          const errText = `${error instanceof Error ? `${error.name} ${error.message}` : String(error)} ${
            (error as { cause?: { code?: string } })?.cause?.code || ""
          }`;
          const isNetworkTimeout = /UND_ERR_CONNECT_TIMEOUT|ConnectTimeoutError|ETIMEDOUT|ECONNRESET|fetch failed/i.test(
            errText
          );
          controller.enqueue(
            encoder.encode(
              isNetworkTimeout
                ? "\n\nPlease connect to the internet and try again."
                : "\n\nSomething went wrong. Please try again."
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    console.error("AI chat error:", error);
    return new Response(
      JSON.stringify({
        error: "Failed to generate response. Please try again.",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
