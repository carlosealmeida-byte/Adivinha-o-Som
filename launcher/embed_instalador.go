//go:build windows && instalador

package main

import _ "embed"

// O Adivinha-o-Som.exe da página de versões leva o jogo inteiro dentro (o .zip da mesma versão).
//
//go:embed jogo.zip
var jogoZip []byte
