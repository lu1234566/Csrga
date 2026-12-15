"""Vincula transcrições locais ao inventário existente, sem acessar a rede."""
import argparse
from collections import Counter
from datetime import datetime
import json
import re
from pathlib import Path

from audit_import import normalize, write_private
from build_private_base import doc

LABELS = {
    "conversas com mentor": "Conversa com Mentor",
    "reunioes familias": "Reunião com Família",
    "ocorrencias": "Ocorrência",
    "college meetings": "College Meeting",
    "cas": "CAS", "pei": "PEI", "observacoes": "Observação",
}
# Dates are quoted as mentions, not interpreted as occurrence dates.
DATE = re.compile(r"(?<!\d)(?:20\d{2}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-](?:20\d{2}|\d{2})|\d{1,2}\s+de\s+(?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+20\d{2})(?!\d)", re.I)
PARTIAL_DATE = re.compile(r"(?<![\d/])(?:0?[1-9]|[12]\d|3[01])/(?:0?[1-9]|1[0-2])(?![\d/])")
TEMPLATE = {"data", "registro", "data horario", "data & horario", "aula", "descricao", "mentor", "pai / responsavel", "pai responsavel", "professor responsavel", "professor", "responsavel", "data e horario"}

def mentions(text):
    full = list(DATE.finditer(text))
    candidates = [(m.start(), m.group()) for m in full]
    # Explicit day/month references are preserved without inventing a year.
    candidates.extend((m.start(), m.group()+" (ano não informado)")
                      for m in PARTIAL_DATE.finditer(text)
                      if not any(m.start() < f.end() and m.end() > f.start() for f in full))
    return list(dict.fromkeys(value for _,value in sorted(candidates)))

def has_content(paragraphs):
    return any(normalize(p.strip()) not in TEMPLATE and bool(re.search(r"\w", p)) for p in paragraphs)

def merge(base, reads, expected_ids, checked_at):
    dataset = base["dataset"]
    student_names = {s["id"]: normalize(s["fullName"]) for s in dataset["students"]}
    labels = {(r["studentId"], doc(f["link"])): LABELS.get(normalize(f["label"]))
              for r in dataset["sourceRows"] for f in r["fields"] if doc(f["link"])}
    by_id = {}
    for r in reads:
        if r["id"] not in expected_ids:
            raise ValueError("Leitura fora do inventário.")
        if r["status"] == "read" or r["id"] not in by_id:
            by_id[r["id"]] = r
    snapshots, isolated, captured = [], [], set()
    for link in dataset["legacyLinks"]:
        did = doc(link["googleDocUrl"])
        if not did or did not in expected_ids or did in captured:
            raise ValueError("Vínculo desconhecido ou duplicado.")
        captured.add(did)
        category = labels.get((link["studentId"], did))
        if category:
            link["category"] = category
        r = by_id.get(did, {})
        row = dict(linkId=link["id"], studentId=link["studentId"], documentId=did,
                   checkedAt=checked_at, status="unverified", identity="not_checked",
                   title="", text="", dateMentions=[], hasContent=False)
        if r.get("status") == "read":
            title = normalize(r.get("title", ""))
            own = student_names[link["studentId"]]
            other = any(name != own and len(name) > 5 and name in title for name in student_names.values())
            if other:
                row.update(status="held", identity="title_conflict")
                isolated.append(dict(reason="title_conflict", document=r))
            else:
                paras = [p["text"].lstrip("\ufeff").rstrip("\n") for p in r["paragraphs"]]
                body = "\n".join(paras)
                row.update(status="read", identity="title_match" if own in title else "row_only",
                           title=r.get("title", ""), text=body, dateMentions=mentions(body),
                           hasContent=has_content(paras))
        elif r.get("status") == "error":
            row["status"] = "denied" if "403" in r.get("error", "") else "error"
        snapshots.append(row)
    for did in sorted(expected_ids-captured):
        isolated.append(dict(reason="unassigned_source", document=by_id.get(did, {"id":did,"status":"unverified"})))
    dataset["documentSnapshots"] = snapshots
    return base, isolated

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("base",type=Path)
    parser.add_argument("reads",type=Path)
    parser.add_argument("ids",type=Path)
    parser.add_argument("--output",required=True,type=Path)
    parser.add_argument("--isolation",required=True,type=Path)
    parser.add_argument("--checked-at",required=True)
    args=parser.parse_args()
    datetime.strptime(args.checked_at,"%Y-%m-%d")
    with args.base.open() as f:base=json.load(f)
    with args.reads.open() as f:reads=[r for line in f for r in json.loads(line)]
    with args.ids.open() as f:ids=set(json.load(f))
    if args.output.exists() or args.isolation.exists():
        raise FileExistsError("Use caminhos novos para as duas saídas.")
    result,isolated=merge(base,reads,ids,args.checked_at)
    write_private(args.output,result)
    write_private(args.isolation,{"format":"mentoria360-docs-revisao-v1","documents":isolated})
    rows=result["dataset"]["documentSnapshots"]
    print(json.dumps({"total":len(ids),"associated":len(rows),"statuses":dict(Counter(r["status"] for r in rows)),
                      "identity":dict(Counter(r["identity"] for r in rows)),
                      "with_content":sum(r["hasContent"] for r in rows),"with_date_mentions":sum(bool(r["dateMentions"]) for r in rows),
                      "isolated":len(isolated)},ensure_ascii=False))

if __name__=="__main__":main()
