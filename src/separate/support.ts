import { translate } from "../i18n/runtime";
export type SeparateBackend = "webgpu" | "wasm";

export type SeparateSupport = {
  ok: boolean;
  /** Shown when separation cannot run. */
  blocked: string;
  /** Shown when it can run, including the single-thread warning. */
  note: string;
};

export function separationSupport(flags: {
  wasm: boolean;
  isolated: boolean;
  gpu: boolean;
}): SeparateSupport {
  if (!flags.wasm) {
    return {
      ok: false,
      blocked: translate("este_navegador_nao_executa_webassembly_entao_a_separacao"),
      note: "",
    };
  }
  if (!flags.isolated) {
    return {
      ok: true,
      blocked: "",
      note: translate("sem_coop_coep_o_modelo_usa_um_so_nucleo_wasm_e_fica_bem_"),
    };
  }
  if (flags.gpu) {
    return { ok: true, blocked: "", note: translate("webgpu_disponivel_se_a_gpu_falhar_a_separacao_continua_e") };
  }
  return { ok: true, blocked: "", note: translate("sem_webgpu_nesta_maquina_a_separacao_usa_a_cpu_wasm") };
}
