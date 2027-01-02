# DrumTrainer — Engineering & Layout Guidelines

## Display Priority Budget (Layout Fluido por Prioridades de Exibição)

Every screen in DrumTrainer MUST follow the **Display Priority Budget** architecture so the app stays playable and legible from portrait smartphones (`~360–412px`) to landscape phones, mounted 13" drum tablets, laptops, and ultrawide monitors (`2560px+`).

### Core Principles
1. **100% Fluid & Scalable (Any Resolution / Orientation):**
   - Never hardcode or optimize exclusively for a single screen size.
   - Use full available width (`100%`, edge-to-edge) with fluid spacing (`clamp(...)`) and auto-filling grids (`minmax(min(100%, ...), 1fr)` + `min-width: 0`) so there are **no wasted side bands** on wide displays and **zero unintended horizontal overflow** on narrow displays.
   - Vector notation (5-line staves, icons, beat strips) must scale via `viewBox` with `width: 100%; height: auto`.
2. **Global Touch-First Ergonomics:**
   - Interactive controls (buttons, tabs, filter pills, audio preview triggers, transport controls) must maintain comfortable touch targets (`>= 44px` whenever the viewport budget permits) with clear spacing to prevent accidental taps while holding drumsticks.
   - Apply `touch-action: manipulation`, `user-select: none` on buttons/cards, and immediate tactile feedback on `:active`.
   - **Zero `:hover`-only dependencies:** every primary or secondary affordance must be visible at rest or obvious on touch.
3. **Kids Icon-First (`kids` Experience Mode):**
   - Prioritize illustrations, drum piece icons, stars, and color coding (`--piece-color`) over prose or technical jargon (`BPM`, time signatures, text difficulty labels).

### Strict Priority Hierarchy (`P0 → P3`)

| Priority | Role | Rules |
| :--- | :--- | :--- |
| **P0 — Untouchable Core** | Primary playable/interactive surface (3D Highway, 2D Wait Mode Grid + Staff, dedicated full-screen Sheet mode, catalog cards/roadmap nodes). | **Never** overlapped by floating chrome/mascots and **never** destructively squished to fit secondary panels. |
| **P1 — Essential Controls** | Navigation, transport, tempo, mode switch, primary filters. | Always accessible; compact vertically and shorten/stack cleanly on low-height landscape phones or narrow portrait viewports. |
| **P2 — Auxiliary Panels / Split-Screen** | Optional side-by-side panels (e.g., Auxiliary Sheet next to the 3D Highway). | Rendered **and** their toggle button shown **only** when the measured viewport budget (`computeViewportLayoutBudget`) fits `P0 + P2` side-by-side without crushing either pane. Dedicated full-screen modes (e.g., dedicated Sheet mode) always remain available. |
| **P3 — Mascot & Decorative Elements** | Stage mascot, ambient visual accents. | Strictly opportunistic. Allocate **only** inside genuine free space outside the `P0`/`P2` geometry (e.g., analytically fitted inside the free upper-left sky triangle beside the slanted 3D highway trapezoid via `computePerspectiveHudSlot`, never overlapping the track and never pushing or shrinking `P0`). Auto-degrade/hide (`edge-dock`) whenever free space falls below the minimum legible size. |

### Language & Code Conventions
- Code, types, filenames, and technical comments: **English**.
- No hardcoded user-visible text. Every new string (including `aria-label` and `title`) goes through the i18n catalogs and is translated into all 8 languages (`pt-BR`, `pt-PT`, `en`, `es`, `fr`, `de`, `ja`, `zh-Hans`) in the same change, with English as the fallback. Internal IDs used in comparisons must never be translated text. Home/first launch uses the device locale and falls back to English. A profile may choose a different language that applies only inside that profile.
- Audio timing and previews must use `AudioContext.currentTime` with lookahead scheduling (never `setInterval` or `Date.now()`).

### Engineering Quality & Performance
- **SOLID & DRY:** Every module, hook, helper, and component must follow **SOLID** and **DRY** principles — keep pure domain/layout/audio logic decoupled from UI views and share reusable primitives instead of duplicating logic.
- **Performance First:** Keep 60fps render loops (Canvas 2D/3D, SVG pads, playhead ticks) allocation-free and layout-thrash-free; memoize derived view-models, lazily compute heavy transformations, and avoid unnecessary React re-renders.

### Security & Data Privacy
- Whenever implementing or modifying anything that involves data exchange, personal/user data, authentication, external APIs/proxies, persistence, or third-party components/libraries:
  1. Verify that the chosen design follows security best practices (input validation, least privilege, no sensitive data leakage, safe serialization/transport).
  2. Actively search online for known CVEs, security advisories, breaches, or exploits affecting the component, library, or version before adopting or shipping it, and avoid or remediate any flagged package/pattern.

### Versioning
- `package.json` is the single source of truth for the app version. Vite injects it at build time (`src/buildInfo.ts`); never hardcode it elsewhere in the code.
- Starting from `1.0.0`:
  - Every fix increments the last number (`1.0.0` → `1.0.1`).
  - Every new feature increments the middle number and resets the last to zero (`1.0.1` → `1.1.0`).
  - The first number changes only when the user asks.
- The bump is part of the same change that lands on `dev`. Run `npm version <x.y.z> --no-git-tag-version` so `package.json` and `package-lock.json` stay in sync, and update the version stated in `docs/DrumTrainer-Especificacao-Tecnica.md`.

### Terminal & Command Execution
- **Never chain commands** using `&&`, `||`, `;`, or multiline shell chains — run **one single command per tool call** (e.g., `git checkout dev`, then `git pull --ff-only origin dev`, then `git merge --no-ff ...`, then `git push ...` as separate calls).
- Keep every command simple and prefix-matchable (avoid `$(...)`, backticks, brace expansion, or wrapper binaries) so user auto-approval ("always allow") continues to work without re-prompting on every step.

