# Relatório de testes

Todos os testes listados aqui **foram executados** nesta sessão: num contêiner Linux, com Node 22 e Google Chrome headless.
O WebGL rodou por software (SwiftShader), porque o ambiente não tem GPU.

## Resumo

| Suíte | Ferramenta | Resultado |
|---|---|---|
| Unitários (`npm test`) | Vitest 5 | **48 de 48 passaram** |
| Validação de assets (`npm run validate:assets`) | script Node | **OK**: nenhum arquivo faltando, nenhum sem licença |
| Navegador (`npm run e2e`) | Playwright 1.65 + Chrome, sobre a build de produção (`vite preview`) | **21 de 21 passaram** na última execução completa (10,0 min) |
| Build de produção (`npm run build`) | Vite 8 | OK |

## Testes unitários (tests/unit)

- **combat.test.js:**
  - multiplicadores de zona; capacete e colete
  - penetração de armadura por arma; armadura insuficiente
  - queda de dano por distância
  - garantias do GDD: Falcão mata com um tiro na cabeça mesmo com capacete; Condor mata com um tiro no peito
  - precisão: parado, correndo, agachado, no ar, luneta
  - explosão da HE e duração do flash
- **economy.test.js:**
  - bônus de derrota escalonado com teto
  - recompensas de vitória; +800 de plant ao perder
  - teto de $16.000; compra sem dinheiro
  - compra dos bots: round de pistola, lado certo, Condor para o awper, lista de armas das arenas
- **data.test.js:**
  - as 13 armas com preço, dano, cadência e pente do GDD; modelos no disco
  - os 9 equipamentos; menu de compra
  - progressão das 5 dificuldades
  - as 8 missões na ordem do GDD, com 7 cenários ou mais
  - referências entre objetivos, grupos, interativos e gatilhos
- **systems.test.js:**
  - armazenamento versionado: migração, dados corrompidos, versão futura, mescla com tipos
  - XP e níveis, skins por nível, conquistas
  - Behavior Tree: seletor e sequência

## Testes de navegador (tests/e2e/game.spec.js)

Cada teste abre o jogo, coleta erros do console, falhas HTTP e exceções, e termina exigindo **zero erros**.

| # | Teste | O que verifica |
|---|---|---|
| 1 | Inicialização e menus | Carrega o menu 3D; navega Partida, Campanha, Treino, Arsenal, Estatísticas (3 abas), Configurações (6 abas) e Créditos com "Voltar"; o manifest lista mais de 200 arquivos |
| 2 | Persistência | Muda qualidade e volume, recarrega a página, confere o `localStorage` |
| 3 | Bomba competitivo | Compra dentro da zona e da fase; menu de compra (B); movimento; colisão contra o muro; disparo com dano real; fim de round por eliminação com pagamento; troca de lados no round 13 ($800, nova facção); 60 s de bots jogando sozinhos com abates; placar (Tab); tela de resultado |
| 4 | Plantar a carga | O jogador planta segurando E no site A (3,2 s); a carga explode em 40 s e a vitória dos Insurgentes vem pela bomba (este teste encontrou e corrigiu um bug de ordem de eventos; ver abaixo) |
| 5–9 | TDM, FFA e arenas (pistolas, facas, snipers) | Morte, renascimento e abates de bots em 3 mapas |
| 10 | Treino de mira | Alvos surgem, acertos contam, fim com precisão e reinício |
| 11–18 | Missões m01–m08 | Cenário carrega sem "ponto inexistente"; diálogos e gatilhos disparam; a cadeia de objetivos vai até o fim (chefe incluso); tela de missão concluída aparece |
| 19 | Checkpoint | Salva no `localStorage` e retoma no objetivo certo |
| 20 | Progressão | Uma partida gera XP, estatísticas, conquista "Batismo de fogo" e entrada no histórico |
| 21 | Celular | Viewport 915×412 com toque; controles visíveis; o analógico move o jogador; o botão de tiro dispara |

As capturas de cada etapa estão em `docs/screenshots/`. Há 30 imagens: menus, partida, compra, placar, resultado, carga plantada, todos os modos, todas as missões, celular.

### Falhas encontradas pelos testes e corrigidas

1. **Bomba:** quando o jogador que plantou morria na própria explosão, o round era dado à Força Tarefa por "eliminação". **Correção:** a explosão encerra o round antes de aplicar o dano.
2. **Menus:** os campos `lobby` e `training` tinham o mesmo nome dos métodos e os escondiam, então os botões "Partida contra bots" e "Treinamento" não abriam. **Correção:** o estado foi renomeado para `lobbyCfg` e `trainCfg`.
3. **Teste de toque:** o evento sintético usava coordenadas fora do botão. Era defeito do teste, que foi corrigido.
4. **Teste da arena de snipers:** com 4 bots "Soldado", um teste não teve nenhum abate em 40 s; aconteceu uma vez e não se repetiu. O teste passou a usar "Veterano" e 60 s.
5. **Missão 4:** a tela final dependia do relógio real, que é lento no SwiftShader. O teste agora avança a simulação.

