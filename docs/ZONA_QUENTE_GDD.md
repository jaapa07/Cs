# ZONA QUENTE — FPS tático 3D em Three.js

> Documento de design e especificação técnica completo (GDD + TDD), pronto para implementar.
> Gênero: tiro tático em primeira pessoa, por rounds, no estilo dos clássicos de "plantar e desarmar a bomba".
> Engine: **Three.js** (WebGL2/WebGPU) no navegador, sem editor 3D obrigatório: tudo é carregado por manifesto e código.
> Modos: **Partida x Bots** (5v5, igual a um competitivo clássico) e **Campanha** (missões com história).

---

## Sumário

1. Visão geral e referências
2. Pilares de design
3. Loop de jogo
4. Modos de jogo
5. Regras da partida (rounds, bomba, economia)
6. Armas e equipamentos
7. Movimento e sensação de tiro
8. IA dos bots
9. Campanha
10. Mapas
11. HUD, menus e UI
12. Áudio
13. Stack técnica
14. Estrutura de pastas
15. Pipeline e manifesto de assets (modelos, texturas, sprites, sons)
16. Código base (esqueleto funcional)
17. Performance e qualidade gráfica
18. Configurações e controles
19. Roadmap de produção
20. Checklist de "pronto"
21. Licenças e propriedade intelectual

---

## 1. Visão geral e referências

**Pitch:** duas equipes (Força Tarefa × Insurgentes) se enfrentam em rounds curtos. Os Insurgentes tentam plantar uma carga explosiva em um de dois pontos (A ou B); a Força Tarefa defende e desarma. Entre os rounds, cada jogador compra armas com o dinheiro ganho. Tudo roda no navegador, contra bots com dificuldade ajustável, e há uma campanha single-player com 8 missões.

**Referências de gênero (pesquisadas):**

| Referência | O que aproveitamos (como mecânica de gênero, sem copiar conteúdo) |
|---|---|
| Counter-Strike 2 | Modo bomba com 2 sites, round de ~1:55, bomba com timer de ~40 s, kit que corta o tempo de desarme pela metade, economia por round (bônus de derrota, de plant etc.) |
| Sudden Attack | Ritmo rápido, mapas compactos, modos variados (Team Deathmatch, Bomba, modos "só pistola / só faca / só sniper"), customização de armas |

> Importante: **nada** de nomes, mapas, logos, skins, sons ou modelos desses jogos. O ZONA QUENTE usa mapas, facções, armas (nomes fictícios) e arte originais ou CC0. Ver seção 21.

**Público:** jogadores de FPS competitivo que querem treinar ou jogar offline/no navegador.
**Plataforma:** desktop (Chrome/Edge/Firefox). Mouse + teclado. Gamepad opcional.
**Meta técnica:** 60 FPS em notebook com GPU integrada no preset "Médio"; 144+ FPS em GPU dedicada.

---

## 2. Pilares de design

1. **Precisão acima de tudo** — hitscan, headshot mata, recoil aprendível (padrão fixo + pequena variação).
2. **Decisão econômica** — cada round é uma escolha: comprar tudo, forçar ou economizar.
3. **Informação é poder** — som de passos posicional, granadas de fumaça e flash, mapa com rotas claras.
4. **Rounds curtos, tensão alta** — morrer custa o round; ninguém renasce no modo bomba.
5. **Roda em qualquer lugar** — navegador, carregamento rápido (< 15 MB no primeiro mapa).

---

## 3. Loop de jogo

```
Menu → Escolher modo → Lobby (time, dificuldade dos bots)
  → [Fase de compra 15 s] → [Round 1:55] → [Pós-round 5 s, placar e dinheiro]
  → repete até 13 vitórias (MR12: 24 rounds, troca de lado no round 13)
→ Tela final (MVP, estatísticas, XP)
```

Loop de longo prazo: XP → níveis → desbloqueio de skins de arma (cores/padrões originais) e de missões da campanha.

---

## 4. Modos de jogo

| Modo | Jogadores | Regra de vitória | Respawn |
|---|---|---|---|
| **Bomba (Competitivo)** | 5v5 (você + 4 bots × 5 bots) | 13 rounds | Não |
| **Bomba (Casual)** | 5v5 | 8 rounds, armadura grátis | Não |
| **Mata-Mata em Equipe** | 8v8 | 100 abates ou 10 min | Sim, 3 s, com proteção de 2 s |
| **Mata-Mata Livre** | 1 + 9 bots | 30 abates | Sim |
| **Arenas especiais** | 5v5 | Igual ao TDM | Só pistola / só faca / só sniper |
| **Treino de mira** | Solo | — | Alvos estáticos, móveis e bots parados |
| **Campanha** | Solo + esquadrão de bots aliados | Objetivos da missão | Checkpoints |

---

## 5. Regras da partida (modo Bomba)

### 5.1 Tempos

| Parâmetro | Valor padrão | Configurável |
|---|---|---|
| Fase de compra | 15 s (congelado nos primeiros 10 s) | Sim |
| Duração do round | 115 s | Sim |
| Timer da bomba após plantada | 40 s | Sim |
| Tempo para plantar | 3,2 s | Não |
| Desarme sem kit / com kit | 10 s / 5 s | Não |
| Pós-round | 5 s | Sim |
| Rounds para vencer | 13 (MR12) | Sim |

### 5.2 Condições de vitória do round

- **Insurgentes vencem:** bomba explode OU todos da Força Tarefa eliminados.
- **Força Tarefa vence:** tempo acaba sem bomba plantada OU bomba desarmada OU todos os Insurgentes eliminados antes do plant.

### 5.3 Economia (valores originais, balanceados para o jogo)

| Evento | Dinheiro |
|---|---|
| Dinheiro inicial (pistol round) | $800 |
| Teto de dinheiro | $16.000 |
| Vitória por eliminação / tempo | $3.250 |
| Vitória por bomba explodida | $3.500 |
| Vitória por desarme | $3.500 |
| Derrota (1ª seguida) | $1.400 |
| Bônus de derrota consecutiva | +$500 por derrota, máx. $3.400 |
| Plantar a bomba (individual) | $300 |
| Time Insurgente perde mas plantou | +$800 cada |
| Abate com rifle / pistola | $300 |
| Abate com SMG | $600 |
| Abate com escopeta | $900 |
| Abate com sniper pesada | $100 |
| Abate com faca | $1.500 |

### 5.4 Estrutura de dados do round

```js
// src/game/rules/RoundState.js
export const RoundPhase = { WARMUP:'warmup', BUY:'buy', LIVE:'live', PLANTED:'planted', POST:'post', HALFTIME:'halftime', END:'end' };

export const MATCH_CONFIG = {
  buyTime: 15, freezeTime: 10, roundTime: 115, bombTimer: 40,
  plantTime: 3.2, defuseTime: 10, defuseKitTime: 5, postRound: 5,
  roundsToWin: 13, maxRounds: 24, startMoney: 800, maxMoney: 16000,
};
```

---

## 6. Armas e equipamentos

Nomes fictícios. Dano por bala na zona corporal "peito"; multiplicadores na tabela 6.2.

### 6.1 Arsenal

| ID | Nome | Tipo | Preço | Dano | RPM | Pente | Reserva | Precisão (spread base) | Penetração | Velocidade de movimento |
|---|---|---|---|---|---|---|---|---|---|---|
| `p_guard` | Guardiã 9 | Pistola (padrão FT) | 200 | 34 | 400 | 13 | 52 | 0,9 | 0,35 | 240 |
| `p_viper` | Víbora 9 | Pistola (padrão INS) | 200 | 30 | 400 | 20 | 120 | 1,1 | 0,35 | 240 |
| `p_tiger` | Tigre .50 | Pistola pesada | 700 | 63 | 267 | 7 | 35 | 1,4 | 0,75 | 230 |
| `s_wasp` | Vespa | SMG | 1.250 | 27 | 800 | 30 | 120 | 2,0 | 0,5 | 240 |
| `s_mole` | Toupeira | SMG | 1.050 | 26 | 857 | 25 | 100 | 2,2 | 0,5 | 240 |
| `sg_bull` | Touro 12 | Escopeta | 1.200 | 26×9 | 70 | 8 | 32 | 7,0 | 0,3 | 220 |
| `r_falcon` | Falcão | Fuzil (INS) | 2.700 | 36 | 600 | 30 | 90 | 0,6 | 0,78 | 215 |
| `r_eagle` | Águia | Fuzil (FT) | 2.900 | 33 | 666 | 30 | 90 | 0,5 | 0,7 | 225 |
| `r_lynx` | Lince | Fuzil barato | 1.800 | 30 | 666 | 35 | 90 | 0,9 | 0,7 | 215 |
| `sn_hawk` | Gavião | Sniper leve | 1.700 | 88 | 48 | 10 | 90 | 0,05 (mira) | 0,85 | 230 |
| `sn_condor` | Condor | Sniper pesada | 4.750 | 115 | 41 | 5 | 30 | 0,02 (mira) | 0,97 | 200 |
| `m_rhino` | Rinoceronte | Metralhadora | 5.200 | 32 | 750 | 100 | 200 | 2,5 | 0,75 | 195 |
| `knife` | Faca tática | Branca | — | 40 / 65 (golpe forte) | — | — | — | — | — | 250 |

### 6.2 Multiplicadores de dano

| Zona | Sem capacete | Com capacete |
|---|---|---|
| Cabeça | ×4,0 | ×4,0 × (1 − absorção de 0,3) |
| Peito / braços | ×1,0 | colete absorve 50% × penetração |
| Estômago | ×1,25 | idem |
| Pernas | ×0,75 | sem proteção |

