# Decisões técnicas

Escolhas feitas para resolver ambiguidades do GDD ou limitações do ambiente. Quando uma decisão se afasta do GDD ou do prompt mestre, o motivo está escrito.

## Motor e renderização

- **WebGL2 em vez de WebGPU.** O `WebGPURenderer` do three.js ainda exige outro pipeline de materiais e pós-processamento (TSL), e o ambiente de testes só oferece WebGL por software (SwiftShader). Ficou WebGL2 com `EffectComposer` e as passadas nativas do three.js: SMAA, UnrealBloom, GTAO e OutputPass.
- **Pós-processamento sem a biblioteca `postprocessing` (pmndrs).** As passadas nativas do three.js cobrem os presets do GDD e evitam mais uma dependência.
- **Céus HDRI do Poly Haven** (versões "pure sky", só céu), pré-convertidos para JPG equiretangular, em vez de `.hdr`: um 4k de 18 MB vira um JPG de 0,1 a 0,4 MB. O fundo é de 4096 px nos presets Alto e Ultra e de 2048 px nos outros e no celular. A luz ambiente (PMREM) sai de uma versão de 512 px, o que deixa o carregamento rápido. O sol continua sendo a luz direcional do mapa: o panorama é girado (`backgroundRotation`/`environmentRotation`) para o sol da foto ficar no azimute dela. A névoa assume a cor do horizonte do panorama, e a metade de baixo do panorama tem essa mesma cor. Se o arquivo falhar, volta o céu físico procedural (`Sky`).
- **Chão de fundo** (`outer` em cada mapa): planos grandes, sem colisão, fora da área jogável (terra, grama, asfalto, concreto ou mar), para o mapa não flutuar no vazio. Uma cópia do material esmaece o plano até a cor da névoa antes da distância de desenho, para a borda cortada não aparecer.
- **Radar sem plano de recorte global:** a câmera ortográfica do radar fica na altura de corte olhando para baixo. O plano de recorte global usado antes podia continuar valendo na renderização seguinte quando o fundo da cena mudava, e cortava tudo que estava perto da câmera.
- **Sombra do sol que acompanha a câmera.** O frustum é encaixado em texels para não tremer. O tamanho do mapa de sombra depende do preset: desligado no Baixo, 1024, 2048 ou 4096.
- **Primeira pessoa numa cena separada** (`vmScene`, FOV 62°), renderizada depois do mundo com o depth limpo, para a arma não atravessar paredes. Os braços são a malha real do personagem com rig, com o tronco cortado por um plano de recorte. As mãos chegam à empunhadura por IK de dois ossos.
- **Armas longas no viewmodel em escala 0,55**, como em FPS comerciais. Em tamanho real, a coronha ocuparia metade da tela.

## Física e colisão

- **three-mesh-bvh no lugar do Rapier.** Toda a geometria sólida do mapa vira um BVH único. O personagem é uma cápsula resolvida por `shapecast`, com subpassos, colagem ao chão em rampas e checagem de teto ao levantar. Esse é o controlador de referência da própria three-mesh-bvh. Assim se evita um segundo mundo físico (WASM) para algo que é só movimento de personagem, e o mesmo BVH responde aos tiros (raycast), à linha de visão da IA e à oclusão sonora.
- **Escadas têm uma rampa de colisão invisível** sob os degraus visuais. O movimento fica suave e o navmesh liga os andares.
- **A superfície fica gravada em cada vértice do BVH** (concreto, metal, madeira…). Ela decide o som do passo, as partículas e marcas de impacto e o quanto um tiro atravessa paredes.

## Combate

- **Hitscan com dispersão e recuo em padrão fixo.** Metade do recuo desvia a bala e metade empurra a câmera, como no GDD §7.2.
- **Penetração:** quando a bala atinge uma parede, um segundo raio a partir do lado de dentro mede a espessura. O poder restante é `PENETRATION[superfície]^(espessura/0,1 m)`, ajustado pela penetração de armadura da arma. São até 3 paredes por bala. Corpos também absorvem 45%.
- **Hitboxes são cápsulas presas aos ossos** (cabeça, tronco, estômago, braços, pernas). Por isso agachar e correr mudam onde é possível acertar.
- **Faca:** golpe leve 40, forte 65, e o dobro pelas costas.

