/**
 * Utility to extract JSON from raw LLM text responses.
 *
 * LLMs often wrap JSON in code fences or add explanatory text.
 * This module finds and parses the first valid JSON block.
 */

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

export type ExtractJsonResult =
  | { ok: true; value: JsonValue; raw: string }
  | { ok: false; error: string; raw: string };

/**
 * Strip markdown code fences (```json ... ``` or ``` ... ```) from text.
 */
function stripCodeFences(input: string): string {
  const trimmed = input.trim();
  if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
    return trimmed
      .replace(/^```[a-zA-Z]*\n?/, "")
      .replace(/\n?```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Find the first balanced JSON object or array in a string.
 * Handles nested braces/brackets and ignores characters inside strings.
 */
function findJsonBlock(input: string): string {
  const text = stripCodeFences(input);

  const firstBrace = text.indexOf("{");
  const firstBracket = text.indexOf("[");

  if (firstBrace === -1 && firstBracket === -1) return "";

  const start =
    firstBrace === -1
      ? firstBracket
      : firstBracket === -1
        ? firstBrace
        : Math.min(firstBrace, firstBracket);

  const stack: string[] = [];
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const char = text[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (char === "\\") {
      escape = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (char === "{" || char === "[") {
      stack.push(char);
    } else if (char === "}" || char === "]") {
      stack.pop();
      if (stack.length === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  return "";
}

/**
 * Extract the first valid JSON object or array from LLM output text.
 *
 * Handles:
 * - Raw JSON responses
 * - JSON wrapped in markdown code fences
 * - JSON preceded/followed by explanatory text
 * - Nested objects and arrays
 */
export function extractJsonFromText(input: string): ExtractJsonResult {
  if (!input || !input.trim()) {
    return { ok: false, error: "Empty input.", raw: "" };
  }

  const raw = findJsonBlock(input);

  if (!raw) {
    return { ok: false, error: "No JSON block found in response.", raw: "" };
  }

  try {
    const value = JSON.parse(raw) as JsonValue;
    return { ok: true, value, raw };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Invalid JSON payload.";
    return { ok: false, error: message, raw };
  }
}
