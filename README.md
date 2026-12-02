# 🎧 Adivinha o Som

Jogo de festa para adivinhar músicas com a galera, num celular só ligado na caixinha de som.

## Como funciona

1. Escolha quantas pessoas vão jogar e coloque **na ordem da roda** (ex.: Cadu → Fulano → Ciclano → Beltrano). Cada um escolhe **um artista**, ou o jogo **sorteia um artista de um gênero** para cada um.
2. Na sua vez você é o **DJ**: o app mostra as músicas do artista de quem vem **depois** de você. Você escolhe (ou sorteia) e toca.
3. Quem vem depois tenta adivinhar. O DJ revela a resposta e marca **Acertou (+1 ponto)** ou **Errou**.
4. O celular passa para o próximo. Ganha quem tiver mais pontos depois do número de rodadas combinado, ou quem chegar primeiro na pontuação combinada.

## Modos

| Modo | O que toca | Controle do DJ |
|---|---|---|
| 🥁 **Só o instrumental** | Do começo da música até a voz entrar | Botão **"Começou a cantar!"** para na hora. O app guarda esse ponto e, da próxima vez que a música sair, para sozinho ali. Sem marca, para em 20s (ajustável). |
| ⏱️ **Primeiros 30 segundos** | 30s e para sozinho | Pausar, recomeçar |
| 🤐 **Música toda, com censura** | A música inteira | **Segure para abafar** quando cantarem o nome da música, e pule 10s/30s. Os trechos abafados ficam salvos e são abafados sozinhos na próxima vez. |

### 💿 Batalha de capas

Escolha um gênero (ex.: Trap Internacional) ou alguns artistas e quantos álbuns entram (4 a 256). Aparecem duas capas por vez; toque em ▶ para ouvir a música mais famosa do álbum e toque na capa que deve seguir. No fim sai o ranking. Usa o Deezer, então precisa de internet.

### Por que o DJ marca o começo da voz?

Nenhuma fonte pública de música informa "em que segundo a voz entra" ou "onde cantam o título". Então o app usa o próprio DJ (que conhece a música) para marcar isso uma vez, e lembra para as próximas partidas. As marcações ficam salvas no celular.

## De onde vêm as músicas

- **Pasta de músicas (offline):** suas próprias músicas, inteiras. Veja abaixo.
- **Deezer (padrão, sem cadastro):** busca o artista e lista as músicas mais tocadas. O Deezer só libera **prévias de 30s**, que geralmente são um trecho do meio. Bom para começar a jogar na hora.
- **YouTube (música inteira):** precisa de uma **chave grátis da YouTube Data API** (o passo a passo está em ⚙️ Configurações). Com ela os três modos funcionam de verdade, do começo da música. Também dá para colar um link do YouTube. Alguns clipes oficiais não deixam tocar fora do YouTube; nesse caso é só escolher outra versão.

## Jogar no computador, em rede (Radmin VPN / Wi-Fi) ou offline

1. Baixe o `.zip` da última versão em **Releases** (ou *Code → Download ZIP*) e extraia.
2. Dê dois cliques em **`Jogar.bat`**. Na primeira vez o Windows pede permissão de administrador (é para liberar o jogo na rede). O jogo abre no navegador.
3. Na pasta do jogo aparece o arquivo **"Entrar no jogo (mande para os amigos).bat"**. Mande para os amigos (WhatsApp, Discord…). Eles dão dois cliques e o jogo abre, **sem digitar IP**. Precisa estar na mesma rede: mesmo Wi-Fi ou mesma rede no **Radmin VPN**.
4. Quem baixou o jogo inteiro também pode usar o **`Entrar.bat`**, que procura o jogo na rede sozinho.
5. Em cada aparelho, em *Este aparelho é de*, escolha o seu nome. Assim quem é DJ vê as músicas e quem adivinha não vê.
6. **Som:** todo mundo na mesma sala? Deixe o som ligado só no aparelho da caixinha. Cada um na sua casa? Deixe ligado em todos, e a música toca sincronizada em cada um.

Se o Windows mostrar "O Windows protegeu o computador" ao abrir um `.bat`, clique em *Mais informações → Executar assim mesmo*.

**Offline:** coloque suas músicas na pasta `musicas` ao lado do `Jogar.bat`, assim:

```
musicas/Funk/Anitta/Envolver.mp3
musicas/Funk/Ludmilla/Cheguei.mp3
musicas/Djavan/Oceano.mp3        (o gênero é opcional)
```

e escolha *Músicas vêm do: Pasta de músicas*. Com a pasta, os três modos funcionam com a música inteira e sem internet. Também dá para abrir o `index.html` direto e escolher uma pasta nas ⚙️ configurações (só naquele aparelho).

Mac/Linux: `python3 servidor.py` faz o mesmo que o `Jogar.bat`.

## Versões

Veja o [CHANGELOG](CHANGELOG.md). A versão fica no arquivo `VERSION`; quando ele muda na `main`, o GitHub cria sozinho a tag e um release com o `.zip` do jogo.

## Como colocar no ar

É um site estático (HTML, CSS e JS puros, sem build).

- **GitHub Pages:** no repositório, vá em *Settings → Pages*, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`. Em um minuto o jogo fica em `https://<seu-usuário>.github.io/Adivinha-o-Som/`.
- **Local:** `python3 -m http.server` na pasta e abra `http://localhost:8000` (o YouTube não funciona abrindo o arquivo direto).

Dica: no celular, use *Adicionar à tela inicial* para abrir como app.
