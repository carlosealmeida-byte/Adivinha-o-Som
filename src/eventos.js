/* Eventos e desafios do Adivinha o Som.
   Para lançar um evento novo, basta acrescentar uma entrada na lista "eventos" abaixo (não precisa mexer no resto do jogo).
   O jogo também busca a versão mais nova deste arquivo no GitHub ao abrir; sem internet, usa esta cópia.
   Tudo depois do "=" precisa ser JSON puro (aspas duplas, sem vírgula sobrando, sem comentários).

   Campos de cada evento:
     id        identificador único, sem espaços
     nome      nome que aparece no jogo
     desc      uma frase explicando o evento
     inicio    data de início, AAAA-MM-DD (vale o dia inteiro)
     fim       data de fim, AAAA-MM-DD (vale o dia inteiro)
     modo      "infinito" (5 trechos por música) ou "sobrevive" (vidas e tempo)
     generos   lista de gêneros (os nomes de genres.js); vazio = todos
     artistas  lista de artistas; se tiver, vale no lugar dos gêneros
     nivel     "facil", "medio" ou "dificil"
     xp        multiplicador de XP do evento (ex.: 1.5); no máximo 3
*/
window.ADOS_EVENTS = {
  "versao": 1,
  "eventos": [
    {
      "id": "fim-de-ano-2026",
      "nome": "Especial de Fim de Ano",
      "desc": "Só os hits mais tocados do ano, de todos os gêneros. XP em dobro até o Dia de Reis.",
      "inicio": "2026-12-01",
      "fim": "2027-01-06",
      "modo": "infinito",
      "generos": [],
      "artistas": [],
      "nivel": "facil",
      "xp": 2
    },
    {
      "id": "verao-2027",
      "nome": "Verão no Sobrevive",
      "desc": "Sobrevive ao Som só com Funk, Axé, Pagode e Forró. Quantas você aguenta?",
      "inicio": "2027-01-07",
      "fim": "2027-02-28",
      "modo": "sobrevive",
      "generos": ["Funk", "Axé", "Pagode e Samba", "Forró e Piseiro"],
      "artistas": [],
      "nivel": "medio",
      "xp": 1.5
    }
  ]
};
