# Versões

## v1.30.0

Instalar e jogar agora funciona como no Draft 100.

- **Um .exe só**: na página de versões, o download agora é o **Adivinha-o-Som.exe**, com o jogo inteiro dentro. Dê dois cliques e não precisa extrair nada.
  - Ele se instala em `%LOCALAPPDATA%\Adivinha o Som`, cria o atalho "Adivinha o Som" na Área de Trabalho e no Menu Iniciar e pergunta: **1** = anfitrião ou **2** = amigo.
  - No anfitrião, ele libera o jogo no Firewall em todas as redes, inclusive a do Radmin. Também pergunta se a sala abre sozinha quando o Windows ligar (minimizada, sem abrir o navegador). Para mudar depois: Menu Iniciar > "Adivinha o Som - iniciar com o Windows".
  - Rodar um Adivinha-o-Som.exe mais novo atualiza a instalação e mantém o atalho, a escolha de anfitrião ou amigo e as contas.
- **Amigos**: o atalho fica procurando a sala do anfitrião e abre o navegador sozinho quando acha. Se o amigo abrir antes do anfitrião, a janela espera.
- **Atualização sem derrubar partida**: o anfitrião confere se tem versão nova ao abrir e, enquanto a sala está aberta, a cada 30 minutos. Ele só troca quando ninguém está jogando: sala parada há 10 minutos, ou no menu/fim de jogo há 2 minutos. Depois a sala se reabre sozinha, minimizada.
- **Página recarrega sozinha**: quem está com o jogo aberto no navegador vê "O jogo foi atualizado. Recarregando…" quando o anfitrião atualiza.
- **Fechar Adivinha o Som.bat**: fecha o jogo que ficou aberto, mesmo minimizado. Serve para quando a instalação reclamar que o jogo está aberto.
- Quem já tem a pasta do jogo (o jeito antigo) continua igual. Na primeira vez que abrir, o anfitrião só ganha a pergunta de abrir com o Windows. O "Entrar no Adivinha o Som.cmd" continua funcionando para quem já tem.

## v1.29.0

- **Agora é NA MOSCA**: nome, logo e ícone novos. O símbolo junta disco de vinil, alvo e uma onda sonora que acerta o centro. Os arquivos e a atualização automática continuam com o nome antigo, então nada muda para quem já instalou e ninguém perde o progresso.
- **Cores novas**: grafite esverdeado com o verde-limão só no que importa (botão principal, seleção, progresso e pontos). O tema claro também foi refeito.
- **Menu lateral no PC e barra de baixo no celular**: Início, Adivinhar, Batalha de capas, Modo infinito e Personagens sempre à mão, com o seu personagem, nível e XP no canto.
- **Tela Início**: modos em cards grandes, botão para repetir a última configuração, sua progressão, atividades recentes e o estado da sala. Quando a partida começa, quem está no Início vai direto para ela.
- **Personagens com cara de 3D**: o boneco ganhou luz, sombra e relevo em todas as peças (rosto, cabelo, roupa, acessórios e efeitos), fica num medalhão com brilho de vidro e, no perfil, num palco com luz e sombra no chão. Todas as peças, cores, molduras e efeitos continuam os mesmos.
- **Aba Personagens nova**: seu perfil em destaque (liga, nível, XP, partidas, vitórias, acertos e precisão), ranking com pódio dos três primeiros e "Como ganhar XP" num bloco que abre e fecha.
- **Criador de personagem**: o boneco fica grande no palco ao lado (no PC ele fica parado enquanto você rola as peças), as abas de personalização vêm primeiro e as estatísticas depois.
- **Muito mais efeitos e personalização**: 12 efeitos novos (Pulso, Confete, Vinil girando, Equalizador, Fumaça de palco, Na Mosca, Neve, Bolhas, Laser, Holofote, Cometas e Halo divino), 6 fundos novos (Alvo, Synthwave, Praia, Discoteca, Chuva neon e Arena lotada) e 4 molduras novas (Vinil, Na Mosca, Elétrica e Aurora), liberados ao longo dos níveis 5 a 96.
- **Fundo personalizado** (nível 8): escolha duas cores quaisquer e o estilo (vertical, diagonal, radial, giro, listras ou metade).
- **Cor dos efeitos**: os efeitos novos e Brilho, Neon e Ondas sonoras podem ganhar a cor que você quiser, ou ficar na cor original.
- **Cor livre** (nível 15): em toda linha de cor (pele, cabelo, barba, roupa, chapéu, fundo e efeito) aparece um seletor para escolher qualquer cor, além das cores prontas.
- Os efeitos e fundos que já existiam e os personagens salvos continuam iguais. A aba "Fundo e efeitos" virou duas: "Fundo" e "Efeitos e moldura".
- **Menu durante a partida**: tocar em outro modo no meio de uma partida volta para ela em vez de trocar o modo pela metade.