### Git Workflow

#### 1. Pending changes & test deploy (`rodar o git` / `jogar em teste` / `subir para teste` / `publicar em dev`)
Whenever the user asks to run git for pending changes, ALWAYS execute this exact sequence targeting `dev` (NEVER touch or push to `main` automatically), running each git command in its own separate call:
1. Verify working tree status (`git status`). Ensure the base branch is `dev` (if starting cleanly, sync `dev` with `origin/dev` via `git pull --ff-only origin dev` before making edits; if there are already uncommitted edits on `dev`, keep them and branch directly from current `dev` so nothing is lost).
2. Create a new descriptive branch for the adjustment (`git checkout -b <type>/<short-slug>`, e.g., `feat/...`, `fix/...`, `perf/...`, `refactor/...`, `chore/...`).
3. Stage (`git add ...`) and commit (`git commit -m ...`) the changes on the new branch with a clear commit message.
4. Push the new branch to `origin` (`git push -u origin <branch>`).
5. Switch to `dev` (`git checkout dev`), pull latest if needed (`git pull --ff-only origin dev`), merge the branch preserving history (`git merge --no-ff <branch>`), and push `dev` to `origin` (`git push origin dev`).
6. Stay on `dev` when finished so future edits never happen on `main`.

#### 2. Release to production (`promover dev para main` / `subir pra main` / `subir para produção` / `publicar em produção`)
ONLY execute this flow when the user explicitly confirms the changes in `dev` are approved for production, running each git command in its own separate call:
1. Ensure there are no uncommitted changes (`git status` must be clean).
2. Sync `dev`: `git checkout dev`, then `git pull --ff-only origin dev`.
3. Switch to `main` (`git checkout main`), sync (`git pull --ff-only origin main`), merge `dev` (`git merge --no-ff dev`), and push `main` (`git push origin main`).
4. Switch back to `dev` (`git checkout dev`) and fast-forward/sync if needed so the workspace remains on `dev`.

## Decoupled Theming & Experience Modes

### 1. Two Independent Axes (Never Mix Structure with Color)
- `profile.experienceMode` (`'kids' | 'adult'`): controls layout structure, menu items (5-button simplified kids menu vs. 6-card full adult menu with `Dispositivo` and dynamic theme switcher), icon set, button proportions, Hit Windows, Adult vs. Kids charts, and gamification density.
- `profile.themeId`: controls **only** colors, surfaces, gradients, borders, typography, semantic control contrast tokens, 5-line staff colors, 3D/2D highway & pad palettes, judgement feedback colors, and celebration backdrop patterns.
- **Hard Rule:** Components must never branch layout, navigation, or icon variants on `themeId` or `theme.category`. Always check `profile.experienceMode`.

### 2. Single Source of Truth (DOM + 60 FPS Canvas)
- Central typed `ThemeRegistry` (`src/theme/themeRegistry.ts`) injects `--dt-*` CSS Custom Properties for React/CSS and exposes the active `ThemeDefinition` directly in memory for Canvas renderers.
- Never call `getComputedStyle()` inside `requestAnimationFrame`.

### 3. Contrast, Backdrops & Plug-and-Play Rules
- Every theme must define explicit `controls.*` contrast tokens (`primaryBg/Text`, `secondaryBg/Text/Border`, `songPillBg/Text/Border`, `tabActive/Inactive`) with WCAG AA contrast (`>= 4.5:1`).
- `ThemeBackdrop` uses `variant="gameplay"` (clean gradient/subtle grid, zero buntings/flags behind the toolbar, clean sheet music paper) vs. `variant="celebration"` (festive decorations reserved exclusively for celebration/rest modals).
- All theme pickers are rendered dynamically from `getAllThemes()`; adding a new theme requires zero `if (themeId === ...)` branches in components.

## Permanent Gameplay Shell, Scrollbars & Icon-First UI

### 1. Main Gameplay Viewport Lock (Zero Outer Scroll)
- The main gameplay screen is always locked to the viewport: `html, body, #root` use `height: 100%; margin: 0; overflow: hidden`, and the gameplay root (`#app` / `.play-shell`) stays within `100dvh` with `overflow: hidden`.
- Intermediate flex/grid panes (central stage, 3D/2D highway, staff panel) must set `min-height: 0; min-width: 0` so content cannot push the page past the viewport.
- Outer page scrollbars are forbidden on desktop and tablet gameplay viewports. Scrolling is allowed only inside explicit regions (staff content, song/unit lists, modals, studio library).

### 2. Theme-Aware Scrollbars
- Every `ThemeDefinition` must declare `scrollbar.track`, `scrollbar.thumb`, `scrollbar.thumbHover`, and `scrollbar.size` (`'8px'`).
- `applyThemeToRoot` injects `color-scheme` plus `--dt-scrollbar-track`, `--dt-scrollbar-thumb`, `--dt-scrollbar-thumb-hover`, and `--dt-scrollbar-size`.
- All overflow regions use those tokens (WebKit pill styling; Firefox `scrollbar-width` / `scrollbar-color` inside `@supports not selector(::-webkit-scrollbar)`). The staff scroller uses `overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable`.

### 3. Icon-First UI
- DrumTrainer is kids-first: communicate with clear icons. Keep visible text only when an icon cannot carry the meaning (song title, artist/profile name, BPM/score/bar numbers, section/lesson titles, explanatory modal copy).
- Every icon-only button MUST expose an `aria-label` and `title` tooltip from the i18n catalogs and keep a touch target of at least `44px`.
- Do not render two identical or ambiguous icons for different actions (for example two pencils, or two similar sheet/page glyphs). Distinct actions need distinct icons and distinct catalog labels.
