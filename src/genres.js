/* Lista de artistas por gênero, usada no modo "artista sorteado". Funciona offline. Edite à vontade. */
window.GENRES = {
  'Sertanejo': ['Henrique & Juliano', 'Jorge & Mateus', 'Marília Mendonça', 'Gusttavo Lima', 'Zé Neto & Cristiano', 'Maiara & Maraisa', 'Luan Santana', 'Simone Mendes', 'Bruno & Marrone', 'Chitãozinho & Xororó', 'Zezé Di Camargo & Luciano', 'Leonardo', 'Ana Castela', 'Israel & Rodolffo', 'Matheus & Kauan', 'Lauana Prado', 'Hugo & Guilherme', 'Murilo Huff'],
  'Funk': ['Anitta', 'Ludmilla', 'MC Kevinho', 'MC Ryan SP', 'Pedro Sampaio', 'MC Hariel', 'Kevin O Chris', 'MC Livinho', 'MC Don Juan', 'Dennis DJ', 'MC Daniel', 'Lexa', 'MC Cabelinho', 'Valesca Popozuda', 'MC Marcinho', 'Cidinho & Doca'],
  'Pagode e Samba': ['Thiaguinho', 'Péricles', 'Menos é Mais', 'Grupo Revelação', 'Sorriso Maroto', 'Turma do Pagode', 'Ferrugem', 'Exaltasamba', 'Zeca Pagodinho', 'Dilsinho', 'Belo', 'Raça Negra', 'Só Pra Contrariar', 'Arlindo Cruz', 'Alcione', 'Beth Carvalho', 'Pixote', 'Mumuzinho'],
  'MPB': ['Caetano Veloso', 'Gilberto Gil', 'Djavan', 'Marisa Monte', 'Chico Buarque', 'Elis Regina', 'Tim Maia', 'Jorge Ben Jor', 'Milton Nascimento', 'Gal Costa', 'Maria Bethânia', 'Ana Carolina', 'Seu Jorge', 'Vanessa da Mata', 'Tiago Iorc', 'Anavitória', 'Lulu Santos', 'Rita Lee'],
  'Rock Nacional': ['Legião Urbana', 'Titãs', 'Paralamas do Sucesso', 'Charlie Brown Jr.', 'Capital Inicial', 'Skank', 'Barão Vermelho', 'Raimundos', 'Engenheiros do Hawaii', 'Cazuza', 'Pitty', 'CPM 22', 'Detonautas', 'O Rappa', 'Jota Quest', 'Los Hermanos', 'Mamonas Assassinas', 'NX Zero'],
  'Rap e Trap BR': ['Racionais MCs', 'Emicida', 'Criolo', 'Matuê', 'Filipe Ret', 'L7nnon', 'Djonga', 'BK', 'Veigh', 'Orochi', 'Teto', 'Sabotage', 'Marcelo D2', 'Projota', 'Hungria Hip Hop', 'Xamã', 'Baco Exu do Blues', 'Kayblack'],
  'Trap BR': ['Matuê', 'Teto', 'Veigh', 'Orochi', 'Wiu', 'Kayblack', 'L7nnon', 'Filipe Ret', 'Brandão85', 'Chefin', 'Yunk Vino', 'Sidoka', 'Derek', 'Borges', 'Ryu, the Runner', 'Oruam'],
  'Trap Internacional': ['Travis Scott', 'Future', 'Playboi Carti', 'Lil Uzi Vert', '21 Savage', 'Young Thug', 'Gunna', 'Lil Baby', 'Migos', 'Metro Boomin', 'Don Toliver', 'Juice WRLD', 'XXXTENTACION', 'Lil Durk', 'Yeat', 'Trippie Redd', 'Roddy Ricch', 'A$AP Rocky'],
  'Forró e Piseiro': ['Wesley Safadão', 'Xand Avião', 'João Gomes', 'Barões da Pisadinha', 'Zé Vaqueiro', 'Calcinha Preta', 'Mastruz com Leite', 'Falamansa', 'Luiz Gonzaga', 'Dominguinhos', 'Tarcísio do Acordeon', 'Mano Walter', 'Aviões do Forró', 'Limão com Mel', 'Solange Almeida', 'Nattan'],
  'Axé': ['Ivete Sangalo', 'Claudia Leitte', 'Chiclete com Banana', 'Banda Eva', 'Bell Marques', 'Daniela Mercury', 'Asa de Águia', 'Harmonia do Samba', 'É o Tchan', 'Psirico', 'Léo Santana', 'Durval Lelys', 'Netinho', 'Olodum', 'Timbalada', 'Saulo'],
  'Pop Nacional': ['Pabllo Vittar', 'Luísa Sonza', 'IZA', 'Gloria Groove', 'Jão', 'Manu Gavassi', 'Vitor Kley', 'Melim', 'Sandy & Junior', 'Kell Smith', 'Silva', 'Lagum', 'Marina Sena', 'Ana Vilela', 'Giulia Be', 'Wanessa Camargo'],
  'Gospel': ['Aline Barros', 'Fernandinho', 'Gabriela Rocha', 'Isadora Pompeo', 'Thalles Roberto', 'Anderson Freire', 'Bruna Karla', 'Diante do Trono', 'Cassiane', 'Damares', 'Fernanda Brum', 'Kleber Lucas', 'Preto no Branco', 'Morada', 'Eli Soares', 'Midian Lima'],
  'Pop Internacional': ['Taylor Swift', 'Ariana Grande', 'Dua Lipa', 'The Weeknd', 'Bruno Mars', 'Ed Sheeran', 'Rihanna', 'Beyoncé', 'Lady Gaga', 'Katy Perry', 'Justin Bieber', 'Billie Eilish', 'Harry Styles', 'Olivia Rodrigo', 'Sabrina Carpenter', 'Shakira', 'Adele', 'Michael Jackson'],
  'Rock Internacional': ['Queen', 'The Beatles', 'Guns N\' Roses', 'AC/DC', 'Nirvana', 'Linkin Park', 'Red Hot Chili Peppers', 'Foo Fighters', 'Coldplay', 'Bon Jovi', 'Metallica', 'Green Day', 'Arctic Monkeys', 'Imagine Dragons', 'The Rolling Stones', 'Oasis', 'U2', 'Evanescence'],
  'Hip-Hop Internacional': ['Eminem', 'Drake', 'Kendrick Lamar', 'Travis Scott', 'Kanye West', 'Post Malone', 'Snoop Dogg', '50 Cent', 'Nicki Minaj', 'Cardi B', 'Jay-Z', 'Tupac', 'Lil Wayne', 'Doja Cat', 'Future', 'J. Cole'],
  'Eletrônica': ['Alok', 'David Guetta', 'Calvin Harris', 'Avicii', 'Martin Garrix', 'Tiësto', 'Marshmello', 'Kygo', 'The Chainsmokers', 'Skrillex', 'Daft Punk', 'Vintage Culture', 'Zedd', 'Swedish House Mafia', 'Major Lazer', 'Bob Sinclar'],
  'Latino e Reggaeton': ['Bad Bunny', 'J Balvin', 'Daddy Yankee', 'Karol G', 'Maluma', 'Ozuna', 'Rosalía', 'Luis Fonsi', 'Nicky Jam', 'Romeo Santos', 'Rauw Alejandro', 'Feid', 'Becky G', 'Enrique Iglesias', 'Ricky Martin', 'Sebastián Yatra'],
  'K-pop': ['BTS', 'BLACKPINK', 'TWICE', 'Stray Kids', 'NewJeans', 'SEVENTEEN', 'EXO', 'Red Velvet', 'ITZY', 'aespa', 'IVE', 'LE SSERAFIM', 'BIGBANG', 'PSY', 'TXT', 'ATEEZ'],
  'Anos 80 e 90': ['Madonna', 'Whitney Houston', 'Cyndi Lauper', 'a-ha', 'Bee Gees', 'Phil Collins', 'Roxette', 'Backstreet Boys', 'Spice Girls', 'Britney Spears', 'Mariah Carey', 'Celine Dion', 'Eurythmics', 'Tears for Fears', 'Duran Duran', 'George Michael'],
};

