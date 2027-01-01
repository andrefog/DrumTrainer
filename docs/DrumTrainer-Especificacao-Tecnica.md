# DrumTrainer — Especificação Técnica Completa

Documentação de arquitetura e regras do jogo. Análise integral de módulos, contratos de dados, motor de áudio/MIDI, julgamento, renderização, IA de separação de stems, currículo pedagógico e estúdio de criação.

Este texto reconcilia a especificação de 28 de dezembro de 2026 com o código da branch `dev`, commit `faf0a86` (30 de dezembro de 2026). Onde o código e o texto antigo divergiam, vale o código.

| Atributo | Valor |
| :--- | :--- |
| Projeto | DrumTrainer (`drumtrainer` · v1.4.2) |
| Data da análise | 30 de dezembro de 2026 |
| Revisão auditada | branch `dev` @ `faf0a86` |
| Escopo auditado | `src/` (562 arquivos `.ts`/`.tsx`; 109.647 linhas incluindo testes; 83.679 linhas fora de `*.test.*`), `functions/` (Cloudflare Pages), `public/`, `vite.config.ts`, `wrangler.toml` e `package.json` |
| Arquitetura | 100% Browser-First PWA (React 19 + TypeScript 7 + Vite 8 + Web Audio + Web MIDI + ONNX Runtime WASM/WebGPU) |
| Hardware alvo | Baterias eletrônicas via Web MIDI (Alesis Nitro Pro / XL) + Teclado, Gamepad e Toque |

## Sumário de Domínios

| Seção | Assunto | Diretórios Principais |
| :--- | :--- | :--- |
| 1 | Visão Geral, Stack e Infraestrutura de Deploy | `functions/`, `public/`, `vite.config.ts`, `src/buildInfo.ts`, `src/pwa/` |
| 2 | Contratos de Dados Canônicos e Peças da Bateria | `src/types/`, `src/song/`, `src/pieces/`, `src/studio/types.ts` |
| 3 | Motor de Áudio, Sincronismo e Amostragem | `src/audio/`, `src/engine/drumSample*.ts` |
| 4 | Separação de Trilhas (HTDemucs) no Navegador | `src/separate/` |
| 5 | Entrada, Web MIDI, Mapeamento e Higiene de Sinal | `src/input/` |
| 6 | Motor de Jogo, Fila de Notas, Julgamento e Recordes | `src/engine/GameEngine.ts`, `src/score/`, `src/judge/` |
| 7 | Modo Espera, Band Follower e Ferramentas de Treino | `src/engine/waitMode.ts`, `bandFollower.ts`, `src/train/` |
| 8 | Renderização, Notação, Manulação e Layout Fluido | `src/render/`, `src/notation/`, `src/layout/`, `src/ui/play/` |
| 9 | Currículo Aprender, Perfis, Temas, Mascote e Sazonalidade | `src/learn/`, `src/profiles/`, `src/prefs/`, `src/theme/`, `src/seasonal/`, `src/region/`, `src/score/achievements.ts` |
| 10 | Importação de Músicas, Chorus Encore e Estúdio | `src/import/`, `src/sng/`, `src/enchor/`, `src/studio/`, `src/editor/`, `src/charts/`, `src/songs/` |
| 11 | Arquitetura de Interface, Navegação, Hooks e Diagnóstico | `src/ui/`, `src/hooks/`, `src/search/`, `src/debug/`, `src/tour/` |

Pastas TypeScript em `src/` além de `assets/` e `styles/`: `audio`, `charts`, `debug`, `editor`, `enchor`, `engine`, `hooks`, `i18n`, `import`, `input`, `judge`, `layout`, `learn`, `notation`, `pieces`, `prefs`, `profiles`, `pwa`, `region`, `render`, `score`, `search`, `seasonal`, `separate`, `sng`, `song`, `songs`, `studio`, `theme`, `tour`, `train`, `types`, `ui`.

---

## 1. Visão Geral, Stack e Infraestrutura de Deploy

O DrumTrainer é um treinador de bateria em tempo real 100% browser-first (PWA), projetado para baterias eletrônicas via Web MIDI (alvo principal: Alesis Nitro Pro / XL), com suporte completo a teclado, gamepad e toque. O aplicativo combina pista 3D (Rock Band Pro), pista 2D (Melodics, com grade vertical de tempos), partitura de percussão de 5 linhas, separação de trilhas por IA executada diretamente no navegador e um estúdio completo de criação e edição de charts.

### 1.1 Stack Tecnológica e Build

- **Frontend:** React ^19.3.1, TypeScript ~7.0.2, Vite ^8.4.0, Vitest ^5.1.2 e Oxlint ^1.94.0 (`package.json`). O script `test` roda `tsc -p tsconfig.vitest.json --noEmit` e depois `vitest run`.
- **Áudio e IA no Navegador:** Web Audio API, `signalsmith-stretch` (AudioWorklet para time-stretch sem alterar afinação), `demucs-web` + `onnxruntime-web` (HTDemucs em Web Worker), `@tonejs/midi` (leitura/escrita MIDI) e `fflate` (descompactação `.zip`).
- **Deploy e PWA:** Cloudflare Pages + Cloudflare Pages Functions (`functions/`), manifesto PWA em modo fullscreen paisagem (`public/manifest.webmanifest`, `public/_redirects`). O nome e o `short_name` do manifesto são `DrumTrainer`; o produto no código e nesta especificação também é DrumTrainer. `wrangler.toml` usa `name = "drumtrainer"`, `pages_build_output_dir = "dist"` e `compatibility_date = "2026-12-15"`.
- **Isolamento de Origem (COOP/COEP):** `public/_headers` e `vite.config.ts` aplicam `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy: require-corp` para habilitar `SharedArrayBuffer` e WASM multi-thread do ONNX Runtime.
- **Plugin ONNX (`onnxRuntimeAssets` em `vite.config.ts`):** serve em dev sob `/ort` e copia para `dist/ort/` apenas os binários `ort-wasm-simd-threaded*.{wasm,mjs}` com tamanho ≤ 25 MiB (limite de arquivo único do Cloudflare Pages). O WASM JSEP/WebGPU ultrapassa esse limite e não é copiado: em runtime, `src/separate/ortWasm.ts` aponta para `https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/`, substituível por `VITE_ORT_WASM_URL`. Os pesos do HTDemucs também não entram no repositório nem no bundle.
- **Metadados de Build (`src/buildInfo.ts`):** injeta `__APP_VERSION__`, `__APP_BUILD_COMMIT__` e `__APP_BUILD_TIME__`, formatados por `formatBuildStamp()` e exibidos na tela inicial de perfis, no rodapé das configurações e na aba Sistema (`v · commit · dd/mm hh:mm`).
- **Desbloqueio de áudio:** `AudioClock.ensure()` não chama `resume()` antes de um gesto do usuário. Se o contexto estiver suspenso, arma um único listener `pointerdown` / `keydown`. Play, toque em pad e calibração chamam `resumeFromGesture()`.

### 1.2 Cloudflare Pages Functions (`functions/`)

| Rota | Arquivo | Responsabilidade e Regra |
| :--- | :--- | :--- |
| `GET /api/geo` | `functions/api/geo.ts` | Retorna `{ country: request.cf?.country ?? null }` com `Cache-Control: private, max-age=86400` para detecção regional. |
| `/enchor-api/*` | `functions/enchor-api/[[path]].ts` | Proxy reverso para `https://api.enchor.us` via `proxyEnchor(request, "api")`. |
| `/enchor-files/*` | `functions/enchor-files/[[path]].ts` | Proxy reverso para `https://files.enchor.us` via `proxyEnchor(request, "files")`. |

**Segurança do Proxy (`src/enchor/proxy.ts`):** realiza reescrita protegida contra SSRF, remove cabeçalhos `Cookie`, `Host`, `Origin`, `Referer` e demais cabeçalhos de salto, adiciona `Cross-Origin-Resource-Policy: same-origin` (obrigatório sob COEP) e aplica cache público de 86400 s somente em respostas 200 de arquivos. Demais respostas usam `no-store`. Em desenvolvimento, o Vite encaminha os mesmos prefixos, salvo se `DRUMTRAINER_ENCHOR_PROXY=0`.

---

## 2. Contratos de Dados Canônicos e Peças da Bateria

Para desacoplar a origem das notas (presets manuais, músicas importadas, currículo pedagógico ou charts criados pelo usuário) do motor em tempo real e dos renderizadores, a arquitetura mantém três modelos de dados com conversões determinísticas entre si:

