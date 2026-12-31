import { translate } from "../i18n/runtime";
import { parseChartJson } from "./chartIo";
import { readGeminiApiKey } from "./geminiKeyStorage";
import type { ChartParseResult } from "./types";

export const GEMINI_SHEET_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_SHEET_ENDPOINT =
  `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_SHEET_MODEL}:generateContent`;

export function GEMINI_SHEET_PROMPT(): string {
  return translate("transcribe_this_drum_sheet_music_into_drumtrainer_chart_");
}

export function MISSING_GEMINI_KEY_MESSAGE(): string {
  return translate("para_importar_imagem_de_partitura_configure_sua_chave_gr");
}

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string; status?: string; code?: number };
};

export function extractGeminiText(payload: GeminiResponse): string {
  return payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
}

export function parseGeminiVisionText(text: string): ChartParseResult {
  const trimmed = text.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  if (!trimmed) return { ok: false, errors: [translate("o_gemini_nao_devolveu_uma_partitura_legivel")] };
  try {
    return parseChartJson(JSON.parse(trimmed) as unknown);
  } catch {
    return { ok: false, errors: [translate("a_resposta_do_gemini_nao_era_um_chart_json_v1_0_valido")] };
  }
}

export function geminiHttpErrorMessage(status: number, payload?: GeminiResponse): string {
  const detail = payload?.error?.message?.trim();
  if (status === 401 || status === 403 || (status === 400 && (!detail || /api.?key/i.test(detail)))) {
    return translate("a_chave_do_gemini_parece_invalida_abra_configurar_chave_");
  }
  if (status === 429) {
    return translate("o_limite_gratuito_do_gemini_foi_atingido_espere_um_pouco");
  }
  return detail ? translate("nao_foi_possivel_ler_a_partitura", { detail }) : translate("nao_foi_possivel_ler_a_imagem_da_partitura");
}

export async function transcribeSheetImage(options: {
  mimeType: string;
  imageBase64: string;
  apiKey?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<ChartParseResult> {
  const apiKey = (options.apiKey ?? readGeminiApiKey())?.trim() ?? "";
  if (!apiKey) return { ok: false, errors: [MISSING_GEMINI_KEY_MESSAGE()] };
  const fetchImpl = options.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(GEMINI_SHEET_ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: GEMINI_SHEET_PROMPT() },
              { inline_data: { mime_type: options.mimeType, data: options.imageBase64 } },
            ],
          },
        ],
      }),
    });
    const payload = (await response.json()) as GeminiResponse;
    if (!response.ok) return { ok: false, errors: [geminiHttpErrorMessage(response.status, payload)] };
    return parseGeminiVisionText(extractGeminiText(payload));
  } catch {
    return { ok: false, errors: [translate("falha_ao_falar_com_o_gemini_verifique_a_conexao_e_tente_")] };
  }
}
