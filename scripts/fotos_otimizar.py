"""Cria versões leves (WebP) das fotos dos produtos e guarda-as em public/fotos/.

Pedido do Fabricio (06/12/2026): o Supabase gratuito passou o limite de tráfego (5 GB/mês), quase todo
das fotos — cada visita descarregava as fotos inteiras (1400 px, ~300 kB) até para as miniaturas de 64 px.
Corre no GitHub (.github/workflows/fotos.yml): lê as fotos do menu público, cria para cada foto nova
  <id>-256.webp  (miniaturas da lista)       <id>-828.webp e <id>-1080.webp (cartões)
  <id>-1400.webp (foto ampliada)
e escreve public/fotos/lista.js com as fotos que já têm versões. O site (app63.js) usa estas versões,
servidas pela Vercel como ficheiros normais; se faltar alguma, usa a foto original do Supabase.
Uso: python scripts/fotos_otimizar.py [endereço do menu]
"""
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

MENU = sys.argv[1] if len(sys.argv) > 1 else "https://sakuraesalsushi.pt/api/menu"
PASTA = Path(__file__).resolve().parent.parent / "public" / "fotos"
FOTO = re.compile(r"https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/fotos/([0-9a-f]{32})\.(jpg|jpeg|png|webp)")
LARGURAS = (256, 828, 1080, 1400)
QUALIDADE = 78


def ler(url: str) -> bytes:
    pedido = urllib.request.Request(url, headers={"User-Agent": "sakura-fotos/1.0"})
    with urllib.request.urlopen(pedido, timeout=60) as resposta:
        return resposta.read()


def versoes(fid: str, dados: bytes) -> None:
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(dados))).convert("RGB")
    for largura in LARGURAS:
        copia = img.copy()
        if copia.width > largura:
            copia = copia.resize((largura, round(copia.height * largura / copia.width)), Image.LANCZOS)
        copia.save(PASTA / f"{fid}-{largura}.webp", "WEBP", quality=QUALIDADE, method=6)


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    fotos = {m.group(1): (m.group(2), m.group(0)) for m in FOTO.finditer(ler(MENU).decode("utf-8"))}
    if not fotos:
        sys.exit("O menu não trouxe fotos; nada mudou.")
    feita = lambda fid: all((PASTA / f"{fid}-{w}.webp").exists() for w in LARGURAS)
    novas = 0
    for fid, (_, url) in sorted(fotos.items()):
        if feita(fid):
            continue
        try:
            versoes(fid, ler(url))
        except Exception as erro:  # uma foto com problema não impede as outras (o site usa a original)
            print("falhou:", fid, erro)
            continue
        novas += 1
        print("nova:", fid)
    prontas = {fid: ext for fid, (ext, _) in fotos.items() if feita(fid)}
    js = ("/* Gerado por scripts/fotos_otimizar.py — fotos com versões leves em /fotos/ (id → extensão original). */\n"
          f"window.FOTOS_PRONTAS = {json.dumps(dict(sorted(prontas.items())), separators=(',', ':'))};\n")
    (PASTA / "lista.js").write_text(js, encoding="utf-8")
    print(f"{novas} fotos novas; {len(prontas)} com versões leves.")


if __name__ == "__main__":
    main()