## Desempenho medido (`tools/measure.py`, `docs/perf.json`)

Medições no ambiente de testes, **sem GPU**. Os tempos de renderização são de software e **não** representam hardware real.

| Métrica | Usina 5v5 | Terminal 8v8 | Favela 5v5 |
|---|---:|---:|---:|
| CPU da simulação (média / p95), ms por quadro | 1,23 / 2,1 | 2,12 / 3,3 | 1,20 / 2,0 |
| Draw calls (com sombras) | 493 | 722 | 588 |
| Triângulos | 241 mil | 366 mil | 316 mil |
| Carregamento do mapa (s, SwiftShader) | 9,6 | 4,2 | 4,0 |

Outras medições:

- **Primeiro carregamento** (até o menu, com o diorama 3D): **7,3 MB**. A meta era menos de 15 MB.
- **Vazamento de memória:** depois de 3 partidas seguidas e volta ao menu, o heap JS ficou estável (cerca de 85 MB) e a contagem de geometrias se estabilizou. As texturas em cache (letreiros e mapas já visitados) continuam por projeto.
- **Otimização feita durante os testes:**
  - O FBX convertido gerava um grupo de malha por face. Os grupos foram unidos por material, e os draw calls na Usina caíram de 1605 para cerca de 500.
  - Os vidros quebráveis viraram uma única malha.
  - Props pequenos deixaram de projetar sombra.
  - O descarte de efeitos e personagens foi corrigido.

### O que **não** foi medido

- **FPS em GPU real** (60 FPS no Médio em integrada; 144 FPS em dedicada). O ambiente não tem GPU.
- **Desempenho em celulares reais.** O toque foi testado só com emulação de viewport e eventos de toque no Chrome.
- **Safari e Firefox.** Só o Chrome foi automatizado.

## Build web publicada (`npm run build:web`)

O host de artefatos do Claude não serve arquivos `.glb`. Por isso a versão publicada usa uma build própria, `dist-web/`: cada modelo foi convertido para glTF JSON com o buffer embutido (`tools/glb2json.mjs`), e o carregador pede `*.glb.json`. O código do jogo é o mesmo.

Contra essa build foram executados 8 testes de navegador, e **os 8 passaram** (6,0 min): inicialização e menus, Bomba competitivo, TDM e arena de snipers no Terminal, treino de mira, missões m03 e m08, celular.
Os modelos em JSON ficam cerca de 33% maiores: 30 MB no total, contra 27 MB da `dist/`.

## Versão 1.1: tiro, bots e visual (3/12/2026)

Mudanças:
- **Tiro:**
  - recuo da arma com molas (volta com leve ultrapassagem) e "coice" de FOV;
  - clarão no cano em primeira pessoa, com luz que ilumina mãos e arma;
  - cápsulas ejetadas;
  - impactos com lascas, faíscas e luz no metal;
  - som em camadas: grave, estalo, mecanismo, cauda, reverberação e eco à distância;
  - som de abate confirmado e marcador de acerto animado (amarelo na cabeça);
  - mira "tranca" ao levar tiro, e as bordas da tela ficam vermelhas com vida baixa.
- **Bots:**
  - novo parâmetro `tactics` por dificuldade;
  - procuram cobertura para recarregar ou quando feridos e depois voltam a espiar;
  - param para atirar (contra-strafe);
  - reagem a tiros de inimigos que não estavam vendo.
- **Visual:**
  - gradação de cor (contraste, saturação, split toning, vinheta, granulação);
  - sombras suaves (PCFSoft);
  - bloom ajustado;
  - reflexo do céu reduzido, porque deixava armas e paredes "lavadas";
  - desgaste (roughness) nas armas.

Testes executados nesta versão:
- **Unitários:** 48 de 48 passaram.
- **Validação de assets:** OK.
- **Navegador (Playwright):**
  - todos os testes da suíte passaram, contra a build de produção, em duas execuções;
  - na primeira, 8 de 8 passaram (5,3 min);
  - na segunda, 14 de 14 passaram (5,4 min);
  - o teste do Bomba competitivo entrou nos dois filtros e rodou duas vezes.

Não medido: o FPS em GPU real continua sem medição, pelo mesmo motivo de antes.