## v1.28.3

- **Entrar na conta não apaga mais o que você digitou**: a tela de entrada se atualizava sozinha a cada poucos segundos, apagava o @usuário e a senha e tirava o cursor do campo no meio da digitação. Por isso o navegador achava que o login tinha sido enviado e oferecia "Salvar senha?" do nada. Agora os campos ficam como estão, com o cursor no lugar, até você apertar Entrar ou Criar conta. Vale também para a senha pedida na lista de jogadores.

## v1.28.2

- **O .zip da versão volta a mostrar todos os arquivos no Windows**: o zip era montado no Linux. Aberto no Explorador do Windows, ele mostrava só as pastas e o `.exe`, e escondia o `index.html`, os `.bat`, o `.cmd` e o resto. Agora o zip sai no formato do Windows. A atualização automática não era afetada.
- **O `.cmd` no computador do anfitrião abre a sala direto**: antes, aberto no PC de quem tem o jogo, ele ficava procurando a sala. Se você apertasse A, ele baixava outra cópia do jogo, sem as suas contas, e abria outra janela. Agora ele reconhece a pasta do jogo, abre a sua sala na mesma janela e o navegador entra nela.
  - Ele acha a pasta quando está dentro dela, pelo atalho "Adivinha o Som" da área de trabalho ou pelo aviso que o `Adivinha o Som.exe` deixa a cada abertura.
  - O A também passou a usar a pasta do jogo deste computador, quando ela existe.

## v1.28.1

- **O campo do chute não perde mais o foco**: a tela se redesenhava sozinha (relógio, sala na rede, nitidez da capa) e o campo de digitar saía do lugar no meio da palavra. Agora quem está digitando continua no campo, com o cursor onde estava.
- **O campo do chute fica sempre selecionado** na hora de chutar, mesmo antes de começar a escrever e depois de apertar Pausar ou Do começo. Vale em todos os modos e no Infinito. No celular ele não abre o teclado sozinho.

## v1.28.0

- **Capa do álbum: pausou a música, pausa a nitidez**: a capa só vai clareando enquanto a música toca. Pausou, ela para e aparece "pausado com a música". Continuou, ela volta de onde parou.
- **Pontos pela nitidez**: quanto mais pixelada a capa no acerto, mais pontos. Vale de 5 pontos (bem pixelada) até 1 ponto (já nítida). A tela mostra quanto vale agora, e o resultado mostra com qual nitidez você acertou. O mesmo vale para a foto do artista.

## v1.27.2

- **Entrar fica igual ao Draft 100**: a janela dos amigos fica procurando a sala sozinha, sem apertar Enter, e o navegador abre assim que o anfitrião abrir o jogo. Ela lembra de conferir o Radmin VPN.
  - **A**: ser você o anfitrião desta vez. Pelo `.cmd`, na primeira vez ele baixa o jogo e depois abre a sala.
  - **I**: digitar o IP do anfitrião no Radmin, se a busca não achar.
- **O dono vira anfitrião sozinho**: o `Adivinha o Som.exe` confere em uns segundos se alguém já abriu a sala. Se ninguém abriu, a sala abre ali. Se já tem sala aberta, ele só abre o navegador nela.

## v1.27.1

- **Sem pergunta de host ou convidado**: a pasta do jogo é sempre do host (o dono). O `Adivinha o Som.exe` abre a sala direto, sem perguntar nada.
- **Os amigos têm só o `Entrar no Adivinha o Som.cmd`**: ele vem na pasta do jogo e em cada release. Dois cliques e ele baixa a última versão do jogo de entrar, acha a sala do host pelo Radmin VPN e abre no navegador. Sem o host aberto, a janela espera e tenta de novo.
- Quem escolheu "convidado" na v1.27.0 continua convidado. Se foi sem querer, aperte **H** na janela de procurar a sala, ou apague `dados\papel.txt`.

## v1.27.0

- **O dono é sempre o host**: na primeira vez, o Adivinha o Som pergunta se o computador é do **host** (dono da sala) ou de um **convidado**, e guarda a resposta em `dados\papel.txt`.
  - O host abre a sala como antes.
  - O convidado nunca abre sala própria: o app confere se tem versão nova, acha a sala do host sozinho pelo Radmin VPN e abre no navegador. Se o host ainda não abriu o jogo, a janela espera e tenta de novo (ou aceita o IP do host no Radmin). O convidado também não precisa mais aceitar o pedido de administrador.
