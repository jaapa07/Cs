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

Depois, com o acesso ao Poly Haven liberado, texturas e céus HDRI passaram a ser baixados direto da API oficial (`api.polyhaven.com`) por `tools/import-polyhaven.py`. Todo o acervo do Poly Haven é CC0.

## Modelos 3D

- **Quaternius** (CC0), https://quaternius.com
  - Ultimate Modular Men e Ultimate Modular Women: personagens com rig e animações
  - Sci-Fi Modular Gun Pack, Survival Pack e Animated FPS Guns: armas
  - Cyberpunk Game Kit, Modular Streets, Ultimate Buildings e Animated Tanks
  - Realistic Car Pack, Public Transport Pack, Train Pack e Airplane Pack
- **Kenney** (CC0), https://kenney.nl: Furniture Pack.
- **ZONA QUENTE** (original, gerado por código): arquitetura de todos os mapas, contêineres, tambores, passarelas, tubulações, escadas, placas, murais, granadas, carga explosiva e kit de desarme.

## Texturas

- **ambientCG** (CC0): concreto de calçada, asfalto seco e molhado, tijolo, reboco sujo e três pisos cerâmicos.
- **Poly Haven** (CC0), https://polyhaven.com (prefixo `ph_` em `public/assets/textures`):
  - Concrete Floor Worn 001 (Dimitrios Savva, Rico Cilliers)
  - Corrugated Iron 02 (Jenelle van Heerden, Sergej Majboroda)
  - Container Side (Dimitrios Savva)
  - Metal Plate e Metal Plate 02 (Rob Tuytel)
  - Rusty Metal Sheet (Amal Kumar)
  - Brown Planks 05 (Rob Tuytel)
  - Dark Wooden Planks (Amal Kumar)
  - Dirty Carpet (Rohit Seervi)
  - Sparse Grass (Amal Kumar)
  - Dirt (Charlotte Baglioni)
- **ZONA QUENTE** (original, canvas): faixas de risco, grade metálica, mosaicos, letreiros, murais, sprites de partículas e marcas de impacto.

## Céus

- **Poly Haven** (CC0), HDRIs em versão "pure sky", convertidos para panoramas JPG em `public/assets/skies`:
  - Kloofendal 48d Partly Cloudy (Greg Zaal, Jarod Guest): Porto e Favela
  - Kloofendal 43d Clear (Greg Zaal): Terminal e Treino
  - Industrial Sunset 02 (Jarod Guest, Sergej Majboroda): Usina e Estação
  - Table Mountain 1 (Greg Zaal, Jarod Guest): Telhados, Plataforma e menu
  - Kloppenheim 02 (Greg Zaal, Jarod Guest): mapas noturnos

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
