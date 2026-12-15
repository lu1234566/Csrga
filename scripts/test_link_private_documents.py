import unittest
from link_private_documents import merge, mentions, has_content

class LinkDocumentsTest(unittest.TestCase):
    def test_association_only_and_quarantine(self):
        base={"dataset":{"students":[{"id":"a","fullName":"Pessoa Ficticia Um"},{"id":"b","fullName":"Pessoa Ficticia Dois"}],
                         "sourceRows":[{"studentId":"a","fields":[{"label":"Conversas com Mentor","link":"https://docs.google.com/document/d/fakeA/edit"}]}],
                         "legacyLinks":[{"id":"a1","studentId":"a","googleDocUrl":"https://docs.google.com/document/d/fakeA/edit","category":"Outro documento"},
                                        {"id":"a2","studentId":"a","googleDocUrl":"https://docs.google.com/document/d/fakeB/edit","category":"Outro documento"}]}}
        reads=[{"id":"fakeA","status":"read","title":"Pessoa Ficticia Um","paragraphs":[{"text":"DATA"},{"text":"03/12/2026"},{"text":"Relato fictício"}]},
               {"id":"fakeB","status":"read","title":"Pessoa Ficticia Dois","paragraphs":[{"text":"Outro texto"}]},
               {"id":"fakeC","status":"read","title":"Isolado","paragraphs":[{"text":"Não atribuído"}]}]
        result,isolated=merge(base,reads,{"fakeA","fakeB","fakeC"},"2026-12-15")
        rows=result["dataset"]["documentSnapshots"]
        self.assertEqual(result["dataset"]["legacyLinks"][0]["category"],"Conversa com Mentor")
        self.assertEqual(rows[0]["dateMentions"],["03/12/2026"])
        self.assertEqual(rows[1]["status"],"held")
        self.assertEqual(rows[1]["text"],"")
        self.assertEqual(len(isolated),2)
        self.assertFalse(has_content(["DATA","REGISTRO","MENTOR"]))
        self.assertEqual(mentions("Prazo 5 de dezembro de 2026"),["5 de dezembro de 2026"])
        self.assertEqual(mentions("Registro 05/12"),["05/12 (ano não informado)"])

if __name__=="__main__": unittest.main()