- **Saíram o `Entrar.bat` e o convite "Entrar no jogo (mande para os amigos).bat"**: o próprio app faz isso agora. Os arquivos antigos são apagados sozinhos, e a pasta do jogo não abre mais no Explorer toda vez que a sala começa.

## v1.26.1

- **Música mais tocada do álbum de verdade**: na batalha de capas (botão Ouvir), no modo Capa do álbum e no Infinito por década, a música de cada álbum agora é a primeira daquele álbum na lista de mais tocadas do artista no Deezer. Antes o jogo usava a "popularidade" de cada faixa do álbum, que às vezes vinha zerada e acabava tocando a primeira faixa.

## v1.26.0

- **Saiu a opção "Tocar o som neste aparelho"**: o som sempre toca, em todos os modos e para todo mundo da sala.
- **Jogando sozinho a música começa sozinha**: depois de escolher ou sortear a música, ela já toca, sem precisar apertar Tocar. O botão continua lá para pausar e tocar de novo.

## v1.25.0

- **Correção do som**: a opção "Tocar o som neste aparelho" (que ficava salva no aparelho) deixava mudo até quem apertava Tocar. Agora quem toca sempre ouve; a opção só vale para quem acompanha a música do DJ na sala online. A batalha de capas também sempre toca para quem aperta Ouvir.
- **Aviso de volume**: se o volume do jogo estiver em 0%, a tela de tocar avisa e tem o botão "Subir para 100%". Quando a música toca, aparece uma dica de onde conferir o som (volume do jogo, do Windows e aba silenciada).
- **Capa do álbum agora é adivinhar o álbum**: a capa aparece pixelada, a música mais tocada daquele álbum toca de fundo e vale acertar o **nome do álbum**. Na resposta aparecem o álbum, o artista, o ano e a música que estava tocando.

## v1.24.0

- **Você joga como você**: no modo Sozinho, quem está logado já aparece direto com a própria conta (personagem, nome e nível). Sumiram o campo de nome, o seletor de conta e a opção de convidado. Só em **Juntos num aparelho** dá para colocar outras pessoas, com conta ou de convidado.
- **Visual revisado** (com a skill de UI ui-ux-pro-max):
  - As seções voltaram a ser cartões, com cantos arredondados e separação clara.
  - Montar a partida ficou sem buracos entre os blocos.
  - No Infinito, os outros modos (Sobrevive, desafios, Nostalgia, Feat, gênero contra gênero) aparecem em cartões ao lado do jogo principal.
  - O placar mostra etiquetas **DJ** e **Adivinha**, sem pintar as duas linhas de verde.
  - Foco visível no teclado, resposta ao toque nos botões, números do placar e do relógio sem "pular", botões pequenos maiores para o dedo e animações desligadas para quem pede menos movimento no sistema.
- O Spotify continua fora: as regras dele proíbem jogos e quizzes com as músicas de lá, mesmo só no computador.

## v1.23.0

- **Agora é um aplicativo: `Adivinha o Som.exe`**, com logo novo (disco verde-limão com um "?"). Na primeira vez que abre, ele cria o atalho **Adivinha o Som** na área de trabalho e no menu Iniciar. Ele faz o mesmo que o Jogar.bat: confere a atualização, libera a rede na primeira vez e abre a sala. Na atualização, o .exe em uso vira `Adivinha o Som.exe.antigo` e o novo entra no lugar. O `Jogar.bat` continua funcionando e só abre o .exe.
- **Capa do álbum com música**: a música toca enquanto a capa vai ficando nítida (antes era sem som). Tem botão para pausar e continuar.
- **Batalha de capas**: com a chave do YouTube em Ajustes, dá para escolher que a música de cada capa toque inteira pelo YouTube em vez da prévia de 30s do Deezer.
- **Saíram**: o modo Só o instrumental, a sala "Mesma sala, com celulares" (quem estava nela passa para Online) e o botão de baixar o convite.
- **Visual**: listas de opção no tema escuro do jogo (sem o azul do Windows), com seta e marcação da opção escolhida; logo novo no topo e no ícone.

## v1.22.2

- **Correção da atualização que não acontecia** ("Sem internet ou GitHub fora do ar"): o jogo aberto no navegador consultava a API do GitHub para avisar de versão nova, e cada aparelho aberto na mesma internet gastava uma das 60 consultas por hora que o GitHub permite. Com várias partidas e aparelhos, o limite acabava e o Jogar.bat ficava sem conseguir conferir. Agora o aviso de versão nova lê um arquivo simples do GitHub, que não tem esse limite.

## v1.22.1

