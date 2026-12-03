# Relatório de assets

Gerado a partir de `public/assets/manifest.json`, que `npm run validate:assets -- --write` reescreve.
O validador confere três coisas: (a) todo caminho de asset citado em `src/` existe no disco; (b) todo arquivo tem fonte e licença conhecidas; (c) as texturas PBR citadas pelos materiais existem.

**Total:** 299 arquivos, cerca de 31 MB. Eles são carregados sob demanda, por mapa.

| Fonte | Arquivos | Tamanho | Licença | Uso no jogo |
|---|---:|---:|---|---|
| Quaternius: Ultimate Modular Men e Women | 15 | ~10,9 MB | CC0 | Força Tarefa, Maré Negra, Lia Moraes, chefe Arraia, pesados, civis; 14 animações cada |
| Quaternius: Sci-Fi Modular Gun Pack | 19 | 0,5 MB | CC0 | Vespa, Toupeira, Falcão, Águia, Lince, Gavião, Condor, Rinoceronte (repintadas) |
| Quaternius: Survival Pack (armas) | 7 | 0,3 MB | CC0 | Guardiã 9, Víbora 9, Tigre .50, Touro 12, faca |
| Quaternius: Animated FPS Guns | 6 | 0,7 MB | CC0 | Acervo convertido (reserva para animações de recarga) |
| Quaternius: Cyberpunk Game Kit | 35 | 0,6 MB | CC0 | Ar-condicionado, antenas, tanques, postes, painéis, computadores, alavancas |
| Quaternius: Modular Streets | 7 | 0,1 MB | CC0 | Postes, semáforos, placas de trânsito |
| Quaternius: Survival Pack (props) | 10 | ~0,2 MB | CC0 | Mochilas, rádios, galões, botijões, lixeiras, barracas |
| Kenney: Furniture Pack | 25 | 1,6 MB | CC0 | Mesas, cadeiras, computadores, estantes, camas, sofás, plantas |
| Quaternius: Tanks, Cars, Public Transport, Train, Airplane | 21 | 3,6 MB | CC0 | Blindados, viaturas, táxis, ônibus, trens, aviões |
| Quaternius: Ultimate Buildings | 26 | 1,8 MB | CC0 | Casario de fundo da Favela e dos Telhados (recolorido) |
| ambientCG (via itz019/tls-textures) | 24 | 4,6 MB | CC0 | 8 conjuntos PBR (cor, normal, rugosidade): concreto, asfalto, tijolo, reboco, pisos |
| Poly Haven: texturas | 36 | 6,9 MB | CC0 | 11 conjuntos PBR (`ph_*`): chapa ondulada, contêiner, chapas de piso, metal enferrujado, tábuas, carpete, grama, terra, concreto |
| Poly Haven: céus HDRI (pure sky) | 16 | 1,6 MB | CC0 | 5 céus em `skies/`: fundo 4k e 2k, versão 512 px para a luz ambiente e `skies.json` |
| Free Firearm Sound Library | 3 | 0,06 MB | CC0 | Disparos de pistola, fuzil e sniper |
| Kenney: sons | 34 | 0,2 MB | CC0 | Interface, passos, recargas, impactos, efeitos |
| artisticdude: Swishes | 3 | 0,01 MB | CC0 | Faca |
| yd: EmptyCity | 1 | 0,8 MB | CC0 | Música do menu |

## Gerado pelo próprio projeto (sem arquivo binário)

- **Arquitetura dos 11 cenários.** É gerada por `MapBuilder`: paredes com vãos de portas e janelas, lajes, escadas com rampa de colisão, contêineres com quadro e travas, caixotes reforçados, tambores, tubulações com abraçadeiras, passarelas com guarda-corpo, vidros quebráveis e cercas.
- **Texturas de canvas:** faixas de risco, grade, mosaicos, letreiros e murais.
- **Sprites de partículas e marcas de impacto** (concreto, metal, madeira, vidro, sangue, queimado).
- **Equipamentos:** granadas HE, flash, fumaça, molotov, incendiária e decoy; carga com visor de temporizador; kit de desarme.
- **Áudio sintetizado:** explosão, bipe, rádio, flash, fogo, vidro, ricochete, ambientes e trilha da campanha.
- **Ícones de armas do menu de compra**, renderizados dos modelos 3D quando o jogo abre.
- **Miniaturas dos mapas** (`public/assets/ui/preview_*.jpg`), renderizadas dos próprios mapas por `tools/render-previews.py`.

## Pipeline

1. `tools/import-assets.sh` copia os pacotes escolhidos dos espelhos e converte FBX para GLB (`tools/fbx2glb.mjs`). Depois aplica `gltf-transform prune`, `dedup` e `meshopt`, redimensiona as texturas para 1024 px em JPG e converte os áudios WAV para OGG Vorbis.
2. `tools/strip-anims.mjs` remove dos personagens as animações que o jogo não usa, reamostra o que sobra e recomprime.
3. `tools/import-polyhaven.py` baixa da API do Poly Haven as texturas `ph_*` (1k; o AO é multiplicado na cor, e os conjuntos tingíveis viram cinza) e os céus (HDR 4k → exposição automática, Reinhard, sRGB; JPG 4096, 2048 e 512 px; posição do sol e cor do horizonte em `skies/skies.json`).
4. `tools/validate-assets.mjs --write` gera o manifesto e falha se faltar um arquivo ou uma licença.
5. Em tempo de execução, `Assets` carrega os GLBs com `MeshoptDecoder`, guarda em cache e clona com `SkeletonUtils` os modelos com rig. Os props repetidos viram `InstancedMesh`.

## Limitações conhecidas dos assets

- **Sem KTX2:** o encoder Basis/`toktx` não estava disponível; as texturas são JPG.
- **Personagens low-poly estilizados** (Quaternius). O jogo não tem modelos realistas de alta resolução.
- **Armas:** as do pacote sci-fi foram repintadas para tons militares, mas o desenho continua levemente futurista.
- **Animações de terceira pessoa:** vêm do pacote (andar, correr, lateral, morte, dano, interagir). Mira, agachamento, empunhadura com as duas mãos, recarga e arremesso são procedurais (IK). Não existe animação gravada de recarga em terceira pessoa.
- **Primeira pessoa:** recarga, inspeção, arremesso e facada são animações procedurais.
- **Vozes:** sem dublagem; há legendas e síntese de voz do navegador.
