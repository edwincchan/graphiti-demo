type ToolResult = { content?: unknown; isError?: boolean };

export function graphitiResult(result: ToolResult): Record<string, unknown> {
  if (!Array.isArray(result.content)) throw new Error("Graphiti returned no tool content");
  const text = result.content
    .filter((item): item is { type: string; text?: string } => typeof item === "object" && item !== null && "type" in item)
    .filter((item) => item.type === "text")
    .map((item) => item.text ?? "")
    .join("\n");

  if (result.isError) throw new Error(text || "Graphiti tool failed");

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (typeof parsed.error === "string") throw new Error(parsed.error);
    return parsed;
  } catch (error) {
    if (error instanceof SyntaxError) return { message: text };
    throw error;
  }
}
