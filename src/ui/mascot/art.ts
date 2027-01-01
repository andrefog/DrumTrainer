import { translate } from "../../i18n/runtime";
import bunnyAnimated from "../../assets/mascots/bunny-animated.webp";
import bunnyFrustrated from "../../assets/mascots/bunny-frustrated.webp";
import bunnyNervous from "../../assets/mascots/bunny-nervous.webp";
import bunnyNormal from "../../assets/mascots/bunny-normal.webp";
import bunnyRock from "../../assets/mascots/bunny-rock.webp";
import daddyAnimated from "../../assets/mascots/daddy-animated.webp";
import daddyFrustrated from "../../assets/mascots/daddy-frustrated.webp";
import daddyNervous from "../../assets/mascots/daddy-nervous.webp";
import daddyNormal from "../../assets/mascots/daddy-normal.webp";
import daddyRock from "../../assets/mascots/daddy-rock.webp";
import filipeAnimated from "../../assets/mascots/filipe-animated.webp";
import filipeFrustrated from "../../assets/mascots/filipe-frustrated.webp";
import filipeNervous from "../../assets/mascots/filipe-nervous.webp";
import filipeNormal from "../../assets/mascots/filipe-normal.webp";
import filipeRock from "../../assets/mascots/filipe-rock.webp";
import gwenAnimated from "../../assets/mascots/gwen-animated.webp";
import gwenFrustrated from "../../assets/mascots/gwen-frustrated.webp";
import gwenNervous from "../../assets/mascots/gwen-nervous.webp";
import gwenNormal from "../../assets/mascots/gwen-normal.webp";
import gwenRock from "../../assets/mascots/gwen-rock.webp";
import hedgehogAnimated from "../../assets/mascots/hedgehog-animated.webp";
import hedgehogFrustrated from "../../assets/mascots/hedgehog-frustrated.webp";
import hedgehogNervous from "../../assets/mascots/hedgehog-nervous.webp";
import hedgehogNormal from "../../assets/mascots/hedgehog-normal.webp";
import hedgehogRock from "../../assets/mascots/hedgehog-rock.webp";
import lionAnimated from "../../assets/mascots/lion-animated.webp";
import lionFrustrated from "../../assets/mascots/lion-frustrated.webp";
import lionNervous from "../../assets/mascots/lion-nervous.webp";
import lionNormal from "../../assets/mascots/lion-normal.webp";
import lionRock from "../../assets/mascots/lion-rock.webp";
import lizAnimated from "../../assets/mascots/liz-animated.webp";
import lizFrustrated from "../../assets/mascots/liz-frustrated.webp";
import lizNervous from "../../assets/mascots/liz-nervous.webp";
import lizNormal from "../../assets/mascots/liz-normal.webp";
import lizRock from "../../assets/mascots/liz-rock.webp";
import metalheadAnimated from "../../assets/mascots/metalhead-animated.webp";
import metalheadFrustrated from "../../assets/mascots/metalhead-frustrated.webp";
import metalheadNervous from "../../assets/mascots/metalhead-nervous.webp";
import metalheadNormal from "../../assets/mascots/metalhead-normal.webp";
import metalheadRock from "../../assets/mascots/metalhead-rock.webp";
import tomasAnimated from "../../assets/mascots/tomas-animated.webp";
import tomasFrustrated from "../../assets/mascots/tomas-frustrated.webp";
import tomasNervous from "../../assets/mascots/tomas-nervous.webp";
import tomasNormal from "../../assets/mascots/tomas-normal.webp";
import tomasRock from "../../assets/mascots/tomas-rock.webp";
import randomProfileArt from "../../assets/mascots/random-profile.webp";
import { PLAY_MASCOTS, type MascotChoice, type MascotExpression, type PlayMascotId } from "./mood";

/** Silhouette with a "?" shown for profiles that shuffle their mascot every session. */
export const RANDOM_MASCOT_ART: string = randomProfileArt;

const ART: Record<PlayMascotId, Record<MascotExpression, string>> = {
  liz: {
    normal: lizNormal,
    animated: lizAnimated,
    nervous: lizNervous,
    frustrated: lizFrustrated,
    rock: lizRock,
  },
  hedgehog: {
    normal: hedgehogNormal,
    animated: hedgehogAnimated,
    nervous: hedgehogNervous,
    frustrated: hedgehogFrustrated,
    rock: hedgehogRock,
  },
  metalhead: {
    normal: metalheadNormal,
    animated: metalheadAnimated,
    nervous: metalheadNervous,
    frustrated: metalheadFrustrated,
    rock: metalheadRock,
  },
  daddy: {
    normal: daddyNormal,
    animated: daddyAnimated,
    nervous: daddyNervous,
    frustrated: daddyFrustrated,
    rock: daddyRock,
  },
  gwen: {
    normal: gwenNormal,
    animated: gwenAnimated,
    nervous: gwenNervous,
    frustrated: gwenFrustrated,
    rock: gwenRock,
  },
  bunny: {
    normal: bunnyNormal,
    animated: bunnyAnimated,
    nervous: bunnyNervous,
    frustrated: bunnyFrustrated,
    rock: bunnyRock,
  },
  filipe: {
    normal: filipeNormal,
    animated: filipeAnimated,
    nervous: filipeNervous,
    frustrated: filipeFrustrated,
    rock: filipeRock,
  },
  lion: {
    normal: lionNormal,
    animated: lionAnimated,
    nervous: lionNervous,
    frustrated: lionFrustrated,
    rock: lionRock,
  },
  tomas: {
    normal: tomasNormal,
    animated: tomasAnimated,
    nervous: tomasNervous,
    frustrated: tomasFrustrated,
    rock: tomasRock,
  },
};