| Modelo | Arquivo | Unidade de Tempo | Uso Principal |
| :--- | :--- | :--- | :--- |
| `Score` | `src/types/score.ts` | `bar` (0-based) + `t` (tempo no compasso) | Runtime do jogo (`GameEngine`, `ScoreLoop`, `Render`, `WaitMode`, presets). |
| `Song` | `src/song/types.ts` | tick (480 PPQ padrão) + `time` (s) + `tempo[]` + `timeSignatures[]` | Importação (`.chart`, `.mid`, `.sng`), mapas de tempo variáveis e `src/editor/`. |
| `SongChart` v1.0 | `src/studio/types.ts` | `bar` + `beat` + mapas por compasso (`meters`, `tempos`, `subdivisions`) | Estúdio de criação (`SongEditor`), biblioteca do usuário e transcrição Gemini. |

Conversões oficiais: `songToScore()` (`src/song/toScore.ts`) projeta `Song` → `Score` (mantendo o mapa de tempo completo no transporte); `chartConvert.ts` (`src/studio/chartConvert.ts`) converte em ida e volta `SongChart` ↔ `Song` ↔ `Score` ↔ `WaitPassage`.

**Validação estrita (`src/song/validate.ts`):** exige `SONG_VERSION = 1`. Se `resolution` estiver ausente, usa 480; se presente, aceita qualquer inteiro positivo (ticks por semínima) e rejeita o restante. `velocity` precisa ser um número de 1 a 127. Rejeita JSON legado de `Score`. Remove qualquer `hand` / `graceHand` atribuído a peças de pé (`kick` ou `flags.pedal`).

No Estúdio, `SongChart` usa `CHART_VERSION = "1.0"`, BPM entre 30 e 260 (`MIN_BPM` / `MAX_BPM`) e velocidades de ferramenta `DEFAULT_VELOCITY = 100`, `STRONG_VELOCITY = 120` e `GHOST_VELOCITY = 60`.

### 2.1 As 10 Peças Canônicas (`src/pieces/mapping.ts`, `colors.ts`, `art.ts`)

A cor padrão da peça (`DEFAULT_COLORS`) é independente da cor da raia 3D (`LANE_COLORS`: vermelho `#ef4444`, amarelo `#eab308`, azul `#3b82f6`, verde `#22c55e`).