Queda de dano por distância: `dano × falloff^(distância/500)` (falloff 0,85 a 0,98 por arma).

### 6.3 Equipamentos

| Item | Preço | Efeito |
|---|---|---|
| Colete | 650 | 100 de armadura no corpo |
| Colete + capacete | 1.000 | Protege a cabeça |
| Kit de desarme (só FT) | 400 | Desarme em 5 s |
| Granada HE | 300 | 98 de dano máx., raio 3,5 m |
| Flash | 200 (máx. 2) | Cega até 4,5 s conforme ângulo e distância |
| Fumaça | 300 | Volume opaco por 18 s, bloqueia visão dos bots |
| Incendiária / Molotov | 500 / 400 | Área de fogo 7 s, 8 dano/tick |
| Decoy | 50 | Simula tiros, atrai bots |

### 6.4 Formato de dados (JSON)

```json
{
  "id": "r_eagle",
  "name": "Águia",
  "slot": "primary",
  "team": "FT",
  "price": 2900,
  "damage": 33,
  "rpm": 666,
  "magazine": 30,
  "reserve": 90,
  "reloadTime": 3.1,
  "equipTime": 1.0,
  "armorPen": 0.7,
  "rangeFalloff": 0.97,
  "moveSpeed": 225,
  "spread": { "base": 0.5, "move": 4.0, "jump": 12.0, "crouch": 0.35 },
  "recoil": {
    "pattern": [[0,0],[0,1.1],[0.1,2.3],[-0.2,3.5],[-0.5,4.4],[0.3,5.1],[1.2,5.6],[1.8,5.9],[1.1,6.0],[-0.4,6.1],[-1.6,6.1],[-2.2,6.0],[-1.5,6.0],[-0.2,6.1],[1.0,6.2]],
    "recovery": 8.0, "randomness": 0.08
  },
  "model": "weapons/r_eagle.glb",
  "viewmodel": "viewmodels/r_eagle_fp.glb",
  "sounds": { "fire": "sfx/weapons/rifle_01.ogg", "reload": "sfx/weapons/reload_rifle.ogg", "dry": "sfx/weapons/dry.ogg" },
  "muzzleOffset": [0.02, -0.03, -0.62],
  "killReward": 300
}
```

---

## 7. Movimento e sensação de tiro

### 7.1 Movimento (unidades em metros e segundos)

| Parâmetro | Valor |
|---|---|
| Velocidade máxima (faca) | 6,25 m/s |
| Andar (Shift) | 52% da velocidade, **sem som de passo** |
| Agachado | 34% da velocidade, altura de 1,2 m (em pé 1,8 m) |
| Pulo | 1,1 m de altura, gravidade 20 m/s² |
| Aceleração no chão / ar | 55 / 2 (estilo "air strafe" leve) |
| Fricção | 5,2 |
| Degraus | sobe automaticamente até 0,45 m |

### 7.2 Precisão

- **Precisão parada:** spread mínimo após 0,2 s parado ("counter-strafe" funciona: soltar a tecla e apertar a oposta para em ~80 ms).
- **Spread efetivo** = base + (velocidade/vel.máx)×move + (no ar ? jump : 0) − (agachado ? crouch : 0).
- **Recoil:** índice do padrão sobe a cada tiro e volta a 0 em `recovery` tiros/s quando não atira. Metade do recoil empurra a câmera (view punch), metade só desvia a bala; assim o jogador "vê" o padrão e pode compensar puxando o mouse.

### 7.3 Feedback ("game feel")

- Muzzle flash (sprite aditivo + PointLight de 1 frame).
- Tracer a cada 3 balas.
- Decal de impacto por material (concreto, metal, madeira, vidro) + partículas.
- Hitmarker discreto + som de headshot distinto.
- Câmera: leve bob ao andar, kick no tiro, tremor em explosões.
- Viewmodel com sway (atraso de rotação) e inspect na tecla F.

---

## 8. IA dos bots

### 8.1 Arquitetura

```
BotBrain (Behavior Tree, tick 10 Hz)
 ├── Percepção (visão em cone + raycast, audição de passos/tiros, memória com decaimento)
 ├── Navegação (navmesh Recast → path A* → steering com desvio de aliados)
 ├── Combate (mira com reação e erro humanizados, decisão de arma, recarga segura)
 └── Tática de time (TeamCoordinator: divide bots entre site A/B, rotação, retake)
```

### 8.2 Árvore de comportamento (resumo)

```
Selector
 ├── [Cego por flash] → recuar / atirar às cegas no último ponto visto
 ├── [Inimigo visível] → Combat
 │     ├── Atacar (strafe, agachar se arma pesada, rajadas por distância)
 │     └── Recuar para cobertura se HP < 30 e sem vantagem
 ├── [Ouviu inimigo < 4 s] → Investigar posição ouvida (pré-mirando)
 ├── [Fase BUY] → Comprar (EconomyPolicy)
 ├── [Bomba plantada]
 │     ├── INS: defender a bomba de posições de pós-plant
 │     └── FT: retake (esperar aliados se 1vX e tempo > 15 s) → desarmar
 ├── [INS com bomba] → executar plano (rush / default / split) → plantar
 ├── [FT] → ocupar posição de defesa atribuída
 └── Patrulhar
```

### 8.3 Níveis de dificuldade

| Nível | Tempo de reação | Erro de mira (graus) | Controle de recoil | Prioriza cabeça | Usa granadas | Usa sons |
|---|---|---|---|---|---|---|
| Recruta | 600 ms | 6,0 | 20% | 10% | Não | Não |
| Soldado | 380 ms | 3,5 | 50% | 30% | Fumaça | Parcial |
| Veterano | 250 ms | 1,8 | 75% | 55% | Todas | Sim |
| Elite | 170 ms | 0,9 | 90% | 75% | Todas, com lineups | Sim |
| Pesadelo | 120 ms | 0,5 | 97% | 90% | Todas | Sim, + pre-fire |

Mira humanizada: o bot não "teleporta" a mira; usa uma mola crítica (critically damped spring) da direção atual até o alvo + ruído Perlin proporcional ao erro.

### 8.4 Economia dos bots

```js
// src/ai/EconomyPolicy.js
export function decideBuy(bot, team) {
  const m = bot.money, avg = team.averageMoney();
  if (team.isPistolRound()) return ['armor_vest', team.side==='FT' && m>=600 ? 'kit' : 'flash'];
  if (avg < 2000 && !team.lossStreakForce()) return ['eco'];              // economiza
  if (m >= 4750 + 1000 && bot.role === 'awper') return ['sn_condor','armor_helmet','smoke'];
  if (m >= 3700) return [team.side==='FT'?'r_eagle':'r_falcon','armor_helmet','smoke','flash'];
  if (m >= 2200) return ['s_wasp','armor_helmet','flash'];                // force
  return ['p_tiger'];
}
```

### 8.5 Pontos táticos no mapa

Cada mapa inclui um arquivo `*.tactics.json` com: posições de defesa por site, posições de pós-plant, spots de fumaça/flash (posição + ângulo de arremesso), choke points e rotas nomeadas (`A_long`, `B_tunnel`, `mid`). Isso substitui o trabalho de editor: tudo é editável em JSON ou pelo modo debug (tecla F9) que grava posições clicando no mapa.

---

## 9. Campanha — "Operação Meridiano"

**Premissa (original):** 2031, uma rede criminosa chamada **Maré Negra** rouba ogivas de pulso eletromagnético de uma base no litoral. Você é **Sargento Lia Moraes**, operadora do grupo **Força Tarefa Meridiano**, e lidera um esquadrão de 3 bots aliados.

| # | Missão | Mapa | Objetivo | Mecânica nova |
|---|---|---|---|---|
| 1 | Primeiro Contato | Porto (dia) | Limpar o armazém, achar o manifesto | Tutorial: mover, atirar, recarregar |
| 2 | Silêncio na Doca | Porto (noite) | Infiltrar sem alarme | Furtividade, faca, supressor |
| 3 | Bairro Alto | Vila urbana | Proteger civis em 3 pontos | Ordens ao esquadrão (Q: seguir/segurar/avançar) |
| 4 | Linha Quebrada | Estação de trem | Desarmar 2 cargas com tempo | Desarme sob pressão, kit |
| 5 | Olho do Gavião | Telhados | Cobrir o esquadrão com sniper | Sniper, vento leve |
| 6 | Fumaça e Espelhos | Fábrica | Retomar a sala de controle | Granadas táticas |
| 7 | Queda Livre | Plataforma de petróleo | Sabotar o transporte | Combate em espaço vertical |
| 8 | Meridiano | Base costeira | Impedir o lançamento, chefe final | Chefe com armadura pesada + fases |

Sistemas da campanha:
- **Checkpoints** salvos em `localStorage` (try/catch, com fallback em memória).
- **Diálogos** por rádio: legenda + áudio opcional, dados em `campaign/dialogue/*.json`.
- **Gatilhos** (triggers) definidos no JSON da missão: `onEnterVolume`, `onAllDead`, `onTimer`, `onInteract`.
- **Estrelas por missão:** tempo, precisão e sem baixas no esquadrão.

Exemplo de missão:

```json
{
  "id": "m04_linha_quebrada",
  "map": "maps/estacao.glb",
  "spawn": { "player": [12, 0, -40], "squad": [[13,0,-41],[11,0,-41],[12,0,-42]] },
  "objectives": [
    { "id": "obj1", "type": "defuse", "target": "bomb_platform_2", "time": 90, "text": "Desarme a carga na plataforma 2" },
    { "id": "obj2", "type": "defuse", "target": "bomb_tunnel", "time": 60, "text": "Desarme a carga no túnel", "after": "obj1" }
  ],
  "waves": [
    { "trigger": "onEnterVolume:vol_hall", "spawns": [["ins_rifle",3],["ins_smg",2]], "spawnPoints": ["sp_hall_a","sp_hall_b"] }
  ],
  "dialogue": "dialogue/m04.json",
  "music": "music/tension_02.ogg"
}
```