## IA

- **Percepção honesta.** Os bots só sabem o que veem (cone de visão por dificuldade, linha de visada no BVH, fumaça e flash bloqueiam) e o que ouvem (raio de ruído × audição por dificuldade). Também recebem informação dos colegas pelo "rádio", e essa memória expira. Nenhum bot lê diretamente a posição do jogador.
- **Behavior Tree**, nesta ordem de prioridade: cego por flash → combate → compra → tarefa urgente → investigar → tarefa → patrulha. Um coordenador de time no modo Bomba cria o plano do round (rush, padrão, divisão ou lento; site alvo; posições de defesa, pós-plant e retomada) a partir dos pontos táticos de cada mapa.
- **Navegação** com Recast/Detour (`recast-navigation`). O navmesh é gerado no carregamento a partir do BVH. Se a geração falhar, o bot anda em linha reta, e isso fica registrado no console.
- **Mira humanizada:** mola exponencial com ruído suave que diminui enquanto o bot acompanha o alvo, compensação parcial do recuo e rajadas controladas a longa distância.
- **Yuka não foi usado.** A BT própria, o Detour e o steering simples cobriram o que o GDD pede.

## Assets

- **Os sites oficiais de assets estavam bloqueados** (proxy de rede). Foram usados espelhos públicos no GitHub, com a licença CC0 conferida em cada um (ver `CREDITS.md`).
- **FBX convertido para GLB em Node** (`tools/fbx2glb.mjs`, FBXLoader + GLTFExporter). Há uma versão corrigida do FBXLoader para o FBX ASCII da Kenney.
- **Compressão meshopt em todos os GLBs.** **KTX2 não foi usado**, porque o encoder `toktx`/Basis não estava disponível. As texturas são JPG de 1024 px, cerca de 11,5 MB no total (ambientCG + Poly Haven).
- **Texturas tingíveis:** chapa ondulada, contêiner e carpete do Poly Haven foram convertidos para cinza com brilho médio fixo, e cada material aplica a própria cor (`color` × `boost`). Assim uma textura só serve para contêineres de todas as cores.
- **Sem LOD por distância:** os modelos já são low-poly (personagens com cerca de 8 mil triângulos). A otimização veio de instanciamento (`InstancedMesh` por malha/material de cada prop), geometria estática unida por material e vidros quebráveis numa única malha. O `BatchedMesh` não foi necessário.
- **Personagens sem as animações não usadas** (`tools/strip-anims.mjs`): ficaram 14 das 24.
- **Granadas, carga e kit modelados por código.** Nenhum pacote CC0 acessível tinha versões realistas.
- **As armas de visual sci-fi do pacote modular** foram repintadas por arma (grafite, oliva, areia) para chegar perto do "militar contemporâneo fictício".

## Jogo

- **Fase de compra:** 15 s, com os primeiros 10 s congelados (GDD §5.1). Ainda dá para comprar nos primeiros 20 s do round, dentro da zona de compra (45 s no casual).
- **Empate:** no competitivo, 12×12 ao fim do round 24 termina em empate.
- **Troca de lados:** placar e economia são trocados ($800), os inventários zerados e os bots trocam de uniforme.
- **Campanha orientada a dados:** cada missão é um JSON com objetivos, grupos de inimigos, interativos, gatilhos, diálogos e checkpoints, interpretado por `CampaignMode`. O GDD pedia "triggers no JSON"; aqui eles também cobrem chefe, furtividade e escolta.
- **Missões 1 e 2** usam o mesmo porto (dia e noite), com rotas, objetivos e inimigos diferentes, como o GDD previa ("Porto (dia)" e "Porto (noite)"). A missão 6 usa a Usina à noite. Ao todo são 7 cenários diferentes nas 8 missões.
- **Vozes:** sem dublagem gravada. O rádio usa legendas e, quando o navegador oferece, a voz sintetizada pt-BR do Web Speech API.

## Celular

- **O mesmo código de jogo serve aos dois:** os controles de toque só alimentam o `Input`, com analógico, teclas simuladas e deltas de mira.
- **No primeiro uso em celular** o jogo escolhe o preset Baixo, FOV 80 e 80% de resolução. Ao começar uma partida pede tela cheia e orientação paisagem quando o navegador permite.
