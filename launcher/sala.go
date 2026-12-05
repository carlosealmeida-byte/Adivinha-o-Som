//go:build windows

package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const versaoURL = "https://raw.githubusercontent.com/carlosealmeida-byte/Adivinha-o-Som/main/VERSION"

func lerVersao(dir string) string {
	b, _ := os.ReadFile(filepath.Join(dir, "VERSION"))
	return strings.TrimSpace(string(b))
}

// -1, 0 ou 1, comparando "1.30.0" com "1.29.2" número a número
func compararVersao(a, b string) int {
	pa := strings.Split(strings.TrimPrefix(strings.TrimSpace(a), "v"), ".")
	pb := strings.Split(strings.TrimPrefix(strings.TrimSpace(b), "v"), ".")
	for i := 0; i < len(pa) || i < len(pb); i++ {
		x, y := 0, 0
		if i < len(pa) {
			x, _ = strconv.Atoi(pa[i])
		}
		if i < len(pb) {
			y, _ = strconv.Atoi(pb[i])
		}
		if x != y {
			if x < y {
				return -1
			}
			return 1
		}
	}
	return 0
}

func versaoRemota() string {
	c := http.Client{Timeout: 10 * time.Second}
	r, err := c.Get(versaoURL)
	if err != nil {
		return ""
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return ""
	}
	b, _ := io.ReadAll(io.LimitReader(r.Body, 64))
	v := strings.TrimSpace(string(b))
	if _, err := strconv.Atoi(strings.SplitN(v, ".", 2)[0]); err != nil {
		return ""
	}
	return v
}

// A sala está sem partida rolando? (o servidor responde "ocioso" no /api/info)
func salaOciosa(dir string) bool {
	b, err := os.ReadFile(filepath.Join(dir, "dados", "porta.txt"))
	if err != nil {
		return false
	}
	c := http.Client{Timeout: 3 * time.Second}
	r, err := c.Get("http://127.0.0.1:" + strings.TrimSpace(string(b)) + "/api/info")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	var info struct {
		Ocioso bool `json:"ocioso"`
	}
	if json.NewDecoder(r.Body).Decode(&info) != nil {
		return false
	}
	return info.Ocioso
}

// Abre a sala (servidor.ps1) nesta janela. Enquanto ela está aberta, a cada 30 minutos confere se tem
// versão nova no GitHub; com ninguém jogando, fecha a sala, atualiza e se reabre minimizado.
// As páginas abertas no navegador recarregam sozinhas quando a sala volta com a versão nova.
func hospedar(dir, exe string, args []string, semNavegador bool) {
	psArgs := []string{"-NoProfile", "-ExecutionPolicy", "Bypass", "-File", filepath.Join(dir, "servidor.ps1")}
	if semNavegador {
		psArgs = append(psArgs, "-NoBrowser")
	}
	cmd := exec.Command("powershell", append(psArgs, args...)...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := cmd.Start(); err != nil {
		fmt.Println("Não consegui abrir a sala:", err)
		return
	}
	fim := make(chan struct{})
	go func() { cmd.Wait(); close(fim) }()
	t := time.NewTicker(30 * time.Minute)
	defer t.Stop()
	for {
		select {
		case <-fim:
			return
		case <-t.C:
			if exists(filepath.Join(dir, "nao-atualizar.txt")) {
				continue
			}
			nova := versaoRemota()
			if nova == "" || compararVersao(nova, lerVersao(dir)) <= 0 {
				continue
			}
			if !salaOciosa(dir) {
				fmt.Printf("\n  Tem versão nova (v%s), mas a sala está em uso. Confiro de novo daqui a 30 minutos.\n\n", nova)
				continue
			}
			fmt.Printf("\n  Versão nova (v%s) e ninguém jogando: atualizando e reabrindo a sala...\n\n", nova)
			exec.Command("taskkill", "/F", "/T", "/PID", strconv.Itoa(cmd.Process.Pid)).Run()
			select {
			case <-fim:
			case <-time.After(15 * time.Second):
			}
			ps(nil, "-File", filepath.Join(dir, "atualizar.ps1"))
			// Reabre (o .exe novo, se atualizou) numa janela minimizada, só com a sala
			exec.Command("cmd", "/c", "start", "", "/min", exe, "--servidor").Start()
			os.Exit(0)
		}
	}
}