---

## 10. Mapas

Três mapas competitivos originais + mapas da campanha. Escala: 1 unidade = 1 metro.

### 10.1 "Usina" (bomba, 5v5) — tamanho ~110 × 90 m

```
              [ BASE INSURGENTE ]
             /         |         \
     Galpão Longo     Meio      Túnel
         |          (Pátio)        |
      [SITE A]  ─── Conector ───  [SITE B]
         \            |            /
              [ BASE FORÇA TAREFA ]
```

- Tempo de rotação FT entre sites: ~11 s. INS da base ao site: ~18 s.
- Site A aberto (bom para sniper), Site B fechado (bom para escopeta/SMG).

### 10.2 "Favela do Mirante" (bomba) — vertical, becos e lajes.
### 10.3 "Terminal 4" (bomba / TDM) — aeroporto com esteiras e vidro destrutível.

### 10.4 Como os mapas são construídos (sem editor obrigatório)

Duas rotas, ambas suportadas pelo carregador:

1. **Blocagem procedural (padrão, funciona sem assets):** o mapa é descrito em JSON com caixas, rampas e props. O jogo gera a geometria, aplica texturas PBR CC0 e "baked AO" simples. Ótimo para prototipar e já jogável.
2. **GLB modular:** monta-se o mapa com kits modulares CC0 (paredes, pisos, containers) em qualquer ferramenta (Blender, ou até um script) e exporta um `.glb`. Convenções de nome no GLB:
   - `COL_*` → só colisão (invisível)
   - `NAV_*` → contribui para o navmesh
   - `SPAWN_FT_n`, `SPAWN_INS_n`, `SITE_A`, `SITE_B` (volumes), `BUYZONE_FT`, `BUYZONE_INS`
   - `MAT_metal`, `MAT_wood`... no nome do material → define som de passo e decal

Exemplo de blocagem:

```json
{
  "name": "Usina",
  "sky": "hdri/industrial_sunset_2k.hdr",
  "fog": { "color": "#c9b79c", "near": 60, "far": 180 },
  "materials": {
    "concrete": { "pbr": "textures/concrete_034", "repeat": 0.25 },
    "metal":    { "pbr": "textures/metal_plates_007", "repeat": 0.5 },
    "brick":    { "pbr": "textures/bricks_076", "repeat": 0.3 }
  },
  "brushes": [
    { "type": "box", "pos": [0,-0.5,0], "size": [110,1,90], "mat": "concrete" },
    { "type": "box", "pos": [-30,3,10], "size": [1,6,40], "mat": "brick" },
    { "type": "ramp", "pos": [10,0,-5], "size": [4,1.2,6], "dir": "+z", "mat": "metal" }
  ],
  "props": [
    { "model": "props/container_red.glb", "pos": [-22,0,18], "rot": 90, "collide": true },
    { "model": "props/crate_wood.glb", "pos": [-24,0,22], "rot": 0, "collide": true, "penetrable": 0.6 }
  ],
  "spawns": { "FT": [[0,0,40],[2,0,40],[-2,0,40],[4,0,41],[-4,0,41]], "INS": [[0,0,-40],[2,0,-40],[-2,0,-40],[4,0,-41],[-4,0,-41]] },
  "sites": { "A": { "min": [-40,0,-5], "max": [-25,4,10] }, "B": { "min": [25,0,-5], "max": [40,4,10] } },
  "buyzones": { "FT": { "min": [-8,0,35], "max": [8,3,45] }, "INS": { "min": [-8,0,-45], "max": [8,3,-35] } },
  "tactics": "maps/usina.tactics.json"
}
```

---

## 11. HUD, menus e UI

**HUD (HTML/CSS por cima do canvas, não em 3D):**
- Inferior esquerdo: vida e armadura.
- Inferior direito: munição (pente / reserva), arma atual.
- Topo: placar dos times, tempo do round, ícone de bomba plantada.
- Centro: mira configurável (estilo, cor, espessura, gap, ponto central, mira dinâmica on/off).
- Kill feed (topo direito), radar (topo esquerdo, render top-down em textura de 256×256 atualizada a 10 Hz).
- Indicador de dano direcional.

**Menu de compra (tecla B):** grade radial ou em colunas por categoria; atalhos numéricos (B → 4 → 2 compra o fuzil).

**Telas:** menu principal, seleção de modo, lobby, configurações (vídeo, áudio, controles, mira), seleção de missão, placar (Tab), tela de fim de partida.

---

## 12. Áudio

- **Three.js PositionalAudio** (Web Audio + HRTF via `PannerNode.panningModel = 'HRTF'`).
- Passos com som por material; passos de inimigos com volume maior que os seus (vantagem de informação).
- Oclusão simples: raycast ouvinte→fonte; se bloqueado, passa por um filtro passa-baixa (lowpass 1200 Hz) e −6 dB.
- Camadas de tiro: "close" (< 15 m), "far" (> 40 m) com crossfade.
- Música apenas em menus, compra e campanha.

---

## 13. Stack técnica ("melhores ferramentas" atuais para 3D web)

| Camada | Escolha | Por quê |
|---|---|---|
| Renderização | **three** (r17x+), `WebGLRenderer` (fallback) e `WebGPURenderer` quando disponível | Padrão de mercado no 3D web |
| Build | **Vite** | Hot reload, build rápido |
| Linguagem | JavaScript (ES2022) ou TypeScript | — |
| Física / colisão | **@dimforge/rapier3d-compat** (character controller cinemático) | Rápido, WASM, controller pronto com degraus e rampas |
| Raycast rápido | **three-mesh-bvh** | Hitscan e visão dos bots em milissegundos |
| Navmesh | **recast-navigation** (port JS do Recast/Detour) | Gera navmesh do GLB no carregamento + crowd |
| IA (opcional) | **yuka** | Steering, máquinas de estado, percepção |
| Pós-processamento | **postprocessing** (pmndrs) | SMAA, bloom, SSAO/N8AO, tone mapping |
| Compressão | **gltf-transform** + Draco/Meshopt + texturas **KTX2** | Mapas pequenos e rápidos |
| Animação | AnimationMixer + clips retargetados | — |
| UI | HTML/CSS puro (ou Preact leve) | Fácil de estilizar |
| Áudio | Web Audio via THREE.Audio | Posicional nativo |
| Debug | **lil-gui**, **stats-gl** | Ajustes em tempo real |

Instalação:

```bash
npm create vite@latest zona-quente -- --template vanilla
cd zona-quente
npm i three @dimforge/rapier3d-compat three-mesh-bvh recast-navigation @recast-navigation/three yuka postprocessing lil-gui stats-gl
npm i -D @gltf-transform/cli
```

---

## 14. Estrutura de pastas

```
zona-quente/
├─ index.html
├─ vite.config.js
├─ public/
│  └─ assets/
│     ├─ manifest.json            # lista tudo que o jogo carrega
│     ├─ models/
│     │  ├─ characters/           # ft_operator.glb, ins_soldier.glb (rig + anims)
│     │  ├─ weapons/              # modelos de mundo (3ª pessoa / chão)
│     │  ├─ viewmodels/           # braços + arma em 1ª pessoa
│     │  └─ props/                # containers, caixas, barris, portas
│     ├─ maps/                    # *.json (blocagem), *.glb, *.tactics.json
│     ├─ textures/                # PBR em KTX2 (albedo, normal, ORM)
│     ├─ hdri/
│     ├─ sprites/                 # muzzle flash, fumaça, faíscas, decals, ícones HUD
│     ├─ sfx/                     # weapons/, footsteps/, ui/, voice/
│     ├─ music/
│     └─ data/                    # weapons.json, equipment.json, bots.json
├─ src/
│  ├─ main.js
│  ├─ core/        Engine.js, Loop.js, Input.js, Assets.js, Events.js, Settings.js
│  ├─ render/      Renderer.js, PostFX.js, Decals.js, Particles.js, Viewmodel.js
│  ├─ physics/     Physics.js, CharacterController.js, BVHWorld.js
│  ├─ world/       MapLoader.js, BlockoutBuilder.js, Materials.js, Zones.js
│  ├─ entities/    Entity.js, Player.js, Bot.js, Bomb.js, Grenade.js, Pickup.js
│  ├─ weapons/     Weapon.js, Hitscan.js, Recoil.js, Projectiles.js
│  ├─ ai/          BotBrain.js, Perception.js, Navigation.js, Aim.js, EconomyPolicy.js, TeamCoordinator.js
│  ├─ game/        modes/ (BombMode.js, TDMMode.js, FFAMode.js, CampaignMode.js), rules/ (RoundState.js, Economy.js)
│  ├─ campaign/    MissionRunner.js, Triggers.js, Dialogue.js, SaveSystem.js
│  ├─ audio/       AudioSystem.js, Occlusion.js
│  └─ ui/          HUD.js, BuyMenu.js, Scoreboard.js, Menus.js, Crosshair.js, Radar.js, styles.css
└─ tools/
   ├─ optimize-assets.sh          # gltf-transform em lote
   └─ build-navmesh.js            # pré-gera navmesh (opcional)
```

---

## 15. Pipeline e manifesto de assets

### 15.1 Fontes CC0 / gratuitas recomendadas

