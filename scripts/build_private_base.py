"""Converte inventário revisado em base Mentoria360 local (sem rede)."""
import argparse
from collections import Counter, defaultdict
from datetime import date
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from audit_import import MAIL, TAXONOMY, normalize, write_private

CLASSES = {"1MIN1", "2MIN1", "2MIN2", "3MIN1", "SEM_TURMA"}

def key(record):
    return tuple(record[field] for field in ("source", "sheet", "cell", "kind"))

def text(value):
    return "" if value is None else str(value).strip()

def ident(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:24]

def doc(value):
    if not isinstance(value, str):
        return None
    try:
        url = urlsplit(value)
    except ValueError:
        return None
    if url.scheme != "https" or url.netloc != "docs.google.com":
        return None
    match = re.fullmatch(r"/document/(?:u/\d+/)?d/([A-Za-z0-9_-]+)(?:/[^?#]*)?", url.path)
    return match.group(1) if match else None

def build(inventory, review, inventory_digest, year=2026):
    if inventory.get("schema_version") != 2 or review.get("inventory_sha256") != inventory_digest:
        raise ValueError("Versão ou hash de inventário não correspondem à revisão.")
    approvals = {}
    for entry in review["decisions"]:
        k = key(entry)
        if (k in approvals or entry.get("action") not in {"confirm", "quarantine"}
                or not text(entry.get("reason"))):
            raise ValueError("Decisão repetida, inválida ou sem justificativa.")
        approvals[k] = entry["action"]
    required = {key(x) for x in inventory["issues"]}
    if set(approvals) != required:
        raise ValueError("A revisão deve resolver exatamente todas as pendências.")
    rows, resources, students, links = [], [], [], []
    missing_class = {k[:3] for k in required if k[3] == "missing_class"}
    seen, classes, emails = set(), Counter(), set()
    quarantined = {k[:3] for k, action in approvals.items()
                   if (action == "quarantine" and k[3] != "missing_mailto")
                   or k[3] == "document_name_mismatch"}
    # An absent/invalid email is an attribute issue, not grounds to drop a named student.
    held_email = {k[:3] for k, action in approvals.items() if action == "quarantine" and k[3] == "missing_mailto"}
    for file in inventory["files"]:
        source = file["source"]
        for sheet in file["sheets"]:
            label = source + " / " + sheet["name"]
            grouped = defaultdict(list)
            header_review = []
            for cell in sheet["cells"]:
                if cell["row"] > 1:
                    grouped[cell["row"]].append(cell)
                elif cell.get("comment") or (source, sheet["name"], cell["cell"]) in quarantined:
                    field = dict(cell=cell["cell"], label="Cabeçalho", value=text(cell.get("value")), link="")
                    if cell.get("comment"):
                        field["comment"] = cell["comment"]
                    header_review.append(field)
            if header_review:
                resources.append(dict(studentId=None, sheet=label, row=1, fields=header_review))
            for number, cells in sorted(grouped.items()):
                bycol = {c["column"]: c for c in cells}
                first = bycol.get(1, {})
                name = text(first.get("value")) if first.get("data_type") != "f" else ""
                sid = None
                class_cell = next((c for c in cells if normalize(c.get("header")) in {"turma", "class"}), {})
                cls = text(class_cell.get("value")).upper()
                if class_cell and (source, sheet["name"], class_cell["cell"]) in quarantined:
                    cls = ""
                if not cls and not class_cell and (source, sheet["name"], f"B{number}") not in missing_class:
                    cls = text(sheet["name"]).upper()
                if cls not in CLASSES:
                    cls = "SEM_TURMA"
                if name and (source, sheet["name"], first["cell"]) not in quarantined:
                    sid = ident(year, source, sheet["name"], number)
                    if sid in seen:
                        raise ValueError("Linha de origem duplicada.")
                    seen.add(sid)
                    email_match = (MAIL.match(first.get("hyperlink") or "")
                                   if (source, sheet["name"], first["cell"]) not in held_email else None)
                    email = email_match.group(1) if email_match else ""
                    if email and email.casefold() in emails:
                        raise ValueError("E-mail duplicado; revise o inventário antes de importar.")
                    if email:
                        emails.add(email.casefold())
                    ra = next((text(c["value"]) for c in cells
                               if normalize(c.get("header")) in {"ra", "codigo ra"} and
                               c.get("data_type") != "f" and
                               (source, sheet["name"], c["cell"]) not in quarantined), "")
                    students.append(dict(id=sid, fullName=name, institutionalEmail=email, raCode=ra,
                                         classCode=cls, programStage="MYP" if cls == "1MIN1" else "DP",
                                         academicYear=year, status="ativo", areasOfInterest=[], clubs=[], olympiads=[],
                                         hasPei=False, hasDietaryAlert=False, hasCareAlert=False, councilAlert=False,
                                         councilSummary="", hasMailtoInSource=bool(email)))
                    classes[cls] += 1
                assigned, isolated = [], []
                for c in cells:
                    href = text(c.get("hyperlink"))
                    is_quarantined = (source, sheet["name"], c["cell"]) in quarantined
                    field = dict(cell=c["cell"], label=text(c.get("header")) or c["cell"],
                                 value=text(c.get("value")), link=href if (doc(href) or MAIL.match(href))
                                 and (source, sheet["name"], c["cell"]) not in held_email else "")
                    if c.get("comment"):
                        field["comment"] = c["comment"]
                    if not sid or is_quarantined:
                        isolated.append(field)
                        continue
                    assigned.append(field)
                    if doc(href):
                        category = TAXONOMY.get(normalize(c.get("header")), "Outro documento")
                        links.append(dict(id=ident(sid, c["cell"]), studentId=sid, classCode=cls,
                                          category=category, title=field["label"], googleDocUrl=href,
                                          migratedAt=date.today().isoformat()))
                if sid:
                    rows.append(dict(studentId=sid, sheet=label, row=number, fields=assigned))
                if isolated:
                    resources.append(dict(studentId=None, sheet=label, row=number, fields=isolated))
    # Copy only the explicit, non-linked academic profile columns, without interpreting free text.
    profile_labels = {"area de interesse": "areasOfInterest", "interesse": "areasOfInterest",
                      "clubs extra c": "clubs", "olimpiadas de conhecimento": "olympiads"}
    student_by_id = {student["id"]: student for student in students}
    for row in rows:
        student = student_by_id[row["studentId"]]
        for field in row["fields"]:
            target = profile_labels.get(normalize(field["label"]))
            if target and field["value"] and not field["link"] and field["value"] not in student[target]:
                student[target].append(field["value"])
    byclass = Counter(x["classCode"] for x in links)
    anomalies = [dict(id=ident(*k), sourceSheet=k[0] + " / " + k[1], cellRef=k[2],
                      category=("Hiperlink" if any(part in k[3] for part in ("link", "document", "mailto"))
                                else "Taxonomia" if "taxonomy" in k[3] else "Identificador"),
                      rawValue=k[3], normalizedValue="Revisão local",
                      status="Revisão Manual" if approvals[k] == "quarantine"
                      or k[3] == "document_name_mismatch" else "Saneado") for k in sorted(required)]
    return dict(format="mentoria360-local-v2", dataset=dict(
        sourceMode="local", students=students, classes=[
            dict(id=c, code=c, label=c, programStage="MYP" if c == "1MIN1" else "DP",
                 leadMentor="", studentCount=n, legacyDocsCount=byclass[c]) for c, n in sorted(classes.items())
        ], sourceRows=rows, sourceResources=resources, legacyLinks=links,
        sourceInfo=dict(namedRows=len(students), emailLinks=len(emails), documentLinks=len(links),
                        distinctDocumentIds=len({doc(x["googleDocUrl"]) for x in links}),
                        unassignedRows=len({(x["sheet"], x["row"]) for x in resources if x["row"]>1}), files=len(inventory["files"]),
                        originalDocumentLinks=inventory["counts"]["document_links"],
                        sourcePolicy="separated-v1"),
        milestones=[], supportPlans=[], peiRecords={}, timelineRecords=[], alerts=[], auditLogs=[], etlAnomalies=anomalies))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory", type=Path)
    parser.add_argument("review", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--year", type=int, default=2026)
    args = parser.parse_args()
    try:
        content = args.inventory.read_bytes()
        result = build(json.loads(content), json.loads(args.review.read_text(encoding="utf-8")),
                       hashlib.sha256(content).hexdigest(), args.year)
        if len(json.dumps(result, ensure_ascii=False, indent=2).encode()) > 15_000_000:
            raise ValueError("A base ultrapassa o limite de 15 MB do importador.")
        write_private(args.output, result)
    except (OSError, ValueError, KeyError, TypeError):
        parser.exit(1, "Falha: verifique formatos, revisão completa, unicidade e destino novo fora do Git.\n")
    print("Base local gerada. Permissões dos documentos não foram validadas.")

if __name__ == "__main__":
    main()
