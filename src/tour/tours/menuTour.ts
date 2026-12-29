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
      title: "Aprender",
      body: "Trilha guiada de aulas, capítulos progressivos e pegadas de músicas passo a passo para evoluir com consistência.",
      kidsTitle: "Trilha Aprender 🗺️",
      kidsBody: "Um mapa cheio de fases, estrelinhas, baús e músicas para aprender bateria passo a passo!",
    },
  },
  {
    id: "menu-drills",
    target: "menu-drills",
    placement: "right",
    copy: {
      title: "Treinos",
      body: "Exercícios rápidos de grooves, viradas, rudimentos e pés para prática focada no Modo Espera ou Livre.",
      kidsTitle: "Treinos Rápidos ⚡",
      kidsBody: "Exercícios curtinhos e divertidos de ritmos, viradas e pés para ficar craque!",
    },
  },
  {
    id: "menu-studio",
    target: "menu-studio",
    placement: "right",
    copy: {
      title: "Estúdio",
      body: "Crie, edite, grave via MIDI ou importe suas próprias partituras e charts para tocar no DrumTrainner.",
      kidsTitle: "Estúdio de Músicas 🎹",
      kidsBody: "Crie suas próprias batidas e partituras ou abra músicas salvas do seu jeito!",
    },
  },
  {
    id: "menu-achievements",
    target: "menu-achievements",
    placement: "right",
    copy: {
      title: "Conquistas & Estatísticas",
      body: "Acompanhe tempo total tocado, precisão por peça, histórico de prática e medalhas desbloqueadas do seu perfil.",
      kidsTitle: "Conquistas e Medalhas 🏆",
      kidsBody: "Veja todas as suas medalhas, estrelas e quantos dias você já tocou bateria!",
    },
  },
  {
    id: "menu-device",
    target: "menu-device",
    placement: "right",
    experienceModes: ["adult"],
    copy: {
      title: "Dispositivo",
      body: "Conecte sua bateria eletrônica USB-MIDI, teste os pads em tempo real e ajuste o mapeamento de cada peça.",
    },
  },
  {
    id: "menu-settings",
    target: "menu-settings",
    placement: "right",
    copy: {
      title: "Configurações",
      body: "Calibre a latência de áudio, ajuste sensibilidade e filtros anti-fantasma MIDI, tema visual e backup dos perfis.",
      kidsTitle: "Ajustes ⚙️",
      kidsBody: "Aqui os adultos podem ajustar som, bateria eletrônica e preferências do app.",
    },
  },
  {
    id: "menu-switch-profile",
    target: "menu-switch-profile",
    placement: "right",
    copy: {
      title: "Trocar Perfil",
      body: "Alterne entre perfis sem misturar o progresso: cada pessoa mantém suas conquistas, tema, dificuldade e mascote.",
      kidsTitle: "Trocar de Jogador 👤",
      kidsBody: "Escolha quem vai tocar agora! Cada pessoa guarda seu mascote, estrelas e conquistas.",
    },
  },
];

export const MENU_TOUR: TourDefinition = {
  id: "menu",
  label: "Tour do Menu Principal",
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