Pesquisado: os pacotes de **Kenney, Quaternius, KayKit, Poly Haven e AmbientCG** são CC0 (uso comercial, sem crédito obrigatório). O pacote de armas low poly da **Quaternius** traz cerca de 40 modelos de armas em FBX/OBJ/Blend sob CC0, e a Kenney tem kits de armas e "blasters" também CC0. GLB é o formato ideal para a web porque junta malha, materiais e texturas em um arquivo só.

| Necessidade | Fonte | Observação |
|---|---|---|
| Armas (mundo e 1ª pessoa) | Quaternius (Ultimate Gun Pack, 50+ LowPoly Guns), Kenney (Weapon Pack, Blaster Kit), itch.io "Free CC0 Guns & Explosives Pack" | Converter FBX → GLB com Blender ou `fbx2gltf` |
| Personagens soldados | Quaternius (pacotes de personagens animados), Kenney, Mixamo (rig + animações; licença própria da Adobe, verifique os termos) | Animações: idle, run, walk, crouch, jump, death, plant, fire |
| Braços em 1ª pessoa | Recortar os braços do personagem ou usar braços low poly simples | Uma malha de braços para todas as armas |
| Props e cenário modular | Kenney (City/Industrial kits), Quaternius, KayKit | Containers, caixas, barris, cercas |
| Texturas PBR | AmbientCG, Poly Haven | Concreto, tijolo, metal, madeira, asfalto (2K → KTX2) |
| Céu / iluminação | Poly Haven HDRIs | 2K basta |
| Sons | Freesound (verificar licença de cada arquivo: preferir CC0), Kenney Audio | Tiro, recarga, passos, impactos, UI |
| Sprites/partículas | Kenney Particle Pack (CC0) ou gerados por código | Flash, fumaça, faíscas, sangue estilizado |

> Antes de publicar, registre cada asset em `CREDITS.md` com fonte e licença.

### 15.2 Otimização em lote

```bash
# tools/optimize-assets.sh
for f in raw/**/*.glb; do
  out="public/assets/models/${f#raw/}"
  npx gltf-transform optimize "$f" "$out" \
    --compress meshopt --texture-compress ktx2 --texture-size 1024 --simplify false
done
```

Orçamentos:

| Item | Triângulos | Texturas |
|---|---|---|
| Viewmodel (braços + arma) | 8–15 k | 1024² ORM + normal |
| Personagem | 6–12 k (LOD1 3 k) | 1024² |
| Arma de mundo | 1–3 k | 512² |
| Mapa inteiro | 150–400 k | atlas/trim sheets 2K |

### 15.3 Manifesto

```json
{
  "version": 1,
  "groups": {
    "core": {
      "characters": { "FT": "models/characters/ft_operator.glb", "INS": "models/characters/ins_soldier.glb" },
      "arms": "models/viewmodels/arms.glb",
      "sprites": {
        "muzzle": "sprites/muzzle_flash_01.png",
        "smoke": "sprites/smoke_puff.png",
        "spark": "sprites/spark.png",
        "decal_bullet_concrete": "sprites/decals/bullet_concrete.png",
        "decal_bullet_metal": "sprites/decals/bullet_metal.png"
      },
      "data": ["data/weapons.json", "data/equipment.json", "data/bots.json"],
      "sfx": "sfx/sfx_index.json"
    },
    "map_usina": {
      "map": "maps/usina.json",
      "textures": ["textures/concrete_034", "textures/metal_plates_007", "textures/bricks_076"],
      "hdri": "hdri/industrial_sunset_2k.hdr"
    }
  },
  "fallbacks": {
    "missingModel": "procedural:capsule",
    "missingTexture": "procedural:checker",
    "missingSound": "procedural:silence"
  }
}
```

**Fallbacks procedurais:** se um asset não existir, o jogo gera um substituto (cápsula colorida por time, arma feita de caixas, textura xadrez, sprite radial em canvas). Assim o jogo **roda desde o dia 1** e os assets reais são trocados aos poucos.

---

## 16. Código base (esqueleto funcional)

Os trechos abaixo formam o núcleo jogável: mapa de blocagem, jogador FPS, tiro hitscan com recoil, bots que perseguem e atiram, e o ciclo de rounds. Os demais arquivos da seção 14 crescem a partir deles.

### 16.1 `index.html`

```html
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>ZONA QUENTE</title>
  <link rel="stylesheet" href="/src/ui/styles.css" />
</head>
<body>
  <canvas id="game"></canvas>
  <div id="hud">
    <div id="crosshair"></div>
    <div id="health">100</div><div id="armor">0</div>
    <div id="ammo">30 / 90</div>
    <div id="timer">1:55</div>
    <div id="score"><span id="scoreFT">0</span> : <span id="scoreINS">0</span></div>
    <div id="killfeed"></div>
    <div id="money">$800</div>
  </div>
  <div id="menu"><h1>ZONA QUENTE</h1><button id="play">Jogar x Bots</button><button id="campaign">Campanha</button></div>
  <script type="module" src="/src/main.js"></script>
</body>
</html>
```

### 16.2 `src/main.js`

```js
import * as THREE from 'three';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { Input } from './core/Input.js';
import { buildBlockout } from './world/BlockoutBuilder.js';
import { Player } from './entities/Player.js';
import { Bot } from './entities/Bot.js';
import { BombMode } from './game/modes/BombMode.js';
import { HUD } from './ui/HUD.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#b9c6d2');
scene.fog = new THREE.Fog('#b9c6d2', 60, 180);

const camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, 0.03, 500);
scene.add(camera);

scene.add(new THREE.HemisphereLight('#dfe8ff', '#6b5a48', 0.9));
const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
sun.position.set(40, 80, 20); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70 });
scene.add(sun);

const mapData = await (await fetch('/assets/maps/usina.json')).json();
const world = buildBlockout(scene, mapData);           // { colliders: Mesh[], spawns, sites, buyzones }

const input = new Input(canvas);
const hud = new HUD();
const player = new Player({ camera, scene, world, input, team: 'FT' });

const bots = [];
mapData.spawns.FT.slice(1).forEach((p, i) => bots.push(new Bot({ scene, world, team: 'FT', name: `Aliado ${i+1}`, difficulty: 'veterano' })));
mapData.spawns.INS.forEach((p, i) => bots.push(new Bot({ scene, world, team: 'INS', name: `Inimigo ${i+1}`, difficulty: 'veterano' })));

const mode = new BombMode({ scene, world, player, bots, hud });

document.getElementById('play').onclick = () => {
  document.getElementById('menu').style.display = 'none';
  canvas.requestPointerLock();
  mode.startMatch();
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  mode.update(dt);
  player.update(dt, mode);
  for (const b of bots) b.update(dt, mode);
  hud.update(player, mode);
  input.endFrame();
  renderer.render(scene, camera);
});
```

### 16.3 `src/core/Input.js`

```js
export class Input {
  constructor(canvas) {
    this.keys = new Set(); this.pressed = new Set();
    this.mouse = { dx: 0, dy: 0, left: false, right: false, leftPressed: false };
    this.locked = false;
    addEventListener('keydown', e => { if (!this.keys.has(e.code)) this.pressed.add(e.code); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('mousemove', e => { if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('mousedown', e => { if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; } if (e.button === 2) this.mouse.right = true; });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    canvas.addEventListener('click', () => { if (!this.locked) canvas.requestPointerLock(); });
  }
  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.mouse.dx = this.mouse.dy = 0; this.mouse.leftPressed = false; }
}
```

### 16.4 `src/world/BlockoutBuilder.js`

```js
import * as THREE from 'three';

const palette = { concrete: '#9a958c', metal: '#6f7880', brick: '#8b5a44', wood: '#8a6a43' };

function checkerTexture(color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildBlockout(scene, data) {
  const colliders = [];
  const mats = {};
  for (const [name] of Object.entries(data.materials)) {
    mats[name] = new THREE.MeshStandardMaterial({ map: checkerTexture(palette[name] ?? '#888'), roughness: 0.85 });
    mats[name].userData.surface = name;                 // usado por som de passo e decal
  }
  for (const b of data.brushes) {
    const [sx, sy, sz] = b.size;
    const geo = new THREE.BoxGeometry(sx, sy, sz);
    // UV em escala de mundo para a textura não esticar
    const uv = geo.attributes.uv, pos = geo.attributes.position, nrm = geo.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(nrm.getX(i)), ny = Math.abs(nrm.getY(i));
      const x = pos.getX(i) + b.pos[0], y = pos.getY(i) + b.pos[1], z = pos.getZ(i) + b.pos[2];
      uv.setXY(i, nx > 0.5 ? z / 2 : x / 2, ny > 0.5 ? z / 2 : y / 2);
    }
    const mesh = new THREE.Mesh(geo, mats[b.mat]);
    mesh.position.fromArray(b.pos);
    if (b.type === 'ramp') { mesh.rotation.x = -Math.atan2(sy, sz) * (b.dir === '+z' ? 1 : -1); }
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.updateMatrixWorld();
    geo.computeBoundsTree();
    scene.add(mesh); colliders.push(mesh);
  }
  const box = z => new THREE.Box3(new THREE.Vector3(...z.min), new THREE.Vector3(...z.max));
  return {
    colliders,
    spawns: data.spawns,
    sites: { A: box(data.sites.A), B: box(data.sites.B) },
    buyzones: { FT: box(data.buyzones.FT), INS: box(data.buyzones.INS) },
  };
}
```

### 16.5 `src/physics/CharacterController.js` (versão sem dependência, cápsula vs. BVH)

> Para produção, troque por `rapier.KinematicCharacterController`. Esta versão funciona já e é suficiente para mapas de blocagem.

