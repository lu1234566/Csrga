import json
import tempfile
import unittest
from pathlib import Path

from drive_markdown_to_readings import clean, convert, readings
from link_private_documents import has_content, mentions

HEAD_MENTOR = r"| \*\*DATA\*\* | \*\*REGISTRO\*\* | \*\*MENTOR\*\* |"
HEAD_FAMILY = r"| \*\*DATA\*\* | \*\*REGISTRO\*\* | \*\*PAI / RESPONSÁVEL\*\* | \*\*PROFESSOR RESPONSÁVEL\*\* |"

def texts(row):
    return [p["text"] for p in row["paragraphs"]]

class DriveMarkdownTest(unittest.TestCase):
    def test_clean_decodes_drive_markdown(self):
        raw = r"Ok \\\[10:00\\\] fim\\\! \*\*Forte:\*\* sim &#10;  - item  \<https://exemplo.org/a\> A\_\_\_\_B"
        self.assertEqual(clean(raw), "Ok [10:00] fim! Forte: sim\n- item https://exemplo.org/a A B")

    def test_html_breaks_do_not_glue_words(self):
        self.assertEqual(clean("Primeiro&lt;br /&gt;Segundo&#13;&#10;Terceiro"), "Primeiro\nSegundo\nTerceiro")

    def test_empty_template_has_no_paragraphs(self):
        content = "\n".join(["|  |  |  |", "| :-: | :-: | :-: |", HEAD_MENTOR, "|   |   |   |", "|   |   |   |"])
        row = convert({"id": "x", "status": "read", "title": " PESSOA FICTICIA  - CONVERSAS COM MENTOR", "content": content})
        self.assertEqual(row["title"], "PESSOA FICTICIA - CONVERSAS COM MENTOR")
        self.assertEqual(row["paragraphs"], [])
        self.assertFalse(has_content(texts(row)))

    def test_rows_become_labelled_entries(self):
        content = "\n".join([
            "PESSOA",  # nome solto acima da tabela: descartado
            HEAD_FAMILY,
            "| 03/12/26 | Relato fictício um. | Responsável A | Prof B |",
            "| / |   |   |   |",
            "|   | Sem data no relato. |   | Prof C |",
        ])
        row = convert({"id": "y", "status": "read", "title": "PESSOA FICTICIA - REUNIÕES COM A FAMÍLIA", "content": content})
        self.assertEqual(texts(row), [
            "03/12/26 — Relato fictício um.\nPai / responsável: Responsável A\nProfessor responsável: Prof B",
            "",
            "Sem data — Sem data no relato.\nProfessor responsável: Prof C",
        ])
        self.assertTrue(has_content(texts(row)))
        self.assertEqual(mentions("\n".join(texts(row))), ["03/12/26"])

    def test_free_form_and_form_tables_are_kept(self):
        content = "\n".join(["**Relatório fictício**", "-----", "Texto livre.", "| Campo: | Valor |", "| Assinatura |   | Outra |"])
        row = convert({"id": "z", "status": "read", "title": "Relatório", "content": content})
        self.assertEqual(texts(row), ["Relatório fictício", "Texto livre.", "", "Campo: Valor", "Assinatura · Outra"])

    def test_missing_and_failed_reads_become_errors(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "ok.json").write_text(json.dumps({"id": "ok", "status": "read", "title": "T", "content": HEAD_MENTOR}))
            (folder / "bad.json").write_text(json.dumps({"id": "bad", "status": "error", "error": "403"}))
            rows = list(readings(folder, ["ok", "bad", "missing"]))
        self.assertEqual([r["status"] for r in rows], ["read", "error", "error"])
        self.assertEqual(rows[1]["error"], "403")
        self.assertEqual(rows[2]["error"], "não lido")

if __name__ == "__main__":
    unittest.main()