- **Atualização automática mais confiável** (Jogar.bat):
  - Se a consulta à API do GitHub falhar (por exemplo, pelo limite de 60 consultas por hora da mesma internet), o jogo confere a versão direto na página de versões do GitHub e atualiza do mesmo jeito.
  - Se o jogo já estiver aberto em outra janela preta, agora a janela avisa claramente que tem versão nova e pede para fechar todas as janelas do jogo e abrir de novo. Antes ela só pulava a atualização.
  - A janela mostra qual versão você tem e o motivo quando não dá para conferir.

## v1.22.0

- **Nostalgia** (aba Infinito, com Deezer): escolha a década (anos 70 a 2020) e só tocam músicas lançadas nela, dos gêneros marcados. Na revelação aparece o ano.
- **Quem faz o feat?** (aba Infinito, com Deezer): toca uma música com participação; você vê o nome dela e o artista principal e tem que dizer quem participa. Mesmos trechos de 1 a 5 segundos.
- **Discografia contra discografia**: na Batalha de capas por artista, colocando 2 ou mais artistas, o fim mostra o placar de cada discografia (nota média pela colocação de cada lançamento, para quem tem mais álbuns não sair na frente só por isso).

## v1.21.0

- **Eventos**: a aba Infinito mostra os eventos ativos (com data de fim, gêneros, dificuldade e XP extra). O primeiro é o **Especial de Fim de Ano** (até 06/01, hits mais tocados, XP em dobro). Os eventos ficam em `src/eventos.js`: evento novo é só uma entrada nova nesse arquivo, e o jogo busca a versão mais nova no GitHub ao abrir (sem internet, usa a cópia que veio no zip).
- **Desafio da semana**: 10 músicas, as mesmas para todo mundo de segunda a domingo. Terminar dá +80 XP uma vez por semana. Entra nos recordes e no histórico.
- **Gênero contra gênero**: escolha dois gêneros e jogue 10 músicas alternando entre eles. No fim, o jogo mostra em qual você mandou melhor.
- Por dentro: o Infinito agora aceita opções (evento, semana, gêneros), então variantes novas entram como configuração, sem código novo para cada uma.

## v1.20.0

- **Palco da música**: na hora de tocar, aparece um disco com a capa escondida que gira e uma onda que dança enquanto a música toca (no aparelho do DJ e no de quem adivinha). Para quando pausa ou quando o DJ abafa.
- **Pódio no fim da partida**: os 3 primeiros no pódio, com coroa para quem venceu, e o **MVP da partida** (quem mais acertou; desempata quem acertou mais de primeira).
- **Lobby mais vivo**: nas salas com login, os bonecos de quem entrou aparecem em destaque no topo e cada linha mostra se a pessoa está **conectada** ou **fora da sala**.
- Quem prefere menos movimento (configuração do sistema) vê tudo sem animação.

## v1.19.0

- **Duelo 1x1**: com 2 jogadores, "Quem ganha" tem a opção Duelo (melhor de 3, 5, 7 ou 9). Os dois adivinham o mesmo número de vezes, o placar do duelo aparece na tela da vez e, se um abrir vantagem que o outro não alcança mais, o duelo acaba antes.
- **Morte súbita**: partida por rodadas (ou duelo) que termina empatada no topo ganha mais uma volta para cada um, até alguém passar na frente (no máximo 5 voltas extras).
- **Confrontos e rival**: cada partida entre contas conta vitória, derrota ou empate contra cada adversário. No perfil aparece o seu maior rival e a tabela de confrontos.
- **Estatísticas por gênero**: no perfil, a porcentagem de acerto em cada gênero (partidas, Infinito e Sobrevive) e o seu ponto forte, a partir de 5 músicas no gênero.

## v1.18.0

- **Sobrevive ao Som** (na aba Infinito): músicas sem fim e 3 vidas. Uma chance por música: errou, pulou ou o tempo acabou, perde uma vida. O tempo começa em 20s e encurta a cada 3 acertos (até 8s). A cada 10 acertos ganha uma vida (até 5). Quanto mais rápido, mais pontos. Usa os gêneros e a dificuldade do Infinito (XP ×1, ×1,5 ou ×2) e tem recorde próprio.
- **Replay da partida**: no fim da partida dá para rever cada rodada (música, artista, quem foi DJ, quem adivinhou e se acertou). As partidas e as sessões do Sobrevive ficam com o replay no histórico, na aba Personagens.
- **Fim de partida novo**: botões **Jogar de novo** (mesma turma e mesmas regras) e **Voltar ao menu**, para todo mundo que está jogando, inclusive pelo celular. O XP, os níveis, os títulos e os itens liberados aparecem num bloco de **Prêmios da partida** para cada jogador, no lugar dos avisos que apareciam embaixo da tela.
- **Lista do DJ das mais ouvidas para as menos**: no Deezer pela popularidade da música, e no YouTube pelos mais vistos, com a posição de cada uma ao lado do nome.