```js
import * as THREE from 'three';

const ray = new THREE.Raycaster();
const DIRS = [...Array(8)].map((_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 4), 0, Math.sin(i * Math.PI / 4)));

export class CharacterController {
  constructor(world, { radius = 0.35, height = 1.8 } = {}) {
    this.world = world; this.radius = radius; this.standHeight = height; this.height = height;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.onGround = false;
  }
  move(dt) {
    const step = this.vel.clone().multiplyScalar(dt);
    // horizontal: empurra para fora das paredes em 2 alturas (joelho e peito)
    this.pos.x += step.x; this.pos.z += step.z;
    for (const h of [0.5, this.height - 0.2]) {
      const origin = this.pos.clone(); origin.y += h;
      for (const d of DIRS) {
        ray.set(origin, d); ray.far = this.radius;
        const hit = ray.intersectObjects(this.world.colliders, false)[0];
        if (hit) this.pos.addScaledVector(d, -(this.radius - hit.distance));
      }
    }
    // vertical
    this.pos.y += step.y;
    const down = this.pos.clone(); down.y += 0.5;
    ray.set(down, new THREE.Vector3(0, -1, 0)); ray.far = 0.5 + 0.05;
    const g = ray.intersectObjects(this.world.colliders, false)[0];
    this.onGround = false;
    if (g && this.vel.y <= 0) { this.pos.y = g.point.y; this.vel.y = 0; this.onGround = true; } // sobe degraus até 0,45 m
    // teto
    const up = this.pos.clone(); up.y += this.height - 0.1;
    ray.set(up, new THREE.Vector3(0, 1, 0)); ray.far = 0.15;
    if (this.vel.y > 0 && ray.intersectObjects(this.world.colliders, false)[0]) this.vel.y = 0;
  }
}
```

### 16.6 `src/weapons/Weapon.js` (hitscan + recoil + spread)

```js
import * as THREE from 'three';

const ray = new THREE.Raycaster();
const ZONE_MULT = { head: 4, chest: 1, stomach: 1.25, legs: 0.75 };

export class Weapon {
  constructor(def) {
    Object.assign(this, def);
    this.ammo = def.magazine; this.reserveAmmo = def.reserve;
    this.cooldown = 0; this.reloading = 0; this.shotIndex = 0; this.recoilDecay = 0;
  }
  get interval() { return 60 / this.rpm; }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoilDecay += dt;
    if (this.recoilDecay > this.interval * 1.5) this.shotIndex = Math.max(0, this.shotIndex - this.recoil.recovery * dt);
    if (this.reloading > 0 && (this.reloading -= dt) <= 0) {
      const need = this.magazine - this.ammo, take = Math.min(need, this.reserveAmmo);
      this.ammo += take; this.reserveAmmo -= take;
    }
  }
  reload() { if (this.reloading <= 0 && this.ammo < this.magazine && this.reserveAmmo > 0) this.reloading = this.reloadTime; }
  canFire() { return this.cooldown <= 0 && this.reloading <= 0 && this.ammo > 0; }

  /** @returns {{ hit, punch:[yaw,pitch] }} */
  fire({ origin, dir, spreadDeg, shooter, targets, world }) {
    this.cooldown = this.interval; this.ammo--; this.recoilDecay = 0;
    const idx = Math.min(Math.floor(this.shotIndex), this.recoil.pattern.length - 1);
    const [rx, ry] = this.recoil.pattern[idx];
    this.shotIndex++;

    const pellets = this.pellets ?? 1;
    let result = null;
    for (let p = 0; p < pellets; p++) {
      const d = dir.clone();
      const rand = () => (Math.random() - 0.5) * 2;
      const s = THREE.MathUtils.degToRad(spreadDeg + this.recoil.randomness * idx);
      const yaw = THREE.MathUtils.degToRad(rx * 0.5) + rand() * s;
      const pitch = THREE.MathUtils.degToRad(ry * 0.5) + rand() * s;
      d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
      const right = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
      d.applyAxisAngle(right, pitch).normalize();

      ray.set(origin, d); ray.far = 300;
      const hitboxes = targets.filter(t => t !== shooter && t.alive).flatMap(t => t.hitboxes);
      const hits = ray.intersectObjects([...world.colliders, ...hitboxes], false);
      const first = hits[0];
      if (!first) continue;
      const ent = first.object.userData.entity;
      if (ent) {
        const zone = first.object.userData.zone;
        let dmg = this.damage * ZONE_MULT[zone] * Math.pow(this.rangeFalloff, first.distance / 10);
        ent.takeDamage(dmg, { attacker: shooter, weapon: this.id, zone, armorPen: this.armorPen });
        result = { entity: ent, zone, point: first.point };
      } else {
        result = result ?? { point: first.point, normal: first.face?.normal, surface: first.object.material.userData.surface };
      }
    }
    return { hit: result, punch: [rx * 0.5, ry * 0.5] };
  }
}
```

### 16.7 `src/entities/Player.js`

```js
import * as THREE from 'three';
import { CharacterController } from '../physics/CharacterController.js';
import { Weapon } from '../weapons/Weapon.js';
import { WEAPONS } from '../data/weapons.js';

export class Player {
  constructor({ camera, scene, world, input, team }) {
    Object.assign(this, { camera, scene, world, input, team });
    this.ctrl = new CharacterController(world);
    this.yaw = 0; this.pitch = 0; this.punch = new THREE.Vector2();
    this.sens = 0.0022; this.hp = 100; this.armor = 0; this.helmet = false; this.money = 800; this.alive = true;
    this.weapons = { primary: null, secondary: new Weapon(WEAPONS.p_guard), knife: new Weapon(WEAPONS.knife) };
    this.current = 'secondary';
    this.hitboxes = [];                       // jogador recebe dano por cápsula simples (ver Bot para hitboxes)
    this.buildViewmodel();
  }
  get weapon() { return this.weapons[this.current]; }

  buildViewmodel() {
    // Fallback procedural: arma feita de caixas. Substituir por GLB do manifesto.
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: '#2b2e33', roughness: 0.5, metalness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.5), m); body.position.set(0, 0, -0.1);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3), m); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.02, -0.45);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.06), m); grip.position.set(0, -0.09, 0.05); grip.rotation.x = 0.3;
    g.add(body, barrel, grip);
    g.position.set(0.18, -0.17, -0.35);
    g.traverse(o => { if (o.material) o.material.depthTest = true; });
    this.viewmodel = g; this.camera.add(g);
    this.muzzle = new THREE.PointLight('#ffb35c', 0, 4); this.muzzle.position.set(0.18, -0.12, -0.9); this.camera.add(this.muzzle);
  }

  spawn(p) { this.ctrl.pos.set(...p); this.ctrl.vel.set(0, 0, 0); this.hp = 100; this.alive = true; }

  takeDamage(dmg, info) {
    if (!this.alive) return;
    if (this.armor > 0 && (info.zone !== 'head' || this.helmet) && info.zone !== 'legs') {
      const absorbed = dmg * (1 - info.armorPen);
      this.armor = Math.max(0, this.armor - absorbed * 0.5); dmg -= absorbed;
    }
    this.hp -= dmg;
    if (this.hp <= 0) { this.alive = false; info.attacker?.onKill?.(this, info); }
  }

  update(dt, mode) {
    if (!this.alive) return;
    const { input } = this;
    // olhar
    this.yaw -= input.mouse.dx * this.sens; this.pitch -= input.mouse.dy * this.sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.5, 1.5);
    this.punch.multiplyScalar(Math.max(0, 1 - dt * 10));
    this.camera.rotation.set(this.pitch + THREE.MathUtils.degToRad(this.punch.y), this.yaw + THREE.MathUtils.degToRad(this.punch.x), 0, 'YXZ');

    // mover
    const frozen = mode.isFrozen();
    const crouch = input.down('ControlLeft'), walk = input.down('ShiftLeft');
    this.ctrl.height = THREE.MathUtils.lerp(this.ctrl.height, crouch ? 1.2 : 1.8, dt * 12);
    const wish = new THREE.Vector3((input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0), 0, (input.down('KeyS') ? 1 : 0) - (input.down('KeyW') ? 1 : 0));
    wish.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).normalize();
    const maxSpeed = (this.weapon.moveSpeed / 250) * 6.25 * (crouch ? 0.34 : walk ? 0.52 : 1) * (frozen ? 0 : 1);
    const v = this.ctrl.vel, accel = this.ctrl.onGround ? 55 : 2;
    if (this.ctrl.onGround) { const sp = Math.hypot(v.x, v.z); const drop = sp * 5.2 * dt; const k = sp > 0 ? Math.max(sp - drop, 0) / sp : 0; v.x *= k; v.z *= k; }
    const cur = v.x * wish.x + v.z * wish.z, add = Math.max(0, Math.min(accel * maxSpeed * dt, maxSpeed - cur));
    v.x += wish.x * add; v.z += wish.z * add;
    if (input.hit('Space') && this.ctrl.onGround && !frozen) v.y = Math.sqrt(2 * 20 * 1.1);
    v.y -= 20 * dt;
    this.ctrl.move(dt);
    this.camera.position.copy(this.ctrl.pos).add(new THREE.Vector3(0, this.ctrl.height - 0.12, 0));

    // armas
    if (input.hit('Digit1') && this.weapons.primary) this.current = 'primary';
    if (input.hit('Digit2')) this.current = 'secondary';
    if (input.hit('Digit3')) this.current = 'knife';
    if (input.hit('KeyR')) this.weapon.reload();
    for (const w of Object.values(this.weapons)) w?.update(dt);
    const auto = this.weapon.rpm >= 500;
    if ((auto ? input.mouse.left : input.mouse.leftPressed) && this.weapon.canFire() && !frozen) this.shoot(mode);
    this.muzzle.intensity = Math.max(0, this.muzzle.intensity - dt * 60);

    // bomba
    if (input.down('KeyE')) mode.tryInteract(this, dt); else mode.cancelInteract(this);
  }

  shoot(mode) {
    const speed = Math.hypot(this.ctrl.vel.x, this.ctrl.vel.z) / 6.25;
    const sp = this.weapon.spread;
    const spread = sp.base + speed * sp.move + (this.ctrl.onGround ? 0 : sp.jump) - (this.ctrl.height < 1.5 ? sp.crouch : 0);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const { hit, punch } = this.weapon.fire({ origin: this.camera.position.clone(), dir, spreadDeg: Math.max(0, spread), shooter: this, targets: mode.allCombatants(), world: this.world });
    this.punch.x += punch[0] * 0.5; this.punch.y += punch[1] * 0.5;
    this.muzzle.intensity = 6;
    this.viewmodel.position.z = -0.32;                  // kick; volta no próximo frame via lerp no HUD/anim
    setTimeout(() => (this.viewmodel.position.z = -0.35), 40);
    if (hit) mode.effects.impact(hit);
  }

  onKill(victim, info) { this.money = Math.min(16000, this.money + (this.weapon.killReward ?? 300)); }
}
```

