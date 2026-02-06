/**
 * Extract and parse JSON from text that may contain extra content
 * Handles markdown code blocks, text before/after JSON, and both objects and arrays
 */
export function parseJsonFromText(text: string): unknown {
  try {
    // First try: parse as-is
    return JSON.parse(text);
  } catch (error) {
    // Second try: extract from markdown code block (```json ... ```)
    const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      try {
        return JSON.parse(codeBlockMatch[1].trim());
      } catch {
        // fall through to next strategy
      }
    }

    // Third try: find first complete JSON object or array
    // This handles cases where there's text before or after the JSON
    const jsonObjectMatch = text.match(/(\{[\s\S]*\})/);
    if (jsonObjectMatch) {
      try {
        // Try to find the end of the valid JSON by parsing progressively
        const startIdx = text.indexOf(jsonObjectMatch[1][0]);
        let validJson = '';
        let braceCount = 0;
        let inString = false;
        let escapeNext = false;

        for (let i = startIdx; i < text.length; i++) {
          const char = text[i];

          if (escapeNext) {
            validJson += char;
            escapeNext = false;
            continue;
          }

          if (char === '\\') {
            escapeNext = true;
            validJson += char;
            continue;
          }

          if (char === '"') {
            inString = !inString;
          }

          if (!inString) {
            if (char === '{' || char === '[') braceCount++;
            if (char === '}' || char === ']') braceCount--;
          }

          validJson += char;

          // Found complete JSON structure
          if (braceCount === 0 && validJson.trim().length > 0) {
            try {
              return JSON.parse(validJson);
            } catch {
              // Continue searching
            }
          }
        }
      } catch {
        // fall through to throw below
      }
    }

    // Fourth try: find array
    const jsonArrayMatch = text.match(/(\[[\s\S]*\])/);
    if (jsonArrayMatch) {
      try {
        return JSON.parse(jsonArrayMatch[1]);
      } catch {
        // fall through to throw below
      }
    }

    throw error;
  }
}
