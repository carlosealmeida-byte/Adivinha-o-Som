//go:build windows

package main

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Cria, apaga ou confere um atalho numa pasta especial do Windows (Desktop, Programs, Startup).
// Tudo pelo PowerShell, que acha a pasta certa mesmo quando ela está no OneDrive ou tem acento no nome.
const atalhoPS = `$ErrorActionPreference = 'Stop'
$pasta = [Environment]::GetFolderPath($env:ADOS_PASTA)
if (-not $pasta) { exit 2 }
$lnk = Join-Path $pasta ($env:ADOS_NOME + '.lnk')
if ($env:ADOS_ACAO -eq 'existe') { if (Test-Path -LiteralPath $lnk) { exit 0 } else { exit 1 } }
if ($env:ADOS_ACAO -eq 'apagar') { Remove-Item -LiteralPath $lnk -Force -ErrorAction SilentlyContinue; exit 0 }
$w = New-Object -ComObject WScript.Shell
$s = $w.CreateShortcut($lnk)
$s.TargetPath = $env:ADOS_EXE
$s.Arguments = $env:ADOS_ARGS
$s.WorkingDirectory = $env:ADOS_DIR
$s.IconLocation = $env:ADOS_EXE + ',0'
$s.Description = 'Adivinha o Som'
if ($env:ADOS_MIN -eq '1') { $s.WindowStyle = 7 }
$s.Save()`

func atalho(acao, pasta, nome, exe, dir, argumentos string, minimizado bool) int {
	min := "0"
	if minimizado {
		min = "1"
	}
	return ps([]string{"ADOS_ACAO=" + acao, "ADOS_PASTA=" + pasta, "ADOS_NOME=" + nome, "ADOS_EXE=" + exe,
		"ADOS_DIR=" + dir, "ADOS_ARGS=" + argumentos, "ADOS_MIN=" + min}, "-Command", atalhoPS)
}

const (
	nomeInicio  = "Adivinha o Som (sala)"
	nomeAlterna = "Adivinha o Som - iniciar com o Windows"
)

// Atalho "Adivinha o Som" na área de trabalho e no menu Iniciar (uma vez só; se apagar, não volta,
// a não ser na instalação)
func criarAtalhos(dir, exe string, forcar bool) {
	marca := filepath.Join(dir, "dados", "atalho-criado.txt")
	if exists(marca) && !forcar {
		return
	}
	ok := atalho("criar", "Desktop", "Adivinha o Som", exe, dir, "", false) == 0
	atalho("criar", "Programs", "Adivinha o Som", exe, dir, "", false)
	if ok {
		fmt.Println("Atalho \"Adivinha o Som\" criado na Área de Trabalho e no Menu Iniciar.")
		os.MkdirAll(filepath.Dir(marca), 0o755)
		os.WriteFile(marca, []byte("O Adivinha o Som.exe ja criou o atalho na area de trabalho. Apague este arquivo para ele criar de novo.\r\n"), 0o644)
	}
}

func lerLinha() (string, bool) {
	r, err := bufio.NewReader(os.Stdin).ReadString('\n')
	return strings.TrimSpace(r), err == nil
}

// No anfitrião, uma vez só: abrir a sala sozinho quando o Windows ligar?
func perguntarInicio(dir, exe string) {
	marca := filepath.Join(dir, "dados", "inicio-perguntado.txt")
	if exists(marca) {
		return
	}
	atalho("criar", "Programs", nomeAlterna, exe, dir, "--alternar-inicio", false)
	fmt.Println()
	fmt.Println("  Abrir a sala sozinho quando o Windows ligar?")
	fmt.Println("  (minimizada, sem abrir o navegador; os amigos entram quando quiserem)")
	fmt.Println("  Responda S se este PC vai ser o servidor da turma.")
	fmt.Println("  Para ligar ou desligar depois: Menu Iniciar > " + nomeAlterna + ".")
	fmt.Println()
	fmt.Print("  S ou N e Enter: ")
	r, _ := lerLinha()
	sim := strings.HasPrefix(strings.ToLower(r), "s")
	if sim {
		if atalho("criar", "Startup", nomeInicio, exe, dir, "--servidor", true) == 0 {
			fmt.Println("  Pronto: a sala vai abrir sozinha quando o Windows ligar.")
		}
	}
	os.MkdirAll(filepath.Dir(marca), 0o755)
	resp := "nao"
	if sim {
		resp = "sim"
	}
	os.WriteFile(marca, []byte("Perguntado: abrir com o Windows = "+resp+". Para mudar: Menu Iniciar > "+nomeAlterna+".\r\n"), 0o644)
	fmt.Println()
}

func alternarInicio(dir, exe string) {
	setTitle(nomeAlterna)
	if atalho("existe", "Startup", nomeInicio, exe, dir, "", false) == 0 {
		atalho("apagar", "Startup", nomeInicio, exe, dir, "", false)
		fmt.Println()
		fmt.Println("  DESLIGADO: a sala não abre mais sozinha quando o Windows ligar.")
	} else {
		atalho("criar", "Startup", nomeInicio, exe, dir, "--servidor", true)
		fmt.Println()
		fmt.Println("  LIGADO: a sala abre sozinha (minimizada) quando o Windows ligar.")
	}
	fmt.Println("  Abra este atalho de novo para trocar.")
	time.Sleep(5 * time.Second)
}