### 16.8 `src/entities/Bot.js` (percepção + navegação simples + combate)

```js
import * as THREE from 'three';
import { CharacterController } from '../physics/CharacterController.js';
import { Weapon } from '../weapons/Weapon.js';
import { WEAPONS } from '../data/weapons.js';

const DIFF = {
  recruta:  { reaction: 0.6,  aimError: 6.0, turnSpeed: 4,  headChance: 0.1 },
  soldado:  { reaction: 0.38, aimError: 3.5, turnSpeed: 6,  headChance: 0.3 },
  veterano: { reaction: 0.25, aimError: 1.8, turnSpeed: 9,  headChance: 0.55 },
  elite:    { reaction: 0.17, aimError: 0.9, turnSpeed: 13, headChance: 0.75 },
  pesadelo: { reaction: 0.12, aimError: 0.5, turnSpeed: 18, headChance: 0.9 },
};
const ray = new THREE.Raycaster();

export class Bot {
  constructor({ scene, world, team, name, difficulty = 'veterano' }) {
    Object.assign(this, { scene, world, team, name });
    this.d = DIFF[difficulty];
    this.ctrl = new CharacterController(world);
    this.hp = 100; this.armor = 0; this.helmet = false; this.alive = true; this.money = 800;
    this.weapon = new Weapon(WEAPONS[team === 'FT' ? 'p_guard' : 'p_viper']);
    this.state = 'idle'; this.target = null; this.seenTime = 0; this.yaw = 0; this.pitch = 0;
    this.path = []; this.goal = null; this.memory = null;
    this.buildBody();
  }

  buildBody() {
    // Fallback procedural com hitboxes por zona; substituir por GLB animado (os hitboxes ficam presos aos ossos)
    const color = this.team === 'FT' ? '#3d6fb6' : '#b6473d';
    this.root = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const part = (geo, y, zone) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; m.userData = { entity: this, zone }; this.root.add(m); return m; };
    this.hitboxes = [
      part(new THREE.SphereGeometry(0.13, 12, 8), 1.62, 'head'),
      part(new THREE.BoxGeometry(0.45, 0.45, 0.25), 1.27, 'chest'),
      part(new THREE.BoxGeometry(0.4, 0.25, 0.22), 0.93, 'stomach'),
      part(new THREE.BoxGeometry(0.38, 0.8, 0.2), 0.4, 'legs'),
    ];
    this.scene.add(this.root);
  }

  spawn(p) { this.ctrl.pos.set(...p); this.hp = 100; this.alive = true; this.root.visible = true; this.state = 'idle'; this.target = null; }

  takeDamage(dmg, info) {
    if (!this.alive) return;
    if (this.armor > 0 && (info.zone !== 'head' || this.helmet) && info.zone !== 'legs') { const a = dmg * (1 - info.armorPen); this.armor = Math.max(0, this.armor - a * 0.5); dmg -= a; }
    this.hp -= dmg;
    this.memory = { pos: info.attacker.ctrl.pos.clone(), t: 3 };           // vira para quem atirou
    if (this.hp <= 0) { this.alive = false; this.root.visible = false; info.attacker?.onKill?.(this, info); this.mode?.onDeath(this, info); }
  }
  onKill() { this.money = Math.min(16000, this.money + 300); }

  eye() { return this.ctrl.pos.clone().add(new THREE.Vector3(0, this.ctrl.height - 0.15, 0)); }

  canSee(target) {
    const from = this.eye(), to = target.ctrl.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    const dir = to.clone().sub(from); const dist = dir.length(); dir.normalize();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    if (forward.dot(new THREE.Vector3(dir.x, 0, dir.z).normalize()) < Math.cos(THREE.MathUtils.degToRad(70))) return false; // FOV 140°
    if (target.mode?.smokeBlocks?.(from, to)) return false;
    ray.set(from, dir); ray.far = dist;
    return ray.intersectObjects(this.world.colliders, false).length === 0;
  }

  update(dt, mode) {
    this.mode = mode;
    if (!this.alive) return;
    this.weapon.update(dt);
    const enemies = mode.allCombatants().filter(e => e.alive && e.team !== this.team);

    // Percepção
    const visible = enemies.filter(e => this.canSee(e)).sort((a, b) => a.ctrl.pos.distanceTo(this.ctrl.pos) - b.ctrl.pos.distanceTo(this.ctrl.pos));
    if (visible[0]) {
      if (this.target !== visible[0]) { this.target = visible[0]; this.seenTime = 0; this.aimZone = Math.random() < this.d.headChance ? 1.62 : 1.25; }
      this.seenTime += dt; this.memory = { pos: this.target.ctrl.pos.clone(), t: 4 };
      this.state = 'combat';
    } else {
      this.target = null;
      if (this.memory && (this.memory.t -= dt) > 0) this.state = 'investigate'; else this.state = mode.isFrozen() ? 'idle' : 'objective';
    }

    // Decisão
    let moveTo = null;
    if (this.state === 'combat') {
      this.aimAt(this.target.ctrl.pos.clone().add(new THREE.Vector3(0, this.aimZone, 0)), dt);
      if (this.seenTime > this.d.reaction && this.weapon.canFire()) this.shoot(mode);
      if (this.weapon.ammo === 0) this.weapon.reload();
      this.strafeT = (this.strafeT ?? 0) + dt;                                 // strafe alternado
      const side = Math.sin(this.strafeT * 2.5) > 0 ? 1 : -1;
      moveTo = this.ctrl.pos.clone().add(new THREE.Vector3(Math.cos(this.yaw) * side, 0, -Math.sin(this.yaw) * side));
    } else if (this.state === 'investigate') {
      moveTo = this.memory.pos; this.aimAt(this.memory.pos.clone().setY(1.5), dt);
    } else if (this.state === 'objective') {
      moveTo = mode.objectiveFor(this);                                       // site, bomba, posição de defesa
      if (moveTo) this.aimAt(moveTo.clone().setY(this.ctrl.pos.y + 1.6), dt * 0.5);
      if (this.weapon.ammo < this.weapon.magazine * 0.4) this.weapon.reload();
    }

    // Movimento (troque por recast-navigation: crowd.requestMoveTarget)
    const v = this.ctrl.vel;
    if (moveTo && !mode.isFrozen()) {
      const dir = moveTo.clone().sub(this.ctrl.pos).setY(0);
      const dist = dir.length();
      if (dist > 0.6) { dir.normalize().multiplyScalar(this.state === 'combat' ? 2.5 : 5.5); v.x = dir.x; v.z = dir.z; }
      else { v.x *= 0.5; v.z *= 0.5; mode.botArrived?.(this); }
    } else { v.x = v.z = 0; }
    v.y -= 20 * dt;
    this.ctrl.move(dt);
    this.root.position.copy(this.ctrl.pos);
    this.root.rotation.y = this.yaw;
  }

  aimAt(point, dt) {
    const from = this.eye(), d = point.clone().sub(from);
    const targetYaw = Math.atan2(-d.x, -d.z);
    const targetPitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    const k = 1 - Math.exp(-this.d.turnSpeed * dt);
    let dy = targetYaw - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * k; this.pitch += (targetPitch - this.pitch) * k;
  }

  shoot(mode) {
    const err = THREE.MathUtils.degToRad(this.d.aimError);
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch + (Math.random() - 0.5) * err, this.yaw + (Math.random() - 0.5) * err, 0, 'YXZ'));
    const { hit } = this.weapon.fire({ origin: this.eye(), dir, spreadDeg: this.weapon.spread.base, shooter: this, targets: mode.allCombatants(), world: this.world });
    mode.effects.tracer(this.eye(), hit?.point);
    if (hit) mode.effects.impact(hit);
    mode.audio?.play3D('fire', this.ctrl.pos);
  }
}
```

### 16.9 `src/game/modes/BombMode.js`

