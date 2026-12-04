import {
  GoogleGenAI,
  ThinkingLevel,
  type Part,
  type Schema,
  type ThinkingConfig,
} from "@google/genai";

export const GEMINI_FLASH_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export const GEMINI_FALLBACK_MODEL =
  process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.8-flash";

export const GEMINI_FALLBACK_CHAIN = Array.from(
  new Set([
    GEMINI_FLASH_MODEL,
    GEMINI_FALLBACK_MODEL,
  ])
);

let cachedVertexClient: GoogleGenAI | null = null;
let cachedApiKeyClient: GoogleGenAI | null = null;

function useVertexPrimary(): boolean {
  return process.env.GOOGLE_GENAI_USE_VERTEXAI?.trim() !== "false";
}

function getVertexCredentials(): Record<string, unknown> | undefined {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!rawJson) return undefined;
  try {
    return JSON.parse(rawJson) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function getVertexClient(): GoogleGenAI | null {
  const project = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  if (!project) return null;

  if (!cachedVertexClient) {
    const credentials = getVertexCredentials();
    cachedVertexClient = new GoogleGenAI({
      vertexai: true,
      project,
      location: process.env.GOOGLE_CLOUD_LOCATION?.trim() || "global",
      httpOptions: {
        timeout: 12000,
        retryOptions: { attempts: 1 },
      },
      ...(credentials ? { googleAuthOptions: { credentials } } : {}),
    });
  }
  return cachedVertexClient;
}

function getApiKeyClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedApiKeyClient) {
    // v1beta is required for speechConfig, thinkingLevel, and preview TTS models
    cachedApiKeyClient = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        timeout: 12000,
        retryOptions: { attempts: 1 },
      },
    });
  }
  return cachedApiKeyClient;
}

export function thinkingConfigForModel(model: string): ThinkingConfig | undefined {
  if (model.includes("lite")) {
    return { thinkingLevel: ThinkingLevel.MINIMAL };
  }
  if (model.includes("gemini-3")) {
    return { thinkingLevel: ThinkingLevel.LOW };
  }
  if (model.includes("gemini-2.5")) {
    return { thinkingBudget: 0 };
  }
  return undefined;
}

/**
 * Returns the primary configured GoogleGenAI client (Vertex AI or GEMINI_API_KEY).
 */
export function getGeminiClient(): GoogleGenAI {
  if (useVertexPrimary()) {
    const vertex = getVertexClient();
    if (vertex) return vertex;
  }

  const apiClient = getApiKeyClient();
  if (apiClient) return apiClient;

  const vertex = getVertexClient();
  if (vertex) return vertex;

  throw new Error(
    "Missing Google AI configuration. Set GOOGLE_CLOUD_PROJECT (Vertex AI) or GEMINI_API_KEY in .env.local."
  );
}

/**
 * Executes a Gemini SDK operation against Vertex AI, automatically falling back to
 * GEMINI_API_KEY when configured if Vertex AI fails (e.g., BILLING_DISABLED).
 */
export async function runWithGeminiFallback<T>(
  operation: (ai: GoogleGenAI, backend: "vertexai" | "api_key") => Promise<T>
): Promise<{ result: T; backend: "vertexai" | "api_key" }> {
  const vertex = useVertexPrimary() ? getVertexClient() : null;
  const apiClient = getApiKeyClient();

  if (vertex) {
    try {
      const result = await operation(vertex, "vertexai");
      return { result, backend: "vertexai" };
    } catch (vertexErr) {
      if (apiClient) {
        const result = await operation(apiClient, "api_key");
        return { result, backend: "api_key" };
      }
      throw vertexErr;
    }
  }

  if (apiClient) {
    const result = await operation(apiClient, "api_key");
    return { result, backend: "api_key" };
  }

  throw new Error(
    "Missing Google AI configuration. Enable billing on GOOGLE_CLOUD_PROJECT or set GEMINI_API_KEY in .env.local."
  );
}

/**
 * Normalizes verbose Google Cloud JSON error payloads into clean human-readable diagnostics.
 */
