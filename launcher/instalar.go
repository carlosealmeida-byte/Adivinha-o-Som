//go:build windows

package main

import (
	"archive/zip"
	"bytes"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// Instalação no jeito do Draft 100: o Adivinha-o-Som.exe baixado sozinho leva o jogo dentro.
//  1. Fecha o Adivinha o Som que tenha ficado aberto (até minimizado).
//  2. Copia o jogo para %LOCALAPPDATA%\Adivinha o Som\jogo\Adivinha-o-Som (dados e músicas continuam).
//     Se este PC já tem a pasta do jogo do anfitrião (pasta-do-jogo.txt), atualiza ela no lugar.
//  3. Pergunta: 1 = anfitrião (a sala roda neste PC) ou 2 = amigo (entra na sala do anfitrião).
//  4. Cria o atalho "Adivinha o Som" na Área de Trabalho e no Menu Iniciar.
//  5. No anfitrião: libera o jogo no Firewall (todas as redes, inclusive a do Radmin) e pergunta se a
//     sala abre sozinha quando o Windows ligar.
//  6. Abre o jogo instalado.
//
// Rodar de novo um Adivinha-o-Som.exe mais novo atualiza a instalação e mantém atalhos, papel e contas.
func instalar(self string) {
	setTitle("Adivinha o Som - instalação")
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		fmt.Println("Não achei a pasta LOCALAPPDATA deste Windows.")
		pause()
		os.Exit(1)
	}
	dest := filepath.Join(base, "Adivinha o Som", "jogo", "Adivinha-o-Som")
	// Já tem a pasta do jogo do anfitrião (do jeito antigo, extraída do .zip)? Atualiza ela mesma,
	// para não perder as contas, os personagens e as músicas que estão lá.
	if b, err := os.ReadFile(filepath.Join(base, "Adivinha o Som", "pasta-do-jogo.txt")); err == nil {
		if d := strings.TrimSpace(string(b)); d != "" && exists(filepath.Join(d, "index.html")) {
			dest = d
		}
	}
	destExe := filepath.Join(dest, "Adivinha o Som.exe")
	fmt.Println()
	fmt.Println("  ADIVINHA O SOM - instalando neste computador...")
	fmt.Println()
	if exists(destExe) {
		fmt.Println("  Fechando o Adivinha o Som que estava aberto...")
		exec.Command("taskkill", "/F", "/T", "/FI", "PID ne "+strconv.Itoa(os.Getpid()), "/IM", "Adivinha o Som.exe").Run()
		time.Sleep(time.Second)
	}
	if err := extrair(jogoZip, dest); err != nil {
		fmt.Println("  Não consegui instalar:", err)
		fmt.Println("  Se o jogo estiver aberto, feche a janela preta dele e tente de novo.")
		pause()
		os.Exit(1)
	}
	fmt.Println("  Jogo copiado para", dest)
	if !exists(filepath.Join(dest, "dados", "papel.txt")) {
		escolherPapel(dest)
	}
	criarAtalhos(dest, destExe, true)
	if papel(dest) == "host" {
		marcarPasta(dest)
		liberarRede(dest)
		perguntarInicio(dest, destExe)
	}
	fmt.Println()
	fmt.Println("  Instalado! Da próxima vez, abra pelo atalho \"Adivinha o Som\".")
	fmt.Println()
	os.Exit(run(nil, destExe))
}

func escolherPapel(dest string) {
	for {
		fmt.Println()
		fmt.Println("  Quem vai jogar neste computador?")
		fmt.Println()
		fmt.Println("  1) Anfitrião: a sala roda aqui e os amigos entram em mim.")
		fmt.Println("  2) Amigo: entro na sala do anfitrião (pelo Radmin VPN ou pelo mesmo Wi-Fi).")
		fmt.Println()
		fmt.Print("  Digite 1 ou 2 e aperte Enter: ")
		r, ok := lerLinha()
		p := ""
		switch {
		case r == "1":
			p = "host"
		case r == "2":
			p = "convidado"
		case !ok:
			p = "convidado"
		default:
			continue
		}
		os.MkdirAll(filepath.Join(dest, "dados"), 0o755)
		os.WriteFile(filepath.Join(dest, "dados", "papel.txt"), []byte(p+"\r\nEste computador abre o jogo como "+p+" (host = anfitriao, convidado = amigo). Apague este arquivo e rode o Adivinha-o-Som.exe de novo para escolher outra vez.\r\n"), 0o644)
		return
	}
}

// Extrai o .zip do jogo (pasta "Adivinha-o-Som/" dentro) em dest, por cima do que já tinha
func extrair(dados []byte, dest string) error {
	zr, err := zip.NewReader(bytes.NewReader(dados), int64(len(dados)))
	if err != nil {
		return err
	}
	if err := os.MkdirAll(dest, 0o755); err != nil {
		return err
	}
	raiz := filepath.Clean(dest) + string(os.PathSeparator)
	for _, f := range zr.File {
		nome := strings.ReplaceAll(f.Name, "\\", "/")
		if i := strings.Index(nome, "/"); i >= 0 {
			nome = nome[i+1:] // tira o "Adivinha-o-Som/" do começo
		} else {
			continue
		}
		if nome == "" {
			continue
		}
		alvo := filepath.Join(dest, filepath.FromSlash(nome))
		if !strings.HasPrefix(alvo+string(os.PathSeparator), raiz) {
			continue // caminho estranho no zip: ignora
		}
		if strings.HasSuffix(nome, "/") {
			if err := os.MkdirAll(alvo, 0o755); err != nil {
				return err
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(alvo), 0o755); err != nil {
			return err
		}
		if err := gravar(f, alvo); err != nil {
			// .exe em uso: o Windows deixa renomear, então o atual vira ".antigo" e o novo entra no lugar
			if strings.HasSuffix(strings.ToLower(alvo), ".exe") {
				os.Remove(alvo + ".antigo")
				if os.Rename(alvo, alvo+".antigo") == nil {
					err = gravar(f, alvo)
				}
			}
			if err != nil {
				return fmt.Errorf("%s: %v", nome, err)
			}
		}
	}
	return nil
}

func gravar(f *zip.File, alvo string) error {
	r, err := f.Open()
	if err != nil {
		return err
	}
	defer r.Close()
	w, err := os.Create(alvo)
	if err != nil {
		return err
	}
	if _, err := io.Copy(w, r); err != nil {
		w.Close()
		return err
	}
	return w.Close()
}
