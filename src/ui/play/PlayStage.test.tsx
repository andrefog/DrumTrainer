import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameEngine } from "../../engine/GameEngine";
import { WaitModeEngine } from "../../engine/waitMode";
import type { WaitPassage } from "../../engine/waitPassage";
import { DEFAULT_JUDGE_DIFFICULTY } from "../../judge/difficulty";
import { computeViewportLayoutBudget } from "../../layout/viewportBudget";
import { DEFAULT_COLORS } from "../../pieces/colors";
import type { BottomSheetFlow, SheetDockPosition } from "../../prefs/uiPrefs";
import { resolveVisibleTourSteps } from "../../tour/types";
import { GAME_TOUR } from "../../tour/tours/gameTour";
import { TRAIN_TOUR } from "../../tour/tours/trainTour";
import { clearLoop } from "../../train/loop";
import type { PieceId, RuntimeNote, Score, VisualMode } from "../../types/score";
import { PlayTopBar } from "../PlayTopBar";
import { WaitModeHeader } from "../wait/WaitModeHeader";
import { WaitModeScreen } from "../wait/WaitModeScreen";
import { PlayStage, type PlayStageProps } from "./PlayStage";
import { buildPracticeRuntimeNotes, createPracticeSheetClock, passageToPlayScore } from "./practiceBridge";
import { resolvePlayStageCapabilities, type PlayStageContext } from "./types";

const SAMPLE_PASSAGE: WaitPassage = {
  title: "Groove Base",
  bpm: 100,
  beatsPerBar: 4,
  beatUnit: 4,
  sourceStartBar: 0,
  sourceEndBar: 1,
  barCount: 2,
  notes: [
    { bar: 0, beatInBar: 0, absBeat: 0, piece: "kick", vel: 110 },
    { bar: 0, beatInBar: 0, absBeat: 0, piece: "hihat_closed", vel: 90 },
    { bar: 0, beatInBar: 1, absBeat: 1, piece: "snare", vel: 108 },
    { bar: 0, beatInBar: 2, absBeat: 2, piece: "kick", vel: 110 },
    { bar: 0, beatInBar: 3, absBeat: 3, piece: "snare", vel: 108 },
  ],
};

const SAMPLE_SCORE: Score = passageToPlayScore(SAMPLE_PASSAGE);

const STATIC_CLOCK = {
  currentBeat: () => 0,
  effectiveBeat: () => 0,
  beatsPerBar: 4,
};

function makeStageProps(overrides: Partial<PlayStageProps> & {
  context: PlayStageContext;
  mode?: VisualMode;
  sheetDock?: SheetDockPosition;
  bottomSheetFlow?: BottomSheetFlow;
  auxSheetOpen?: boolean;
  viewportWidth?: number;
  viewportHeight?: number;
}): PlayStageProps {
  const mode = overrides.mode ?? "rockband";
  const sheetDock = overrides.sheetDock ?? "side";
  const bottomSheetFlow = overrides.bottomSheetFlow ?? "rolling";
  const auxSheetOpen = overrides.auxSheetOpen ?? true;
  const budget =
    overrides.budget ??
    computeViewportLayoutBudget({
      width: overrides.viewportWidth ?? 1280,
      height: overrides.viewportHeight ?? 800,
      mode,
      auxSheetWanted: auxSheetOpen,
      sheetDock,
      mascotEnabled: overrides.context === "game" && mode === "rockband",
    });

  const lanes: PieceId[] = overrides.lanes
    ? [...overrides.lanes]
    : overrides.context === "game"
      ? ["hihat_closed", "snare", "kick", "crash"]
      : ["hihat_closed", "snare", "kick"];

  return {
    context: overrides.context,
    experienceMode: overrides.experienceMode ?? "adult",
    theme: overrides.theme ?? "studio-dark",
    budget,
    telemetry: overrides.telemetry ?? {
      title: overrides.context === "game" ? "Seven Nation Army" : "Groove Base",
      subtitle: overrides.context === "game" ? "Verso 1" : "Comp. 1–2",
      score: 12450,
      multiplier: 4,
      combo: 18,
      accuracy: 96,
      judgedCount: 25,
      perfect: 20,
      good: 4,
      miss: 1,
      msText: "+6ms",
    },
    viewControls: overrides.viewControls ?? {
      mode,
      onMode: () => {},
      noteStyle: "instruments",
      onNoteStyle: () => {},
      sheetDock,
      onSheetDock: () => {},
      bottomSheetFlow,
      onBottomSheetFlow: () => {},
      sheetForm: "compact",
      onSheetForm: () => {},
      auxSheetOpen,
      showAuxSheetToggle: budget.showAuxSheetToggle,
      auxSheetLabel: auxSheetOpen ? "Ocultar partitura" : "Mostrar partitura",
      onToggleAuxSheet: () => {},
    },
    lanes,
    activePieces: overrides.activePieces ?? lanes,
    flashPiece: overrides.flashPiece ?? null,
    colors: DEFAULT_COLORS,
    coloredNotes: true,
    onPadHit: () => {},
    onTogglePiece: () => {},
    onEnableAllPieces: overrides.context === "game" ? () => {} : undefined,
    sheetScore: overrides.sheetScore ?? SAMPLE_SCORE,
    sheetClock: overrides.sheetClock ?? STATIC_CLOCK,
    sheetLooping: true,
    onTrain: overrides.onTrain ?? (() => {}),
    onMarkModeChange: overrides.onMarkModeChange ?? (() => {}),
    onClearSelection: overrides.onClearSelection ?? (() => {}),
    onSelectBars: overrides.onSelectBars ?? (() => {}),
    onEditInStudio: overrides.onEditInStudio ?? (() => {}),
    progressSlot: overrides.progressSlot,
    practiceOverlay: overrides.practiceOverlay,
    stageTourId: overrides.stageTourId,
  };
}

