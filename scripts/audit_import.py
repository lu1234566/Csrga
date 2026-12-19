"""Local-only, lossless pre-import inventory. No network, no database writes."""
import argparse
import hashlib
import json
import os
import re
import unicodedata
from datetime import date, datetime
from pathlib import Path
from collections import Counter
from openpyxl import load_workbook

DOC = re.compile(r"https://docs\.google\.com/document/(?:u/\d+/)?d/([A-Za-z0-9_-]+)")
MAIL = re.compile(r"^mailto:([^?]+)", re.I)
def normalize(value):
    decomposed = unicodedata.normalize("NFKD", str(value or "").casefold())
    return " ".join(re.findall(r"[a-z0-9]+", decomposed.encode("ascii", "ignore").decode()))

TAXONOMY = {
    "conversas com mentor": "Conversa com Mentor", "mentor chat": "Conversa com Mentor", "conversa com mentor": "Conversa com Mentor",
    "reunioes familias": "Reunião com Família", "family meeting": "Reunião com Família", "reuniao com familia": "Reunião com Família",
    "college meeting": "College Meeting", "college meetings": "College Meeting",
    "cas": "CAS", "incidente": "Ocorrência", "occurrence": "Ocorrência",
    "ocorrencias": "Ocorrência", "ocorrencia": "Ocorrência", "pei": "PEI", "observation": "Observação",
    "observacoes": "Observação", "observacao": "Observação", "coordination meeting": "Reunião com coordenação",
    "reuniao com coordenacao": "Reunião com coordenação",
}

def valid_date(value):
    if isinstance(value, (date, datetime)):
        return True
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            datetime.strptime(str(value).strip(), fmt)
            return True
        except ValueError:
            pass
    return False

def open_private(path):
    """Abre um arquivo novo (0600) fora de qualquer checkout Git; nunca sobrescreve."""
    path = path.expanduser()
    if path.is_symlink():
        raise ValueError("A saída não pode ser um link simbólico.")
    path = path.resolve()
    if any((p / ".git").is_file() or (p / ".git" / "HEAD").is_file() for p in path.parents):
        raise ValueError("A saída deve ficar fora de qualquer checkout Git.")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    return os.fdopen(fd, "w", encoding="utf-8")

def write_private(path, output):
    payload = json.dumps(output, ensure_ascii=False, default=str, indent=2)
    with open_private(path) as handle:
        handle.write(payload)

def scan(paths):
    output = {"schema_version": 2, "files": [], "issues": [], "counts": {}}
    docs, emails, named = [], [], 0
    def issue(source, sheet, cell, kind):
        output["issues"].append(dict(source=source, sheet=sheet, cell=cell, kind=kind, status="pending_review"))
    # Compare only to names in the supplied workbooks (never query document links).
    names = set()
    for path in paths:
        with Path(path).open("rb") as file:
            wb = load_workbook(file, data_only=False, read_only=True)
            try:
                for ws in wb.worksheets:
                    for row in ws.iter_rows(min_row=2, max_col=1, values_only=True):
                        if row and len(normalize(row[0]).split()) > 1:
                            names.add(normalize(row[0]))
            finally:
                wb.close()
    for path in paths:
        path = Path(path)
        wb = load_workbook(path, data_only=False)
        source = path.name
        item = {"source": source, "sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "sheets": []}
        for ws in wb.worksheets:
            cells = []
            sheet = {"name": ws.title, "cells": cells, "merged_ranges": [str(x) for x in ws.merged_cells.ranges]}
            item["sheets"].append(sheet)
            headers = {c.column: str(c.value or "").strip() for c in ws[1]}
            for column, header in headers.items():
                category = TAXONOMY.get(normalize(header))
                if category and header != category:
                    issue(source, ws.title, ws.cell(1, column).coordinate, "taxonomy_alias")
            if headers.get(1, "").lower() != "estudante":
                issue(source, ws.title, "A1", "header_requires_review")
            for row in ws.iter_rows():
                present = [c for c in row if c.value is not None or c.hyperlink or c.comment]
                if not present:
                    continue
                if row[0].row > 1:
                    if row[0].value is None or not str(row[0].value).strip():
                        issue(source, ws.title, row[0].coordinate, "orphan_row")
                    else:
                        named += 1
                        href = row[0].hyperlink.target if row[0].hyperlink else None
                        if not href or not MAIL.match(href):
                            issue(source, ws.title, row[0].coordinate, "missing_mailto")
                        if headers.get(2, "").casefold() == "turma" and not row[1].value:
                            issue(source, ws.title, row[1].coordinate, "missing_class")
                for c in present:
                    link = c.hyperlink
                    target = link.target if link else None
                    val = c.value
                    raw = {"cell": c.coordinate, "row": c.row, "column": c.column,
                           "header": headers.get(c.column), "value": val, "data_type": c.data_type,
                           "hyperlink": target, "location": link.location if link else None,
                           "comment": {"text": c.comment.text, "author": c.comment.author} if c.comment else None}
                    cells.append(raw)
                    if c.row > 1 and re.match(r"^(?:coluna|column)\s+\d+$", headers.get(c.column, ""), re.I):
                        issue(source, ws.title, c.coordinate, "populated_extra_column")
                    if c.comment:
                        issue(source, ws.title, c.coordinate, "comment_requires_review")
                    if target:
                        m = DOC.match(target)
                        if m:
                            docs.append(m.group(1))
                            label = normalize(val)
                            expected = normalize(row[0].value)
                            other = {name for name in names if name != expected and
                                     f" {name} " in f" {label} "}
                            if c.row > 1 and expected and other and f" {expected} " not in f" {label} ":
                                issue(source, ws.title, c.coordinate, "document_name_mismatch")
                        m = MAIL.match(target)
                        if m: emails.append(m.group(1).lower())
                    header_tokens = set(normalize(headers.get(c.column)).split())
                    if c.row > 1 and val is not None and header_tokens & {"data", "date", "prazo", "deadline"} and not valid_date(val):
                        issue(source, ws.title, c.coordinate, "invalid_date")
                    if c.data_type == "f":
                        issue(source, ws.title, c.coordinate, "formula_requires_review")
                    if c.row > 1 and "college" in headers.get(c.column, "").casefold() and val and not target:
                        issue(source, ws.title, c.coordinate, "college_text_or_missing_link")
        wb.close()
        output["files"].append(item)
    output["counts"] = {"named_rows": named, "document_links": len(docs), "distinct_document_ids": len(set(docs)),
                        "email_links": len(emails), "distinct_emails": len(set(emails)), "issues": len(output["issues"]),
                        "duplicate_document_ids": sum(1 for n in Counter(docs).values() if n > 1),
                        "duplicate_emails": sum(1 for n in Counter(emails).values() if n > 1)}
    return output

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", nargs="+", type=Path)
    parser.add_argument("--output", required=True, type=Path, help="New file inside an approved private folder, outside Git")
    args = parser.parse_args()
    output = scan(args.files)
    write_private(args.output, output)
    print(json.dumps(output["counts"], ensure_ascii=False))
    print("Inventário local. Nenhuma importação autorizada. Revise todas as pendências.")

if __name__ == "__main__":
    main()
