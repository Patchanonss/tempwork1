import "server-only";

// Add models here; API keys belong in server environment variables, never in this file.
export const modelPresets = {
  "groq-oss-120b": { provider: "groq", model: "openai/gpt-oss-120b" },
  "groq-oss-20b": { provider: "groq", model: "openai/gpt-oss-20b" },
  "openrouter-nemotron-ultra": { provider: "openrouter", model: "nvidia/nemotron-3-ultra-550b-a55b:free" },
  // Set ARCHER_GEMINI_MODEL to the exact model ID from Google AI Studio.
  "gemini-4-Hydrogen": { provider: "gemini", model: "gemini-4-Hydrogen" },
  "gemini-3.8-Flash": { provider: "gemini", model: "gemini-3.8-Flash" },
} as const;

export function resolveModelConfig(env: NodeJS.ProcessEnv) {
  const presetName = env.ARCHER_AI_PRESET?.trim();
  if (!presetName) {
    const model = env.ARCHER_GROQ_MODEL?.trim();
    const apiKey = env.GROQ_API_KEY?.trim();
    return model && apiKey ? { provider: "groq" as const, model, apiKey } : null;
  }
  if (!Object.hasOwn(modelPresets, presetName)) return null;
  const preset = modelPresets[presetName as keyof typeof modelPresets];
  const apiKey = (preset.provider === "groq" ? env.GROQ_API_KEY :
    preset.provider === "openrouter" ? env.OPENROUTER_API_KEY : env.GEMINI_API_KEY)?.trim();
  const model = preset.model;
  return apiKey && model ? { provider: preset.provider, model, apiKey } : null;
}
