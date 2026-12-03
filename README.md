# ZONA QUENTE

**Jogar no navegador:** https://jaapa07.github.io/Cs/

A cada push na `main`, o GitHub Actions roda os testes unitários, valida os assets, gera a build e publica no GitHub Pages (`.github/workflows/pages.yml`).


FPS tático em primeira pessoa, 3D, feito com **Three.js**, que roda no navegador de **PC e celular**.
Tem partidas contra bots no estilo "plantar e desarmar", mata-mata, arenas especiais, treino de mira e a campanha **Operação Meridiano**, com 8 missões.

> Projeto original: facções, mapas, armas, nomes e história são fictícios.
> Os modelos, texturas e sons são CC0 ou feitos pelo próprio projeto (veja `CREDITS.md`).

## Requisitos

- Node.js 20 ou mais novo (testado com 22) e npm 10.
- Navegador com WebGL2: Chrome, Edge, Firefox ou Safari 16 em diante, no PC ou no celular.

## Instalar e executar

```bash
npm install
npm run dev        # servidor de desenvolvimento em http://localhost:5173
npm run build      # build de produção em dist/
npm run preview    # serve a build em http://localhost:4173
```

Para jogar no celular durante o desenvolvimento, rode `npm run dev` e abra `http://IP-DO-PC:5173` com o aparelho na mesma rede Wi-Fi.
O jogo reconhece o toque sozinho. Também dá para forçar os controles de toque com `?touch=1` na URL.

## Testes e validação

```bash
npm test                  # testes unitários (Vitest): regras de dano, economia, dados, armazenamento, IA
npm run validate:assets   # confere se todo asset citado no código existe e tem licença registrada
npm run e2e               # testes de navegador (Playwright) contra a build de produção
```

`npm run e2e` precisa de um Chrome instalado. Se o Chrome não estiver em `/usr/bin/google-chrome`, defina `CHROME_PATH`.
As capturas de tela das telas principais vão para `docs/screenshots/`.

## Controles

### PC (teclado e mouse)

| Ação | Tecla |
|---|---|
| Mover | W A S D |
| Mirar | mouse (Pointer Lock; clique na tela para capturar) |
| Atirar / golpe forte com a faca, luneta | botão esquerdo / botão direito |
| Pular / agachar / andar em silêncio | Espaço / Ctrl / Shift |
| Recarregar | R |
| Primária, pistola, faca | 1, 2, 3 |
| Granadas (aperte de novo para trocar o tipo) | 4 |
| Carga explosiva | 5 |
| Última arma / roda do mouse | Z / scroll |
| Usar, plantar, desarmar, pegar arma | E (segure) |
| Comprar | B |
| Placar | Tab |
| Inspecionar / soltar arma | F / G |
| Ordens ao esquadrão (campanha) | Q |
| Pausa | Esc |
| FPS na tela / depuração da IA (navmesh, caminhos, estados) | F3 / F9 |

Todas as teclas podem ser trocadas em **Configurações → Controles**.

### Celular e tablet (toque, em modo paisagem)

- **Lado esquerdo da tela:** analógico virtual. Inclinar pouco faz andar em silêncio; inclinar até o fim faz correr.
- **Lado direito:** arraste para mirar.
- **Botões:**
  - ● atirar (dá para arrastar o dedo enquanto atira; há um segundo botão de tiro à esquerda)
  - ⌖ luneta, ⤒ pular, ⤓ agachar (liga e desliga)
  - R recarregar, E usar/plantar/desarmar, G granada
  - ⇄ trocar arma, 🗡 faca, 🚶 andar em silêncio
  - $ comprar, ☰ placar, ❚❚ pausa, Q esquadrão
- Sensibilidade, tamanho e opacidade dos botões ficam em **Configurações → Controles → Toque**.
- No primeiro uso em celular, o jogo escolhe sozinho o preset **Baixo** e 80% de resolução.

## Modos de jogo

