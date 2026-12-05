"""Monta o .zip da versão do jeito que o Windows espera.

O `zip -r` do Linux grava cada arquivo como "feito no Unix" (com permissões Unix e a marca de texto).
O Explorador do Windows mostrava só a pasta e o .exe desse zip e escondia o resto (index.html, .bat, .cmd...).
Aqui cada entrada sai como se o zip tivesse sido feito no Windows: atributos do MS-DOS, sem permissões Unix.

Uso: python3 tools/montar_zip.py <pasta> <saida.zip>
"""
import os
import sys
import time
import zipfile


def main(src, out):
    src = os.path.normpath(src)
    base = os.path.dirname(src)
    now = time.localtime()[:6]
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for root, dirs, files in os.walk(src):
            dirs.sort()
            rel = os.path.relpath(root, base).replace(os.sep, '/') + '/'
            d = zipfile.ZipInfo(rel, date_time=now)
            d.create_system = 0       # MS-DOS/Windows
            d.external_attr = 0x10    # pasta
            z.writestr(d, b'')
            for name in sorted(files):
                path = os.path.join(root, name)
                info = zipfile.ZipInfo(os.path.relpath(path, base).replace(os.sep, '/'), date_time=now)
                info.create_system = 0
                info.external_attr = 0x20  # arquivo comum
                info.compress_type = zipfile.ZIP_DEFLATED
                with open(path, 'rb') as f:
                    z.writestr(info, f.read())


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