```js
import * as THREE from 'three';
import { MATCH_CONFIG as C, RoundPhase as P } from '../rules/RoundState.js';
import { Effects } from '../../render/Effects.js';

export class BombMode {
  constructor({ scene, world, player, bots, hud }) {
    Object.assign(this, { scene, world, player, bots, hud });
    this.effects = new Effects(scene);
    this.score = { FT: 0, INS: 0 }; this.round = 0; this.lossStreak = { FT: 0, INS: 0 };
    this.bomb = { carrier: null, planted: false, pos: null, timer: 0, site: null, defuseProgress: 0, plantProgress: 0 };
    this.mesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.2), new THREE.MeshStandardMaterial({ color: '#333', emissive: '#f00', emissiveIntensity: 0.5 }));
    this.mesh.visible = false; scene.add(this.mesh);
    this.botPlan = {};
  }
  allCombatants() { return [this.player, ...this.bots]; }
  team(t) { return this.allCombatants().filter(e => e.team === t); }
  isFrozen() { return this.phase === P.BUY && this.time > C.buyTime - C.freezeTime; }

  startMatch() { this.round = 0; this.score = { FT: 0, INS: 0 }; this.startRound(); }

  startRound() {
    this.round++; this.phase = P.BUY; this.time = C.buyTime;
    if (this.round === 13) for (const e of this.allCombatants()) { e.team = e.team === 'FT' ? 'INS' : 'FT'; e.money = C.startMoney; }
    const sp = { FT: [...this.world.spawns.FT], INS: [...this.world.spawns.INS] };
    for (const e of this.allCombatants()) { e.spawn(sp[e.team].shift()); if (e !== this.player) this.botBuy(e); }
    Object.assign(this.bomb, { planted: false, pos: null, timer: 0, defuseProgress: 0, plantProgress: 0 });
    const ins = this.team('INS'); this.bomb.carrier = ins[Math.floor(Math.random() * ins.length)];
    this.mesh.visible = false;
    this.planTargetSite = Math.random() < 0.5 ? 'A' : 'B';                    // plano do time INS
  }

  botBuy(bot) { /* usa EconomyPolicy.decideBuy e WEAPONS; ver seção 8.4 */ }

  objectiveFor(bot) {
    const site = this.world.sites[this.bomb.planted ? this.bomb.site : (bot.team === 'INS' ? this.planTargetSite : (bot.name.endsWith('1') || bot.name.endsWith('2') ? 'A' : 'B'))];
    if (this.bomb.planted) return this.bomb.pos.clone();
    const c = site.getCenter(new THREE.Vector3()); c.y = 0;
    return c;
  }

  botArrived(bot) {
    if (bot.team === 'INS' && this.bomb.carrier === bot && !this.bomb.planted) this.tryInteract(bot, 1 / 60);
    if (bot.team === 'FT' && this.bomb.planted) this.tryInteract(bot, 1 / 60);
  }

  tryInteract(e, dt) {
    if (this.phase !== P.LIVE && this.phase !== P.PLANTED) return;
    if (!this.bomb.planted && e === this.bomb.carrier) {
      const site = Object.entries(this.world.sites).find(([, box]) => box.containsPoint(e.ctrl.pos));
      if (!site) return;
      if ((this.bomb.plantProgress += dt) >= C.plantTime) {
        Object.assign(this.bomb, { planted: true, pos: e.ctrl.pos.clone(), site: site[0], timer: C.bombTimer });
        this.mesh.position.copy(this.bomb.pos).setY(this.bomb.pos.y + 0.08); this.mesh.visible = true;
        e.money += 300; this.phase = P.PLANTED; this.hud.announce('Bomba plantada!');
      }
    } else if (this.bomb.planted && e.team === 'FT' && e.ctrl.pos.distanceTo(this.bomb.pos) < 1.5) {
      const need = e.hasKit ? C.defuseKitTime : C.defuseTime;
      if ((this.bomb.defuseProgress += dt) >= need) this.endRound('FT', 'defuse');
    }
  }
  cancelInteract(e) { if (e === this.bomb.carrier) this.bomb.plantProgress = 0; if (e.team === 'FT') this.bomb.defuseProgress = 0; }

  onDeath(victim, info) {
    this.hud.killfeed(info.attacker?.name ?? 'Você', victim.name ?? 'Você', info.weapon, info.zone === 'head');
    if (victim === this.bomb.carrier && !this.bomb.planted) this.bomb.carrier = this.team('INS').find(e => e.alive) ?? null;
  }

  update(dt) {
    if (!this.phase || this.phase === P.END) return;
    this.time -= dt;
    if (this.phase === P.BUY && this.time <= 0) { this.phase = P.LIVE; this.time = C.roundTime; }
    if (this.phase === P.LIVE) {
      if (this.time <= 0) return this.endRound('FT', 'time');
    }
    if (this.phase === P.PLANTED) {
      this.bomb.timer -= dt;
      this.mesh.material.emissiveIntensity = Math.sin(performance.now() / (60 + this.bomb.timer * 10)) > 0 ? 2 : 0.2;
      if (this.bomb.timer <= 0) { this.effects.explosion(this.bomb.pos); this.endRound('INS', 'bomb'); }
    }
    if (this.phase === P.LIVE || this.phase === P.PLANTED) {
      if (!this.team('FT').some(e => e.alive)) this.endRound('INS', 'elim');
      else if (!this.team('INS').some(e => e.alive) && !this.bomb.planted) this.endRound('FT', 'elim');
    }
    if (this.phase === P.POST && this.time <= 0) this.startRound();
    this.effects.update(dt);
  }

  endRound(winner, reason) {
    if (this.phase === P.POST) return;
    const loser = winner === 'FT' ? 'INS' : 'FT';
    this.score[winner]++; this.lossStreak[winner] = 0; this.lossStreak[loser]++;
    const winMoney = reason === 'bomb' || reason === 'defuse' ? 3500 : 3250;
    const lossMoney = Math.min(3400, 1400 + 500 * (this.lossStreak[loser] - 1)) + (loser === 'INS' && this.bomb.planted ? 800 : 0);
    for (const e of this.team(winner)) e.money = Math.min(C.maxMoney, e.money + winMoney);
    for (const e of this.team(loser)) e.money = Math.min(C.maxMoney, e.money + lossMoney);
    this.hud.announce(winner === 'FT' ? 'Força Tarefa vence o round' : 'Insurgentes vencem o round');
    if (this.score[winner] >= C.roundsToWin) { this.phase = P.END; this.hud.matchEnd(winner, this.score); return; }
    this.phase = P.POST; this.time = C.postRound;
  }
}
```

### 16.10 `src/render/Effects.js` (sprites procedurais, sem assets)

```js
import * as THREE from 'three';

function radialSprite(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, inner); grd.addColorStop(1, outer); g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Effects {
  constructor(scene) {
    this.scene = scene; this.items = [];
    this.sparkTex = radialSprite('rgba(255,230,160,1)', 'rgba(255,120,0,0)');
    this.smokeTex = radialSprite('rgba(200,200,200,0.8)', 'rgba(120,120,120,0)');
    this.decalMat = new THREE.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    this.decalGeo = new THREE.CircleGeometry(0.035, 8);
    this.decals = [];
  }
  spawnSprite(tex, pos, scale, life, blending = THREE.AdditiveBlending) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, blending, depthWrite: false }));
    s.position.copy(pos); s.scale.setScalar(scale); this.scene.add(s);
    this.items.push({ obj: s, life, max: life, grow: scale });
  }
  impact(hit) {
    if (!hit?.point) return;
    this.spawnSprite(this.sparkTex, hit.point, 0.25, 0.08);
    if (hit.normal && !hit.entity) {
      const d = new THREE.Mesh(this.decalGeo, this.decalMat);
      d.position.copy(hit.point).addScaledVector(hit.normal, 0.005);
      d.lookAt(hit.point.clone().add(hit.normal)); this.scene.add(d);
      this.decals.push(d); if (this.decals.length > 200) this.scene.remove(this.decals.shift());
    }
  }
  tracer(from, to) {
    if (!to) return;
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffd27a', transparent: true }));
    this.scene.add(line); this.items.push({ obj: line, life: 0.05, max: 0.05 });
  }
  explosion(pos) {
    for (let i = 0; i < 12; i++) this.spawnSprite(this.smokeTex, pos.clone().add(new THREE.Vector3((Math.random()-.5)*3, Math.random()*3, (Math.random()-.5)*3)), 3 + Math.random()*3, 2, THREE.NormalBlending);
    this.spawnSprite(this.sparkTex, pos.clone().setY(pos.y + 1), 12, 0.4);
  }
  update(dt) {
    this.items = this.items.filter(it => {
      it.life -= dt; const k = Math.max(0, it.life / it.max);
      it.obj.material.opacity = k;
      if (it.grow) it.obj.scale.setScalar(it.grow * (1 + (1 - k) * 0.6));
      if (it.life <= 0) { this.scene.remove(it.obj); it.obj.geometry?.dispose?.(); return false; }
      return true;
    });
  }
}
```

### 16.11 `src/ui/HUD.js` + `styles.css` (essencial)

```js
export class HUD {
  constructor() { this.el = id => document.getElementById(id); }
  update(p, mode) {
    this.el('health').textContent = Math.max(0, Math.ceil(p.hp));
    this.el('armor').textContent = Math.ceil(p.armor);
    this.el('ammo').textContent = `${p.weapon.ammo ?? '-'} / ${p.weapon.reserveAmmo ?? '-'}`;
    this.el('money').textContent = `$${p.money}`;
    const t = Math.max(0, mode.phase === 'planted' ? mode.bomb.timer : mode.time ?? 0);
    this.el('timer').textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    this.el('scoreFT').textContent = mode.score.FT; this.el('scoreINS').textContent = mode.score.INS;
  }
  announce(text) { const d = document.createElement('div'); d.className = 'announce'; d.textContent = text; document.body.append(d); setTimeout(() => d.remove(), 2500); }
  killfeed(a, v, w, hs) { const d = document.createElement('div'); d.textContent = `${a} [${w}${hs ? ' ⦿' : ''}] ${v}`; this.el('killfeed').prepend(d); setTimeout(() => d.remove(), 5000); }
  matchEnd(winner, s) { this.announce(`FIM DE JOGO — ${winner === 'FT' ? 'Força Tarefa' : 'Insurgentes'} ${s.FT}:${s.INS}`); document.exitPointerLock(); }
}
```

