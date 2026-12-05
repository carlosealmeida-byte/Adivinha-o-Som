//go:build windows

// Adivinha o Som.exe: instala, abre e mantém o jogo atualizado, no jeito do Draft 100.
//
// Baixado sozinho (Adivinha-o-Som.exe, com o jogo dentro): instala em %LOCALAPPDATA%\Adivinha o Som,
// cria os atalhos e pergunta se este PC é o anfitrião (1) ou de um amigo (2). Ver instalar.go.
//
// Dentro da pasta do jogo (o de sempre):
//  1. Confere se tem versão nova (atualizar.ps1). Se atualizou, abre o .exe novo.
//  2. Amigo (dados\papel.txt = convidado): fica procurando a sala do anfitrião e abre o navegador (entrar.ps1).
//     Aperte A para ser o anfitrião desta vez.
//  3. Anfitrião: confere em uns segundos se alguém já abriu a sala; se não, libera a rede (administrador
//     uma vez só) e abre a sala (servidor.ps1). Enquanto a sala está aberta, a cada 30 minutos confere se
//     tem versão nova; só troca com ninguém jogando, e se reabre sozinho, minimizado.
//
// Opções: --servidor (abre só a sala, sem navegador; é o que o "iniciar com o Windows" usa)
//
//	--alternar-inicio (liga ou desliga o "iniciar com o Windows")
//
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

// Esta pasta é do anfitrião, a não ser que dados\papel.txt diga "convidado" (amigo)
func papel(dir string) string {
	if b, err := os.ReadFile(filepath.Join(dir, "dados", "papel.txt")); err == nil {
		if strings.ToLower(strings.TrimSpace(strings.SplitN(string(b), "\n", 2)[0])) == "convidado" {
			return "convidado"
		}
	}
	return "host"
}

// Avisa o "Entrar no Adivinha o Som.cmd" deste computador onde está a pasta do jogo do anfitrião:
// aberto aqui, ele abre a sala direto em vez de ficar procurando.
func marcarPasta(dir string) {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" || papel(dir) != "host" {
		return
	}
	pasta := filepath.Join(base, "Adivinha o Som")
	copia := strings.HasPrefix(strings.ToLower(dir), strings.ToLower(filepath.Join(pasta, "jogo")))
	if copia && !exists(filepath.Join(dir, "dados", "papel.txt")) {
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
	args := os.Args[1:]
	servidor, alternar := false, false
	resto := []string{}
	for _, a := range args {
		switch strings.ToLower(a) {
		case "--servidor":
			servidor = true
		case "--alternar-inicio":
			alternar = true
		default:
			resto = append(resto, a)
		}
	}
	if err != nil || !exists(filepath.Join(dir, "index.html")) {
		if len(jogoZip) > 0 {
			instalar(exe)
			return
		}
		fmt.Println("Este programa precisa ficar dentro da pasta do jogo, junto com o index.html.")
		fmt.Println("Baixe o Adivinha-o-Som.exe da página de versões e dê dois cliques: ele instala tudo.")
		pause()
		os.Exit(1)
	}
	os.Chdir(dir)
	os.Remove(exe + ".antigo") // sobra da última atualização
	// O convite .bat saiu na v1.27: os amigos entram pelo próprio Adivinha o Som
	os.Remove(filepath.Join(dir, "Entrar.bat"))
	os.Remove(filepath.Join(dir, "Entrar no jogo (mande para os amigos).bat"))

	if alternar {
		alternarInicio(dir, exe)
		return
	}
	if os.Getenv("ADOS_ATUALIZADO") == "" {
		if ps(nil, "-File", filepath.Join(dir, "atualizar.ps1")) == 10 {
			// Atualizou: abre o .exe novo (o antigo foi renomeado) e sai quando ele fechar
			os.Exit(run([]string{"ADOS_ATUALIZADO=1"}, exe, args...))
		}
	}
	if servidor {
		// Aberto com o Windows (minimizado): só a sala, sem navegador e sem perguntas
		setTitle("Adivinha o Som - sala aberta")
		hospedar(dir, exe, resto, true)
		return
	}
	if os.Getenv("ADOS_HOSPEDAR") == "" {
		marcarPasta(dir)
		criarAtalhos(dir, exe, false)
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
	if os.Getenv("ADOS_HOSPEDAR") == "" && papel(dir) == "host" {
		perguntarInicio(dir, exe)
	}
	hospedar(dir, exe, resto, false)
	pause()
}
