import { translate } from "../../i18n/runtime";
import type { TourDefinition, TourStep } from "../types";

/**
 * Reusable Spotlight steps covering every navigation card inside `AppMenu`.
 * Shared between the standalone `"menu"` tour (triggered by `?` inside the menu)
 * and the closing sequence of `"game"` (`GAME_TOUR`).
 */
export const MENU_TOUR_STEPS: readonly TourStep[] = [
  {
    id: "menu-learn",
    target: "menu-learn",
    placement: "right",
    copy: {
      get title() { return translate("aprender"); },
      get body() { return translate("trilha_guiada_de_aulas_capitulos_progressivos_e_pegadas_"); },
      get kidsTitle() { return translate("trilha_aprender"); },
      get kidsBody() { return translate("um_mapa_cheio_de_fases_estrelinhas_baus_e_musicas_para_a"); },
    },
  },
  {
    id: "menu-drills",
    target: "menu-drills",
    placement: "right",
    copy: {
      get title() { return translate("treinos"); },
      get body() { return translate("exercicios_rapidos_de_grooves_viradas_rudimentos_e_pes_p"); },
      get kidsTitle() { return translate("treinos_rapidos"); },
      get kidsBody() { return translate("exercicios_curtinhos_e_divertidos_de_ritmos_viradas_e_pe"); },
    },
  },
  {
    id: "menu-studio",
    target: "menu-studio",
    placement: "right",
    copy: {
      get title() { return translate("estudio"); },
      get body() { return translate("crie_edite_grave_via_midi_ou_importe_suas_proprias_parti"); },
      get kidsTitle() { return translate("estudio_de_musicas"); },
      get kidsBody() { return translate("crie_suas_proprias_batidas_e_partituras_ou_abra_musicas_"); },
    },
  },
  {
    id: "menu-achievements",
    target: "menu-achievements",
    placement: "right",
    copy: {
      get title() { return translate("conquistas_estatisticas"); },
      get body() { return translate("acompanhe_tempo_total_tocado_precisao_por_peca_historico"); },
      get kidsTitle() { return translate("conquistas_e_medalhas"); },
      get kidsBody() { return translate("veja_todas_as_suas_medalhas_estrelas_e_quantos_dias_voce"); },
    },
  },
  {
    id: "menu-device",
    target: "menu-device",
    placement: "right",
    experienceModes: ["adult"],
    copy: {
      get title() { return translate("dispositivo"); },
      get body() { return translate("conecte_sua_bateria_eletronica_usb_midi_teste_os_pads_em"); },
    },
  },
  {
    id: "menu-settings",
    target: "menu-settings",
    placement: "right",
    copy: {
      get title() { return translate("configuracoes"); },
      get body() { return translate("calibre_a_latencia_de_audio_ajuste_sensibilidade_e_filtr"); },
      get kidsTitle() { return translate("ajustes_2"); },
      get kidsBody() { return translate("aqui_os_adultos_podem_ajustar_som_bateria_eletronica_e_p"); },
    },
  },
  {
    id: "menu-switch-profile",
    target: "menu-switch-profile",
    placement: "right",
    copy: {
      get title() { return translate("trocar_perfil_2"); },
      get body() { return translate("alterne_entre_perfis_sem_misturar_o_progresso_cada_pesso"); },
      get kidsTitle() { return translate("trocar_de_jogador"); },
      get kidsBody() { return translate("escolha_quem_vai_tocar_agora_cada_pessoa_guarda_seu_masc"); },
    },
  },
];

export const MENU_TOUR: TourDefinition = {
  id: "menu",
  get label() { return translate("tour_do_menu_principal"); },
  steps: MENU_TOUR_STEPS,
};

/** Returns true when a tour step targets an element rendered inside `AppMenu`. */
export function isMenuTourTarget(target: string | null | undefined): boolean {
  return Boolean(target && target.startsWith("menu-"));
}

export type TourMenuLifecycleState = {
  /** Whether `AppMenu` was already open before the tour started. */
  readonly menuWasOpenBeforeTour: boolean;
  /** Whether `AppMenu` is currently open specifically because this tour opened it. */
  readonly menuOpenedByTour: boolean;
};

export function createTourMenuLifecycleState(menuCurrentlyOpen: boolean): TourMenuLifecycleState {
  return {
    menuWasOpenBeforeTour: menuCurrentlyOpen,
    menuOpenedByTour: false,
  };
}

/**
 * Pure transition helper governing automatic opening/closing of `AppMenu` during `gameTour`.
 * - Entering a `menu-*` step when the menu is closed opens it and marks `menuOpenedByTour = true`.
 * - Stepping backward (`Anterior`) from a `menu-*` step to a non-menu step (e.g. `game-menu-button`)
 *   closes the menu if and only if the tour itself opened it.
 */
export function stepTourMenuLifecycle(
  state: TourMenuLifecycleState,
  input: {
    prevTarget: string | null;
    nextTarget: string | null;
    menuCurrentlyOpen: boolean;
  },
): { state: TourMenuLifecycleState; menuAction: "open" | "close" | "none" } {
  const enteringMenu = isMenuTourTarget(input.nextTarget);
  const leavingMenu = isMenuTourTarget(input.prevTarget) && !enteringMenu;

  if (enteringMenu) {
    if (!input.menuCurrentlyOpen && !state.menuOpenedByTour) {
      return {
        state: { ...state, menuOpenedByTour: true },
        menuAction: "open",
      };
    }
    return { state, menuAction: "none" };
  }

  if (leavingMenu && state.menuOpenedByTour) {
    return {
      state: { ...state, menuOpenedByTour: false },
      menuAction: "close",
    };
  }

  return { state, menuAction: "none" };
}

/**
 * Pure teardown helper when finishing, skipping, or pressing `Escape` during a tour.
 * Closes `AppMenu` only when the tour itself opened it; preserves user-opened menus untouched.
 */
export function endTourMenuLifecycle(state: TourMenuLifecycleState): {
  state: TourMenuLifecycleState;
  menuAction: "close" | "none";
} {
  if (state.menuOpenedByTour && !state.menuWasOpenBeforeTour) {
    return {
      state: { menuWasOpenBeforeTour: false, menuOpenedByTour: false },
      menuAction: "close",
    };
  }
  return {
    state: { menuWasOpenBeforeTour: false, menuOpenedByTour: false },
    menuAction: "none",
  };
}