## v1.17.0

- **Conta obrigatória na primeira vez**: quem abre o jogo pela sala já cai na tela de Entrar ou Criar conta. O aparelho continua conectado nas próximas vezes (até tocar em Sair).
- **Cada um entra na sala com a própria conta**: em "Mesma sala, com celulares" e "Online", quem entra na conta aparece sozinho na lista, com nome, personagem e nível. Acabou o "Sou eu" e o seletor de conta nessas salas.
- **Quem hospeda não mexe nas escolhas dos outros**: nome e personagem vêm da conta, e o artista cada um escolhe no próprio aparelho. Quem hospeda cuida do modo, das regras e da ordem, e pode tirar alguém da sala (a pessoa pode pedir para entrar de novo).
- **Sem "Passe o celular" nas salas em rede**: essa frase aparece só em "Juntos num aparelho". Na rede, o DJ vê "Você é o DJ" e quem adivinha vê que é a vez dele.
- **"Desistir e ver a resposta" só para quem adivinha**: o DJ que escolheu a música não vê mais esse botão. Quem adivinha agora pode desistir pelo próprio celular.
- **Sugestões só ao digitar**: no chute e no infinito, a lista de músicas e artistas aparece só depois de 2 letras, com no máximo 8 opções filtradas (setas e Enter funcionam).
- **Tela larga no PC**: no computador o jogo usa a largura da tela (configuração em duas colunas), em vez de parecer um celular esticado.
- **Dificuldade no Infinito**: Fácil (só as mais famosas dos artistas mais conhecidos, XP ×1), Médio (mistura sucessos e menos tocadas, XP ×1,5) e Difícil (só as que pouca gente ouviu, XP ×2). Vale para Deezer e YouTube; na pasta de músicas toca tudo.
- **Corrigido**: a cor de pele (e as outras partes) do personagem não mudava quando o perfil tinha sido criado no PC de quem hospeda.

## v1.16.0

- **Contas com usuário e senha**, salvas no PC de quem hospeda (`dados\contas.json`). Na aba Personagens: Entrar ou Criar conta. A senha não fica guardada: só um código embaralhado (PBKDF2), que não dá para desfazer.
- **Ranking só com contas**: ninguém mais vira personagem no ranking só por jogar com um nome novo. Jogador sem conta joga normal, mas não ganha XP.
- **Cada um mexe só na sua conta**: o XP e o boneco de uma conta só mudam pelo aparelho que entrou nela. Na sala, cada um liga a sua linha à própria conta. Quem hospeda pode ligar uma linha a outra conta só digitando a senha dela.
- Quem hospeda pode apagar uma conta (no perfil, "Apagar").
- Muitas senhas erradas seguidas: espera de um minuto.
- Abrindo o `index.html` direto (sem o Jogar.bat), os personagens continuam como antes, só neste aparelho.

## v1.15.0

- **Desafio do dia** (na aba Infinito): as mesmas 5 músicas para todo mundo no mesmo dia, de todos os gêneros. Terminar dá +30 XP uma vez por dia; dá para jogar de novo como treino.
- **Recordes** na aba Personagens: maior sequência nas partidas e no infinito, mais acertos com 1 segundo, mais vitórias, maior placar numa partida, melhor sessão no infinito e melhor desafio do dia.
- **Histórico**: as últimas partidas, batalhas, sessões do infinito e desafios ficam listados (neste aparelho).
- **XP mais justo**:
  - Só pular até o fim no infinito não dá XP.
  - Acertar uma música que já saiu nas últimas 24 horas não dá XP de acerto.
  - Cada personagem ganha no máximo 1.500 XP por dia (fora os bônus do dia). O XP que já foi ganho continua.

## v1.14.0

- **Atualização com backup**: antes de trocar os arquivos, o Jogar.bat guarda a versão atual em `backup\v<versão>` (as 2 últimas ficam).
- **Volta sozinho se der errado**: se a cópia falhar ou a versão nova não ficar completa, ele restaura a anterior e abre o jogo normalmente.
- **Não atualiza no meio da partida**: se já tem uma sala do jogo aberta no PC, a atualização fica para a próxima vez.
- **Voltar-versao.bat** (novo): volta para a versão anterior com dois cliques e pausa a atualização automática até você apagar o `nao-atualizar.txt`.
- **Backup dos personagens**: no PC de quem hospeda, os personagens e o XP também ficam em `dados\personagens.json`, na pasta do jogo. Abriu em outro navegador ou limpou o histórico? Eles voltam sozinhos. Na aba Personagens dá para baixar e restaurar um arquivo de backup (funciona até sem servidor).
- Convidados não conseguem ler o backup nem a pasta `backup` pela rede.
- A primeira atualização com backup é a que sai da v1.14.0 para a próxima. A troca da v1.13.0 para a v1.14.0 ainda usa o atualizador antigo.

