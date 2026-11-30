"""Testes automatizados da API EcoCuiabá (auth, RBAC e LGPD).

Executar a partir de backend/:
    python -m unittest -v test_api

Os testes forçam o modo em memória, sem tocar no Supabase de produção.
"""

import os
import unittest

os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_KEY"] = ""
os.environ.setdefault("JWT_SECRET", "segredo-de-teste-ecocuiaba")
os.environ.setdefault("CPF_PEPPER", "ecocuiaba-lgpd-pepper-v1")

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

CPF_VALIDO = "529.982.247-25"
EMAIL_TESTE = "teste.automatizado@example.com"


class ApiTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(main.app)

    def setUp(self):
        main._RATE_LIMIT.clear()

    def login(self, email, senha="@Eco2026"):
        return self.client.post("/api/auth/login", json={"email": email, "senha": senha})

    def token(self, email, senha="@Eco2026"):
        resposta = self.login(email, senha)
        self.assertEqual(resposta.status_code, 200, resposta.text)
        return {"Authorization": f"Bearer {resposta.json()['access_token']}"}

    # ------------------------------------------------------------------ auth
    def test_health(self):
        resposta = self.client.get("/")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()["persistencia"], "memoria")

    def test_login_seed_maria(self):
        resposta = self.login("maria@ecocuiaba.mt.gov.br")
        self.assertEqual(resposta.status_code, 200)
        usuario = resposta.json()["usuario"]
        self.assertEqual(usuario["perfil"], "cidadao")
        self.assertEqual(usuario["cpf_mascarado"], "***.***.***-00")
        self.assertNotIn("senha_hash", usuario)
        self.assertNotIn("cpf_hash", usuario)
        self.assertTrue(resposta.json()["access_token"])

    def test_login_por_cpf(self):
        resposta = self.client.post(
            "/api/auth/login", json={"email": "123.456.789-00", "senha": "@Eco2026"}
        )
        self.assertEqual(resposta.status_code, 200)

    def test_login_senha_incorreta(self):
        resposta = self.login("maria@ecocuiaba.mt.gov.br", senha="errada")
        self.assertEqual(resposta.status_code, 401)

    def test_rota_me_exige_token(self):
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)
        resposta = self.client.get("/api/auth/me", headers=self.token("maria@ecocuiaba.mt.gov.br"))
        self.assertEqual(resposta.status_code, 200)
        self.assertTrue(resposta.json()["consentimento"]["aceito"])

    # ---------------------------------------------------------------- cadastro
    def test_cadastro_valido(self):
        resposta = self.client.post(
            "/api/auth/register",
            json={
                "nome": "Titular Automatizado",
                "email": EMAIL_TESTE,
                "cpf": CPF_VALIDO,
                "senha": "Senha123",
                "perfil": "cidadao",
                "consentimento_lgpd": True,
            },
        )
        self.assertEqual(resposta.status_code, 200, resposta.text)
        usuario = resposta.json()["usuario"]
        self.assertEqual(usuario["email"], EMAIL_TESTE)
        self.assertEqual(usuario["cpf_mascarado"], "***.***.***-25")
        self.assertNotIn("senha_hash", usuario)

    def test_cadastro_cpf_invalido(self):
        resposta = self.client.post(
            "/api/auth/register",
            json={
                "nome": "CPF Inválido",
                "email": "invalido@example.com",
                "cpf": "111.111.111-11",
                "senha": "Senha123",
                "perfil": "cidadao",
                "consentimento_lgpd": True,
            },
        )
        self.assertEqual(resposta.status_code, 422)

    def test_cadastro_exige_consentimento(self):
        resposta = self.client.post(
            "/api/auth/register",
            json={
                "nome": "Sem Consentimento",
                "email": "sem.consentimento@example.com",
                "cpf": "529.982.247-25",
                "senha": "Senha123",
                "perfil": "cidadao",
                "consentimento_lgpd": False,
            },
        )
        self.assertEqual(resposta.status_code, 422)

    def test_cpf_seed_aceito(self):
        self.assertTrue(main._cpf_valido("123.456.789-00"))
        self.assertTrue(main._cpf_valido("234.567.890-11"))
        self.assertTrue(main._cpf_valido("345.678.901-22"))

    def test_cpf_matematico(self):
        self.assertTrue(main._cpf_valido(CPF_VALIDO))
        self.assertFalse(main._cpf_valido("123.456.789-01"))
        self.assertFalse(main._cpf_valido("000.000.000-00"))

    # ------------------------------------------------------------ RBAC / LGPD
    def test_cooperativa_isolada_de_dados_pessoais(self):
        headers = self.token("coleta@cooperativa.mt.gov.br")
        resposta = self.client.get("/api/institucional", headers=headers)
        self.assertEqual(resposta.status_code, 200)
        corpo = resposta.json()
        self.assertEqual(corpo["perfil_operador"], "cooperativa")
        self.assertEqual(corpo["usuarios"], [])
        for linha in corpo["descartes"]:
            self.assertNotIn("cpf", linha)
            self.assertNotIn("usuario_nome", linha)
            self.assertNotIn("usuario_id", linha)

    def test_cidadao_nao_acessa_institucional(self):
        headers = self.token("maria@ecocuiaba.mt.gov.br")
        self.assertEqual(self.client.get("/api/institucional", headers=headers).status_code, 403)

    def test_cooperativa_nao_exporta_sefaz(self):
        headers = self.token("coleta@cooperativa.mt.gov.br")
        resposta = self.client.get("/api/sefaz/exportar?formato=csv", headers=headers)
        self.assertEqual(resposta.status_code, 403)

    def test_sefaz_exporta_e_audita(self):
        headers = self.token("sefaz@cuiaba.mt.gov.br")
        resposta = self.client.get("/api/sefaz/exportar?formato=csv", headers=headers)
        self.assertEqual(resposta.status_code, 200)
        self.assertIn("text/csv", resposta.headers["content-type"])
        logs = [log for log in main.db_select("audit_logs") if log["acao"] == "EXPORTACAO_SEFAZ"]
        self.assertTrue(logs)

    def test_headers_de_seguranca(self):
        resposta = self.client.get("/")
        self.assertEqual(resposta.headers["x-content-type-options"], "nosniff")
        self.assertEqual(resposta.headers["x-frame-options"], "DENY")
        self.assertEqual(resposta.headers["referrer-policy"], "no-referrer")

    def test_descarte_exige_autenticacao(self):
        corpo = {"totem_id": "TOT-01", "itens": [{"categoria_item": "Cabos/Roteador", "quantidade": 1}]}
        self.assertEqual(self.client.post("/api/descartar", json=corpo).status_code, 401)

    def test_lgpd_exportar_e_anonimizar(self):
        headers = self.token(EMAIL_TESTE, senha="Senha123")
        exportacao = self.client.get("/api/lgpd/exportar", headers=headers)
        self.assertEqual(exportacao.status_code, 200)
        self.assertEqual(exportacao.json()["titular"]["email"], EMAIL_TESTE)

        self.assertEqual(
            self.client.delete("/api/lgpd/excluir-conta", headers=headers).status_code, 400
        )
        exclusao = self.client.delete("/api/lgpd/excluir-conta?confirmar=true", headers=headers)
        self.assertEqual(exclusao.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me", headers=headers).status_code, 401)

    def test_rate_limit_auth(self):
        for _ in range(main.RATE_LIMIT_MAX_REQUESTS):
            self.client.post("/api/auth/login", json={"email": "nao@existe.com", "senha": "x"})
        resposta = self.client.post(
            "/api/auth/login", json={"email": "nao@existe.com", "senha": "x"}
        )
        self.assertEqual(resposta.status_code, 429)
        self.assertIn("Retry-After", resposta.headers)

    def test_login_legado_desativado(self):
        resposta = self.client.post(
            "/api/usuarios/login", json={"nome": "Maria", "cpf": "123.456.789-00"}
        )
        self.assertEqual(resposta.status_code, 410)


if __name__ == "__main__":
    unittest.main(verbosity=2)