| Modo | Regras |
|---|---|
| Bomba competitivo | 5v5 (você + 4 bots contra 5), economia completa, 13 rounds para vencer, troca de lados no round 13, empate em 12×12 |
| Bomba casual | 8 rounds para vencer, colete, capacete e kit de graça |
| Mata-mata em equipe | 8v8, renascimento em 3 s com 2 s de proteção, 100 abates ou 10 min |
| Mata-mata livre | você contra 9 bots, 30 abates |
| Arenas | só pistolas, só facas ou só snipers |
| Treino de mira | alvos fixos e móveis, 3 dificuldades, precisão, tempo de reação, reinício rápido |
| Campanha | 8 missões com briefing, diálogos, checkpoints, avaliação por estrelas e esquadrão de bots |

**Mapas competitivos:** Usina, Favela do Mirante e Terminal 4.
**Cenários da campanha:** Porto de Itaquara (dia e noite), Favela do Mirante, Estação Luz do Norte, Telhados do Centro, Usina (noite), Plataforma Albatroz e Base Costeira.

## Configurações

- **Vídeo:** preset Baixo, Médio, Alto ou Ultra; FOV de 60 a 110; escala de resolução; limite de FPS; brilho.
- **Áudio:** volumes separados de geral, música, efeitos e vozes; voz sintetizada no rádio.
- **Mira:** estilo, cor, tamanho, espessura, espaçamento, ponto central e mira dinâmica.
- **Acessibilidade:** legendas, redução de clarões e escala do HUD.

Configurações e progresso ficam salvos no `localStorage` do navegador, com versão. Se os dados estiverem corrompidos, o jogo volta aos valores padrão.

## Publicar

`npm run build` gera um site estático em `dist/`. Os caminhos são relativos (`base: './'`), então dá para publicar em qualquer hospedagem estática, inclusive em subpastas.
Sirva os arquivos `.wasm` com o tipo `application/wasm`. A maioria dos servidores já faz isso.

## Estrutura

```
src/
  core/      Input, Settings, Storage (versionado), Progression (XP, skins, conquistas), Assets (GLTF + meshopt)
  render/    Renderer (sombras, céus HDRI do Poly Haven com céu físico de reserva, pós-processamento), Materials (PBR + canvas), Effects (pools), Viewmodel (1ª pessoa com IK)
  physics/   CollisionWorld (BVH, three-mesh-bvh), CharacterMotor (movimento estilo FPS clássico)
  world/     MapBuilder (arquitetura orientada a dados), World (radar renderizado, navmesh)
  maps/      usina, favela, terminal, treino, porto, estacao, telhados, plataforma, base (+ variantes noturnas)
  entities/  Actor, Player, Bot (percepção + Behavior Tree + navmesh + mira humanizada), CharacterModel (rig, animações, IK, hitboxes)
  ai/        BehaviorTree, Difficulty (5 níveis), EconomyPolicy, Navigation (Recast/Detour)
  game/      Game (tiro, penetração, granadas, itens), modes/ (Bomba, Mata-mata, Treino), rules/ (Combate, Economia)
  campaign/  CampaignMode (interpretador de missões) e missions/*.json
  audio/     AudioSystem (Web Audio, HRTF 3D, oclusão, síntese, trilha procedural)
  ui/        Menus, HUD, TouchControls, estilos
tools/       import-assets.sh, import-polyhaven.py, fbx2glb.mjs, strip-anims.mjs, validate-assets.mjs, render-previews.py, viewer/
tests/       unit/ (Vitest) e e2e/ (Playwright)
```

Relatórios do projeto: `TEST_REPORT.md`, `ASSET_REPORT.md`, `DECISIONS.md`, `PROGRESS.md` e `CREDITS.md`.


## Build para hospedagem sem suporte a .glb

`npm run build:web` gera `dist-web/`, onde os modelos são glTF JSON (`.glb.json`) com os buffers embutidos. Foi essa a versão publicada como artefato no Claude.