| `PieceId` | Nome PT-BR | MIDI Fábrica | Teclado | Cor Padrão | Raia 3D (`lane`) | Tipo (`kind`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `kick` | Bumbo | 36, 35 | Space | `#f97316` | -1 (barra total) | `kick` |
| `snare` | Caixa | 38, 40, 37 | F, D | `#ef4444` | 0 (Vermelho) | `pad` |
| `hihat_closed` | Chimbal | 42, 22, 23 | J | `#eab308` | 1 (Amarelo) | `cymbal` |
| `hihat_open` | Chimbal aberto | 46, 26, 21 | U | `#ec4899` | 1 (Amarelo*) | `cymbal_open` |
| `hihat_pedal` | Pedal do chimbal | 44 | Y | `#06b6d4` | 1 (Amarelo*) | `cymbal_pedal` |
| `tom_high` | Tom 1 | 48, 50 | G | `#a855f7` | 1 (Amarelo) | `pad` |
| `ride` | Ride | 51, 53, 59 | L | `#6366f1` | 2 (Azul) | `cymbal` |
| `tom_mid` | Tom 2 | 45, 47 | H | `#3b82f6` | 2 (Azul) | `pad` |
| `crash` | Crash | 49, 57, 55, 52 | I | `#22c55e` | 3 (Verde) | `cymbal` |
| `tom_floor` | Surdo | 43, 41, 58 | K | `#14b8a6` | 3 (Verde) | `pad` |

\*Os três estados do chimbal (`hihat_closed`, `hihat_open` e `hihat_pedal`) compartilham a mesma raia do chimbal com diferenciação visual própria. Cores personalizadas são salvas por perfil de kit em `drumtrainer.pieceColors.v1`, com paleta de 12 opções (`STICKER_PALETTE`) e detecção de duplicatas (`duplicateColors`). Os ícones vetoriais 64×64 em `PIECE_ART` (`src/pieces/art.ts`) são compartilhados entre DOM React e Canvas.

---

## 3. Motor de Áudio, Sincronismo e Amostragem

### 3.1 Relógio Mestre e Lookahead (`src/audio/AudioClock.ts`, `transport.ts`)

| Invariante de Sincronismo | `AudioContext.currentTime` é a única fonte de verdade do tempo musical. O jogo nunca dirige relógio lógico, spawn de notas ou janelas de acerto com `setInterval` ou `Date.now()`. |
| :--- | :--- |

- **Agendamento Lookahead:** loop interno a `SCHEDULE_HZ = 40` Hz (~25 ms) examina `LOOKAHEAD_S = 0.12` s à frente e agenda até 64 cliques de metrônomo por tick diretamente na timeline de áudio.
- **Preroll de Partida:** ao iniciar a reprodução do estado parado, `origin = now() + 0.05` (50 ms de margem para agendamento sem glitch).
- **Conversão Musical ↔ Arquivo:** `fileAdvance(elapsed, rate) = elapsed * clampSpeed(rate)` e `stretchedDelta(fileDeltaSec, rate) = fileDeltaSec / clampSpeed(rate)`. Assim, `timeForBeat(beat) = origin + stretchedDelta(audioTimeForBeat(beat) - audioTimeForBeat(pausedBeats), playbackRate)`.
- **Mapas de Tempo e Offset:** suporta mudanças múltiplas de BPM (`tempoMap`), `songOffsetSec` e `transportStartBeat` negativo quando o chart começa antes do áudio.
- **Loop Contínuo de Seção (`loopBeatSpan`):** `currentBeat()` avança de forma monotônica desenrolada enquanto `projectedBeat()` e `projectedAudioTimeForBeat()` dobram o tempo no intervalo `[startBeat, endBeat)`.
- **Compensação de Latência:** `effectiveNow() = now() - latencyMs / 1000` e `effectiveBeat()` deslocam a referência usada por renderização e julgamento.
- **Silenciamento em Contagem:** `silentBeforeBeat` suprime cliques do metrônomo antes da entrada real da frase e atrasa a âncora dos stems.
- **Barramento Master:** `AudioClock.outputNode()` aplica volume padrão 0.85 (mudo → 0) com rampa suave `setTargetAtTime(..., 0.015)`. Stems, samples, metrônomo, pads e `InstrumentRack` convergem neste nó. O volume mestre configurável também parte de 0.85 (`masterVolume` em `drumtrainer.global.v1`).
- **Mix MIDI da bateria (`src/audio/midiMix.ts`):** grupos `kick`, `snare`, `hihat` (fechado, aberto e pedal), `toms` e `cymbals` (crash e ride), cada um com volume e mute próprios, persistidos nas configurações globais (`midiDrumVolumes`, `midiDrumMutes`, `midiDrumMasterVolume`).

### 3.2 Mixer de Stems e Time-Stretch (`StemMixer.ts`, `stretchPlayer.ts`, `stemSync.ts`)

- **Grafo de Áudio:** `GainNode` por stem → Master Gain (headroom 0.85) → `DynamicsCompressorNode` opcional (threshold −2, knee 6, ratio 12, attack 0.003, release 0.12) → `clock.outputNode()`.
- **Mute Inicial (`stemCatalog.ts`):** por padrão `drums` começa mutado (`true`) para o aluno assumir a bateria; `vocals`, `bass` e `other` iniciam ativos.
- **Regra de Pitch-Stretch (`src/train/speed.ts`):** `needsPitchStretch(rate)` ativa quando `|rate - 1| >= 0.001` e `rate ∈ [0.25, 4.0]`. Dentro dessa faixa (com suporte a AudioWorklet), `StretchPlayer` soma os stems audíveis em estéreo (com reamostragem linear se necessário e limitador de pico 0.96) e executa SignalsmithStretch preservando a afinação (`semitones = 0`), com suporte a atualização ao vivo (`updateLiveRate`) e loop (`loopEnd > loopStart + 0.05` s).
- **Fallback Nativo:** fora da faixa `[0.25, 4.0]` ou quando o worklet não está disponível/falha, recorre a `AudioBufferSourceNode.playbackRate` nativo (altera pitch).
- **Alinhamento de Início (`planStemStart`):** agenda em `max(audioNow + 0.02, beatTime) + prerollDelay(filePos, rate)`. `playbackSkipReason` (`src/audio/stemCatalog.ts`) devolve `"past-end"` quando `filePos >= longest - 0.02` s.
- **Regras de Kit Parcial (`kitPlayback.ts`, `guideDrums.ts`):** quando o usuário desativa peças no dock: com stems separados, substitui apenas o stem de bateria pelo guia MIDI (`replaceDrumStemOnly: true`), mantendo o acompanhamento intacto; com mix único, suspende o áudio gravado (`suspendAudio: true`) e reproduz bateria MIDI + `InstrumentRack`.

### 3.3 Calibração de Latência, Auto-Sync e Lead-In (`outputLatency.ts`, `sync.ts`, `leadIn.ts`)

| Recurso | Arquivo | Constantes e Regras |
| :--- | :--- | :--- |
| Perfis de Latência | `outputLatency.ts` | Perfil de saída `wired` (padrão 0 ms) ou `bluetooth` (padrão 446 ms); clamp global `[-300, +1000]` ms. Cada perfil guarda a própria latência em `outputLatencyByProfile`. |
| Calibrador por Toque | `outputLatency.ts` | 8 cliques a 100 BPM, mínimo de 3 toques válidos; filtro de outliers MAD com corte `max(55, mad * 2.5)` ms. |
| Ressincronização em Sessão | `outputLatency.ts` | 4 tempos ouvindo + 4 tempos tocando (janela −100..700 ms); ignora ajuste se `|diff| <= 25` ms. Chave `drumtrainer.sessionSync.v1`. No perfil bluetooth, o padrão liga `muteInternalPads` e o pedido de ressincronização no primeiro Play; no perfil com fio, ambos ficam desligados. |
| Auto-Sync Chart↔Áudio | `sync.ts` | Analisa até 50 s (máx. 400 notas com espaçamento ≥ 20 ms); correlação grossa (hop 10 ms, lag mínimo 10 s e máximo 30 s) + refino (hop 1 ms, raio 40 ms); aceita se `support >= 0.45` e o pico for positivo, senão alinha ao 1º onset cujo envelope atinge 25% do pico (`firstOnset - notes[0]`). |
| Modos de Início (Lead-In) | `leadIn.ts` | `beginning` (0 s), `drums` (`max(0, firstNoteSec + offsetSec - 2 s)`), ou `silence` (varredura RMS em janelas de 20 ms acima de −45 dBFS, preroll 0.25 s). |

### 3.4 Motor de Bateria Acústica e Fallback Sintetizado (`drumSample*.ts`, `Synth.ts`)

- **Modos de Kit:** `acoustic` (amostras WAV descritas em `public/samples/kit-acoustic/manifest.json`) ou `synth` (síntese Web Audio pura em `Synth.ts`). O padrão global é `acoustic`.
- **Camadas de Dinâmica (`drumSampleEngine.ts`):** `soft` (`vel <= 68`), `normal` (69..108) e `accent` (`> 108`); curva de ganho `(vel / 127)^1.4`; round-robin sem repetir a mesma variação consecutivamente; micro-variação de afinação ±6 cents e ganho ±4%.
- **Emulação Suave:** quando não existe camada `soft` para uma peça, aplica filtro passa-baixa dinâmico `2200 + ratio * 3800` Hz (`Q = 0.7`).
- **Choke de Chimbal:** disparar `hihat_closed` ou `hihat_pedal` corta qualquer `hihat_open` ativo com fade-out de 30 ms (`HIHAT_CHOKE_FADE_SEC = 0.03`).
- **Flam Acústico:** dispara nota de graça 28 ms antes com 0.35× do ganho (`shouldScheduleFlamHit` evita duplicação se já existe nota companheira dentro de 0.12 beats).
- **Barramento Master (`DrumMasterBus`):** sinal dry + convolver de sala sintética (0.45 s, decaimento tau = 0.11 s, pre-delay 5 ms, banda 180–4200 Hz, wet padrão 0.12) → compressor (threshold −14, knee 18, ratio 3, attack 6 ms, release 140 ms).
- **Segurança e Resiliência (`SampleAssetCache`):** bloqueia path traversal, rejeita HTML/SPA disfarçado de JSON/WAV, limita manifesto a 128 KiB, aplica backoff `[1s, 4s, 15s]` (máx. 4 tentativas), limpa falhas ao disparar `online` e faz fallback imediato por voz para Synth se a amostra não estiver decodificada.
- **Instrumentos Melódicos e Tema Inicial:** `InstrumentRack.ts` sintetiza faixas melódicas MIDI (gain 0.35, onda triangular abaixo de MIDI 52, senoidal acima) no mesmo lookahead; `startScreenTheme.ts` reproduz `audio/theme-start.mp3` em `AudioContext` próprio com fade-out de 5 s e visualizador FFT de 24 barras. O tema inicial pode ser desligado (`startMusicEnabled`, padrão ligado).

---

## 4. Separação de Trilhas (HTDemucs) no Navegador (`src/separate/`)

Músicas importadas com áudio em faixa única podem ser separadas localmente em 4 stems (`drums`, `bass`, `other`, `vocals`) + reconstrução de `noDrums` (`bass + other + vocals`), sem upload para servidores:

- **Verificação de Suporte (`support.ts`):** exige WebAssembly. Com `crossOriginIsolated`, executa WASM com até `min(4, hardwareConcurrency || 2)` threads; sem isolamento, cai para 1 thread. Havendo `navigator.gpu`, tenta `webgpu` primeiro e faz fallback automático para `wasm` em caso de falha na sessão ONNX (`separate.worker.ts`).
- **Cache do Modelo (`modelCache.ts`):** baixa `htdemucs_embedded.onnx` de `https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx`, ou de `VITE_DEMUCS_MODEL_URL`, com streaming de progresso, e armazena na Cache API (`drumtrainer-htdemucs-v1`).
- **Pré-processamento e Overlap-Add (`audio.ts`, `streamingSeparator.ts`):** converte o áudio para 44.1 kHz estéreo, preenche trechos curtos até a janela de 343.980 amostras e combina segmentos consecutivos via janela triangular (`halfStride = stride * 0.5`), liberando tensores ONNX em blocos `finally`.
- **Checkpoints Retomáveis (`checkpoint.ts`):** grava segmentos concluídos como PCM Int16 planar (8 canais + escalas float) no IndexedDB (`drumtrainer-separation-checkpoints`, máx. 2 checkpoints abandonados). Em erro de cota, remove checkpoints antigos e continua em RAM com aviso ao usuário.
- **Cache por SHA-256 (`hash.ts`, `idb.ts`, `cacheReuse.ts`):** persiste resultado em `drumtrainer-stems` sob a chave `stems:<sha256>`. O arquivo original só é guardado se tiver no máximo 80 MiB (`src/separate/run.ts`).
- **Política de Auto-Separação (`autoSeparate.ts`):** nunca separa automaticamente em modo treino nem em faixas inéditas de mix completo (exige ação explícita do usuário, inclusive para retomar checkpoint via “Continuar separação”); apenas restaura automaticamente quando o SHA-256 já existe no IndexedDB. Cancelar encerra o worker (`terminateSeparator()`).

---

## 5. Entrada, Web MIDI, Mapeamento e Higiene de Sinal (`src/input/`)

Todas as entradas físicas (Web MIDI, teclado, gamepad e toque) passam por `InputHub.ts`. Toda a higiene de sinal utiliza estritamente `performance.now()` (relógio monotônico), com fallback para `Date.now()` apenas se `performance` não existir — nunca `AudioContext`.

### 5.1 Pipeline de Filtragem de Golpes (em ordem estrita)

- **Conexão Web MIDI e Parser:** solicita `navigator.requestMIDIAccess({ sysex: false })`, seleciona automaticamente a primeira porta conectada, detecta o perfil do kit (`alesis-nitro-pro`, `alesis-nitro-pro-xl` ou `generic`) pelo nome/fabricante e decodifica pacotes via `forEachMidiMessage` (suporte a running status, SysEx e mensagens real-time `0xF8`..`0xFF`).
- **Descarte de Note-Off / Velocity 0:** ignora `cmd === 0x80` e `cmd === 0x90` com `velocity === 0`. Mensagens CC4 (`0xB0`, dado 4) são apenas anotadas no `hitTrace`.
- **Mapeamento de Peça (`BindingStore`):** resolve nota/tecla/botão via `drumtrainer.bindings.v1` (migrando automaticamente `drumtrainer.midiMap.v1` com `bookFromLegacy`). Em modo Pad-Learn (`armLearn(piece)`), captura diretamente o controle físico garantindo exclusividade 1:1. Teclado e gamepad disparam com `velocity = 110`.
- **Gate de Velocidade Mínima:** descarta golpes MIDI com `velocity` abaixo do limiar efetivo da peça: `minVelocityByPiece[piece]`, senão o `minVelocity` global (padrão 4, configurável 0..127). O bumbo tem override padrão `DEFAULT_KICK_MIN_VELOCITY = 24`.
- **Compensação de Lag de Callback:** mede `rawLag = now - event.timeStamp` (se a diferença for menor que 60 s) e aceita apenas `0 < lag <= 100` ms (`MAX_COMPENSABLE_CALLBACK_LAG_MS`), repassando ao juiz para subtrair o atraso do callback JS do instante de áudio.
- **Filtro Anti-Crosstalk (`src/input/crosstalk.ts`):** protege contra vibração mecânica de rack e pé apoiado no chimbal (ver tabela abaixo), com bypass automático sempre que o juiz ou o Modo Espera confirmar que aquela peça é esperada na janela atual de acorde (`hasExpectedUnhitInWindow`).
- **Debounce por Peça:** bloqueia nova ocorrência da mesma `pieceId` se `0 <= (now - last) < debounceMs`. O padrão das configurações globais é `DEFAULT_DEBOUNCE_MS = 25`, configurável de 0 a 120 ms. A constante `DEBOUNCE_MS = 28` em `src/pieces/mapping.ts` não é o padrão aplicado pelo `InputHub`.

### 5.2 Constantes do Filtro Anti-Crosstalk (`DEFAULT_CROSSTALK_CONFIG`)

| Parâmetro | Valor | Regra Aplicada |
| :--- | :--- | :--- |
| `windowMs` | 35 ms | Janela após um golpe forte em que vibrações fracas em outros pads são avaliadas. |
| `strongMinVel` | 55 | Velocidade mínima para registrar um golpe como fonte forte (2 slots simultâneos A/B). |
| `weakMaxVel` | 28 | Teto de velocidade para um golpe vizinho ser considerado candidato a crosstalk. |
| `weakVelRatio` | 0.35 | Suprime o golpe vizinho se `velocity <= strongVel * 0.35`. |
| `pedalMinVel` | 48 | Ignora `hihat_pedal` abaixo de 48 (pé descansando no pedal). |
| `pedalHatWindowMs` | 65 ms | Após golpe de baqueta em `hihat_closed`/`hihat_open`, suprime `hihat_pedal` involuntário. |
| `pedalDeliberateVel` | 95 | Golpe de pedal ≥ 95 atravessa a janela pós-chimbal por ser considerado intencional. |

### 5.3 Regra de Áudio de Retorno (`src/input/hitAudio.ts`)

| `shouldPlayHitSound(source, hitSoundEnabled, muteInternalPads = false)` | `=> hitSoundEnabled && !muteInternalPads && source !== 'midi'` |
| :--- | :--- |

Entradas `midi` nunca disparam som interno de pad para evitar eco duplo com o módulo da bateria eletrônica. Teclado, gamepad e toque disparam o kit interno quando o som de acerto está ligado e os pads não estão mutados.

---

## 6. Motor de Jogo, Fila de Notas, Julgamento e Recordes

### 6.1 `GameEngine` (`src/engine/GameEngine.ts`, `renderBridge.ts`, `hudSnapshot.ts`)

- **Composição:** orquestra `AudioClock`, `Synth` (incluindo o motor de samples acústicos), `StemMixer`, `InstrumentRack`, `ScoreLoop`, `HitJudge`, `InputHub`, `Render`, `RenderBridge`, `BandTempoFollower` e `CountInGate`, além do mix MIDI e do lead-in.
- **Sequência de `onClockTick()`:** (0) amostra o tempo ativo de jogo e marca se a sessão saiu do modo partitura → (1) `consumeLoop()` (retorna sem efeito se `clock.loopBeatSpan` contínuo estiver ativo) → (2) `consumeSelectionStop()` (para no ponto B em preview de seleção) → (3) `loop.ensureFuture()`, `scheduleGuideWindow()` e `instruments.schedule()` → (4) `refreshCountIn()` → (5) `bandFollower.tick()` somente se o seguidor estiver ligado, o transporte estiver tocando e a contagem tiver acabado → (6) `maybeFinish()`.
- **Encerramento Automático (`sessionWatch.ts`):** em músicas `once` sem loop A–B ativo, dispara fim de sessão quando `effectiveNow >= timeForBeat(endBeat) + poorMs/1000` da janela ativa do juiz (200 ms no preset Normal; 230 ms no Relaxado; 135 ms no Rigoroso). Em seguida varre erros pendentes (`judge.scanMisses()`), publica resumo (`reason: "completed"`) e pausa o transporte. `GameEngine.maybeFinish()` passa explicitamente o `poorMs` do preset do juiz.
- **`RenderBridge`:** roda `requestAnimationFrame` com `dt` limitado a `[0.001, 0.05]` s exclusivamente para pintura — nunca avança o tempo lógico.
- **Throttling de HUD:** `emitHud()` coalesça atualizações com `queueMicrotask` (1 snapshot por microtask). Durante a contagem regressiva, o HUD reporta `playing: false` (`clock.playing && !paused && !countIn.counting`).
- **Telemetria de sessão:** o tempo de jogo ativo só acumula fora da contagem e da pausa. `staffOnly` fica verdadeiro quando a sessão inteira permaneceu no modo partitura.

### 6.2 Fila de Notas e Loop Infinito (`src/score/ScoreLoop.ts`, `noteLookup.ts`)

- **Loop Infinito (presets/treinos):** garante sempre `MIN_FUTURE_BARS = 6` compassos instanciados à frente do playhead e descarta notas mais de 3 beats atrás e anteriores ao ciclo anterior.
- **Loop Contínuo de Seção A–B:** materializa ciclos `[currentCycle - 1 .. max(currentCycle + 1, futureCycle)]` com `instanceId = "${sourceIdx}_cycle_${cycle}"`, eliminando saltos visuais ou perda de julgamento na emenda.
- **Consultas e Guia:** buscas indexadas por beat com tolerância de acorde `chordEps = 0.02` beats; guia de bateria agenda notas na janela `[now - 0.02, now + LOOKAHEAD_S + 0.02]` s (0.14 s) com `velocity = max(40, vel * 0.65)`.

### 6.3 Janelas de Tempo Unificadas (`src/judge/hitWindows.ts`)

Compartilhadas entre Jogo Principal, Aprender e Treinos (`deltaMs = (hitAc - expectedAc) * 1000`; negativo = adiantado, positivo = atrasado). A tolerância de tempo é independente do nível de rigor do juiz e fica salva no perfil (`timingTolerance`). Os aliases legados `kid` e `adult` continuam aceitos e equivalem a `relaxed` e `normal`.

| Julgamento | Relaxado (`relaxed`, padrão Kids) | Normal (`normal`, padrão Adulto) | Rigoroso (`strict`) | Pontos Base | Peso Precisão | Cor |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Perfeito (`perfect`) | \|Δt\| ≤ 70 ms | \|Δt\| ≤ 45 ms | \|Δt\| ≤ 30 ms | 100 | 1.00 (100%) | `#4ade80` |
| Bom (`good`) | ≤ 135 ms | ≤ 100 ms | ≤ 70 ms | 50 | 0.50 (50%) | `#fbbf24` |
| Ruim (`poor`) | ≤ 230 ms | ≤ 200 ms | ≤ 135 ms | 25 | 0.25 (25%) | `#fb923c` |
| Passou (`miss`) | > 230 ms ou omitida | > 200 ms ou omitida | > 135 ms ou omitida | 0 (zera combo) | 0.00 (0%) | `#f87171` |

O identificador interno continua `miss`. O rótulo visível padrão é **Passou** e o floater é **PASSOU**. No modo Kids, o resumo, o gráfico de barras e a tela de conquistas mostram **Escapou**; o resumo Kids também usa **Incrível** para Perfeito e **Quase** para Ruim. O HUD adulto rotula a contagem de misses como “Passou”.

`POOR_MS` em `src/pieces/mapping.ts` vale 200 e está alinhado a `HIT_WINDOWS.normal.poorMs`. A fonte da verdade das janelas é `HIT_WINDOWS`, não um par fixo adulto/infantil de 160/210 ms.

### 6.4 Os 4 Níveis de Rigor de Julgamento (`src/judge/difficulty.ts`, `HitJudge.ts`)

| Nível | ID | Nome PT-BR | Regra de Julgamento |
| :--- | :--- | :--- | :--- |
| 1 | `mamae` (padrão Kids) | Orgulho da Mamãe | Qualquer pad na janela acerta e limpa todo o acorde daquele tempo. |
| 2 | `ninguem` | Ninguém Tá Vendo | Qualquer pad vale, mas exige pads distintos na mesma quantidade das notas do acorde (`chordPadsUsed`). |
| 3 | `baqueta` (padrão Adulto) | Baqueta Quebrada | Exige a peça exata dentro da janela de tempo; batidas extras fora de nota não são punidas. |
| 4 | `estepario` | El Estepario Siberiano | Exige peça exata. Peça errada, batida extra ou golpe fora do lugar conta como erro. As batidas extras ficam em `extraHits` / `penalizedExtraHits` e não incrementam o contador de `miss`. Exceções de janela: antes de `silentBeforeBeat`, e `hihat_pedal` acidental se o chart não possui notas de pedal. |

Notas pertencentes a peças desativadas no dock (`judge.enabled`) são marcadas como `ignored = true` ao vencer a janela e não afetam pontuação, combo ou precisão. A janela de busca em beats (`windowBeats`) escala por `playbackRate * 1.05` para preservar a tolerância em milissegundos reais em qualquer velocidade.

`markExtraHit` sempre incrementa `extraHits`. Só quando `penalize` é verdadeiro (El Estepario Siberiano) a batida extra quebra o combo e entra no denominador da precisão. Nos outros níveis a batida extra é registrada e exibida no resumo quando maior que zero, sem punir combo nem precisão.

### 6.5 Pontuação, Estabilidade, Recordes, Validade da Sessão e Final Boss

- **Multiplicador de Combo (`scoring.ts`):** 1× (0–9), 2× (10–19), 3× (20–29) e 4× (≥ 30).
- **Precisão do jogo:** `round(100 * (perfect + 0.5*good + 0.25*poor) / (perfect + good + poor + miss + penalizedExtraHits))`. Se o denominador for zero, a precisão retorna 100.
- **Precisão das estrelas do Aprender (`src/learn/stars.ts`, `accuracyOf`):** conta Perfeito, Bom e Ruim como acertos, sem o peso 0.5/0.25 do placar do jogo. Se houver qualquer `miss` e o arredondamento chegaria a 100%, o valor é limitado a 99.
- **Tendência Rítmica:** média móvel dos últimos 8 golpes (`TIMING_WINDOW = 8`) no HUD ao vivo e média total no resumo. Zona morta de ±12 ms: `< -12` ms → Correndo/adiantado, `> +12` ms → Atrasando/atrasado, intermediário → No tempo.
- **Jitter:** desvio padrão populacional (σ) em ms sobre os deltas casados (`tight` ≤ 22 ms, `steady` ≤ 38 ms, `uneven` > 38 ms). As regras de maestria ficam em `src/engine/consistency.ts` (ver seção 9.1).
- **Validade da sessão (`src/judge/sessionValidity.ts`):** `isValidPlay` exige pelo menos um acerto real (`perfect + good + poor > 0`). Uma sessão só de reprodução (AFK) nunca conta para `bestRuns`, sequências, tempo total de jogo, contagem de sessões nem conquistas. `hasMinimumEngagement` exige `totalHits >= min(10, ceil(totalNotes * 0.1))` e libera conquistas de conclusão, horário e persistência. `totalNotes` aqui é `acertos + miss` e não inclui batidas extras.
- **Recordes (`bestRun.ts`):** persistidos no perfil sob a chave `"${songId}::${experienceMode}::${judgeDifficulty}"`. Elegíveis somente em execução de música inteira (sem seleção manual, sem marcas A–B e com ≥ 80% das notas elegíveis julgadas). Sessão sem acertos devolve o status `no-hits`. Critério de desempate: `score` → `accuracy` → `maxCombo`.
- **Final Boss e Extra Stage (`src/score/finalBoss.ts`):** o chefe final é **Sunrise Over the Tarmac** e o palco extra é **Apex Strike**, cada um com chart adulto e adaptação Kids. Completar o Final Boss com `accuracy === 100`, `perfect > 0` e zero `good`/`poor`/`miss` desbloqueia `extraStageUnlocked` no perfil. O estado Rock do mascote ativa em seções cujo nome casa com `/solo/i` ou com combo ≥ 16.
- **Conquistas (`src/score/achievements.ts`, `StatsAchievementsScreen`):** categorias `habit`, `songs`, `precision`, `study` e `extras`, com degraus Bronze, Prata, Ouro e Platina. O progresso lê `ProfileStats` do perfil. Sessões AFK não alimentam essas estatísticas. A tela de conquistas é a rota `stats-achievements`.

---

## 7. Modo Espera, Band Follower e Ferramentas de Treino

### 7.1 Modo Espera / Prática Guiada (`src/engine/waitMode.ts`, `waitPassage.ts`)

Motor de estado puro (`briefing` → `ready` / `counting_in` / `armed` → `playing` ↔ `waiting` → `finished`) usado em trechos de música, no currículo Aprender e na biblioteca de Treinos. A tela de prática e a de aprender reutilizam o palco `PlayStage` (seção 8).

- **Extração de Trecho (`waitPassage.ts`):** recorta compassos `[startBar..endBar]`, deduplica a mesma peça dentro de 0.01 beats (mantendo a maior velocity). O agrupamento de acordes em passos usa `CHORD_GROUP_EPS_BEATS = 0.04` em `waitMode.ts`.
- **Filtros de Dificuldade do Trecho (`filterNotesByDifficulty` em `waitMode.ts`):**
  - `beginner`: apenas `kick`, `snare`, `hihat_closed`, `hihat_open` e `ride` na grade de colcheias (`±0.06` beat). O pedal do chimbal não entra nesse conjunto. Se o filtro esvaziar o trecho, cai para todas as notas na grade de colcheias e, se ainda vazio, para o trecho inteiro.
  - `intermediate`: remove `hihat_pedal` e ghosts isolados com `vel < 45` fora da grade de semicolcheias; mantém notas de graça explícitas (`graceHand`) e companheiras de rudimento.
  - `full`: todas as notas.
  - Se o filtro intermediário esvaziar o trecho, o motor devolve o trecho original.
- **Modos de Início:** `immediate`, `count-in` (beat negativo inicial) ou `first-hit` (arma o relógio na 1ª nota obrigatória; o primeiro golpe válido ancora a timeline com `delta = 0`).
- **Modo Junto (`together`):** ao atingir um passo não satisfeito, congela `_continuousBeat` (`waiting`) até todos os pads do acorde serem atingidos dentro de `DEFAULT_TOGETHER_WINDOW_SEC = 0.16` s (golpes parciais antigos são podados). A espera usa um relógio de atraso real. Assim que o atraso ultrapassa o `poorMs` da tolerância ativa, o passo congelado é finalizado como `miss` (rótulo Passou / Escapou), de forma irreversível, e o HUD de estrelas e contagens cai durante a pausa. O mesmo `miss` ocorre se, ainda em execução no modo Junto, o atraso imediato passar de `poorMs`.
- **Modo Livre (`free`):** o relógio corre continuamente e notas vencidas após `poorMs` viram `miss`.
- **Janela Deslizante de 3 Ciclos:** materializa `[centerCycle - 1 .. centerCycle + 1]` para não perder golpes levemente atrasados na virada do loop.
- **Call-and-Response (`callResponse`):** ciclos pares = ouvir (guia toca; batidas do aluno geram dica `wait_turn`), ciclos ímpares = tocar, com pausa configurável (`none`, `2-beats`, `1-bar`) e conclusão ao atingir `targetCycles`.
- **BPM Adaptativo:** `clampWaitBpm` limita o BPM do Modo Espera a `[20, 300]`. `practiceLearnKit.ts` integra `startTempo` / `applyTempo` e impede avanço no roadmap se `requireTargetToAdvance` exigir atingir `targetBpm`. Esse teto não se aplica ao stepper de BPM do jogo.

### 7.2 Band Follower — “Baterista Noob” (`src/engine/bandFollower.ts`)

Controlador PLL (Phase-Locked Loop) opcional que ajusta suavemente a velocidade da banda para acompanhar um baterista consistentemente adiantado (`deltaMs < 0` → acelera) ou atrasado (`deltaMs > 0` → desacelera). A preferência de perfil `bandFollowDrummer` começa desligada. O HUD mostra “🎸 Banda te alcançando” ou “🎸 Banda acelerando”.

| Constante / Etapa | Valor / Regra |
| :--- | :--- |
| Desvio Máximo | ±8% com pitch-stretch ativo (±3% sem pitch-stretch). |
| Agregação e Janela | Coalesce acordes em 60 ms; janela de 8 golpes / 5.0 s; mínimo de 6 golpes para atuar. |
| Análise Open-Loop | Subtrai deslocamento acumulado da própria banda e executa regressão linear; exige \|slope\| ≤ 180 ms/s, erro residual σ ≤ 28 ms e span ≥ 1.2 s. |
| Cadência e Suavização | Reavalia a cada 1.5 beats (ou 0.75 s); nudge de fase só se \|fase\| > 25 ms; passo máx. de tempo ±1.8%; deadzone de commit 0.5% (0.005). |
| Silêncio | Após 2.5 s sem golpes, decai gradualmente de volta para 1.0×. |

### 7.3 Políticas de Prática e Biblioteca de Treinos (`src/train/`)

- **Contagem (`countIn.ts`, `countInConductor.ts`, `CountInGate.ts`):** estilos `classic` (2 compassos), `simple` (1 compasso) e `off`; opção `onLoop` para contar em cada volta; agenda baquetas (`synth.stick`) em beats negativos e anima `CountInOverlay` (`countInPose.ts`). O padrão de perfil é `classic`.
- **Loop A–B (`loop.ts`):** tamanho mínimo `MIN_LOOP_SEC = 0.25` s. Sem contagem no loop, usa loop contínuo por beats sem seek. Modos de loop: `off`, `ab` e `full-song`.
- **Auto-Restart (`autoRestart.ts`):** ao concluir naturalmente um loop de música inteira (sem seleção manual), inicia contagem regressiva de 6 s (`FULL_SONG_LOOP_COUNTDOWN_SEC`) no resumo para reiniciar.
- **Velocidade e BPM (`speed.ts`, `tempoControl.ts`):** presets de velocidade `[0.5, 0.65, 0.75, 0.85, 1.0]`, stepper de ±5 BPM (`TEMPO_STEP`) sem teto artificial — `sanitizeBpm` só exige um valor finito e o passo não desce abaixo de 1 — e atalhos `0.5×` / `0.75×` / `1.25×` do BPM base.
- **Faixa Ativa de Bateria (`drumActiveMeasureRange.ts`):** identifica do primeiro ao último compasso com notas de bateria (ignorando mute visual do dock) para o botão Treinar.
- **Biblioteca de Treinos (`src/train/library/`):** 42 exercícios core (20 grooves, 5 viradas, 10 rudimentos, 7 pés) + lições elegíveis importadas do currículo Aprender, em 5 categorias (`grooves`, `fills`, `rudiments`, `feet`, `songs`) validados por `validate.ts`.
- **Preferências de prática por perfil:** metrônomo de prática independente do metrônomo do jogo (padrão ligado nos dois modos de experiência), `practicePlayMode` (`wait` / `free`, padrão `wait`), `practiceStartMode` (padrão `countin`), `practiceListenRepeat`, `practiceAutoBpm` e `practiceDifficulty` (padrão `full`).

---

## 8. Renderização, Notação Musical, Manulação e Layout Fluido

### 8.1 Pipeline de Renderização (`src/render/`) e Palco Unificado (`src/ui/play/`)

- **Palco (`PlayStage.tsx`):** superfície única para os contextos `game`, `practice` e `learn`. HUD interno (`PlayStageHud`), troca `3D | 2D | Partitura`, partitura auxiliar e estilo de nota. Pontuação arcade aparece só no jogo. `Marcar` e `Treinar` aparecem somente no jogo com partitura auxiliar lateral ou no modo partitura dedicada; ficam ocultos quando o dock da partitura é inferior e nunca aparecem em prática ou aprender.
- **Orquestrador (`Render.ts`):** gerencia até 4 camadas de canvas (`ctx`, `fgCtx`, `uctx`, `sky`) com DPR limitado a 2, zoom `[0.8..2.0]` (padrão 1.2 → `visibleBeats = 4/zoom + 2` ≈ 5.33 beats) e zero chamadas a `getComputedStyle()` em `requestAnimationFrame` (lê `ThemeDefinition` direto da memória).
- **Rock Band 3D (`arcadePads.ts`, `rockBand.ts`, `highwayCache.ts`, `floorMagic.ts`):** geometria SSOT (`topY = 6%`, `bottomY = 85%`, `hitT = 0.90`, `topW = 0.34 * baseW`, perspectiva `depthT^1.48`) compartilhada por canvas 3D, pads SVG (`PerspectiveArcadePadsSvg`), recorte do céu e slot do mascote. A pista estática é cacheada em bitmap offscreen (`HighwaySurfaceCache`, 1 `drawImage`/frame); pads SVG animam depressão de 155 ms diretamente em rAF; partículas limitadas a 260; aura pulsante em Rock Streak.
- **Melodics 2D (`melodics.ts`, `laneLayout.ts`, `beatGrid2D.ts`):** raias horizontais com linha de acerto à esquerda (`melodicsHitX` = `clamp(76, 0.13*w, 116)`), alternância `song` (peças presentes) vs `kit` (kit completo) e dobramento do chimbal. A grade vertical de tempos e compassos (`buildMelodicsBeatGridMarkers`, `draw2DBeatGridLines`) desenha barras de compasso com número discreto, sincronizadas com o playhead.
- **Estilos de Nota:** `instruments` (ícones SVG cacheados em data URL), `shapes` (Infantil: barra bumbo, losango prato, círculo tambor) e `notation` (cabeças musicais / X de prato).
- **Palco Duplo Rolante (`rollingTimeline.ts`, `rollingPractice2D.ts`, `staffDraw.ts`):** eixo X sincronizado (`rollingTimeToX`) entre raias 2D superiores e pauta rolante inferior.

### 8.2 Notação de Percussão e Seleção (`src/notation/`)

- **Geometria (`geometry.ts`):** compasso base 200 px, altura de sistema 156 px, espaçamento entre linhas `SHEET_GAP = 11` px; hastes para baixo no bumbo e peças inferiores e para cima nas demais.
- **Colchetes (`beamGroups.ts`):** une notas da mesma voz dentro do mesmo tempo inteiro para colcheias (0.5), semicolcheias (0.25, 2 barras) e tercinas (1/3, 2/3).
- **Flams (`flamGeometry.ts`, `flamDraw.ts`):** nota de graça 10 px à esquerda (raio 0.56×), corte diagonal e ligadura; expande dinamicamente o compasso até 540 px para manter ≥ 30 px entre notas vizinhas.
- **Modo Compacto (`compact.ts`):** detecta padrões repetidos (até 8 compassos na mesma seção) e agrupa em blocos Nx.
- **Partitura Inferior (`bottomSheetLayout.ts`):** suporta fluxo `rolling` (âncora em 22%, limitada a 64..220 px) ou `paged` (paginação contínua). No modo 2D, a âncora rolante alinha-se à linha de acerto Melodics (`melodicsHitX`).
- **Seek e Seleção (`sheetSeek.ts`, `sheetSelection.ts`):** clique faz seek com snap à nota (±0.35 beat) ou grade de 1/16; segundo clique no compasso atual seleciona o compasso; em touch, toque longo de 350 ms (cancelado se mover > 9 px) inicia arraste de seleção com auto-scroll nas bordas (56 px, até 460 px/s).

### 8.3 Manulação Biomecânica Automática (`sticking.ts`, `biomechanicalSticking.ts`)

- **Regras de Apresentação (`sticking.ts`):** pés (`kick`, `hihat_pedal`) nunca recebem mão; manulações explícitas do autor nunca são sobrescritas; suporta notação universal (`R`/`L`, padrão) ou localizada (`D`/`E` em PT-BR, `D`/`I` em ES) e espelhamento canhoto (`leftHanded`) apenas na visualização. Cores: Direita `#2563EB`, Esquerda `#DB2777` (sugestões automáticas com borda tracejada).
- **Otimização Viterbi (`biomechanicalSticking.ts`):** modela o mapa espacial `(x, y)` do kit Alesis Nitro, agrupa fatias simultâneas em 15 ms e minimiza custo global sobre `(posR, posL, activeHand, streak)`: penaliza cruzamento anômalo (`L.x - R.x > 0.12`, permitindo o cruzamento padrão R-chimbal / L-caixa), deslocamento veloz (`vel > 2.2`), repetições rápidas da mesma mão (`< 190` ms, severa em streak ≥ 3) e mão esquerda no ride/crash distante; bonifica acordes ergonômicos (chimbal+caixa, ride+caixa, crash+caixa).

### 8.4 Display Priority Budget (`src/layout/`)

| Prioridade | Papel | Regras e Limites Exatos (`viewportBudget.ts`, `perspectiveHudSlot.ts`) |
| :--- | :--- | :--- |
| P0 | Núcleo jogável (3D, 2D, Partitura dedicada) | Intocável: nunca sobreposto nem comprimido destrutivamente. Em modo `staff`, ocupa 100% e oculta auxiliar/mascote. |
| P1 | Controles essenciais (transporte, BPM, filtros) | Compacta verticalmente (`compactHeader`) quando `height <= 500` px ou `width <= 640` px. |
| P2 | Partitura auxiliar (lateral ou inferior) | Lateral (`side`): exige orientação paisagem, `width >= 640`, `height >= 240` e `width - 12 >= 340 + 260`. Abaixo de 960 px de largura as colunas são `minmax(340px, 1.35fr) minmax(260px, 1fr)`; a partir de 960 px, `minmax(440px, 1.35fr) minmax(320px, 0.9fr)`. Inferior (`bottom`): exige `width >= 320` e `height >= 360`. O botão de alternância só aparece quando o orçamento cabe. |
| P3 | Mascote de palco (oportunista) | Só no modo `rockband` e com o mascote ligado. Calculado analiticamente no triângulo livre ao lado da pista 3D (folga 14 px, proporção do bloco 1.46, largura 112..240 px). Abaixo de 112 px, degrada para `edge-dock` (oculto). |

O viewport de jogo permanece travado: `html`, `body`, `#root` e `.play-shell` usam `100dvh` e `overflow: hidden`. A rolagem fica só em regiões explícitas.

---

## 9. Currículo Aprender, Perfis, Temas, Mascote e Sazonalidade

### 9.1 Currículo Aprender (`src/learn/`)

- **Estrutura:** 9 módulos (`m0` Primeiros Passos → `m8` Avançado: Ímpares, Linear e Velocidade) totalizando 98 lições (`LESSON_COUNT`), das quais 23 têm `pegada: true` (`PEGADA_COUNT`). O arquivo `src/learn/data/enchorPegadas.json` cobre 17 identificadores (`ENCHOR_PEGADA_IDS`); as outras pegadas do currículo não dependem só desse JSON. IDs legados `c1`..`c4` continuam compatíveis.
- **Estrelas (`stars.ts`):** 0★ (`< 30%`), 1★ (30–59%), 2★ (60–89%), 3★ (90–99%) e Platina (100% com 0 erros). `accuracyOf` impede arredondamento para 100% quando há qualquer `miss`.
- **Aprovação e Desbloqueio (`curriculum.ts`, `consistency.ts`):** em Kids a lição é aprovada com 1★ (meta de voltas 4–8; compassos ≤ 2 pedem 6 voltas, senão 4). Em Adulto exige 2★ (meta 12–16; compassos ≤ 2 pedem 16, senão 12). A unidade seguinte abre quando todas as lições da unidade anterior estão aprovadas no limiar do modo — não quando todas têm 3 estrelas. Cada lição exige a unidade aberta e seus `requires[]` aprovados.
- **Consistência / “Afiado” (`src/engine/consistency.ts`):** Kids exige 3 execuções recentes (janela 5) com média ≥ 85%, sem teto de jitter. Adulto exige 5 execuções (janela 10) com média ≥ 92% e jitter médio ≤ 35 ms. Estados: `unstarted` → `building` → `sharp` (selo platina no roadmap) ↔ `rusty`.
- **Auto-BPM (`tempo.ts`):** inicia em `bpmMin`, sobe um passo após 2 aprovações seguidas até `bpmTarget` e reduz um passo após 2 falhas seguidas.
- **Plano de Música (`songPlan.ts`):** decompõe músicas em Grooves/Viradas (abertos) → Encadeamento (`chain`) (abre com partes ≥ 2★) → Música completa (abre com `chain` ≥ 2★).
- **Recompensas e Sessão (`rewards.ts`, `session.ts`, `Party.tsx`):** emite recompensas na 1ª conclusão, 3★, desbloqueio de unidade (stickers) e streaks de 3 e 7 dias; timer de sessão de 5–10 min (padrão 8 min, aviso nos últimos 45 s).
- **Roadmap (`src/learn/ui/roadmap/`):** visualização Kids em trilha S-curve (baús/stickers) vs Adulto em bezier denso (conquistas/estatísticas), com audição de 1 compasso em loop (`usePatternAudition`) no `AudioClock`.

### 9.2 Perfis, Preferências e Persistência Local

| Chave / Banco | Escopo | Conteúdo e Regras |
| :--- | :--- | :--- |
| `drumtrainer.learn.v1` (localStorage) | Perfis e Progresso | `ProgressSave` v1 (`activePlayerId`, `players[]`, `lessons`, `songs`, `bestRuns`, `practiceDays`, `stickers`, `extraStageUnlocked`, estatísticas de perfil). Cada jogador pode ter `locale` próprio. `seedStarterPlayers` cria os perfis iniciais **Liz** e **André** (`COPY.players.starter`) quando a lista está vazia. Perfil novo usa mascote `liz` no Kids e `daddy` no Adulto, e o idioma padrão é o da tela inicial. |
| `drumtrainer.global.v1` (localStorage) | Global do Dispositivo | MIDI (`deviceId`, `debounceMs=25`, `minVelocity=4`, `minVelocityByPiece` com bumbo 24, `crosstalkFilter`), Áudio (perfil `wired`/`bluetooth`, latência por perfil, volumes mestre 0.85 / acompanhamento 0.85 / metrônomo 0.8 / pads 0.85, volumes e mutes de faixa, mix MIDI por grupo, `drumKitMode`, `roomAmbience` 0.12, `startMusicEnabled`, mute de pads e pedido de ressincronização por perfil de saída), Sistema (`locale` da tela inicial, `backendUrl`). Sem valor salvo, `locale` segue o idioma do aparelho e cai em `en` se não for suportado. |
| Preferências de perfil (`src/profiles/prefs.ts`) | Por jogador | Inclui tema, modo pró, layout de raias, modo de vista, dock e fluxo da partitura, metrônomo de jogo e de prática, modos de prática, guia, som de acerto, volume, latência de perfil, contagem, região, efeitos, dificuldade do juiz, tolerância de tempo, crosstalk, manulação, zoom e `bandFollowDrummer`. O idioma da interface do perfil fica em `PlayerProfile.locale`, não nestas preferências. |
| `drumtrainer.<uiPref>` (localStorage) | Preferências de UI legadas | `dockEdge`, `noteStyle`, `proMode`, `sheetForm`, `sheetDock`, `bottomSheetFlow`, `laneLayout`, `practiceStartMode`. As preferências de jogo também são gravadas no perfil ativo. |
| `drumtrainer.songShelf.v1:<id>` + IDB `drumtrainer-song-shelf` | Estante de Músicas | Histórico (máx. 10), favoritos, preferências por música e payloads binários com GC (`pruneSongPayloads`). |
| IDB `drumtrainer-charts` | Charts Editados | `LocalChart` vinculados por `artist\|title` normalizado (tag `[editado]`). |
| IDB `drumtrainer-studio` | Estúdio | `CustomSongRecord` indexados por `ownerProfileId` e `visibility`. |
| `drumtrainer.geo.country` | Região | País em cache após `/api/geo`. |
| `drumtrainer.studio.geminiKey.v1` | Chave Gemini | Somente `localStorage`, mínimo de 20 caracteres. |

**Padrões por Perfil (`src/profiles/prefs.ts`):** Kids inicia com `kids-sky`, `pro: false`, metrônomo de jogo ligado, `judgeDifficulty: "mamae"`, `timingTolerance: "relaxed"` e efeitos, mascote e animação de contagem ligados. Adulto inicia com `studio-light`, `pro: true`, metrônomo de jogo desligado, `judgeDifficulty: "baqueta"`, `timingTolerance: "normal"` e efeitos decorativos desligados. O metrônomo de prática começa ligado nos dois modos. Vista padrão `3d`, dock da partitura `side`, fluxo inferior `rolling`, zoom 1.2.

**Backup & Restore (`src/prefs/backup.ts`):** exporta/importa JSON unificado (`globalSettings` + `ProgressSave`), limite 5 MiB, proteção anti-Prototype Pollution (`__proto__` / `constructor` / `prototype` bloqueados) e `clearAppCache()` para limpar stems/modelo HTDemucs sem tocar nos perfis.

### 9.3 Temas Desacoplados, Mascote Reativo e Sazonalidade

- **Desacoplamento (`src/theme/`):** `experienceMode` (`kids` vs `adult`) controla estrutura, navegação, proporções e regras; `themeId` controla exclusivamente paleta, superfícies, tokens WCAG AA (≥ 4.5:1), pauta, pista e scrollbars. Presets ativos: `kids-sky`, `kids-pink-pop`, `studio-dark`, `studio-light`. `ThemeBackdrop` mantém palco limpo em `variant="gameplay"` e reserva ornamentos para `variant="celebration"`.
- **Mascote Reativo (`src/ui/mascot/mood.ts`):** 9 personagens (`liz`, `hedgehog`, `metalhead`, `daddy`, `gwen`, `bunny`, `filipe`, `lion`, `tomas`) + `"random"`. Avalia janela deslizante de 30 s de tempo musical (pausar não expira; mínimo 8 notas julgadas antes de sair do neutro): `< 30` → `nervous`, `30..69` → `normal`, `70..89` → `animated`, `≥ 90` → `rock`. Cada erro ativa `frustrated` por 2000 ms (cooldown 2800 ms). Precisão final `< 10%` força `frustrated` no resumo.
- **Sazonalidade e Região (`src/seasonal/`, `src/region/`):** prioridade preferência do perfil → `/api/geo` (timeout de 1200 ms em `cloudflareGeo`) → `navigator.language`. `pt-BR` mapeia para Brasil, `pt-PT` para Portugal, demais para Outro. O calendário cobre Natal (01/12–06/01), Halloween (31/10), Carnaval (terça de Carnaval = Páscoa − 47 dias; janela Páscoa − 51 a − 46) e Namorados (12/06 no Brasil, 14/02 em Portugal e outros). A exibição está desativada via `FESTIVITIES_ENABLED = false`.

---

## 10. Importação de Músicas, Chorus Encore e Estúdio

### 10.1 Importação de Pacotes e Busca Chorus Encore (`src/import/`, `src/sng/`, `src/enchor/`)

- **Formatos suportados (`openImport` em `src/import/session.ts`):** arquivos/pastas, `.zip` (`fflate`), `.sng`, `.chart`, `.mid`/`.midi`, `song.ini` e `song.json`. Prioriza `.chart` sobre `.mid` (preferindo `notes.chart` / `notes.mid`).
- **Descompactador `.sng` (`src/sng/`):** valida magic `SNGPKG` v1, aplica desmascaramento XOR de 16 bytes (`byte ^ mask[i&15] ^ (i&0xff)`), aplica limites de segurança (máx. 512 arquivos, 256 metadados, 256 MiB por entrada) e sintetiza `song.ini`.
- **Mapeamento de Bateria (`drumMap.ts`):** suporta `easy`, `medium`, `hard`, `expert` e `expert+` (bumbo duplo fret 32 / MIDI 95, omitido nas demais dificuldades com aviso), Pro Drums, 4-lane, 5-lane, General MIDI e dinâmicas ghost (modificador de chart 40 → vel 40; no GM, `vel <= 1` é ghost) e accent (modificador 34 → vel 127; no GM, `vel >= 127`).
- **Chorus Encore (`src/enchor/`, `src/search/titleMatch.ts`):** busca `POST /enchor-api/search` com corpo `enchorSearchBody`: `instrument: "drums"`, `drumsReviewed: false`, `per_page: 20` (`ENCHOR_PAGE_SIZE`), `source: "api"`, via proxy same-origin sob COEP. Ranking PT-BR sem acentos (0 prefixo, 1 palavra inteira ≥ 2 caracteres). Prioriza `_novideo` quando há vídeo e usa probe HTTP Range (`bytes=0-8191`, até 256 KiB).

### 10.2 Estúdio de Criação (`src/studio/`) vs Biblioteca de Editor (`src/editor/`)

A interface de Estúdio (`StudioScreen`, `MySongsLibrary`, `SongEditor`) opera sobre `SongChart` v1.0; o pacote `src/editor/` fornece a camada tick-based sobre `Song`, compartilhando a pilha imutável de Undo/Redo (80 níveis), templates de exercício (`ExerciseForm` / Aprender) e exportação (`.json`, `.chart` Clone Hero e `.mid` SMF canal 10).

| Funcionalidade do Estúdio | Regras Implementadas |
| :--- | :--- |
| Permissões (`permissions.ts`) | Idênticas em Kids e Adulto (nunca usam `themeId`). Ver/exportar: oficial, pública ou própria. Editar no local / excluir / alterar visibilidade (`private`↔`public`): somente dono (`ownerProfileId`). Fork: músicas oficiais ou públicas de terceiros. |
| Fork Copy-on-Save (`session.ts`) | Abre cópia com sufixo ` (Minha versão)` e banner de aviso (`CopyWarningBadge`). Fechar sem salvar não grava nada; salvar cria novo id com `origin: "adjusted"` e visibilidade privada. |
| Edição de Trecho (`sliceChart.ts`) | Ao abrir o Estúdio com compassos selecionados na partitura, `EditScopeModal` oferece editar o trecho ou a música inteira. `sliceChartByBars` reindexa a partir do compasso 0, recalcula `timeSec` e remove URLs de áudio por segurança de sincronia. |
| Ferramentas do `SongEditor` | Fórmula de compasso, BPM (30–260) e subdivisão (`sixteenth`/`triplet`) configuráveis por compasso; ferramentas `note` (cicla velocity padrão 100 / forte 120 / ghost 60), `hand` e `flam`; `autoStickChart`; `StudioPreview` em `AudioClock` (loop `off`/`all`/`bar`); `UnsavedChangesModal`; fluxo Testar no jogo ↔ Voltar ao editor. |
| Gravação MIDI ao Vivo (`recording.ts`) | Intercepta golpes do `InputHub` durante o preview com metrônomo/contagem, quantiza à grade do compasso e faz overdub mantendo a maior velocity em células já ocupadas. |
| Importação & IA Gemini (`importFile.ts`, `geminiSheet.ts`) | Importa `.json` (máx. 2.000.000 bytes, anti-Prototype Pollution, bloqueia `data:`/`blob:`/`javascript:`), `.mid`, `.musicxml`/`.xml` e imagens de partitura (PNG/JPG/WEBP, máx. 4.000.000 bytes). Imagens usam `gemini-3.5-flash-lite` com saída estrita Chart JSON v1.0 e chave no cabeçalho `x-goog-api-key`, armazenada apenas no `localStorage` (`drumtrainer.studio.geminiKey.v1`, mín. 20 caracteres). |

---

## 11. Arquitetura de Interface, Navegação, Hooks e Diagnóstico

### 11.1 Roteamento e Shell Permanente (`Shell.tsx`, `navigationStack.ts`, `AppMenu.tsx`)

- **Viewport Travado (Zero Scroll Externo):** `html`, `body`, `#root`, `#app` e `.play-shell` operam em `100dvh` com `overflow: hidden`; apenas regiões explícitas (partitura, listas, modais, biblioteca) rolam com scrollbars tematizadas.
- **Pilha de Navegação (9 rotas):** `game`, `game-wait`, `drills`, `drills-wait`, `learn`, `learn-wait`, `studio-library`, `studio-editor` e `stats-achievements`. Abrir Estúdio, Aprender, Treinos ou Conquistas exige perfil ativo e pausa o motor. Testar um chart preserva `returnToEditor` para voltar ao rascunho exato.
- **Menus por `experienceMode` (`AppMenu.tsx`):**
  - Kids: dois cartões principais (Aprender e Treinos) e quatro compactos (Estúdio, Conquistas, Trocar perfil, Ajustes). Ajustes abre uma subvista com Dispositivo / MIDI e Configurações.
  - Adulto: sete cartões — Aprender, Treinos, Estúdio, Conquistas, Dispositivo (`MappingDialog`), Configurações (`GlobalSettingsModal`: abas MIDI, Áudio + `LatencyCalibrator`, e Sistema + Backup/Cache) e Trocar perfil.
- **Tours Spotlight (`src/tour/`):** registro com tours de `game`, `learn`, `train`, `menu`, `studio-library`, `studio-editor` e `stats-achievements`. O tour do jogo usa uma demonstração 2D/3D isolada e não fecha sozinho ao iniciar. O desbloqueio do `AudioContext` durante o tour respeita o gesto do usuário, sem rajadas de `resume()`.

### 11.2 Hooks de Dispositivo (`src/hooks/`)

- **`useFullscreen`:** encapsula Fullscreen API padrão + prefixo `webkit` no `documentElement`, tratando rejeições silenciosamente.
- **`useWakeLock(active)`:** solicita `navigator.wakeLock.request("screen")` durante execução/prática e readquire automaticamente em `visibilitychange`.

### 11.3 Diagnóstico de Precisão — `HitTrace` (`src/debug/hitTrace.ts`)

- **Custo Zero Quando Inativo:** apenas 1 verificação booleana no caminho quente de áudio/input.
- **Capacidade e Correlação:** ring buffer de 2500 eventos e janela bruta de 160 golpes para correlacionar automaticamente cada `NOTE_MISSED` com qualquer entrada MIDI recebida em ±250 ms.
- **Rastreio Completo:** registra todos os estágios de bloqueio (`minVelocity`, `crosstalk`, `debounce`, `unmapped`, `disabledPiece`) e vereditos do juiz, exportando JSON v2 ou relatório textual no idioma ativo, com média e mediana de erro por peça.

### 11.4 Internacionalização (`src/i18n/`)

A interface tem duas camadas de idioma e oito línguas: `pt-BR` (Brasil), `pt-PT` (Portugal), `en` (inglês único, grafia americana), `es` (espanhol único, redação latino-americana legível na Espanha), `fr` (França), `de` (Alemanha), `ja` (Japão) e `zh-Hans` (China).

- **Tela inicial / primeira abertura:** usa `navigator.languages`. Português sem região resolve para `pt-BR`. Idioma não suportado cai em inglês. A bandeira no canto superior direito do `ProfilePicker` mostra o idioma atual da tela inicial; o clique abre bandeiras e o endônimo de cada língua (`English`, `Deutsch`, `日本語`…), nunca um rótulo traduzido como “Alemão”. O alvo de toque da bandeira é ≥ 44 px.
- **Perfil:** criar um perfil começa no idioma da tela inicial. Criação, edição e configurações do perfil podem escolher outro idioma, gravado em `PlayerProfile.locale`, válido só dentro daquele perfil. A aba Sistema das configurações globais altera o idioma da tela inicial.
- **Catálogos:** `src/i18n/catalogs/{pt-BR,pt-PT,en,es,fr,de,ja,zh-Hans}.ts`, chaves estáveis, `translate()` com fallback para inglês e depois para o português de origem. IDs canônicos em português (`Fácil`, `No tempo`) continuam no código e são traduzidos só na exibição (`src/i18n/labels.ts`).
- **Acessibilidade:** `aria-label` e `title` vêm dos catálogos e acompanham o idioma ativo. Não há texto visível fixo no código; cada string nova entra nos 8 catálogos na mesma alteração, com inglês como fallback. IDs internos usados em comparações nunca são texto traduzido.
- **Avisos de Web MIDI:** o banner e o cartão de `MidiUnsupportedNotice` usam as mesmas chaves de catálogo (`midi_*`, `copiar_link`, `entendi`) nas 8 línguas.
- Código, identificadores e comentários técnicos permanecem em inglês.
