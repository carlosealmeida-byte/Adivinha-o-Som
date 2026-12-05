//go:build windows && !instalador

package main

// O "Adivinha o Som.exe" que vai dentro da pasta do jogo não leva o jogo dentro.
var jogoZip []byte
