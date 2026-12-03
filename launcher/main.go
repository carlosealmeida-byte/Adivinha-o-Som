//go:build windows

// Adivinha o Som.exe: abre o jogo com dois cliques, fazendo o mesmo que o Jogar.bat.
//  1. Confere se tem versão nova (atualizar.ps1). Se atualizou, abre o .exe novo.
//  2. Na primeira vez, cria o atalho na área de trabalho e no menu Iniciar.
//  3. Na primeira vez, libera o jogo para a rede (pede administrador uma única vez).
//  4. Abre a sala (servidor.ps1) nesta mesma janela.
//
// O .exe não tem o jogo dentro: ele fica na pasta do jogo, ao lado do index.html.
// Na atualização, o atualizar.ps1 renomeia o .exe em uso para ".exe.antigo" e põe o novo no lugar.
package main

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

func setTitle(t string) {
	p, err := syscall.UTF16PtrFromString(t)
	if err != nil {
		return
	}
	syscall.NewLazyDLL("kernel32.dll").NewProc("SetConsoleTitleW").Call(uintptr(unsafe.Pointer(p)))
}

func exists(p string) bool { _, err := os.Stat(p); return err == nil }

// Roda um comando nesta mesma janela e devolve o código de saída
func run(env []string, name string, args ...string) int {
	cmd := exec.Command(name, args...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if env != nil {
		cmd.Env = append(os.Environ(), env...)
	}
	if err := cmd.Run(); err != nil {
		var ee *exec.ExitError
		if errors.As(err, &ee) {
			return ee.ExitCode()
		}
		fmt.Println("Não consegui rodar", name+":", err)
		return -1
	}
	return 0
}

func ps(env []string, args ...string) int {
	return run(env, "powershell", append([]string{"-NoProfile", "-ExecutionPolicy", "Bypass"}, args...)...)
}

func pause() {
	fmt.Println()
	fmt.Print("Aperte Enter para fechar esta janela...")
	bufio.NewReader(os.Stdin).ReadString('\n')
}

// Atalho na área de trabalho e no menu Iniciar, uma vez só (se apagar, não volta)
const atalhoPS = `$ErrorActionPreference = 'Stop'
$w = New-Object -ComObject WScript.Shell
foreach ($pasta in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  if (-not $pasta) { continue }
  $s = $w.CreateShortcut((Join-Path $pasta 'Adivinha o Som.lnk'))
  $s.TargetPath = $env:ADOS_EXE
  $s.WorkingDirectory = $env:ADOS_DIR
  $s.IconLocation = $env:ADOS_EXE + ',0'
  $s.Description = 'Adivinha o Som'
  $s.Save()
}
Write-Host 'Atalho "Adivinha o Som" criado na area de trabalho.'`

func criarAtalho(dir, exe string) {
	marca := filepath.Join(dir, "dados", "atalho-criado.txt")
	if exists(marca) {
		return
	}
	if ps([]string{"ADOS_EXE=" + exe, "ADOS_DIR=" + dir}, "-Command", atalhoPS) == 0 {
		os.MkdirAll(filepath.Dir(marca), 0o755)
		os.WriteFile(marca, []byte("O Adivinha o Som.exe ja criou o atalho na area de trabalho. Apague este arquivo para ele criar de novo.\r\n"), 0o644)
	}
}

func liberarRede(dir string) {
	out, _ := exec.Command("netsh", "http", "show", "urlacl", "url=http://+:8080/").Output()
	if strings.Contains(string(out), "+:8080") {
		return
	}
	fmt.Println("Liberando o jogo para os amigos na rede. Aceite o pedido de administrador...")
	bat := strings.ReplaceAll(filepath.Join(dir, "Liberar-rede.bat"), "'", "''")
	ps(nil, "-Command", "Start-Process -FilePath '"+bat+"' -ArgumentList 'auto' -Verb RunAs -Wait")
}

func main() {
	setTitle("Adivinha o Som")
	exe, err := os.Executable()
	if err == nil {
		exe, _ = filepath.EvalSymlinks(exe)
	}
	dir := filepath.Dir(exe)
	if err != nil || !exists(filepath.Join(dir, "index.html")) {
		fmt.Println("Este programa precisa ficar dentro da pasta do jogo, junto com o index.html.")
		fmt.Println("Extraia o .zip inteiro e abra o Adivinha o Som.exe de dentro da pasta.")
		pause()
		os.Exit(1)
	}
	os.Chdir(dir)
	os.Remove(exe + ".antigo") // sobra da última atualização

	if os.Getenv("ADOS_ATUALIZADO") == "" {
		if ps(nil, "-File", filepath.Join(dir, "atualizar.ps1")) == 10 {
			// Atualizou: abre o .exe novo (o antigo foi renomeado) e sai quando ele fechar
			os.Exit(run([]string{"ADOS_ATUALIZADO=1"}, exe, os.Args[1:]...))
		}
	}
	criarAtalho(dir, exe)
	liberarRede(dir)
	ps(nil, append([]string{"-File", filepath.Join(dir, "servidor.ps1")}, os.Args[1:]...)...)
	pause()
}
