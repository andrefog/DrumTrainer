import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_JUDGE_DIFFICULTY } from "../judge/difficulty";
import { evaluateBestRun, summaryToBestRun } from "../judge/bestRun";
import type { SessionSummary } from "../judge/scoring";
import { emptyLoop, toggleLoop } from "../train/loop";
import { PlayTopBar } from "./PlayTopBar";
import { computeSummaryBarScale } from "./SummaryBarChart";
import { clampRainbowPosition } from "./SummaryKidsRainbowBar";
import { SummaryModal } from "./SummaryModal";
import { WaitResultCard } from "./wait/WaitMiniGameOverlays";

const baseSummary: SessionSummary = {
  score: 1650,
  accuracy: 88,
  perfect: 24,
  good: 6,
  poor: 2,
  miss: 1,
  maxCombo: 19,
  averageMs: -14,
  tendency: "adiantado",
};

describe("SummaryModal (left mascot, Kids rainbow bar, BestRun comparison & grouped chart)", () => {
  it("computes shared vertical bar scale safely including all-zero runs and minimum height for non-zero bars", () => {
    const zeroScale = computeSummaryBarScale(
      { perfect: 0, good: 0, bad: 0, miss: 0 },
      null,
    );
    expect(zeroScale.maxValue).toBe(0);
    expect(zeroScale.items.every((i) => i.currentHeightPct === 0)).toBe(true);

    const mixedScale = computeSummaryBarScale(
      { perfect: 100, good: 1, bad: 0, miss: 50 },
      { perfect: 80, good: 20, bad: 0, miss: 10 },
    );
    expect(mixedScale.maxValue).toBe(100);
    expect(mixedScale.items[0].currentHeightPct).toBe(100);
    expect(mixedScale.items[0].previousHeightPct).toBe(80);
    expect(mixedScale.items[1].currentHeightPct).toBe(4); // subtle visible floor for small >0 value
    expect(mixedScale.items[2].currentHeightPct).toBe(0);
    expect(mixedScale.items[2].previousHeightPct).toBe(0);
  });

  it("renders Adult/Pro first run without duplicate pastel comparison bars and with left-peeking mascot", () => {
    const firstComparison = evaluateBestRun(summaryToBestRun(baseSummary), null, true);
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="adult"
        comparison={firstComparison}
        mascotId="daddy"
        showMascot
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );
    expect(html).toContain('data-mascot-side="left"');
    expect(html).toContain("Primeira jogada! Recorde inicial");
    expect(html).toContain("Perfeito");
    expect(html).toContain("Passou");
    expect(html).not.toContain("Batidas extras");
    expect(html).toContain('data-bar-role="current"');
    // Must NOT render duplicate pastel best bar on 1st run
    expect(html).not.toContain('data-bar-role="best"');
    expect(html).not.toContain("summary-chart-legend");
  });

  it("renders Adult/Pro new record comparing against previousBest with signed deltas and grouped pastel bars", () => {
    const prev = summaryToBestRun({
      ...baseSummary,
      score: 1200,
      accuracy: 82,
      perfect: 18,
      good: 8,
      poor: 3,
      miss: 4,
      maxCombo: 12,
    });
    const comparison = evaluateBestRun(summaryToBestRun(baseSummary), prev, true);
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="adult"
        comparison={comparison}
        mascotId="daddy"
        showMascot
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );
    expect(html).toContain("Novo recorde!");
    expect(html).toContain("+450 pts");
    expect(html).toContain("+6%");
    expect(html).toContain('data-bar-role="current"');
    expect(html).toContain('data-bar-role="best"');
    expect(html).toContain("summary-chart-legend");
    expect(html).toContain("Atual");
    expect(html).toContain("Melhor");
  });

  it("renders Kids visual rainbow bar + record flag, friendly chart labels, and hides raw metrics inside Ver detalhes", () => {
    const prev = summaryToBestRun({ ...baseSummary, score: 1100, accuracy: 70 });
    const comparison = evaluateBestRun(summaryToBestRun(baseSummary), prev, true);
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="kids"
        comparison={comparison}
        mascotId="liz"
        showMascot
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );

    expect(html).toContain('data-kids-rainbow="1"');
    expect(html).toContain('data-rainbow-pointer="1"');
    expect(html).toContain('data-rainbow-flag="1"');
    expect(html).toContain("Você passou sua marca!");
    expect(html).toContain("Incrível");
    expect(html).toContain("Quase");
    expect(html).toContain("Escapou");
    expect(html).toContain("<summary>Ver detalhes</summary>");
    // Exact metrics only appear inside <details>, not as top hero cards
    expect(html).not.toContain("summary-metrics");
    // Rainbow extremes safely clamped inside [4, 96]%
    expect(clampRainbowPosition(0)).toBe(4);
    expect(clampRainbowPosition(100)).toBe(96);
  });

  it("omits Kids record flag on 1st run when previousBest is null", () => {
    const firstComparison = evaluateBestRun(summaryToBestRun(baseSummary), null, true);
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="kids"
        comparison={firstComparison}
        mascotId="liz"
        showMascot
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );
    expect(html).toContain('data-rainbow-pointer="1"');
    expect(html).not.toContain('data-rainbow-flag="1"');
    expect(html).toContain("Primeira jogada!");
  });

  it("renders high-visibility auto-restart countdown banner and Cancelar reinício button when active", () => {
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="adult"
        autoRestart={{
          active: true,
          cancelled: false,
          secondsLeft: 6,
          totalSeconds: 6,
          durationMs: 6000,
          progress: 1,
          label: "Reiniciando em 6s...",
          sessionKey: 1,
          onCancel: () => {},
        }}
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );

    expect(html).toContain('data-auto-restart="active"');
    expect(html).toContain("Reiniciando em 6s...");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="6"');
    expect(html).toContain("Cancelar reinício");
    expect(html).toContain('aria-label="Tocar novamente agora"');
  });

  it("renders cancelled notice and hides Cancelar reinício button once the user cancels auto-restart", () => {
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="kids"
        autoRestart={{
          active: false,
          cancelled: true,
          secondsLeft: 4,
          totalSeconds: 6,
          durationMs: 6000,
          progress: 4 / 6,
          label: "Reiniciando em 4s...",
          sessionKey: 1,
          onCancel: () => {},
        }}
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );

    expect(html).toContain('data-auto-restart="cancelled"');
    expect(html).toContain("Reinício automático cancelado");
    expect(html).not.toContain("Cancelar reinício");
  });

  it("exposes all 3 Loop states in PlayTopBar (off, full-song, ab)", () => {
    const noop = () => {};
    const renderBar = (loop: ReturnType<typeof emptyLoop>) =>
      renderToStaticMarkup(
        <PlayTopBar
          title="Teste"
          canEdit={false}
          judgeDifficulty={DEFAULT_JUDGE_DIFFICULTY}
          onJudgeDifficulty={noop}
          playing={false}
          countIn={false}
          loop={loop}
          loopError=""
          songBpm={120}
          rate={1}
          freeBpm={120}
          hasAudio={false}
          metronome={false}
          mode="rockband"
          scoreOpen={false}
          scoreLabel="Mostrar partitura"
          onMenu={noop}
          onPlay={noop}
          onStop={noop}
          onLoop={noop}
          onTempo={noop}
          onMetronome={noop}
          onMode={noop}
          onToggleScore={noop}
          mixer={null}
        />,
      );

    const offHtml = renderBar(emptyLoop());
    expect(offHtml).toContain('data-loop-mode="off"');
    expect(offHtml).not.toContain('class="loop-ab"');

    const fullSongHtml = renderBar(toggleLoop(emptyLoop()).marks);
    expect(fullSongHtml).toContain('data-loop-mode="full-song"');
    expect(fullSongHtml).toContain("Loop da música inteira ativo");
    expect(fullSongHtml).not.toContain('class="loop-ab"');

    const abHtml = renderBar({ aSec: 0, bSec: 4, enabled: true });
    expect(abHtml).toContain('data-loop-mode="ab"');
    expect(abHtml).toContain('class="loop-ab"');
  });

  it("renders newly unlocked achievements non-obtrusively on the post-song summary modal", () => {
    const html = renderToStaticMarkup(
      <SummaryModal
        summary={baseSummary}
        experienceMode="adult"
        unlockedAchievements={[
          {
            id: "first_show",
            title: "Primeiro Show",
            icon: "🎤",
            category: "songs",
            level: 1,
            tierLabel: "Bronze",
            isUpgrade: false,
            unlockedAt: "2026-12-29T12:00:00.000Z",
          },
          {
            id: "swiss_clock",
            title: "Relógio Suíço",
            icon: "⌚",
            category: "precision",
            level: 4,
            tierLabel: "Platina",
            isUpgrade: false,
            unlockedAt: "2026-12-29T12:00:00.000Z",
          },
        ]}
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );

    expect(html).toContain('data-unlocked-achievements="2"');
    expect(html).toContain("2 novas conquistas desbloqueadas!");
    // Achievements banner must render strictly ONCE (regression guard against duplicated banner in footer)
    expect((html.match(/class="summary-achievements-banner"/g) ?? []).length).toBe(1);
    expect((html.match(/2 novas conquistas desbloqueadas!/g) ?? []).length).toBe(1);
    expect(html).toContain("Primeiro Show");
    expect(html).toContain("Bronze");
    expect(html).toContain("Relógio Suíço");
    expect(html).toContain("Platina");
    expect(html).toContain("Jogar novamente");
    expect(html).toContain("Fechar");
  });

  it("shows no-hits notice, 'sem batidas' tendency, and hides achievements/record badge on AFK 0-hit summary", () => {
    const afkSummary: SessionSummary = {
      score: 0,
      accuracy: 0,
      perfect: 0,
      good: 0,
      poor: 0,
      miss: 120,
      maxCombo: 0,
      averageMs: null,
      tendency: "sem batidas",
    };
    const comparison = evaluateBestRun(summaryToBestRun(afkSummary), null, true);
    expect(comparison.status).toBe("no-hits");
    expect(comparison.didSave).toBe(false);

    const html = renderToStaticMarkup(
      <SummaryModal
        summary={afkSummary}
        experienceMode="adult"
        comparison={comparison}
        unlockedAchievements={[
          {
            id: "never_give_up",
            title: "Não Desisto Nunca",
            icon: "💪",
            category: "extras",
            level: 1,
            tierLabel: "Bronze",
            isUpgrade: false,
            unlockedAt: "2026-12-29T23:00:00.000Z",
          },
        ]}
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );

    expect(html).toContain('data-no-hits-notice="1"');
    expect(html).toContain("Nenhuma batida registrada — não contou para recordes ou conquistas.");
    expect(html).not.toContain("Primeira jogada! Recorde inicial");
    expect(html).toContain("Tendência: <strong>sem batidas</strong>");
    expect(html).not.toContain("no tempo");
    expect(html).not.toContain("summary-achievements-banner");
  });

  it("displays 'Passou' (Adult) vs 'Escapou' (Kids) and shows extraHits only when > 0 in SummaryModal and WaitResultCard", () => {
    // SummaryModal: extraHits > 0 (with El Estepario penalty note)
    const adultExtraHtml = renderToStaticMarkup(
      <SummaryModal
        summary={{ ...baseSummary, extraHits: 4, penalizedExtraHits: 4 }}
        experienceMode="adult"
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );
    expect(adultExtraHtml).toContain("Passou");
    expect(adultExtraHtml).toContain('data-extra-hits="4"');
    expect(adultExtraHtml).toContain("Batidas extras:");
    expect(adultExtraHtml).toContain("descontou combo/precisão");

    // SummaryModal: extraHits === 0 hides extraHits line
    const adultCleanHtml = renderToStaticMarkup(
      <SummaryModal
        summary={{ ...baseSummary, extraHits: 0 }}
        experienceMode="adult"
        onClose={() => {}}
        onReplay={() => {}}
      />,
    );
    expect(adultCleanHtml).not.toContain("Batidas extras:");

    // WaitResultCard: Adult ("Passou") vs Kids ("Escapou") + wrongHits visibility
    const waitResultBase = {
      targetCycles: 4,
      completedCycles: 4,
      judgedSteps: 16,
      totalGoalSteps: 16,
      perfect: 12,
      good: 2,
      poor: 1,
      miss: 1,
      wrongHits: 3,
      combo: 4,
      maxCombo: 9,
      accuracy: 94,
      stars: 3 as const,
      platinum: false,
      averageMs: 6,
      jitterMs: 14,
      tendency: "no tempo" as const,
      hitDeltasMs: [6],
    };

    const waitAdultHtml = renderToStaticMarkup(
      <WaitResultCard
        title="Groove Base"
        result={waitResultBase}
        completedBpm={100}
        experienceMode="adult"
        mascotId="daddy"
        backLabel="← Treinos"
        onReplay={() => {}}
        onBack={() => {}}
      />,
    );
    expect(waitAdultHtml).toContain("Passou");
    expect(waitAdultHtml).not.toContain("Escapou");
    expect(waitAdultHtml).toContain('data-extra-hits="3"');
    expect(waitAdultHtml).toContain("Peça errada / extras:");

    const waitKidsCleanHtml = renderToStaticMarkup(
      <WaitResultCard
        title="Groove Base"
        result={{ ...waitResultBase, wrongHits: 0 }}
        completedBpm={100}
        experienceMode="kids"
        mascotId="liz"
        backLabel="← Trilha"
        onReplay={() => {}}
        onBack={() => {}}
      />,
    );
    expect(waitKidsCleanHtml).toContain("Escapou");
    expect(waitKidsCleanHtml).not.toContain("Passou");
    expect(waitKidsCleanHtml).not.toContain("Peça errada / extras:");
  });
});
