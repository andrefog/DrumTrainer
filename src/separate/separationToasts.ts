import { translate } from "../i18n/runtime";
export type ToastTone = "info" | "success" | "error";

export type SeparationToastEvent = {
  readonly id: number;
  readonly text: string;
  readonly tone: ToastTone;
};

export function SEPARATION_START_TOAST(): string {
  return translate("iniciando_separacao_de_trilhas_o_tempo_pode_variar_basta");
}

export function SEPARATION_DONE_TOAST(): string {
  return translate("separacao_concluida_agora_voce_ja_pode_ativar_e_ajustar_");
}

export function SEPARATION_CANCELLED_TOAST(): string {
  return translate("separacao_cancelada_voce_pode_continuar_tocando_normalme");
}

export function SEPARATION_WAKE_LOCK_TIP(): string {
  return translate("tela_mantida_ligada_se_precisar_abrir_outro_app_no_table");
}

export function separationErrorToast(detail?: string): string {
  const clean = detail?.trim();
  if (clean) {
    return translate("nao_foi_possivel_separar_as_trilhas_voce_pode_continuar__2", { clean });
  }
  return translate("nao_foi_possivel_separar_as_trilhas_voce_pode_continuar_");
}

export type OnDemandSeparationCallbacks<TResult> = {
  isBusy: () => boolean;
  startJob: () => Promise<{ outcome: "done"; result: TResult } | { outcome: "cancelled" } | { outcome: "error"; error?: string }>;
  applyResult: (result: TResult) => Promise<boolean>;
  emitToast: (text: string, tone: ToastTone) => void;
};

/**
 * Orchestrates user-triggered on-demand stem separation with duplicate-start guard
 * and consistent PT-BR toast notifications across start, completion, cancel, and error.
 */
export async function executeOnDemandSeparation<TResult>(
  cb: OnDemandSeparationCallbacks<TResult>,
): Promise<"busy" | "done" | "cancelled" | "error"> {
  if (cb.isBusy()) return "busy";
  cb.emitToast(SEPARATION_START_TOAST(), "info");
  try {
    const job = await cb.startJob();
    if (job.outcome === "cancelled") {
      cb.emitToast(SEPARATION_CANCELLED_TOAST(), "info");
      return "cancelled";
    }
    if (job.outcome === "error") {
      cb.emitToast(separationErrorToast(job.error), "error");
      return "error";
    }
    const applied = await cb.applyResult(job.result);
    if (!applied) {
      cb.emitToast(separationErrorToast(), "error");
      return "error";
    }
    cb.emitToast(SEPARATION_DONE_TOAST(), "success");
    return "done";
  } catch (caught) {
    const detail = caught instanceof Error ? caught.message : undefined;
    cb.emitToast(separationErrorToast(detail), "error");
    return "error";
  }
}