export function playMascotArt(id: PlayMascotId, expression: MascotExpression): string {
  return ART[id][expression];
}

/** Profile avatar art: the fixed mascot's face, or the "?" silhouette for `random`. */
export function mascotChoiceArt(choice: MascotChoice, expression: MascotExpression = "normal"): string {
  return choice === "random" ? RANDOM_MASCOT_ART : ART[choice][expression];
}

const NAMES: Record<PlayMascotId, string> = {
  get liz() { return translate("liz"); },
  get hedgehog() { return translate("ourico"); },
  metalhead: "Metaleiro",
  get daddy() { return translate("papai"); },
  get gwen() { return translate("gwen"); },
  get bunny() { return translate("coelinha"); },
  get filipe() { return translate("filipe"); },
  get lion() { return translate("leao"); },
  get tomas() { return translate("tomas"); },
};

export type MascotCatalogEntry = {
  id: PlayMascotId;
  name: string;
  previewArt: string;
};

export const MASCOT_CATALOG: readonly MascotCatalogEntry[] = PLAY_MASCOTS.map((id) => ({
  id,
  name: NAMES[id],
  previewArt: ART[id].normal,
}));

export function playMascotName(id: PlayMascotId): string {
  return NAMES[id];
}

const FACE: Record<PlayMascotId, Record<MascotExpression, string>> = {
  liz: {
    get normal() { return translate("liz_tocando"); },
    get animated() { return translate("liz_animada"); },
    get nervous() { return translate("liz_nervosa"); },
    get frustrated() { return translate("liz_frustrada"); },
    get rock() { return translate("liz_no_auge"); },
  },
  hedgehog: {
    get normal() { return translate("ourico_tocando"); },
    get animated() { return translate("ourico_animado"); },
    get nervous() { return translate("ourico_nervoso"); },
    get frustrated() { return translate("ourico_frustrado"); },
    get rock() { return translate("ourico_no_auge"); },
  },
  metalhead: {
    normal: "Metaleiro tocando",
    animated: "Metaleiro animado",
    nervous: "Metaleiro nervoso",
    frustrated: "Metaleiro frustrado",
    rock: "Metaleiro no auge",
  },
  daddy: {
    get normal() { return translate("papai_tocando"); },
    get animated() { return translate("papai_animado"); },
    get nervous() { return translate("papai_nervoso"); },
    get frustrated() { return translate("papai_frustrado"); },
    get rock() { return translate("papai_no_auge"); },
  },
  gwen: {
    get normal() { return translate("gwen_tocando"); },
    get animated() { return translate("gwen_animada"); },
    get nervous() { return translate("gwen_nervosa"); },
    get frustrated() { return translate("gwen_frustrada"); },
    get rock() { return translate("gwen_no_auge"); },
  },
  bunny: {
    get normal() { return translate("coelinha_tocando"); },
    get animated() { return translate("coelinha_animada"); },
    get nervous() { return translate("coelinha_nervosa"); },
    get frustrated() { return translate("coelinha_frustrada"); },
    get rock() { return translate("coelinha_no_auge"); },
  },
  filipe: {
    get normal() { return translate("filipe_tocando"); },
    get animated() { return translate("filipe_animado"); },
    get nervous() { return translate("filipe_nervoso"); },
    get frustrated() { return translate("filipe_frustrado"); },
    get rock() { return translate("filipe_no_auge"); },
  },
  lion: {
    get normal() { return translate("leao_tocando"); },
    get animated() { return translate("leao_animado"); },
    get nervous() { return translate("leao_nervoso"); },
    get frustrated() { return translate("leao_frustrado"); },
    get rock() { return translate("leao_no_auge"); },
  },
  tomas: {
    get normal() { return translate("tomas_tocando"); },
    get animated() { return translate("tomas_animado"); },
    get nervous() { return translate("tomas_nervoso"); },
    get frustrated() { return translate("tomas_frustrado"); },
    get rock() { return translate("tomas_no_auge"); },
  },
};

export function playMascotLabel(id: PlayMascotId, expression: MascotExpression): string {
  return FACE[id][expression];
}