## v1.13.0

- **Batalha por gênero sem misturar**: o jogo confere o gênero de cada lançamento no Deezer. Álbum marcado como funk não entra numa batalha de trap (e o contrário também), e o mesmo vale para sertanejo, pagode, gospel e forró. Saíram das listas de trap os artistas que são mais funk (MC Poze do Rodo e MC Cabelinho).
- Continua valendo: só entram lançamentos do próprio artista, não os que ele só participa.
- **YouTube gasta menos cota**: cada busca fica guardada por 7 dias no aparelho. Repetir um artista não gasta nada da cota grátis.
- **Spotify saiu das fontes.** As regras do Spotify para desenvolvedores (seção III da Developer Policy, em vigor desde maio de 2025) proíbem criar jogos e quizzes com as músicas de lá, e o jogo não vai contornar isso. Partidas salvas com Spotify passam para o Deezer. Para a música inteira, use o YouTube ou a pasta de músicas.

## v1.12.0

- **Visual novo**: escuro por padrão, com fundo quase preto, um verde-limão de destaque e títulos com fonte própria. O tema claro continua no botão do topo, e em Ajustes dá para deixar automático.
- Menos caixas: as seções da tela viram blocos abertos separados por uma linha, e só as opções que você toca têm moldura.
- Cantos menores em tudo (botões, campos, cartões) e sem sombras.
- Barra do topo reta, de ponta a ponta, e abas (Adivinhar, Batalha, Infinito, Personagens) com sublinhado.
- Ícones desenhados no lugar de emojis e símbolos: cadeado dos itens bloqueados, tocar, parar, voltar, subir, descer, remover, sortear e baixar convite.
- Corrigido: no celular, os gêneros do modo Infinito deixavam a tela andar para o lado.

## v1.11.0

- **Quatro jeitos de jogar**, escolhidos no começo da tela por quem hospeda:
  - **Sozinho**: você contra o app.
  - **Juntos num aparelho**: todo mundo na mesma tela.
  - **Mesma sala, com celulares**: o PC ligado na caixinha escolhe, toca e controla tudo. Cada um chuta pelo próprio celular, e o celular não toca nem recebe a música.
  - **Online**: cada um na sua casa ouvindo no próprio aparelho. O DJ da vez escolhe e toca; quem hospeda administra.
- **A resposta fica escondida de verdade**: enquanto a música toca, o nome dela não vai para os outros aparelhos. Quem confere os chutes é o computador de quem hospeda.
- **Servidor com permissões**: só o computador que abriu o Jogar.bat grava a sala. Os outros aparelhos mandam pedidos (minha linha, meu chute, meu voto, "próxima vez") e o host confere antes de aplicar. Ninguém consegue mudar a linha, o placar ou as regras dos outros.
- **Voltou o modo "Só o instrumental"**: toca do começo e o DJ aperta "Começou a cantar" quando a voz entra. O ponto fica salvo e na próxima vez para sozinho. Funciona melhor com YouTube ou pasta de músicas, porque a prévia do Deezer começa no meio. Voltou também o título "Mestre do Instrumental".
- Personagem criado num aparelho só pode ser atualizado por esse aparelho (ou por quem é dono da linha dele), e o XP nunca volta para trás.

## v1.10.0

- **Modo Infinito** (aba nova, individual): escolha os gêneros e o jogo toca 1 segundo da música. Não sabe? Pule para 2s, 3s, 4s e 5s. Digite o nome da música; se acertar o artista, ele aparece como dica. As músicas não acabam: pontos, sequência e recorde, e quanto mais rápido acertar, mais XP.
- **Adivinhar digitando**: quem adivinha escreve o nome da música (3 chances) e o app confere sozinho, aceitando acento e letra trocada. Ninguém mais marca "acertou" por conta própria.
- Saiu o modo "Só o instrumental", que não dava para controlar direito com as prévias.
- **Personagens com @usuário**: cada personagem tem um @ só dele (dois "Lucas" viram @lucas e @lucas2). Na lista de jogadores dá para escolher o personagem de cada um. Dá para renomear e apagar personagem.
- O ranking de teste foi apagado. Agora só aparece quem jogou ou foi criado de verdade.
- **XP em tudo** e nível até **100**: tentar, acertar (com bônus de sequência), ser DJ, terminar e vencer partida, votar e terminar batalha, modo infinito e bônus da primeira jogada do dia. Curva nova: rápida no começo e mais longa perto do 100.
- **Ligas** pelo nível: Bronze (10), Prata (25), Ouro (50), Diamante (75) e Lendário (100), com selo colorido no nível e no ranking.
- Mais de 50 itens novos liberados do nível 1 ao 100: cabelos (dreads, franja, puffs, cabelo de fogo...), barba viking, óculos (aviador, monóculo, visor holográfico, olhar laser), roupas (flanela, college, couro, armadura de ouro, manto real), joias (pérolas, cubana, disco de ouro, diamante), fundos (vinil, equalizador, pôr do sol, cidade, show, aurora, cosmos, lendário), efeitos (asas, órbita, fênix) e molduras animadas (pulsar, holográfica, lendária). Peles e cores especiais.
- Aba **Barba** separada, com cor própria (ou igual ao cabelo).
- Sala em rede: **quem hospeda escolhe quantas pessoas, o modo e as regras**. Cada aparelho edita só a sua linha: toca em "Sou eu" e coloca o próprio nome, artista e personagem. Só o aparelho do DJ toca, pausa e escolhe a música, e quem adivinha digita o chute no próprio aparelho.
- A lista de músicas do DJ sempre carrega do artista certo (antes podia aparecer vazia ou da vez anterior).
- **Volume**: botão no topo para ajustar o som do jogo.
- Personagens e modo infinito ajustados para celular.

