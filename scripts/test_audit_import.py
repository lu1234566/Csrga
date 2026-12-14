import tempfile
import unittest
from pathlib import Path
from openpyxl import Workbook
from openpyxl.comments import Comment
from audit_import import scan

class AuditImportTest(unittest.TestCase):
    def test_preserves_orphans_and_extra_columns(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "synthetic.xlsx"
            wb = Workbook()
            ws = wb.active
            ws.append(["Estudante", "Turma", "College Meetings", "Coluna 1"])
            ws.append(["Aluno fictício", "1MIN1", "Nota de exemplo", "Reunião coordenação"])
            ws["A2"].hyperlink = "mailto:demo@example.invalid"
            ws["D2"].hyperlink = "https://docs.google.com/document/d/FICTICIO/edit"
            ws["D2"].comment = Comment("Comentário fictício", "Teste")
            ws.append([None, None, "Registro órfão"])
            wb.save(p)
            out = scan([p])
            self.assertEqual(out["counts"]["named_rows"], 1)
            self.assertEqual(out["counts"]["distinct_document_ids"], 1)
            cells = out["files"][0]["sheets"][0]["cells"]
            self.assertEqual(next(c for c in cells if c["cell"]=="D2")["comment"]["text"], "Comentário fictício")
            kinds = {i["kind"] for i in out["issues"]}
            self.assertTrue({"orphan_row","populated_extra_column","college_text_or_missing_link","comment_requires_review"} <= kinds)

if __name__ == "__main__":
    unittest.main()