```css
html,body{margin:0;height:100%;overflow:hidden;background:#000;font-family:system-ui,sans-serif;color:#fff}
#game{width:100vw;height:100vh;display:block}
#hud{position:fixed;inset:0;pointer-events:none;text-shadow:0 1px 2px #000}
#crosshair{position:absolute;left:50%;top:50%;width:18px;height:18px;transform:translate(-50%,-50%);
  background:linear-gradient(#0f0,#0f0) center/2px 6px no-repeat,linear-gradient(#0f0,#0f0) center/6px 2px no-repeat}
#health,#armor{position:absolute;bottom:24px;font-size:34px;font-weight:700}
#health{left:28px}#health::before{content:"✚ "}#armor{left:150px}#armor::before{content:"⛨ "}
#ammo{position:absolute;right:28px;bottom:24px;font-size:34px;font-weight:700}
#money{position:absolute;left:28px;bottom:76px;color:#7dff8a;font-size:22px}
#timer{position:absolute;top:16px;left:50%;transform:translateX(-50%);font-size:28px;font-weight:700}
#score{position:absolute;top:52px;left:50%;transform:translateX(-50%);font-size:20px}
#scoreFT{color:#6aa3ff}#scoreINS{color:#ff7a6a}
#killfeed{position:absolute;top:16px;right:20px;text-align:right;font-size:15px;line-height:1.6}
.announce{position:fixed;top:30%;left:50%;transform:translateX(-50%);font-size:34px;font-weight:800;pointer-events:none}
#menu{position:fixed;inset:0;display:grid;place-content:center;gap:12px;background:rgba(10,12,16,.85);text-align:center}
#menu button{font-size:20px;padding:12px 28px;border:0;border-radius:6px;background:#e8a33d;color:#111;cursor:pointer}
```

### 16.12 `src/data/weapons.js`

```js
const base = { recoil: { pattern: [[0,0]], recovery: 10, randomness: 0.05 }, spread: { base: 1, move: 4, jump: 12, crouch: 0.3 }, rangeFalloff: 0.97, armorPen: 0.5, moveSpeed: 240, reloadTime: 2.2 };
export const WEAPONS = {
  p_guard: { ...base, id: 'p_guard', name: 'Guardiã 9', damage: 34, rpm: 400, magazine: 13, reserve: 52, armorPen: 0.35, spread: { ...base.spread, base: 0.9 }, recoil: { pattern: [[0,0],[0,1.8],[0.2,3.2],[-0.3,4.2]], recovery: 6, randomness: 0.1 } },
  p_viper: { ...base, id: 'p_viper', name: 'Víbora 9', damage: 30, rpm: 400, magazine: 20, reserve: 120, armorPen: 0.35, spread: { ...base.spread, base: 1.1 } },
  r_eagle: { ...base, id: 'r_eagle', name: 'Águia', damage: 33, rpm: 666, magazine: 30, reserve: 90, armorPen: 0.7, moveSpeed: 225, reloadTime: 3.1, spread: { base: 0.5, move: 4, jump: 12, crouch: 0.35 },
             recoil: { pattern: [[0,0],[0,1.1],[0.1,2.3],[-0.2,3.5],[-0.5,4.4],[0.3,5.1],[1.2,5.6],[1.8,5.9],[1.1,6.0],[-0.4,6.1],[-1.6,6.1],[-2.2,6.0],[-1.5,6.0],[-0.2,6.1],[1.0,6.2]], recovery: 8, randomness: 0.08 } },
  r_falcon: { ...base, id: 'r_falcon', name: 'Falcão', damage: 36, rpm: 600, magazine: 30, reserve: 90, armorPen: 0.78, moveSpeed: 215, reloadTime: 2.5, spread: { base: 0.6, move: 4.5, jump: 12, crouch: 0.35 },
              recoil: { pattern: [[0,0],[0,1.3],[0,2.7],[-0.3,4.0],[-0.6,5.0],[0.4,5.8],[1.4,6.3],[2.0,6.6],[1.0,6.8],[-0.8,6.9],[-2.0,6.9]], recovery: 7, randomness: 0.1 } },
  sn_condor: { ...base, id: 'sn_condor', name: 'Condor', damage: 115, rpm: 41, magazine: 5, reserve: 30, armorPen: 0.97, moveSpeed: 200, reloadTime: 3.7, killReward: 100, spread: { base: 6, move: 20, jump: 30, crouch: 0 }, scopedSpread: 0.02 },
  sg_bull: { ...base, id: 'sg_bull', name: 'Touro 12', damage: 26, pellets: 9, rpm: 70, magazine: 8, reserve: 32, killReward: 900, spread: { base: 7, move: 2, jump: 6, crouch: 0 } },
  knife: { ...base, id: 'knife', name: 'Faca', damage: 40, rpm: 120, magazine: Infinity, reserve: 0, range: 1.6, moveSpeed: 250, killReward: 1500 },
};
```

> **Resultado deste esqueleto:** você roda `npm run dev`, entra no mapa de blocagem, compra/usa pistola, os bots se dividem, os Insurgentes vão plantar, a Força Tarefa defende, rounds e dinheiro funcionam. Daí em diante é trocar fallbacks por GLBs e expandir.

---

## 17. Performance e qualidade gráfica

| Preset | Resolução | Sombras | Pós | Alvo |
|---|---|---|---|---|
| Baixo | 0,75× | Desligadas (blob shadow) | FXAA | GPU integrada antiga |
| Médio | 1,0× | 1024, só sol | SMAA | 60 FPS integrada atual |
| Alto | 1,0× | 2048 + CSM | SMAA + N8AO + bloom leve | GPU dedicada |
| Ultra | nativa | 4096 CSM | + SSR opcional | — |

Técnicas:
- `InstancedMesh` para caixas, barris, cápsulas; `BatchedMesh` para props estáticos.
- Luz do mapa "assada" (lightmap gerado no Blender ou AO por vértice) em vez de muitas luzes dinâmicas.
- BVH em todos os colliders; hitboxes só testadas se o raio passa pela bounding sphere do personagem.
- Viewmodel renderizado em uma segunda passada com FOV próprio (68°) e `clearDepth()` para não atravessar paredes.
- Pool de objetos para decals, tracers e partículas (sem `new` no loop quente).
- IA a 10 Hz, visão a 5 Hz por bot, escalonada entre bots.
- Texturas KTX2 + malhas Meshopt; carregamento progressivo do mapa.

---

## 18. Configurações e controles

| Ação | Padrão |
|---|---|
| Mover | W A S D |
| Pular / Agachar / Andar | Espaço / Ctrl / Shift |
| Atirar / Mira (sniper) | Botão esquerdo / direito |
| Recarregar | R |
| Armas | 1 primária, 2 secundária, 3 faca, 4 granadas, 5 bomba |
| Interagir / Plantar / Desarmar | E |
| Comprar | B |
| Placar | Tab |
| Inspecionar arma | F |
| Ordens ao esquadrão (campanha) | Q |
| Soltar arma | G |
| Menu | Esc |

Configurações salvas: sensibilidade (com conversão de "cm/360"), FOV (70–100), mira (forma, cor, espessura, gap), volume por canal, preset gráfico, limite de FPS, dificuldade dos bots, quantidade de bots, tempo de round.

---

## 19. Roadmap de produção

| Fase | Duração sugerida | Entregas |
|---|---|---|
| 0. Protótipo | 1 semana | Esqueleto da seção 16 rodando: movimento, tiro, bots básicos, rounds |
| 1. Núcleo FPS | 2 semanas | Rapier, viewmodel GLB, recoil completo, todas as armas, granadas, áudio posicional |
| 2. IA | 2 semanas | Navmesh Recast, behavior tree, dificuldades, economia, táticas do mapa |
| 3. Conteúdo competitivo | 3 semanas | 3 mapas com arte modular CC0, menus, compra, radar, placar, configurações |
| 4. Campanha | 3 semanas | MissionRunner, gatilhos, diálogos, 8 missões, chefe |
| 5. Polimento | 2 semanas | Pós-processamento, otimização, balanceamento, acessibilidade, créditos |
| 6. Lançamento | 1 semana | Build Vite, deploy estático (qualquer host de site), testes em navegadores |

---

## 20. Checklist de "pronto"

- [ ] 60 FPS estáveis no preset Médio em GPU integrada
- [ ] Partida 5v5 completa contra bots sem travamentos (24 rounds)
- [ ] Bots plantam, desarmam, rotacionam e compram de forma crível em todas as dificuldades
- [ ] Todas as armas com recoil, som, modelo e preço corretos
- [ ] 3 mapas competitivos + 8 missões jogáveis do início ao fim
- [ ] Sem asset faltando (nenhum fallback visível na build final)
- [ ] `CREDITS.md` com fonte e licença de cada asset
- [ ] Configurações salvas e carregadas corretamente
- [ ] Primeiro carregamento abaixo de 15 MB

---

## 21. Licenças e propriedade intelectual

- Inspiração de **gênero** e **mecânicas** (rounds, bomba, economia) é livre; **não** use nomes, logos, mapas, modelos, sons, skins nem nomes de armas de Counter-Strike, Sudden Attack ou qualquer outro jogo.
- Prefira assets **CC0** (Kenney, Quaternius, KayKit, Poly Haven, AmbientCG). Para qualquer outra fonte (Freesound, OpenGameArt, Mixamo, Sketchfab), confira a licença de **cada arquivo**.
- Armas com nomes fictícios e visual próprio evitam problemas com marcas de fabricantes reais.
- Código do projeto: escolha uma licença (MIT recomendada se for aberto).

---

*ZONA QUENTE — GDD v1.0*
