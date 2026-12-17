DAMA OFFLINE — PWA

Conteúdo:
- index.html: jogo completo.
- manifest.json: configuração para instalação como PWA.
- sw.js: cache offline.
- ícones PNG: ícones de instalação.

COMO USAR
1. Extraia todos os arquivos mantendo-os na mesma pasta.
2. Publique a pasta em um endereço HTTPS (por exemplo, GitHub Pages ou Firebase Hosting).
   Para testar no computador, use um servidor local; abrir index.html como arquivo pode
   permitir jogar, mas não habilita a instalação PWA nem o cache offline.
3. Abra o endereço uma vez com internet. Aguarde o carregamento e escolha "Instalar app"
   ou "Adicionar à tela inicial" no menu do navegador.
4. Depois disso, o jogo abre sem internet.

REGRAS E RECURSOS
- Tabuleiro 8x8, peças vermelhas contra peças pretas.
- Capturas obrigatórias e damas com movimento longo na diagonal.
- IA com quatro níveis: Fácil, Médio, Difícil e Mestre.
- Ranking e estatísticas locais no aparelho (localStorage).
- Quatro temas de fundo e botão de dica/desfazer.
- Não usa servidor, conta ou banco de dados.

Observação: esta é uma primeira versão jogável. O ranking é individual/local, não é um ranking
online entre aparelhos. O modo offline depende do primeiro acesso para o navegador armazenar
os arquivos no cache.

ATUALIZAÇÃO v2 — PERSONALIZAÇÃO E PROGRESSÃO
- Loja local com skins Clássica, Prata, Ouro, Neon e Gelo.
- Moedas recebidas ao terminar partidas; vitórias dão mais moedas.
- Skins compradas ficam desbloqueadas e podem ser equipadas.
- Temas de fundo adicionais: Espaço, Aurora e Noite azul.
- Trilha instrumental original sintetizada localmente (sem arquivos externos), ativada pelo botão Música.
- Efeitos sonoros opcionais para movimentos e capturas.
- Pontuação acumulada e ranking local ordenado por pontos.
- A loja, saldo, skin equipada e progressão ficam salvos neste aparelho.

O ranking continua local ao dispositivo; não é uma classificação mundial/online.

ATUALIZAÇÃO V3 — TRILHA SONORA
- Seletor com três trilhas instrumentais originais: Fantasia épica, Synth épico e Estratégia tranquila.
- A música é sintetizada pelo navegador com Web Audio, sem downloads externos, e funciona offline.
- Os estilos evocam atmosferas gerais; não incluem gravações nem melodias de Game of Thrones ou The Final Countdown, que são obras protegidas por direitos autorais.
- A faixa escolhida fica salva no aparelho.

CORREÇÃO v3.1 — DAMAS E CAPTURAS MÚLTIPLAS
- Ao promover uma peça a dama, ela pode continuar sendo selecionada e movimentada nas diagonais.
- Capturas são obrigatórias. Se, após comer uma peça, a mesma peça puder capturar outra, a jogada continua sem passar a vez.
- A regra de captura em sequência também vale para a IA. Durante a sequência, é obrigatório continuar com a mesma peça.
- O botão Desfazer restaura também o estado de uma sequência de captura.


CORREÇÃO V4 — REGRAS E IDENTIDADE DAS PEÇAS
- Corrigida a identificação do lado após a promoção: a dama vermelha permanece vermelha e a dama preta permanece preta.
- As skins escolhidas pelo jogador são aplicadas somente às peças do jogador, preservando a distinção visual do adversário.
- Peças comuns capturam somente saltando para a casa imediatamente seguinte à peça adversária (não podem escolher casas mais distantes).
- Capturas são obrigatórias e, entre as sequências possíveis, o jogo exige a que capture o maior número de peças.
- A IA avalia a sequência de captura como parte da mesma jogada, sem entregar indevidamente a vez entre capturas.
- Desfazer restaura a jogada completa, inclusive quando houve captura múltipla.


CORREÇÃO V5
- Dica respeita a captura em sequência; Nova partida cancela a jogada pendente da IA.
- Empate só após 20 lances de cada lado com damas, sem captura.
- Promoção apenas ao terminar o lance na última linha; capturadas saem ao fim da sequência.
- Skins corrigidas; partida salva no aparelho.
- Desfazer desativado após o fim; pontos usam o menor nível da partida.
- Ranking mostra as 10 melhores partidas (o ranking antigo recomeça).
