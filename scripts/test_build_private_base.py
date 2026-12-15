import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from openpyxl import Workbook

from audit_import import scan, write_private
from build_private_base import build, doc


class BuildTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.book = self.root / "synthetic.xlsx"
        wb = Workbook()
        ws = wb.active
        ws.title = "1MIN1"
        ws.append(["Estudante", "Turma", "College Meetings", "Data"])
        ws.append(["Pessoa Alfa", "1MIN1", "Pessoa Beta", "31/02/2026"])
        ws.append(["Pessoa Beta", None, "Pessoa Beta", "28/02/2026"])
        for row, email in [(2, "alfa"), (3, "beta")]:
            ws[f"A{row}"].hyperlink = f"mailto:{email}@example.invalid"
        ws["C2"].hyperlink = "https://docs.google.com/document/d/WRONG/edit"
        ws["C3"].hyperlink = "https://docs.google.com/document/d/VALID/edit"
        wb.save(self.book)
        wb.close()
        self.inventory = scan([self.book])
        self.input = self.root / "inventory.json"
        write_private(self.input, self.inventory)
        self.digest = hashlib.sha256(self.input.read_bytes()).hexdigest()
        self.review = {"inventory_sha256": self.digest, "decisions": [
            {**row, "action": "confirm", "reason": "Verificação fictícia"} for row in self.inventory["issues"]
        ]}

    def test_checks_names_taxonomy_and_dates(self):
        found = {(x["cell"], x["kind"]) for x in self.inventory["issues"]}
        self.assertIn(("C2", "document_name_mismatch"), found)
        self.assertNotIn(("C3", "document_name_mismatch"), found)
        self.assertIn(("C1", "taxonomy_alias"), found)
        self.assertIn(("D2", "invalid_date"), found)
        self.assertNotIn(("D3", "invalid_date"), found)

    def test_build_holds_suspect_link_even_if_confirmed(self):
        out = build(self.inventory, self.review, self.digest)
        self.assertEqual(out["format"], "mentoria360-local-v2")
        d = out["dataset"]
        self.assertEqual(len(d["students"]), 2)
        self.assertEqual(d["students"][1]["classCode"], "SEM_TURMA")
        self.assertEqual([doc(x["googleDocUrl"]) for x in d["legacyLinks"]], ["VALID"])
        self.assertNotIn("WRONG", json.dumps(d["sourceRows"]))
        self.assertIn("WRONG", json.dumps(d["sourceResources"]))
        self.assertEqual(d["sourceInfo"]["documentLinks"], 1)

    def test_quarantined_email_keeps_student_and_other_fields(self):
        wb = Workbook()
        ws = wb.active
        ws.title = "1MIN1"
        ws.append(["Estudante", "Turma", "Interesse"])
        ws.append(["Pessoa Fictícia", "1MIN1", "Astronomia"])
        wb.save(self.book)
        wb.close()
        inv = scan([self.book])
        review = {"inventory_sha256": "test", "decisions": [
            {**issue, "action": "quarantine", "reason": "Sem e-mail verificado"}
            for issue in inv["issues"]
        ]}
        data = build(inv, review, "test")["dataset"]
        self.assertEqual(len(data["students"]), 1)
        self.assertEqual(data["students"][0]["institutionalEmail"], "")
        self.assertEqual(data["students"][0]["areasOfInterest"], ["Astronomia"])
        self.assertIn("Astronomia", json.dumps(data["sourceRows"]))
        self.assertEqual(data["sourceInfo"]["sourcePolicy"], "separated-v1")

    def test_rejects_unreviewed_stale_and_duplicate_decisions(self):
        for review in (
            {"inventory_sha256": "different", "decisions": self.review["decisions"]},
            {**self.review, "decisions": self.review["decisions"][:-1]},
            {**self.review, "decisions": self.review["decisions"] * 2},
        ):
            with self.assertRaises(ValueError):
                build(self.inventory, review, self.digest)

    def test_cli_exclusive_and_git_protected(self):
        review = self.root / "review.json"
        review.write_text(json.dumps(self.review), encoding="utf-8")
        out = self.root / "base.json"
        script = Path(__file__).with_name("build_private_base.py")
        args = [sys.executable, str(script), str(self.input), str(review), "--output"]
        first = subprocess.run([*args, str(out)], capture_output=True, text=True)
        self.assertEqual(first.returncode, 0, first.stderr)
        snapshot = out.read_bytes()
        second = subprocess.run([*args, str(out)], capture_output=True, text=True)
        self.assertNotEqual(second.returncode, 0)
        self.assertEqual(out.read_bytes(), snapshot)
        checkout = self.root / "checkout"
        checkout.mkdir()
        (checkout / ".git").mkdir()
        (checkout / ".git" / "HEAD").write_text("ref: refs/heads/main", encoding="utf-8")
        result = subprocess.run([*args, str(checkout / "private.json")], capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((checkout / "private.json").exists())


if __name__ == "__main__":
    unittest.main()