describe("PlayStage — Unified Reusable Play Area (Game + Practice + Learn)", () => {
  it("1. adapts HUD telemetry and declarative capabilities across game, practice, and learn contexts", () => {
    expect(resolvePlayStageCapabilities("game", "side", "rockband")).toEqual({
      showArcadeScore: true,
      showMarkAndTrain: true,
      showBottomDrumDock: true,
      filterToActivePieces: false,
      showViewControls: true,
    });
    expect(resolvePlayStageCapabilities("game", "bottom", "rockband")).toEqual({
      showArcadeScore: true,
      showMarkAndTrain: false,
      showBottomDrumDock: false,
      filterToActivePieces: false,
      showViewControls: true,
    });
    expect(resolvePlayStageCapabilities("practice", "side", "melodics")).toEqual({
      showArcadeScore: false,
      showMarkAndTrain: false,
      showBottomDrumDock: false,
      filterToActivePieces: true,
      showViewControls: true,
    });
    expect(resolvePlayStageCapabilities("learn", "side", "rockband")).toEqual({
      showArcadeScore: false,
      showMarkAndTrain: false,
      showBottomDrumDock: true,
      filterToActivePieces: true,
      showViewControls: true,
    });

    // Game context: shows arcade score + multiplier + combo + % + P/B/E + Δ ms + title
    const gameHtml = renderToStaticMarkup(<PlayStage {...makeStageProps({ context: "game" })} />);
    expect(gameHtml).toContain('data-play-stage="game"');
    expect(gameHtml).toContain('data-play-stage-hud="game"');
    expect(gameHtml).toContain('data-telemetry-field="score"');
    expect(gameHtml).toContain('data-telemetry-field="multiplier"');
    expect(gameHtml).toContain('data-telemetry-field="combo"');
    expect(gameHtml).toContain('data-telemetry-field="accuracy"');
    expect(gameHtml).toContain("96%");
    expect(gameHtml).toContain("+6ms");
    expect(gameHtml).toContain("Seven Nation Army");

    // Practice context: hides arcade score/multiplier, shows combo + % + P/B/E + Δ ms + progressSlot + contextual overlay
    const practiceHtml = renderToStaticMarkup(
      <PlayStage
        {...makeStageProps({
          context: "practice",
          mode: "melodics",
          progressSlot: <div className="wm-minigame-hud">Volta #1 · Loop contínuo</div>,
          practiceOverlay: {
            status: "armed",
            callPhase: "off",
            callPauseBeatsLeft: 0,
            callNextTurn: "play",
            countInLabel: null,
            armedPieces: ["kick", "hihat_closed"],
            armedWrongPiece: null,
            armedHintSeq: 0,
            pendingPieces: [],
            lastJudgmentWord: "",
            lastJudgmentTone: "perfect",
            lastJudgmentOffset: "",
            judgmentSeq: 0,
            outOfWindowHint: null,
          },
        })}
      />,
    );
    expect(practiceHtml).toContain('data-play-stage="practice"');
    expect(practiceHtml).not.toContain('data-telemetry-field="score"');
    expect(practiceHtml).not.toContain('data-telemetry-field="multiplier"');
    expect(practiceHtml).toContain('data-telemetry-field="combo"');
    expect(practiceHtml).toContain("Volta #1 · Loop contínuo");
    expect(practiceHtml).toContain("Toque a 1ª nota para começar");

    // Learn context: hides arcade score/multiplier, keeps lap/stars progressSlot and call-response banner
    const learnHtml = renderToStaticMarkup(
      <PlayStage
        {...makeStageProps({
          context: "learn",
          mode: "rockband",
          progressSlot: <div className="wm-minigame-hud">Volta 2/4 · 1★ 2★ 3★</div>,
          practiceOverlay: {
            status: "playing",
            callPhase: "listen",
            callPauseBeatsLeft: 0,
            callNextTurn: "play",
            countInLabel: null,
            armedPieces: [],
            armedWrongPiece: null,
            armedHintSeq: 0,
            pendingPieces: [],
            lastJudgmentWord: "",
            lastJudgmentTone: "perfect",
            lastJudgmentOffset: "",
            judgmentSeq: 0,
            outOfWindowHint: null,
          },
        })}
      />,
    );
    expect(learnHtml).toContain('data-play-stage="learn"');
    expect(learnHtml).not.toContain('data-telemetry-field="score"');
    expect(learnHtml).toContain("Volta 2/4 · 1★ 2★ 3★");
    expect(learnHtml).toContain('data-call-banner="listen"');
    expect(learnHtml).toContain("Ouça e aprenda...");
  });

  it("2. supports 3D / 2D / Dedicated Partitura and Auxiliary Sheet in all contexts while gating Marcar/Treinar strictly to game + side/staff", () => {
    const contexts: PlayStageContext[] = ["game", "practice", "learn"];
    const modes: VisualMode[] = ["rockband", "melodics", "staff"];

    for (const ctx of contexts) {
      for (const mode of modes) {
        const html = renderToStaticMarkup(
          <PlayStage {...makeStageProps({ context: ctx, mode, sheetDock: "side", auxSheetOpen: true })} />,
        );
        // Every context & mode keeps 3D / 2D / Partitura switcher inside PlayStageHud
        expect(html).toContain('aria-label="Modo visual"');
        expect(html).toContain('aria-label="Vista 3D"');
        expect(html).toContain('aria-label="Vista 2D"');
        expect(html).toContain('aria-label="Só partitura"');

        if (mode === "rockband") {
          expect(html).toContain('data-highway="rockband"');
        } else if (mode === "melodics") {
          expect(html).toContain('data-highway="melodics"');
        } else {
          // Dedicated Partitura hides highway and keeps view switcher mounted above .stage-split
          expect(html).not.toContain('data-highway="rockband"');
          expect(html).not.toContain('data-highway="melodics"');
        }
      }
    }

    // Auxiliary sheet Marcar / Treinar rules:
    // (a) Game + side -> MUST render Marcar and Treinar
    const gameSideHtml = renderToStaticMarkup(
      <PlayStage {...makeStageProps({ context: "game", mode: "rockband", sheetDock: "side", auxSheetOpen: true })} />,
    );
    expect(gameSideHtml).toContain('class="sheet-mark-btn"');
    expect(gameSideHtml).toContain('class="sheet-train-btn"');

    // (b) Game + bottom -> MUST NOT render Marcar or Treinar (both 3D and 2D)
    for (const mode of ["rockband", "melodics"] as const) {
      const gameBottomHtml = renderToStaticMarkup(
        <PlayStage {...makeStageProps({ context: "game", mode, sheetDock: "bottom", auxSheetOpen: true })} />,
      );
      expect(gameBottomHtml).toContain('data-sheet-dock="bottom"');
      expect(gameBottomHtml).not.toContain('class="sheet-mark-btn"');
      expect(gameBottomHtml).not.toContain('class="sheet-train-btn"');
    }

    // (c) Practice & Learn -> NEVER render Marcar or Treinar (even on side or dedicated staff!)
    for (const ctx of ["practice", "learn"] as const) {
      for (const sheetDock of ["side", "bottom"] as const) {
        const html = renderToStaticMarkup(
          <PlayStage {...makeStageProps({ context: ctx, mode: "melodics", sheetDock, auxSheetOpen: true })} />,
        );
        expect(html).not.toContain('class="sheet-mark-btn"');
        expect(html).not.toContain('class="sheet-train-btn"');
        // Still exposes the auxiliary sheet toggle in PlayStageHud
        expect(html).toContain('data-stage-aux-toggle="1"');
      }

      const staffHtml = renderToStaticMarkup(
        <PlayStage {...makeStageProps({ context: ctx, mode: "staff", auxSheetOpen: true })} />,
      );
      expect(staffHtml).not.toContain('class="sheet-mark-btn"');
      expect(staffHtml).not.toContain('class="sheet-train-btn"');
    }
  });

  it("3. preserves Guided Tour data-tour targets for Game and Train after moving view controls into PlayStage", () => {
    // Game: PlayTopBar keeps menu + transport, no longer renders ViewModeSwitch or StaffVisibilityIcon
    const topBarHtml = renderToStaticMarkup(
      <PlayTopBar
        title="Groove"
        canEdit={false}
        judgeDifficulty={DEFAULT_JUDGE_DIFFICULTY}
        onJudgeDifficulty={() => {}}
        playing={false}
        countIn={false}
        loop={clearLoop()}
        loopError=""
        songBpm={100}
        rate={1}
        freeBpm={100}
        hasAudio={false}
        metronome={false}
        onMenu={() => {}}
        onPlay={() => {}}
        onStop={() => {}}
        onLoop={() => {}}
        onTempo={() => {}}
        onMetronome={() => {}}
        mixer={null}
      />,
    );
    expect(topBarHtml).toContain('data-tour="game-menu-button"');
    expect(topBarHtml).toContain('data-tour="game-transport"');
    expect(topBarHtml).not.toContain('data-tour="game-view-train"');
    expect(topBarHtml).not.toContain('data-staff-visibility=');

    // Game PlayStage exposes game-view-train, game-aux-sheet, and game-dock
    const gameStageHtml = renderToStaticMarkup(
      <PlayStage {...makeStageProps({ context: "game", mode: "rockband", sheetDock: "side", auxSheetOpen: true })} />,
    );
    expect(gameStageHtml).toContain('data-tour="game-view-train"');
    expect(gameStageHtml).toContain('data-tour="game-aux-sheet"');
    expect(gameStageHtml).toContain('data-tour="game-dock"');

    // Practice/Learn: WaitModeHeader keeps train-tempo-visual + train-practice-modes without NoteStyleSwitch
    const waitHeaderHtml = renderToStaticMarkup(
      <WaitModeHeader
        title="Groove Base"
        barRangeLabel="Comp. 1–2"
        backLabel="← Voltar"
        experienceMode="adult"
        theme="studio-dark"
        status="ready"
        bpm={100}
        metronome={true}
        hasSongAudio={false}
        songAudioEnabled={false}
        callResponse={false}
        callResponsePause="none"
        adaptiveTempo={false}
        difficulty="intermediate"
        chordMode="together"
        startMode="count-in"
        onBack={() => {}}
        onTogglePlay={() => {}}
        onRestart={() => {}}
        onBpmDelta={() => {}}
        onBpmReset={() => {}}
        onToggleMetronome={() => {}}
        onToggleSongAudio={() => {}}
        onToggleCallResponse={() => {}}
        onCallResponsePause={() => {}}
        onToggleAdaptiveTempo={() => {}}
        onDifficulty={() => {}}
        onChordMode={() => {}}
        onStartMode={() => {}}
      />,
    );
    expect(waitHeaderHtml).toContain('data-tour="train-tempo-visual"');
    expect(waitHeaderHtml).toContain('data-tour="train-practice-modes"');
    expect(waitHeaderHtml).not.toContain('aria-label="Estilo das notas"');

    // Practice PlayStage exposes train-stage and play-view-controls
    const practiceStageHtml = renderToStaticMarkup(
      <PlayStage
        {...makeStageProps({
          context: "practice",
          mode: "melodics",
          sheetDock: "bottom",
          auxSheetOpen: true,
          stageTourId: "train-stage",
        })}
      />,
    );
    expect(practiceStageHtml).toContain('data-tour="train-stage"');
    expect(practiceStageHtml).toContain('data-tour="play-view-controls"');

    // Verify Tour Engine resolves all expected steps without unintended skips
    const gameMounted = new Set([
      "game-incoming",
      "game-hit-line",
      "game-good-note",
      "game-miss-note",
      "game-transport",
      "game-view-train",
      "game-aux-sheet",
      "game-dock",
      "game-combo-hud",
      "game-menu-button",
    ]);
    const gameVisible = resolveVisibleTourSteps(GAME_TOUR.steps, (t) => gameMounted.has(t));
    expect(gameVisible.map((s) => s.target)).toContain("game-view-train");
    expect(gameVisible.map((s) => s.target)).toContain("game-aux-sheet");
    expect(gameVisible.map((s) => s.target)).toContain("game-dock");

    const trainMounted = new Set([
      "train-tempo-visual",
      "train-practice-modes",
      "play-view-controls",
      "train-stage",
    ]);
    const trainVisible = resolveVisibleTourSteps(TRAIN_TOUR.steps, (t) => trainMounted.has(t));
    expect(trainVisible.map((s) => s.target)).toEqual([
      "train-tempo-visual",
      "train-practice-modes",
      "play-view-controls",
      "train-stage",
    ]);
  });

  it("4. bridges WaitModeEngine rolling window into reusable RuntimeNote[] for shared 3D/2D renderers", () => {
    const wait = new WaitModeEngine(SAMPLE_PASSAGE, { chordMode: "free", hitWindowPreset: "adult" });
    wait.play(0);

    const score = passageToPlayScore(SAMPLE_PASSAGE);
    expect(score.notes).toHaveLength(SAMPLE_PASSAGE.notes.length);
    expect(score.bpm).toBe(SAMPLE_PASSAGE.bpm);

    const clock = createPracticeSheetClock(wait, SAMPLE_PASSAGE);
    expect(clock.beatsPerBar).toBe(4);
    expect(clock.currentBeat()).toBeGreaterThanOrEqual(0);

    const scratch: RuntimeNote[] = [];
    const win = wait.getRollingWindow(4, 0.5);
    const notes1 = buildPracticeRuntimeNotes(win, SAMPLE_PASSAGE.bpm, SAMPLE_PASSAGE.beatsPerBar, undefined, scratch);
    expect(notes1).toBe(scratch);
    expect(notes1.length).toBeGreaterThan(0);
    expect(notes1.some((n) => n.piece === "kick")).toBe(true);
    expect(notes1.some((n) => n.piece === "snare")).toBe(true);
  });

  it("5. regression: mounts full-height PlayStage inside WaitModeScreen (practice & learn) with strictly one Combo badge", () => {
    // Render full WaitModeScreen in both practice (infinite loop) and learn (fixed laps) contexts:
    // must mount `.wm-main.wm-dual-main > .play-stage` with strictly ONE combo indicator (no duplicate `wm-hud-combo`).
    const engine = new GameEngine();
    for (const targetCycles of [null, 4] as const) {
      const expectedCtx = targetCycles == null ? "practice" : "learn";
      const html = renderToStaticMarkup(
        <WaitModeScreen
          passage={SAMPLE_PASSAGE}
          engine={engine}
          colors={DEFAULT_COLORS}
          colored
          initialEnabledPieces={["kick", "snare", "hihat_closed"]}
          initialMetronome={true}
          noteStyle="instruments"
          experienceMode="adult"
          theme="studio-dark"
          targetCycles={targetCycles}
          onNoteStyle={() => {}}
          onBack={() => {}}
        />,
      );

      expect(html).toContain(`data-play-stage="${expectedCtx}"`);
      expect(html).toContain('class="wm-main wm-dual-main"');
      expect(html).toContain('class="wm-briefing-card"');
      // Strictly ONE combo badge inside PlayStageHud, zero duplicate `.wm-hud-combo`
      expect((html.match(/data-telemetry-field="combo"/g) ?? []).length).toBe(1);
      expect(html).not.toContain('class="wm-hud-combo');
    }
  });
});