export function formatAiErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const trimmed = raw.trim();

  // Extract JSON block if prefixed (e.g., "Cloud TTS Chirp 3 HD failed (403): { ... }")
  const jsonStart = trimmed.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: {
          code?: number;
          status?: string;
          message?: string;
          details?: Array<{ reason?: string; metadata?: Record<string, string> }>;
        };
      };
      const errObj = parsed.error;
      if (errObj?.message) {
        const reason = errObj.details?.find((d) => d.reason)?.reason;
        const service = errObj.details?.find((d) => d.metadata?.service)?.metadata?.service;
        if (reason === "BILLING_DISABLED") {
          const proj = process.env.GOOGLE_CLOUD_PROJECT?.trim() || "sehatsaathi-516415";
          return `Google Cloud billing is disabled on project "${proj}"${service ? ` (${service})` : ""}. Enable billing at https://console.developers.google.com/billing/enable?project=${proj} or configure GEMINI_API_KEY in .env.local.`;
        }
        return `${errObj.status || errObj.code || "AI Error"}: ${errObj.message}`;
      }
    } catch {
      // Fallback to raw message below
    }
  }

  return trimmed;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export interface GenerateJsonOptions {
  systemInstruction: string;
  contents: string | Part[];
  responseSchema?: Schema;
  temperature?: number;
  model?: string;
}

/**
 * Executes a Gemini operation on the primary model and automatically cascades
 * through the supplied candidate models if a model is overloaded or times out.
 */
export async function runWithModelFallback<T>(
  primaryModel: string,
  operation: (
    ai: GoogleGenAI,
    model: string,
    backend: "vertexai" | "api_key"
  ) => Promise<T>,
  fallbackModel = GEMINI_FALLBACK_MODEL,
  explicitCandidates?: string[]
): Promise<{ result: T; backend: "vertexai" | "api_key"; modelUsed: string }> {
  const candidates = Array.from(
    new Set(
      (
        explicitCandidates ?? [
          primaryModel,
          fallbackModel,
          ...GEMINI_FALLBACK_CHAIN,
        ]
      ).filter(Boolean)
    )
  );

  let lastErr: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    try {
      const { result, backend } = await runWithGeminiFallback((ai, backend) =>
        operation(ai, candidate, backend)
      );
      return { result, backend, modelUsed: candidate };
    } catch (err) {
      lastErr = err;
      const next = candidates[i + 1];
      if (next) {
        console.warn(
          `Model "${candidate}" failed (${formatAiErrorMessage(err)}), falling back to "${next}".`
        );
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

/**
 * Invokes Gemini with structured JSON output and parses the result.
 */
export async function generateStructuredJson<T>(
  options: GenerateJsonOptions
): Promise<T> {
  const targetModel = options.model ?? GEMINI_FLASH_MODEL;
  const { result: response } = await runWithModelFallback(
    targetModel,
    (ai, model) => {
      const thinkingConfig = thinkingConfigForModel(model);
      return ai.models.generateContent({
        model,
        contents: options.contents,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.1,
          responseMimeType: "application/json",
          ...(thinkingConfig ? { thinkingConfig } : {}),
          ...(options.responseSchema
            ? { responseSchema: options.responseSchema }
            : {}),
        },
      });
    }
  );

  const text = response.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return JSON.parse(stripJsonFences(text)) as T;
}

/**
 * Invokes Gemini for plain text / Markdown output.
 */
export async function generateMarkdownText(options: {
  systemInstruction: string;
  prompt: string;
  temperature?: number;
  model?: string;
}): Promise<string> {
  const targetModel = options.model ?? GEMINI_FLASH_MODEL;
  const { result: response } = await runWithModelFallback(
    targetModel,
    (ai, model) => {
      const thinkingConfig = thinkingConfigForModel(model);
      return ai.models.generateContent({
        model,
        contents: options.prompt,
        config: {
          systemInstruction: options.systemInstruction,
          temperature: options.temperature ?? 0.2,
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      });
    }
  );

  const text = response.text?.trim();
  if (!text) {
    throw new Error("Gemini returned empty markdown text.");
  }
  return text;
}
