# Créditos e licenças

Todos os assets de terceiros são **CC0 1.0 (domínio público)**. Cada arquivo está registrado com fonte e licença em `public/assets/manifest.json`, que é gerado e conferido por `npm run validate:assets`.

## Como os assets foram obtidos

Os sites oficiais (quaternius.com, kenney.nl, ambientcg.com, opengameart.org) estavam bloqueados no ambiente de build. Por isso os arquivos vieram de espelhos públicos no GitHub, e a licença de cada um foi conferida:

| Espelho | Conteúdo usado | Como a licença foi conferida |
|---|---|---|
| `trebeljahr/quaternius-showcase` | GLBs da Quaternius (armas, props, prédios, ruas, tanques) | O `LICENSES.md` do repositório lista CC0-1.0 e o link oficial de cada pacote |
| `beep2bleep/FreeAssetsByKenneyNLandQuaternius` | FBX da Quaternius (veículos, trens, aviões, armas FPS) e da Kenney (Furniture Pack, KenShooter) | `License.txt` original dos autores (CC0 1.0) dentro de cada pacote |
| `HamaDler/sami-park-mayhem` | Personagens Quaternius em glTF com as 24 animações; arquivos de áudio | `LICENSE.txt` (CC0) e `CREDITS.md` com manifesto de origem por arquivo. O único arquivo CC-BY do repositório foi deixado de fora |
| `itz019/tls-textures` | Texturas PBR do ambientCG | O README declara ambientCG, CC0 1.0 |

## Modelos 3D

- **Quaternius** (CC0), https://quaternius.com
  - Ultimate Modular Men e Ultimate Modular Women: personagens com rig e animações
  - Sci-Fi Modular Gun Pack, Survival Pack e Animated FPS Guns: armas
  - Cyberpunk Game Kit, Modular Streets, Ultimate Buildings e Animated Tanks
  - Realistic Car Pack, Public Transport Pack, Train Pack e Airplane Pack
- **Kenney** (CC0), https://kenney.nl: Furniture Pack.
- **ZONA QUENTE** (original, gerado por código): arquitetura de todos os mapas, contêineres, tambores, passarelas, tubulações, escadas, placas, murais, granadas, carga explosiva e kit de desarme.

## Texturas

- **ambientCG** (CC0): concreto de calçada, asfalto seco e molhado, tijolo, reboco sujo, metal pintado enferrujado e três pisos cerâmicos.
- **ZONA QUENTE** (original, canvas): chapa ondulada, pintura desgastada de contêiner, madeira, faixas de risco, grade metálica, mosaicos, grama, terra, letreiros, murais, sprites de partículas e marcas de impacto.

## Áudio

- **The Free Firearm Sound Library** (CC0), de Ben Jaszczak, Brian Nelson, Kevin Heras e Matthew Nanney, via OpenGameArt: disparos de pistola, fuzil e sniper.
- **Kenney** (CC0), Interface Sounds, Impact Sounds e KenShooter: interface, passos, recargas, tiro em seco, impactos.
- **artisticdude** (CC0), Swishes Sound Pack: faca.
- **yd** (CC0), EmptyCity: música do menu.
- **ZONA QUENTE** (original, sintetizado com Web Audio): explosões, bipe da carga, rádio, flash, fogo, vidro, ricochete, marcador de acerto, ambientes (vento, zumbido, máquinas, vapor, goteira, mar, multidão, turbina) e trilha procedural da campanha.
- **Vozes do rádio:** síntese de fala do próprio navegador (Web Speech API, pt-BR), que pode ser desligada. Não há gravações de dublagem.

## Fontes

Barlow Condensed (The Barlow Project Authors) e Inter (Rasmus Andersson), ambas SIL Open Font License 1.1, via `@fontsource`.

## Bibliotecas

| Biblioteca | Licença |
|---|---|
| three.js | MIT |
| three-mesh-bvh | MIT |
| recast-navigation-js | MIT (Recast/Detour: zlib) |
| Vite | MIT |
| Vitest | MIT |
| Playwright | Apache-2.0 |
| glTF-Transform | MIT |
| meshoptimizer | MIT |
