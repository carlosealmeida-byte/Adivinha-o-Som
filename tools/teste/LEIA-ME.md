# Testes de fumaça (Playwright)

Abrem o jogo num navegador de verdade, clicam pelas telas e mostram erros do console. Não fazem parte do jogo nem do .zip.

```bash
python3 servidor.py 8090 --sem-navegador   # numa janela (apague a pasta dados/ antes para começar do zero)
node tools/teste/telas.js     # Início, menu, Adivinhar, Batalha, Infinito, Personagens, Ajustes; PC, celular, tablet e tema claro
node tools/teste/partida.js   # partida sozinho com as músicas de demonstração: chute errado, revelar, voltar pelo Início
node tools/teste/personagens.js  # sem servidor: cria 4 personagens, pódio, criador, peças e cores salvas
node tools/teste/sala.js      # anfitrião + convidado: a partida puxa quem está no Início; batalha de 4 até o fim
```

As capturas vão para `/tmp/t/`. `URL=http://... node tools/teste/telas.js` aponta para outro endereço.