## v1.9.0

- Aba nova **Personagens**, ao lado de Adivinhar música e Batalha de capas: ranking de XP de todo mundo, criar personagem pelo nome e abrir o perfil de cada um.
- Criador de personagem desenhado (no lugar dos emojis): pele, olhos, boca, barba, 11 cabelos e cores, roupas (moletom, jaqueta, camisa 10, puffer, terno...), chapéus (boné, aba reta, touca, durag, fone, coroa...), óculos, joias (corrente, cravejada, grillz...), fundos, efeitos (fogo, neon, raios, notas) e molduras. Botão "Aleatório".
- Itens liberam por nível (agora até o nível 15) e por título. Os bloqueados mostram o que falta.
- Perfil com estatísticas: acertos, precisão, vitórias, partidas, melhor sequência, vezes de DJ e acertos por modo. 8 títulos novos.
- Jogar sozinho: escolha 1 pessoa. O app sorteia e toca a música (ou a capa) e você tenta adivinhar.
- Modo capa do álbum: as capas são sorteadas só pelo gênero, sem campo de artista e sem lista para escolher. O mesmo vale para o modo foto do artista.

## v1.8.0

- Batalha de capas: escolha entre só álbuns (e EPs), só singles, ou os dois misturados. O jogo confere o número de faixas de cada lançamento no Deezer, porque às vezes um single vem marcado como álbum. Cada capa mostra se é Álbum, EP ou Single.
- Não entram mais lançamentos de outros artistas em que o artista só participa (ex.: um single do MC IG com participação do Borges aparecia como se fosse do Borges, com a capa errada).
- Busca mais justa: pega um lançamento de cada artista por vez, até completar o tamanho escolhido, em vez de lotar de um artista só.
- Mensagem mais clara quando não dá para completar o chaveamento (ele usa 4, 8, 16, 32, 64, 128 ou 256).

## v1.7.0

- Atualização automática: ao abrir o Jogar.bat, o jogo confere a última versão no GitHub e, se tiver uma nova, baixa e troca os arquivos sozinho. A pasta de músicas e as configurações continuam. Sem internet, abre a versão que já está na pasta.
- O download é conferido com o SHA-256 publicado pelo GitHub antes de instalar.
- Aviso de versão nova na tela inicial (para quem abre pelo index.html ou no Mac/Linux).
- Para não atualizar, crie um arquivo "nao-atualizar.txt" na pasta do jogo.

## v1.6.2

- README novo, com ícone, imagens do jogo nos temas claro e escuro, botão de download e passo a passo de instalação, rede e fontes de música.
- Arquivo "LEIA-ME - Como jogar.txt" no .zip, com o passo a passo em texto simples.
- Ícone do jogo na aba do navegador.

## v1.6.1

- Volta para as cores neutras (cinza e branco, ou preto no escuro) com o azul de destaque, e títulos sem serifa. Ficam os cartões arredondados, os botões em pílula, as molduras com as cores da capa e a repescagem.

## v1.6.0

- Visual novo: fundo em tom de papel, cartões arredondados, botões em pílula, títulos com serifa e um laranja de destaque. A barra do topo flutua.
- Botão de tema claro/escuro no topo, e a opção em Ajustes (automático, claro ou escuro).
- Moldura com as cores de cada capa: o app lê as cores do álbum e pinta a moldura e o brilho em volta (batalha, ranking, campeã e tela de resposta).
- Batalha com repescagem (dupla eliminação): quem perde na chave principal vai pra repescagem e só sai depois de perder de novo. A campeã da repescagem enfrenta a da chave principal na grande final, com desempate se precisar. O mata-mata simples continua como opção.
- A cada escolha aparece quem avançou, quem foi pra repescagem e quem foi eliminada (com a colocação).
- Chaveamento completo: chave principal, repescagem e grande final, com o confronto atual destacado.

