"""Converte leituras em markdown do Google Drive no arquivo LEITURAS.jsonl de link_private_documents.py.

Cada leitura é um arquivo <id>.json numa pasta privada, com os campos
id, status ("read" ou "error"), title e content (o markdown devolvido pelo
leitor do Drive) ou error. Não acessa a rede e não imprime conteúdo.

Uso:
  python scripts/drive_markdown_to_readings.py PASTA_LEITURAS IDS.json --output LEITURAS.jsonl
"""
import argparse
import html
import json
import re
from pathlib import Path

from audit_import import normalize, open_private

# Os cinco modelos de tabela usados nos Docs das planilhas (colunas normalizadas).
TEMPLATES = {
    ("data", "registro", "responsavel"),
    ("data", "registro", "mentor"),
    ("data", "professor", "registro"),
    ("data horario", "aula", "descricao"),
    ("data", "registro", "pai responsavel", "professor responsavel"),
}
MAIN = {"registro", "descricao"}
PUNCT = re.escape("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~")

def clean(text):
    """Texto legível a partir do markdown exportado: quebras de célula, escapes, negrito e linhas de formulário."""
    s = html.unescape(text)
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"\\+([" + PUNCT + r"])", r"\1", s)
    s = s.replace("**", "")
    s = re.sub(r"<(https?://[^\s>]+)>", r"\1", s)
    s = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r"\1 (\2)", s)
    s = re.sub(r"_{2,}", " ", s)
    lines = (" ".join(line.split()) for line in s.split("\n"))
    return "\n".join(line for line in lines if line and not re.fullmatch(r"-{3,}", line))

def cells_of(line):
    return [clean(c) for c in re.split(r"(?<!\\)\|", line.strip())[1:-1]]

def template_key(line):
    return tuple(normalize(c) for c in cells_of(line))

def has_word(text):
    return bool(re.search(r"\w", text))

def convert(read):
    """Um registro de leitura -> {id, status, title, paragraphs}. Modelos vazios geram zero parágrafos."""
    title = " ".join(read.get("title", "").split())
    lines = [l for l in read.get("content", "").split("\n") if l.strip()]
    is_row = [l.lstrip().startswith("|") for l in lines]
    first_template = next((i for i, l in enumerate(lines) if is_row[i] and template_key(l) in TEMPLATES), None)
    title_words = set(normalize(title).split())
    paras, header, in_form_table = [], None, False

    def separate():
        if paras and paras[-1] != "":
            paras.append("")

    for i, line in enumerate(lines):
        if is_row[i]:
            cells = cells_of(line)
            if tuple(normalize(c) for c in cells) in TEMPLATES:
                header, in_form_table = cells, False
                continue
            if not any(has_word(c) for c in cells):
                continue  # linhas vazias, de alinhamento ou só com "/"
            if header and len(cells) == len(header):
                names = [normalize(h) for h in header]
                main = next((j for j, n in enumerate(names) if n in MAIN), len(cells) - 1)
                date = cells[0] if names[0].startswith("data") and has_word(cells[0]) else "Sem data"
                entry = [f"{date} — {cells[main] if has_word(cells[main]) else '(sem registro escrito)'}"]
                entry += [f"{header[j].lower().capitalize()}: {c}" for j, c in enumerate(cells)
                          if j not in (0, main) and has_word(c)]
                separate()
                paras.append("\n".join(entry))
                continue
            if not in_form_table:  # tabela de formulário fora dos modelos
                separate()
                in_form_table = True
            filled = [c for c in cells if has_word(c)]
            pair = len(cells) == 2 and len(filled) == 2  # tabela rótulo | valor
            paras.append(f"{filled[0].rstrip(':')}: {filled[1]}" if pair else " · ".join(filled))
            continue
        header, in_form_table = None, False
        text = clean(line)
        if not has_word(text):
            continue
        words = normalize(text).split()
        # Nome solto acima da tabela do modelo (ex.: só o primeiro nome): cabeçalho, não relato.
        if first_template is not None and i < first_template and len(words) <= 4 and all(w in title_words for w in words):
            continue
        paras.append(text)
    while paras and paras[-1] == "":
        paras.pop()
    return dict(id=read["id"], status="read", title=title, paragraphs=[{"text": p} for p in paras])

def readings(folder, ids):
    for did in ids:
        path = folder / f"{did}.json"
        if not path.is_file():
            yield dict(id=did, status="error", error="não lido", title="", paragraphs=[])
            continue
        with path.open(encoding="utf-8") as f:
            read = json.load(f)
        if read.get("id") != did:
            raise ValueError("Leitura com ID divergente do nome do arquivo.")
        if read.get("status") == "read":
            yield convert(read)
        else:
            yield dict(id=did, status="error", error=str(read.get("error", "")), title="", paragraphs=[])

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("ids", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    with args.ids.open() as f:
        ids = json.load(f)
    stats = {"documentos": 0, "com_registros": 0, "modelo_vazio": 0, "erros": 0}
    with open_private(args.output) as out:
        for row in readings(args.folder, ids):
            stats["documentos"] += 1
            if row["status"] != "read":
                stats["erros"] += 1
            else:
                stats["com_registros" if row["paragraphs"] else "modelo_vazio"] += 1
            out.write(json.dumps([row], ensure_ascii=False) + "\n")
    print(json.dumps(stats, ensure_ascii=False))

if __name__ == "__main__":
    main()
