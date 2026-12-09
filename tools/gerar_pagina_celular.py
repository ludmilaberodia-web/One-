#!/usr/bin/env python3
"""Gera a pagina do celular a partir do mesmo vocabulario do computador.

Uma fonte so: app/vocabulario.py. Quando uma confusao nova e descoberta em
atendimento, acrescenta-se la e roda-se este script -- o detector do celular
passa a conhece-la sem ninguem editar JavaScript a mao.

Uso:
    python3 tools/gerar_pagina_celular.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "app"))

import vocabulario  # noqa: E402

CELULAR = RAIZ / "celular"
MARCA_DADOS = "/*__DADOS__*/"
MARCA_DETECTOR = "/*__DETECTOR__*/"


def main() -> int:
    modelo = (CELULAR / "modelo.html").read_text(encoding="utf-8")
    detector = (CELULAR / "detector.js").read_text(encoding="utf-8")

    dados = {
        "termos": vocabulario.catalogo(),
        "confusoes": vocabulario.CONFUSOES,
        "ignorar": sorted(vocabulario.IGNORAR),
    }

    pagina = modelo.replace(
        MARCA_DADOS,
        "globalThis.DADOS_VOCABULARIO = "
        + json.dumps(dados, ensure_ascii=False, separators=(",", ":"))
        + ";",
    ).replace(MARCA_DETECTOR, detector)

    destino = CELULAR / "index.html"
    destino.write_text(pagina, encoding="utf-8")

    print(f"  {destino.relative_to(RAIZ)}  —  {destino.stat().st_size // 1024} KB")
    print(f"  {len(dados['termos'])} termos, {len(dados['confusoes'])} confusões")
    return 0


if __name__ == "__main__":
    sys.exit(main())