/* Batalha por gênero: o Deezer informa o gênero de cada lançamento. Se ele bate com um gênero de fora
   (bad) e não com o nosso (ok), o lançamento fica de fora. Sem gênero informado, entra. */
window.GENRE_CHECK = (function () {
  const RAP = /rap|hip ?hop|trap|drill/i;
  const FUNK = /funk|baile/i;
  const OTHERS_BR = /sertanej|pagode|samba|forr|piseiro|ax[eé]|gospel|crist|worship/i;
  return {
    'Funk': { ok: FUNK, bad: /rap|hip ?hop|trap|sertanej|pagode|gospel|rock/i },
    'Rap e Trap BR': { ok: RAP, bad: new RegExp(FUNK.source + '|' + OTHERS_BR.source, 'i') },
    'Trap BR': { ok: RAP, bad: new RegExp(FUNK.source + '|' + OTHERS_BR.source, 'i') },
    'Trap Internacional': { ok: RAP, bad: /funk|baile|pop|rock|country|latin|reggaeton/i },
    'Hip-Hop Internacional': { ok: RAP, bad: /funk|baile|rock|country|latin|reggaeton/i },
    'Sertanejo': { ok: /sertanej|country|brasil|brazil/i, bad: /funk|rap|hip ?hop|trap|gospel|rock/i },
    'Pagode e Samba': { ok: /pagode|samba|brasil|brazil|mpb/i, bad: /funk|rap|hip ?hop|trap|sertanej|gospel/i },
    'Gospel': { ok: /gospel|crist|christian|worship|religio/i, bad: /funk|rap|trap|sertanej|pagode/i },
    'Forró e Piseiro': { ok: /forr|piseiro|brasil|brazil/i, bad: /funk|rap|trap|gospel/i },
  };
})();
