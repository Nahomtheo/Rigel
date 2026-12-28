import { Content, FunctionCall, FunctionCallingConfigMode, Part } from "@google/genai";
import { generateStream } from "./model";
import { SYSTEM_PROMPT } from "./systemPrompt";
import { toolDeclarations, executeTool, ToolName } from "./tools";

const MAX_TOOL_ROUNDS = 1;
const MAX_HISTORY_MESSAGES = 4;

const GREETING_RE = /^(hi|hello|hey|yo|selam|salam|ሰላም|good\s*(morning|afternoon|evening)|thanks|thank\s*you)[!.?\s]*$/i;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function buildContents(messages: ChatMessage[]): Content[] {
  return messages.slice(-MAX_HISTORY_MESSAGES).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
}

// Lets your existing tool schemas work with the new SDK
const functionDeclarations = toolDeclarations.map(({ parameters, ...rest }) => ({
  ...rest,
  parametersJsonSchema: parameters,
}));

export async function* runAgentStream(
  messages: ChatMessage[]
): AsyncGenerator<string> {
  const latestText = messages.at(-1)?.content?.trim() ?? "";
  if (GREETING_RE.test(latestText)) {
    yield /thank/i.test(latestText)
      ? "You're welcome! Let me know if you'd like to search for cars, homes, rentals, or other listings on Rigel Market."
      : "Hello! How can I help you on Rigel Market today? Ask me to find cars, homes, rentals, electronics, or top-rated sellers.";
    return;
  }

  const contents = buildContents(messages);
  let yieldedAny = false;

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const isFinalRound = round === MAX_TOOL_ROUNDS;

    const stream = await generateStream({
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations }],
        ...(isFinalRound
          ? { toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } }
          : {}),
      },
    });

    const functionCalls: FunctionCall[] = [];
    const rawParts: Part[] = [];

    for await (const chunk of stream) {
      for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
        rawParts.push(part);
        if (part.functionCall) {
          functionCalls.push(part.functionCall);
        } else if (part.text && !part.thought) {
          yieldedAny = true;
          yield part.text;
        }
      }
    }

    if (isFinalRound || functionCalls.length === 0) break;

    console.log(
      `[ai-agent] round ${round + 1}: ${functionCalls.map((fc) => fc.name).join(", ")}`
    );

    contents.push({ role: "model", parts: rawParts });

    const responseParts: Part[] = await Promise.all(
      functionCalls.map(async (fc) => {
        let response: unknown;
        try {
          response = await executeTool(
            fc.name as ToolName,
            (fc.args ?? {}) as Record<string, unknown>
          );
        } catch (err) {
          response = {
            error: `Tool execution failed: ${err instanceof Error ? err.message : String(err)}`,
          };
        }
        return {
          functionResponse: {
            id: fc.id,
            name: fc.name,
            response: { output: response },
          },
        };
      })
    );

    contents.push({ role: "user", parts: responseParts });
  }

  if (!yieldedAny) {
    yield "I couldn't find what you're looking for. Could you rephrase your question?";
  }
}