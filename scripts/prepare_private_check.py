"""Gera uma base privada de conferência a partir de três XLSX. Não consulta a rede."""
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

from audit_import import scan, write_private
from build_private_base import build


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("planilhas", type=Path, nargs=3)
    parser.add_argument("--output", type=Path, required=True, help="Arquivo JSON novo, fora do Git")
    args = parser.parse_args()
    inputs = [p.resolve() for p in args.planilhas]
    if len(set(inputs)) != 3 or any(p.suffix.lower() != ".xlsx" for p in inputs):
        parser.error("Selecione três arquivos XLSX distintos.")
    try:
        for p in inputs:
            if not p.is_file():
                raise ValueError("Arquivo indisponível.")
        inv = scan(inputs)
        digest = hashlib.sha256(json.dumps(inv, ensure_ascii=False, default=str).encode()).hexdigest()
        review = {"inventory_sha256": digest, "decisions": [{
            **{key: row[key] for key in ("source", "sheet", "cell", "kind")},
            "action": "quarantine", "reason": "Base de conferência; pendências aguardam revisão humana."
        } for row in inv["issues"]]}
        result = build(inv, review, digest)
        write_private(args.output, result)
        print(json.dumps({"planilhas":len(inputs), "estudantes":len(result["dataset"]["students"]),
                          "pendencias":len(inv["issues"]), "tipos":Counter(x["kind"] for x in inv["issues"])},
                         ensure_ascii=False))
        return 0
    except (OSError, ValueError, KeyError, TypeError):
        parser.exit(1, "Não foi possível gerar a base: confira os formatos e escolha uma pasta privada e um nome novo.\n")


if __name__ == "__main__":
    main()
