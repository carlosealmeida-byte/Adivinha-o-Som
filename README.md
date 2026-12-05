<div align="center">

<img src="assets/icone.png" width="112" alt="Ícone do NA MOSCA">

<h1>NA MOSCA</h1>

<b>Acertou a música. Na Mosca.</b><br>
O jogo de festa de adivinhar música com a galera (antigo <i>Adivinha o Som</i>).

Um celular na caixinha de som, ou cada um no seu PC pela mesma rede (Wi-Fi ou Radmin VPN).

[![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)](https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest)
![HTML + JS](https://img.shields.io/badge/HTML%20%2B%20JS-sem%20instalar%20nada-20242c?logo=javascript&logoColor=F7DF1E)
![Offline](https://img.shields.io/badge/offline-pasta%20de%20m%C3%BAsicas-22c463)
![Deezer | YouTube | Pasta](https://img.shields.io/badge/m%C3%BAsicas-Deezer%20%7C%20YouTube%20%7C%20Pasta-c6f16d)
[![Última versão](https://img.shields.io/github/v/release/carlosealmeida-byte/Adivinha-o-Som?label=vers%C3%A3o&color=20242c)](https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest)

<br>

<img src="docs/img/inicio-escuro.jpg" width="100%" alt="Tela Início do NA MOSCA no tema escuro">

<img src="docs/img/criador.jpg" width="49%" alt="Criador de personagem com os efeitos">
<img src="docs/img/inicio-claro.jpg" width="49%" alt="Tela Início no tema claro">

<br><br>

[**⬇ Baixar a última versão**](https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest)

</div>

---

## Como jogar

1. Coloque os jogadores **na ordem da roda** (ex.: Cadu → Fulano → Ciclano). Cada um escolhe **um artista**, ou o jogo **sorteia um artista de um gênero** para cada um.
2. Na sua vez você é o **DJ**: aparecem as músicas do artista de quem vem **depois** de você. Escolha uma (ou sorteie) e toque.
3. Quem vem depois **digita o nome da música** (3 chances). O app confere sozinho: acertou, +1 ponto.
4. Ganha quem tiver mais pontos depois das rodadas combinadas, ou quem chegar primeiro na pontuação combinada.

## Modos

| Modo | Como funciona |
|---|---|
| Primeiros 30 segundos | Toca 30 segundos e para sozinho |
| Música toda, com censura | Toca a música inteira. O DJ **segura para abafar** quando cantam o nome da música e pode pular partes |
| Capa do álbum | A capa de um álbum sorteado do gênero aparece pixelada e vai ficando nítida, com a música mais tocada dele de fundo. Adivinhe o nome do álbum |
| Foto do artista | Sem som. A foto de um artista do gênero aparece pixelada. Adivinhe quem é |
| Videoclipe sem som | O clipe toca mudo e sem o título (precisa da chave do YouTube) |
| **Infinito** (individual) | Escolha os gêneros: toca 1 segundo da música, e você pode pular para 2s, 3s, 4s e 5s. Digite o nome; acertar o artista mostra ele como dica. Não acaba nunca |
| **Batalha de capas** | Duas capas por vez, com a música mais famosa de cada álbum. Vocês votam em qual segue, de 4 a 256 álbuns, por gênero ou por artista. Com **repescagem** (só sai quem perder duas vezes) ou mata-mata simples, chaveamento completo e ranking no fim |

Dá para **jogar sozinho** (o app sorteia e você adivinha) ou em grupo. Também tem **tema claro e escuro** e controle de **volume**.

## Personagens

<img src="docs/img/celular.jpg" width="240" align="right" alt="Perfil do personagem no celular">

Cada um tem o seu **@usuário** e um boneco com cara de 3D (luz, sombra e relevo) que aparece no menu, na sala e no ranking.

- **XP em tudo o que você faz** e níveis até o **100**, com ligas: Bronze (10), Prata (25), Ouro (50), Diamante (75) e Lendário (100).
- **Criador de boneco**: pele, olhos, boca, cabelo, barba, roupa, joias, chapéu e óculos, com peças que vão liberando pelos níveis e pelos títulos.
- **24 efeitos** (de Brilho e Notas musicais até Laser, Holofote, Cometas, Fênix e Halo divino), **23 fundos** (Synthwave, Praia, Discoteca, Arena lotada...) e **14 molduras** animadas (Na Mosca, Elétrica, Aurora, Lendária...).
- **Fundo personalizado** com duas cores à sua escolha e 6 estilos, **cor dos efeitos** e, a partir do nível 15, **cor livre** em toda linha de cor.
- **Perfil e ranking**: partidas, vitórias, acertos, precisão, pódio dos três primeiros e títulos.

<br clear="right">

## Instalação

1. Baixe o **`Adivinha-o-Som-vX.Y.Z.zip`** da [última Release](https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest) e extraia numa pasta.
2. Dê dois cliques em **`Adivinha o Som.exe`**. Na primeira vez ele cria o atalho na área de trabalho e o Windows pede permissão de administrador uma vez, só para liberar o jogo na rede. O jogo abre no navegador. (O `Jogar.bat` continua funcionando: ele só abre o .exe.)
3. Pronto. Para jogar sozinho num celular, também dá para abrir o `index.html` direto.

Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo** (o `.bat` não tem assinatura digital).

Mac/Linux: `python3 servidor.py` na pasta do jogo faz o mesmo que o `Jogar.bat`.

Passo a passo em texto simples: **[LEIA-ME - Como jogar.txt](LEIA-ME%20-%20Como%20jogar.txt)**.

## Jogar com os amigos na rede (sem digitar IP)

O dono do jogo é o **anfitrião**: a sala roda no computador dele e só existe enquanto ele está com o jogo aberto.

1. O anfitrião abre o **`Adivinha o Som.exe`**. Ele confere em uns segundos se alguém já abriu a sala na rede; como ninguém abriu, a sala abre ali, sem perguntar nada.
2. Os amigos têm só o **`Entrar no Adivinha o Som.cmd`** (está na pasta do jogo e em cada [release](https://github.com/carlosealmeida-byte/Adivinha-o-Som/releases/latest)). Dois cliques: ele confere a versão nova e fica procurando a sala do anfitrião na rede do **Radmin VPN**. O navegador abre sozinho assim que o anfitrião abrir o jogo.
   - **A**: ser você o anfitrião desta vez (na primeira vez ele baixa o jogo).
   - **I**: digitar o IP do anfitrião no Radmin, se a busca não achar.
   - No computador do anfitrião (que tem a pasta do jogo), o `.cmd` não procura nada: ele abre o jogo e a sala direto, na mesma janela.
3. Cada um entra na própria conta e aparece sozinho na sala.
4. Quem hospeda escolhe **como vocês vão jogar**:
   - **Online**: cada um na sua casa, ouvindo no próprio aparelho, sincronizado. O DJ da vez escolhe e toca; quem hospeda administra.
   - **Juntos num aparelho** e **Sozinho** também existem, sem precisar de rede.
5. Cada um entra (ou cria) a sua conta no próprio aparelho e aparece sozinho na lista. Quem hospeda escolhe o modo, as regras e a ordem; cada um escolhe o próprio artista e o próprio personagem.
6. **Contas:** na aba Personagens, cada um cria a sua conta com @usuário e senha. Elas ficam salvas no PC de quem hospeda (`dados\contas.json`, sem a senha em texto), e só quem tem conta aparece no ranking e ganha XP.
7. Só o computador do host grava a sala. Os outros aparelhos mandam pedidos e ele confere: ninguém muda a linha, o placar ou as regras de outra pessoa, e o nome da música só aparece depois do chute.

## De onde vêm as músicas

| Fonte | Precisa de | Observação |
|---|---|---|
| Deezer (padrão) | Internet | Prévias de 30 segundos, sem cadastro. Também dá as capas e as fotos dos artistas |
| YouTube | Chave grátis da YouTube Data API | Música inteira. Passo a passo em **Ajustes** |
| Pasta de músicas | Nada | Funciona **offline**: coloque em `musicas/Gênero/Artista/música.mp3`, ou solte os arquivos como `Artista - Música.mp3` que o jogo separa sozinho |

**Por que não tem Spotify?** As regras do Spotify para desenvolvedores proíbem criar jogos e quizzes com as músicas de lá (Spotify Developer Policy, seção III). O jogo não tenta contornar isso. Para a música inteira, use o YouTube ou a pasta de músicas.

**Cota do YouTube:** cada busca gasta 100 dos 10.000 pontos grátis por dia da sua chave. O jogo guarda cada busca por 7 dias neste aparelho, então repetir um artista não gasta cota.

## Atualização

**Automática.** Toda vez que você abre o jogo (`Adivinha o Som.exe`), ele confere a última versão aqui no GitHub. Se tiver uma nova, baixa, confere o arquivo (SHA-256) e troca os arquivos do jogo sozinho, sem mexer na pasta `musicas` nem nas suas configurações, personagens e marcações. Sem internet, ele abre a versão que já está na pasta.

**Com segurança** (desde a v1.14.0):
- Antes de trocar, ele guarda a versão atual em `backup\v<versão>` (fica as 2 últimas).
- Se a troca falhar no meio, ele volta sozinho para a versão anterior.
- Se tiver uma sala do jogo aberta no PC, ele não atualiza; fica para a próxima vez que você abrir.
- Não gostou da versão nova? Feche o jogo e dê dois cliques em **`Voltar-versao.bat`**. Ele volta para a versão anterior e para de atualizar sozinho até você apagar o `nao-atualizar.txt`.
- Os personagens ficam salvos também em `dados\personagens.json` no PC de quem hospeda, e em **Personagens** dá para baixar e restaurar um arquivo de backup.

Quem baixou a v1.6.2 ou antes precisa baixar o `.zip` uma última vez; a partir da v1.7.0 é tudo sozinho. Para desligar, crie um arquivo `nao-atualizar.txt` na pasta do jogo. O que mudou em cada versão está no [CHANGELOG](CHANGELOG.md).

## Nome e marca

Desde a v1.29 o jogo se chama **NA MOSCA**. O nome novo aparece em tudo o que o jogador vê. Os nomes técnicos continuam os antigos de propósito (`Adivinha o Som.exe`, o `.zip` da release, o repositório, a pasta `dados` e as chaves `ados.*` do navegador), para a atualização automática e o progresso de todo mundo seguirem funcionando. O símbolo fica em `assets/marca/` (fundo escuro e claro) e o ícone em `assets/icone.*`.

## Estrutura

```
index.html              o jogo (abre direto no navegador)
src/                    código: app.js (telas e regras), sources.js (Deezer, YouTube, pasta), spotify.js, players.js, styles.css
src/styles/             visual NA MOSCA: theme.css (cores e tipos), shell.css (menu e topo), home.css (Início), chars.css (personagens)
Adivinha o Som.exe      abre o jogo: atualiza, cria o atalho na área de trabalho, abre o servidor local e o navegador
Jogar.bat               jeito antigo de abrir: só chama o Adivinha o Som.exe
launcher/               código do .exe (Go, compilado no GitHub Actions a cada versão)
atualizar.ps1           confere a última versão no GitHub e atualiza a pasta do jogo
Liberar-rede.bat        libera a porta do jogo no firewall (pedido pelo Jogar.bat na primeira vez)
Entrar no Adivinha o Som.cmd  para os amigos: baixa o entrar.ps1 mais novo e roda
entrar.ps1              acha a sala do host na rede (Radmin VPN) e abre no navegador
Voltar-versao.bat       volta para a versão anterior (usa a pasta backup)
servidor.ps1            servidor local do Windows (sala na rede, pasta de músicas)
servidor.py             o mesmo servidor para Mac/Linux
musicas/                suas músicas para o modo offline
assets/, docs/img/      ícone e imagens do README
```

## Desenvolvimento

É HTML, CSS e JavaScript puros, sem build. Para testar:

```bash
python3 servidor.py        # abre em http://127.0.0.1:8080
```

A versão fica em `VERSION` e `src/version.js`. Quando `VERSION` muda na `main`, o GitHub Actions cria a tag e a Release com o `.zip`.
