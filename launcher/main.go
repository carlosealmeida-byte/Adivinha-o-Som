//go:build windows

// Adivinha o Som.exe: abre o jogo com dois cliques, fazendo o mesmo que o Jogar.bat.
//  1. Confere se tem versão nova (atualizar.ps1). Se atualizou, abre o .exe novo.
//  2. Na primeira vez, cria o atalho na área de trabalho e no menu Iniciar.
//  3. Confere em uns segundos se alguém já abriu a sala na rede (entrar.ps1 -Rapido). Se sim, entra nela.
//  4. Se não, este computador é o anfitrião: libera o jogo para a rede (administrador uma vez só)
//     e abre a sala (servidor.ps1).
//
// O dono tem a pasta do jogo e vira o anfitrião sem perguntar nada. Os amigos usam só o
// "Entrar no Adivinha o Som.cmd", que fica procurando a sala do anfitrião (A = ser o anfitrião desta vez;
// aí ele baixa o jogo e roda este .exe com ADOS_HOSPEDAR=1).
// Se dados\papel.txt disser "convidado" (v1.27.0), esta pasta fica procurando como o .cmd.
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

// Esta pasta é do host, a não ser que dados\papel.txt diga "convidado" (escolha da v1.27; apague para voltar a ser host)
func papel(dir string) string {
	if b, err := os.ReadFile(filepath.Join(dir, "dados", "papel.txt")); err == nil {
		if strings.ToLower(strings.TrimSpace(strings.SplitN(string(b), "\n", 2)[0])) == "convidado" {
			return "convidado"
		}
	}
	return "host"
}

// Avisa o "Entrar no Adivinha o Som.cmd" deste computador onde está a pasta do jogo:
// aberto aqui, ele abre a sala direto em vez de ficar procurando o anfitrião.
func marcarPasta(dir string) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		return
	}
	pasta := filepath.Join(base, "Adivinha o Som")
	if strings.HasPrefix(strings.ToLower(dir), strings.ToLower(filepath.Join(pasta, "jogo"))) {
		return // a cópia que o .cmd baixa para ser anfitrião desta vez não conta
	}
	os.MkdirAll(pasta, 0o755)
	os.WriteFile(filepath.Join(pasta, "pasta-do-jogo.txt"), []byte(dir+"\r\n"), 0o644)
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
	// O convite .bat saiu na v1.27: os amigos entram pelo próprio Adivinha o Som
	os.Remove(filepath.Join(dir, "Entrar.bat"))
	os.Remove(filepath.Join(dir, "Entrar no jogo (mande para os amigos).bat"))

	if os.Getenv("ADOS_ATUALIZADO") == "" {
		if ps(nil, "-File", filepath.Join(dir, "atualizar.ps1")) == 10 {
			// Atualizou: abre o .exe novo (o antigo foi renomeado) e sai quando ele fechar
			os.Exit(run([]string{"ADOS_ATUALIZADO=1"}, exe, os.Args[1:]...))
		}
	}
	if os.Getenv("ADOS_HOSPEDAR") == "" {
		marcarPasta(dir)
		criarAtalho(dir, exe)
		entrar := filepath.Join(dir, "entrar.ps1")
		if papel(dir) == "convidado" {
			// Fica procurando a sala do anfitrião; a janela some quando acha.
			// Saída 20: apertou A para ser o anfitrião desta vez.
			if c := ps(nil, "-File", entrar); c != 20 {
				os.Exit(c)
			}
		} else if exists(entrar) && ps(nil, "-File", entrar, "-Rapido") == 0 {
			// Alguém já está com a sala aberta: o navegador abriu nela
			os.Exit(0)
		}
	}
	liberarRede(dir)
	ps(nil, append([]string{"-File", filepath.Join(dir, "servidor.ps1")}, os.Args[1:]...)...)
	pause()
}
