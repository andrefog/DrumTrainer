# DrumTrainer

Treinador de bateria 100% no navegador (Vite, React, TypeScript), compatível com baterias eletrônicas via Web MIDI (Alesis Nitro Pro e qualquer kit General MIDI), controles USB/Gamepad e teclado de reserva, com modos visuais 3D, 2D (Wait Mode), partitura e Estúdio.

Publicação estática + Pages Functions diretamente da raiz do repositório no Cloudflare Pages. A separação de stems (HTDemucs) roda inteiramente no navegador.

Regras do projeto: [`.cursor/skills/drum-rhythm-trainer/`](.cursor/skills/drum-rhythm-trainer/SKILL.md) e [`AGENTS.md`](AGENTS.md). Especificação técnica: [`docs/DrumTrainer-Especificacao-Tecnica.md`](docs/DrumTrainer-Especificacao-Tecnica.md). O pacote npm privado chama-se `drumtrainer`.

## Produção

Cloudflare Pages, integração Git:

| Campo | Valor |
|-------|--------|
| Raiz | *(raiz do repositório / vazio)* |
| Build | `npm ci && npm run build` |
| Saída | `dist` |
| Funções | `functions/` |

Passo a passo, cabeçalhos COOP/COEP, `/api/geo` e o proxy do Enchor: [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Rodar localmente

```bash
npm ci
npm run dev
```

Abra http://localhost:5173/ . Web MIDI não funciona em `file://`.

O Vite encaminha `/enchor-api` → `https://api.enchor.us` e `/enchor-files` → `https://files.enchor.us`. Em produção, as Pages Functions usam os mesmos caminhos. Para desligar o proxy local: `DRUMTRAINER_ENCHOR_PROXY=0`.

## Separar bateria no navegador

**Separar** roda o HTDemucs da Meta na página, via [`demucs-web`](https://github.com/timcsy/demucs-web) (MIT) e `onnxruntime-web` (WebGPU, com reserva em WASM). A inferência fica num Web Worker. Os pesos ONNX (cerca de 172 MB) **não estão neste repositório**. A primeira vez baixa do Hugging Face (`timcsy/demucs-web-onnx`) e guarda no Cache API. As stems ficam no IndexedDB, chaveadas pelo SHA-256 do arquivo, e não são enviadas para lugar nenhum.

Os pesos saem sob **CC BY-NC 4.0** (uso não comercial). Dê crédito ao Demucs / HTDemucs da Meta ao publicar.

Solte mp3, wav, m4a ou flac. O áudio é decodificado em 44,1 kHz estéreo. O player ouve `no_drums` (baixo + other + voz). **Volume da bateria** começa em 0. **Mix completo** toca o arquivo original. O **offset** (−10/−1/+1/+10 ms) vai para o `offsetMs` da música. A exportação continua sendo um chart: `audio.drums` e `audio.no_drums` são nomes, não os bytes.

O dev e o `vite preview` mandam:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Esses cabeçalhos ligam o `SharedArrayBuffer` para o WASM usar mais de um núcleo. A resposta do modelo no CDN do Hugging Face permite qualquer origem (`Access-Control-Allow-Origin: *`), que é o que o COEP exige num fetch CORS.

## Busca no Enchor

A busca de charts de bateria fala com o Chorus Encore pelos caminhos `/enchor-api` e `/enchor-files`, no dev e em produção. O proxy só aceita `api.enchor.us` e `files.enchor.us`, não encaminha cookies e marca a busca como não cacheável. O download de arquivo bem-sucedido pode ficar em cache por um dia.

## Controles

- Play / pausa no relógio do `AudioContext`
- Trilha pedagógica (Learn / Wait Mode), treinos, editor de chart e importação (arquivo, pacote `.sng`, busca no Enchor, leitura de imagem de partitura)
- BPM, latência e velocidade sem mudar o tom, quando há áudio
- MIDI, Gamepad, metrônomo e guia
- Mixer das stems depois da separação no navegador
- Modos: Rock Band 3D, 2D Wait Mode / Melodics e partitura
- Teclado: espaço bumbo, F/D caixa, J/U chimbal, G/H/K tons, L ride, I crash

## Arquitetura

- Relógio: `AudioContext.currentTime` + agendador com lookahead (~120 ms). `requestAnimationFrame` só desenha.
- Contrato JSON (`version`, `title`, `bpm`, `timeSignature`, `audio`, `sections[]`, `notes[]`). `t` é o tempo dentro do compasso.
- Código e comentários em inglês.
- Interface em duas camadas de idioma, com 8 línguas: `pt-BR`, `pt-PT`, `en`, `es`, `fr`, `de`, `ja` e `zh-Hans`.
- A tela inicial usa o idioma do aparelho; se ele não for suportado, cai em inglês. A bandeira no canto superior direito troca só esse idioma da tela inicial. O seletor mostra bandeiras e o nome de cada língua escrito nela mesma.
- Ao criar um perfil, o idioma padrão é o da tela inicial. Na criação, na edição e nas configurações do perfil dá para escolher outro idioma, que vale só dentro daquele perfil.
- Texto ausente no catálogo ativo cai no inglês. Os catálogos ficam em `src/i18n/catalogs/`.

## Licença

Consulte o dono do repositório.
