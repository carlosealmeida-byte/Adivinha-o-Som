# 🎧 Adivinha o Som

Jogo de festa para adivinhar músicas com a galera, num celular só ligado na caixinha de som.

## Como funciona

1. Coloque os jogadores **na ordem da roda** (ex.: Cadu → Fulano → Ciclano → Beltrano) e cada um escolhe **um artista**.
2. Na sua vez você é o **DJ**: o app mostra as músicas do artista de quem vem **depois** de você. Você escolhe (ou sorteia) e toca.
3. Quem vem depois tenta adivinhar. O DJ revela a resposta e marca **Acertou (+1 ponto)** ou **Errou**.
4. O celular passa para o próximo, e assim vai até cada um ter adivinhado o número de vezes combinado. Placar sempre na tela.

## Modos

| Modo | O que toca | Controle do DJ |
|---|---|---|
| 🥁 **Só o instrumental** | Do começo da música até a voz entrar | Botão **"Começou a cantar!"** para na hora. O app guarda esse ponto e, da próxima vez que a música sair, para sozinho ali. Sem marca, para em 20s (ajustável). |
| ⏱️ **Primeiros 30 segundos** | 30s e para sozinho | Pausar, recomeçar |
| 🤐 **Música toda, com censura** | A música inteira | **Segure para abafar** quando cantarem o nome da música, e pule 10s/30s. Os trechos abafados ficam salvos e são abafados sozinhos na próxima vez. |

### Por que o DJ marca o começo da voz?

Nenhuma fonte pública de música informa "em que segundo a voz entra" ou "onde cantam o título". Então o app usa o próprio DJ (que conhece a música) para marcar isso uma vez, e lembra para as próximas partidas. As marcações ficam salvas no celular.

## De onde vêm as músicas

- **Deezer (padrão, sem cadastro):** busca o artista e lista as músicas mais tocadas. O Deezer só libera **prévias de 30s**, que geralmente são um trecho do meio. Bom para começar a jogar na hora.
- **YouTube (música inteira):** precisa de uma **chave grátis da YouTube Data API** (o passo a passo está em ⚙️ Configurações). Com ela os três modos funcionam de verdade, do começo da música. Também dá para colar um link do YouTube. Alguns clipes oficiais não deixam tocar fora do YouTube; nesse caso é só escolher outra versão.

## Como colocar no ar

É um site estático (HTML, CSS e JS puros, sem build).

- **GitHub Pages:** no repositório, vá em *Settings → Pages*, escolha *Deploy from a branch*, branch `main`, pasta `/ (root)`. Em um minuto o jogo fica em `https://<seu-usuário>.github.io/Adivinha-o-Som/`.
- **Local:** `python3 -m http.server` na pasta e abra `http://localhost:8000` (o YouTube não funciona abrindo o arquivo direto).

Dica: no celular, use *Adicionar à tela inicial* para abrir como app.