## v1.5.0
- **Spotify Premium (só no PC de quem hospeda):** conecte sua conta em Ajustes e as músicas tocam inteiras pelo Spotify, nos três modos de áudio e na batalha de capas (capas e música mais famosa do álbum vêm do Spotify). Precisa criar um app grátis no painel de desenvolvedor do Spotify; o passo a passo está em Ajustes. As regras de desenvolvedor do Spotify não permitem jogos, então ele pode desativar a chave do app.
- **Capa do álbum:** sem som; a capa aparece pixelada e vai ficando nítida (sozinha ou no botão "Mais nítido").
- **Foto do artista:** sem som; foto de um artista sorteado do gênero, pixelada. Adivinhe quem é.
- **Videoclipe sem som:** o clipe do YouTube toca mudo e sem o título.
- O `Jogar.bat` agora abre `http://127.0.0.1:8080/` (o endereço que o Spotify exige).

## v1.4.0
- **Visual novo, minimalista:** fundo neutro, uma cor de destaque, linhas finas no lugar de caixas e gradientes, sem emojis decorativos. Segue o tema claro/escuro do aparelho.
- "Configurações" virou "Ajustes".
- Nova turma mantém a configuração da batalha e os personagens.

## v1.3.0
- **Personagens:** cada jogador monta o seu (toque no avatar ao lado do nome): bicho ou personagem, cor, acessório e moldura.
- **Níveis e XP:** acertar (+10), ser DJ (+3), jogar (+5) e vencer (+30). Cada nível libera personagens, acessórios (coroa no nível 8) e molduras (neon, ouro, fogo, arco-íris).
- **Títulos** que aparecem no placar: Ouvido Afiado, Sequência Quente, Mestre do Instrumental, DJ da Galera, Lenda da Festa, Pé Frio e outros. Avisos na tela quando alguém sobe de nível ou ganha título.
- O perfil fica salvo pelo nome do jogador e passa para todos os aparelhos da sala.

## v1.2.0
- **Batalha de capas:** aparecem duas capas de álbum por vez, com a música mais famosa de cada uma (▶ Ouvir). Vocês escolhem qual segue até sobrar a campeã, e no fim sai o ranking completo (1º, 2º, 3º a 4º, 5º a 8º…).
- De **4 a 256 álbuns**, escolhidos **por gênero** (inclui Trap BR e Trap Internacional) ou **por artista** (um ou vários, separados por vírgula).
- Em rede, dá para definir quantas pessoas votam em cada confronto (ganha a maioria) e a música toca em todos os aparelhos.

## v1.1.1
- **Ninguém precisa digitar IP.** O `Jogar.bat` libera a rede sozinho na primeira vez (um pedido de administrador) e cria o arquivo **"Entrar no jogo (mande para os amigos).bat"**. Os amigos dão dois cliques nele e o jogo abre no navegador.
- **`Entrar.bat`** para quem baixou o jogo inteiro: procura o jogo na rede (Wi-Fi ou Radmin VPN) e abre sozinho.
- O convite também pode ser baixado pelo próprio jogo, no computador de quem hospeda.

## v1.1.0
- **Jogar em rede (Wi-Fi, cabo ou Radmin VPN):** `Jogar.bat` abre o jogo no navegador e libera a sala para os amigos. Todo mundo vê o mesmo placar, e a música toca em cada aparelho ao mesmo tempo (ou só no da caixinha).
- **Offline:** pasta `musicas/` (ex.: `musicas/Funk/Anitta/Envolver.mp3`) ou escolher uma pasta no navegador.
- **Artistas sorteados por gênero** (17 gêneros prontos, ou os gêneros da sua pasta), com 🎲 para sortear de novo.
- **Quantas pessoas:** escolha de 2 a 12 jogadores.
- **Quem ganha:** mais pontos depois de X rodadas, ou o primeiro a chegar em X pontos.
- Músicas de demonstração geradas no próprio navegador, para testar sem internet.
- Sem janelas de confirmação do navegador (trocar artista e encerrar partida agora são na própria tela).
- Versão aparece no topo; cada versão nova vira um release com o `.zip` do jogo.

## v1.0.0
- Primeira versão: jogadores em roda, cada um com um artista; 3 modos (só instrumental, primeiros 30s, música toda com censura); placar; músicas do Deezer ou do YouTube.
