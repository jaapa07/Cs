# Progresso

Estado do projeto ao fim desta sessão de desenvolvimento, por fase do prompt mestre.

| Fase | Situação | Observações |
|---|---|---|
| 1. Inicialização, dependências e arquitetura | ✅ concluída | Vite, three, three-mesh-bvh, recast-navigation, Vitest e Playwright; `package-lock.json` incluído |
| 2. Motor gráfico, física e controlador FPS | ✅ concluída | Renderizador com sombras, céu físico, SMAA, bloom e GTAO por preset; colisão BVH; movimento estilo FPS clássico; viewmodel com braços em IK |
| 3. Combate, arsenal e equipamentos | ✅ concluída | 13 armas, 9 equipamentos, recuo em padrão, penetração em paredes, hitboxes por osso, granadas com física |
| 4. IA e regras de partida | ✅ concluída | Percepção, Behavior Tree, navmesh, 5 dificuldades, economia, coordenação tática |
| 5. Assets, personagens, animações e cenários | ✅ concluída, com limitações | Assets CC0 reais (ver ASSET_REPORT.md), texturas e céus do Poly Haven. Sem KTX2. Recarga e arremesso em 3ª pessoa são procedurais (IK), não gravados |
| 6. Modos competitivos e treino | ✅ concluída | Bomba competitivo e casual, mata-mata em equipe e livre, 3 arenas, treino de mira |
| 7. Campanha | ✅ concluída | 8 missões em JSON com objetivos, gatilhos, diálogos, checkpoints, estrelas, chefe, furtividade e escolta |
| 8. Interface, áudio e progressão | ✅ concluída | Menus completos, HUD, compra, placar, pausa, resultados; áudio 3D; XP, níveis, skins, conquistas, histórico |
| 9. Otimização e testes | ✅ concluída | Draw calls caíram de ~1600 para ~500 (Usina); 48 testes unitários e 21 testes de navegador (ver TEST_REPORT.md) |
| 10. Polimento e entrega | ✅ concluída | README, relatórios, capturas em `docs/screenshots`, miniaturas dos mapas renderizadas |
| Extra: celular | ✅ concluída | Controles de toque, HUD compacto, preset automático, tela cheia em paisagem |

## Pendências e próximos passos sugeridos

1. **Medir desempenho em hardware real.** Os números de `docs/perf.json` vêm de um Chrome sem GPU (SwiftShader). As metas de 60 FPS (GPU integrada, preset Médio) e 144 FPS (GPU dedicada) **ainda não foram medidas**. Para medir, abra o jogo, ligue F3 e anote o FPS em cada mapa e preset.
2. **KTX2.** Converter as texturas com `toktx` ou `basisu` e usar o `KTX2Loader`. O binário do KTX-Software baixa do GitHub, mas executar binários baixados e instalar pacotes novos (como `ktx2-encoder`) não foi permitido nesta sessão.
3. **Animações de 3ª pessoa de recarga e arremesso.** ✅ Feitas de forma procedural em `CharacterModel` (IK das mãos: a arma inclina, a mão de apoio vai ao carregador e ao cinto; o braço do arremesso vai para trás da cabeça e lança). Para conferir os quadros: `tools/viewer/anim.html?t=0.4`. Ainda dá para trocar por animações gravadas: o retarget da Universal Animation Library (Quaternius, CC0) não foi possível porque o download (itch.io) e os espelhos no GitHub estavam bloqueados nesta sessão.
4. **Dublagem.** Gravar ou licenciar falas pt-BR para substituir a síntese de voz do navegador.
5. **Mais variedade de texturas.** ✅ Feito com o Poly Haven: 11 conjuntos PBR substituíram as texturas de canvas (contêineres, chapas, madeira, terra, grama, carpete) e 5 céus HDRI substituíram o céu procedural. Para trocar ou acrescentar, edite as listas em `tools/import-polyhaven.py` e rode o script.
6. **Balanceamento fino.** Fazer sessões de jogo humanas em cada dificuldade e ajustar `src/ai/Difficulty.js` e `src/data/weapons.js`.

## Como continuar

```bash
npm install && npm run dev
npm test && npm run validate:assets
npm run build && npm run e2e
```

Para reimportar os assets, clone os espelhos em `../src_assets` e rode `tools/import-assets.sh` e depois `tools/strip-anims.mjs` (ver ASSET_REPORT.md).
