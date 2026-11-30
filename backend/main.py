"""
EcoCuiabá — API FastAPI
Descarte inteligente de lixo eletrônico • Lei Complementar nº 515/2022.

Deploy no Render:
    uvicorn main:app --host 0.0.0.0 --port $PORT

Sem SUPABASE_URL/SUPABASE_KEY a API opera integralmente em memória, com o
mesmo estado base do arquivo supabase/schema.sql. Se o Supabase estiver
configurado mas indisponível, a API degrada automaticamente para o espelho
em memória.
"""

from __future__ import annotations

import base64
import csv
import hashlib
import hmac
import io
import os
import re
import secrets
import time
import unicodedata
import uuid
from collections import defaultdict, deque
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Any, Deque, Dict, List, Optional, Tuple

import httpx
import jwt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass


LEI_REFERENCIA = "Lei Complementar nº 515/2022 — IPTU Sustentável"
COINS_POR_KG = 200
REAIS_POR_COIN = 0.05
REAIS_POR_KG = 10.0
LIMIAR_ALERTA = 80.0
KG_CO2_EVITADO_POR_KG = 2.5
COTACAO = "1 kg = 200 EcoCoins = R$ 10,00 (1 EcoCoin = R$ 0,05)"
DESTINO_COOPERATIVA = "Cooperativa de Reciclagem de Cuiabá"

CATALOGO_RESGATES: Dict[str, int] = {
    "Muda de Árvore Nativa": 100,
    "Ingresso Cultural": 250,
    "Crédito Transporte Público Cuiabá": 120,
}

ALIASES_RESGATE: Dict[str, str] = {
    "passe de onibus": "Crédito Transporte Público Cuiabá",
    "transporte": "Crédito Transporte Público Cuiabá",
    "onibus": "Crédito Transporte Público Cuiabá",
}

PESOS_PADRAO: Dict[str, float] = {
    "smartphone/tablet": 0.4,
    "smartphone": 0.4,
    "tablet": 0.4,
    "notebook/placa-mae": 1.8,
    "notebook": 1.8,
    "placa-mae": 1.8,
    "cabos/roteador": 1.2,
    "cabos": 1.2,
    "roteador": 1.2,
    "monitor/eletroportatil": 2.5,
    "monitor": 2.5,
    "eletroportatil": 2.5,
}

STATUS_TOTEM_PERMITIDOS = {
    "OPERACIONAL",
    "MANUTENCAO",
    "SEM_CONEXAO",
    "LIVRE",
    "ENCHENDO",
    "CHEIO",
}
STATUS_ALERTA_PERMITIDOS = {"EM_ROTA", "CONCLUIDO", "PENDENTE"}
STATUS_ALERTA_ATIVOS = ("PENDENTE", "EM_ROTA")

# ---------------------------------------------------------------------------
# Segurança / autenticação / LGPD
# ---------------------------------------------------------------------------
JWT_ALGORITHM = "HS256"
JWT_EXP_HOURS = int(os.getenv("JWT_EXP_HOURS", "24"))
JWT_SECRET = (
    os.getenv("JWT_SECRET", "").strip()
    or os.getenv("SECRET_KEY", "").strip()
    or "ecocuiaba-dev-jwt-secret-2026-mude-em-producao"
)
CPF_PEPPER = os.getenv("CPF_PEPPER", "ecocuiaba-lgpd-pepper-v1").strip()
PBKDF2_ITERACOES = int(os.getenv("PBKDF2_ITERACOES", "260000"))
SENHA_SEED = "@Eco2026"
LGPD_VERSAO_TERMOS = "1.0-2026"
PERFIS_VALIDOS = ("cidadao", "cooperativa", "prefeitura")
PAPEIS_INSTITUCIONAIS = ("cooperativa", "prefeitura")
# CPFs dos três usuários de demonstração — isentos da validação matemática.
CPFS_SEED = {
    "12345678900": "maria@ecocuiaba.mt.gov.br",
    "23456789011": "coleta@cooperativa.mt.gov.br",
    "34567890122": "sefaz@cuiaba.mt.gov.br",
}
CAMPOS_PRIVADOS_USUARIO = {
    "senha_hash",
    "cpf_hash",
    "cpf_criptografado",
    "token_recuperacao",
}
CORS_PADRAO = ["https://ecocuiaba.vercel.app", "http://localhost:5173"]

_FERNET = Fernet(
    base64.urlsafe_b64encode(
        hashlib.sha256(f"{JWT_SECRET}:ecocuiaba-cpf".encode("utf-8")).digest()
    )
)

RATE_LIMIT_JANELA_SEGUNDOS = 60
RATE_LIMIT_MAX_REQUESTS = 30
_RATE_LIMIT: Dict[str, Deque[float]] = defaultdict(deque)

COLUNAS_SEFAZ = [
    "protocolo",
    "data_hora",
    "cpf",
    "usuario",
    "totem",
    "bairro",
    "categoria",
    "peso_kg",
    "ecocoins",
    "valor_iptu_reais",
    "lei_referencia",
]


def _agora_dt() -> datetime:
    return datetime.now(timezone.utc)


def _now() -> str:
    return _agora_dt().isoformat()


def _normalizar(texto: Any) -> str:
    """Remove acentos e caixa para comparar categorias/itens."""
    sem_acento = unicodedata.normalize("NFKD", str(texto or ""))
    return sem_acento.encode("ascii", "ignore").decode("utf-8").strip().lower()


def _normalizar_cpf(valor: Any) -> str:
    return re.sub(r"\D+", "", str(valor or ""))


def _formatar_cpf(valor: Any) -> str:
    digitos = _normalizar_cpf(valor)
    if len(digitos) == 11:
        return f"{digitos[:3]}.{digitos[3:6]}.{digitos[6:9]}-{digitos[9:]}"
    return str(valor or "")


def _cpf_mascarado(valor: Any) -> str:
    digitos = _normalizar_cpf(valor)
    if len(digitos) != 11:
        return "***.***.***-**"
    return f"***.***.***-{digitos[-2:]}"


def _cpf_hash(valor: Any) -> str:
    digitos = _normalizar_cpf(valor)
    if not digitos:
        return ""
    return hashlib.sha256(f"{digitos}{CPF_PEPPER}".encode("utf-8")).hexdigest()


def _cpf_criptografado(valor: Any) -> str:
    digitos = _normalizar_cpf(valor)
    if not digitos:
        return ""
    try:
        return _FERNET.encrypt(digitos.encode("utf-8")).decode("utf-8")
    except Exception:
        return ""


def _cpf_valido(valor: Any) -> bool:
    """Validação matemática real dos dígitos verificadores do CPF.

    Os três CPFs de demonstração são aceitos por contrato do produto, mesmo
    sem passar no cálculo, para permitir a apresentação das contas seed.
    """
    digitos = _normalizar_cpf(valor)
    if digitos in CPFS_SEED:
        return True
    if len(digitos) != 11 or len(set(digitos)) == 1:
        return False
    try:
        numeros = [int(digito) for digito in digitos]
    except ValueError:
        return False
    for posicao in (9, 10):
        soma = sum(
            numeros[indice] * ((posicao + 1) - indice)
            for indice in range(posicao)
        )
        digito = (soma * 10) % 11
        if digito == 10:
            digito = 0
        if digito != numeros[posicao]:
            return False
    return True


def _hash_senha(senha: str, salt: Optional[str] = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    derivada = hashlib.pbkdf2_hmac(
        "sha256",
        str(senha).encode("utf-8"),
        bytes.fromhex(salt_hex),
        PBKDF2_ITERACOES,
    )
    return f"pbkdf2_sha256${PBKDF2_ITERACOES}${salt_hex}${derivada.hex()}"


def _verificar_senha(senha: str, armazenado: Any) -> bool:
    texto = str(armazenado or "")
    partes = texto.split("$")
    if len(partes) != 4 or partes[0] != "pbkdf2_sha256":
        return False
    try:
        iteracoes = int(partes[1])
        salt = bytes.fromhex(partes[2])
        esperado = bytes.fromhex(partes[3])
    except ValueError:
        return False
    calculado = hashlib.pbkdf2_hmac(
        "sha256", str(senha).encode("utf-8"), salt, iteracoes
    )
    return hmac.compare_digest(calculado, esperado)


def _usuario_publico(usuario: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    if not usuario:
        return {}
    publico = {
        chave: valor
        for chave, valor in deepcopy(usuario).items()
        if chave not in CAMPOS_PRIVADOS_USUARIO
    }
    publico["cpf"] = _formatar_cpf(publico.get("cpf"))
    publico.setdefault("cpf_mascarado", _cpf_mascarado(publico.get("cpf")))
    return publico


def _criar_token(usuario: Dict[str, Any]) -> Tuple[str, str]:
    emitido = _agora_dt()
    expira = emitido + timedelta(hours=JWT_EXP_HOURS)
    payload = {
        "sub": str(usuario.get("id")),
        "perfil": str(usuario.get("perfil") or "cidadao"),
        "nome": str(usuario.get("nome") or ""),
        "email": str(usuario.get("email") or ""),
        "iat": int(emitido.timestamp()),
        "exp": int(expira.timestamp()),
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return token, expira.isoformat()


def _decodificar_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sessão expirada. Entre novamente.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token de acesso inválido.")


def _percentual(peso: float, capacidade: float) -> int:
    if not capacidade:
        return 0
    return int(round((float(peso) / float(capacidade)) * 100))


def _status(totem: Dict[str, Any], percentual: int) -> str:
    if not totem.get("online", True):
        return "SEM_CONEXAO"
    if percentual >= LIMIAR_ALERTA:
        return "CHEIO"
    if percentual >= 50:
        return "ENCHENDO"
    return "LIVRE"


def _formatar_totem(totem: Dict[str, Any]) -> Dict[str, Any]:
    item = deepcopy(totem)
    item.setdefault("endereco", "")
    item.setdefault("horario", "")
    item.setdefault("lat", None)
    item.setdefault("lng", None)
    peso = float(item.get("peso_atual_kg") or 0)
    capacidade = float(item.get("capacidade_max_kg") or 50)
    percentual = _percentual(peso, capacidade)
    item["percentual_lotacao"] = percentual
    item["status"] = _status(item, percentual)
    return item


TOTENS_BASE: List[Dict[str, Any]] = [
    {
        "codigo": "TOT-01",
        "nome": "Totem Ganha Tempo Centro",
        "bairro": "Centro Sul",
        "distancia_km": 1.9,
        "peso_atual_kg": 38.5,
        "pos_x": 58.0,
        "pos_y": 30.0,
        "online": True,
        "endereco": "Praça da República, 315 — Centro, Cuiabá-MT",
        "horario": "Seg–Sex, 08h–18h",
        "lat": -15.6010,
        "lng": -56.0990,
    },
    {
        "codigo": "TOT-02",
        "nome": "Totem Rodoviária",
        "bairro": "Rodoviária Parque",
        "distancia_km": 2.0,
        "peso_atual_kg": 34.0,
        "pos_x": 34.0,
        "pos_y": 62.0,
        "online": True,
        "endereco": "Av. Cavalcante Nunes, 500 — Rodoviária, Cuiabá-MT",
        "horario": "Todos os dias, 06h–22h",
        "lat": -15.6090,
        "lng": -56.1030,
    },
    {
        "codigo": "TOT-03",
        "nome": "Totem UFMT",
        "bairro": "Boa Esperança",
        "distancia_km": 2.4,
        "peso_atual_kg": 31.0,
        "pos_x": 68.0,
        "pos_y": 54.0,
        "online": True,
        "endereco": "Av. Fernando Corrêa da Costa, 2367 — Boa Esperança, Cuiabá-MT",
        "horario": "Seg–Sex, 07h–19h",
        "lat": -15.6060,
        "lng": -56.0960,
    },
    {
        "codigo": "TOT-04",
        "nome": "Totem Pantanal Shopping",
        "bairro": "Jardim Aclimação",
        "distancia_km": 2.5,
        "peso_atual_kg": 12.0,
        "pos_x": 48.0,
        "pos_y": 42.0,
        "online": True,
        "endereco": "Av. Isaac Póvoas, 500 — Jardim Aclimação, Cuiabá-MT",
        "horario": "Todos os dias, 10h–22h",
        "lat": -15.5770,
        "lng": -56.1000,
    },
    {
        "codigo": "TOT-05",
        "nome": "Totem Parque Mãe Bonifácia",
        "bairro": "Duque de Caxias",
        "distancia_km": 2.9,
        "peso_atual_kg": 17.0,
        "pos_x": 72.0,
        "pos_y": 26.0,
        "online": True,
        "endereco": "Rua 13 de Outubro, s/n — Duque de Caxias, Cuiabá-MT",
        "horario": "Todos os dias, 08h–18h",
        "lat": -15.5740,
        "lng": -56.0970,
    },
    {
        "codigo": "TOT-06",
        "nome": "Totem UNIC Beira Rio",
        "bairro": "Beira Rio",
        "distancia_km": 3.1,
        "peso_atual_kg": 27.0,
        "pos_x": 26.0,
        "pos_y": 34.0,
        "online": True,
        "endereco": "Av. Fernando Corrêa da Costa, 1195 — Beira Rio, Cuiabá-MT",
        "horario": "Seg–Sex, 08h–20h",
        "lat": -15.5890,
        "lng": -56.1010,
    },
    {
        "codigo": "TOT-07",
        "nome": "Totem CPA / Morada do Ouro",
        "bairro": "CPA II",
        "distancia_km": 4.8,
        "peso_atual_kg": 42.0,
        "pos_x": 80.0,
        "pos_y": 70.0,
        "online": True,
        "endereco": "Av. Jornalista Manoel de Menezes, 1300 — CPA II, Cuiabá-MT",
        "horario": "Seg–Sáb, 08h–18h",
        "lat": -15.6150,
        "lng": -56.1050,
    },
    {
        "codigo": "TOT-08",
        "nome": "Totem Parque das Águas",
        "bairro": "Centro Político",
        "distancia_km": 4.2,
        "peso_atual_kg": 21.0,
        "pos_x": 42.0,
        "pos_y": 20.0,
        "online": False,
        "endereco": "Av. República do Líbano, s/n — Centro Político, Cuiabá-MT",
        "horario": "Todos os dias, 08h–18h",
        "lat": -15.5980,
        "lng": -56.1010,
    },
    {
        "codigo": "TOT-09",
        "nome": "Totem Orla do Porto",
        "bairro": "Porto",
        "distancia_km": 3.6,
        "peso_atual_kg": 6.0,
        "pos_x": 20.0,
        "pos_y": 76.0,
        "online": True,
        "endereco": "Av. Getúlio Vargas, 800 — Porto, Cuiabá-MT",
        "horario": "Todos os dias, 06h–20h",
        "lat": -15.6040,
        "lng": -56.1100,
    },
    {
        "codigo": "TOT-10",
        "nome": "Totem Coxipó",
        "bairro": "Coxipó",
        "distancia_km": 5.4,
        "peso_atual_kg": 9.0,
        "pos_x": 60.0,
        "pos_y": 86.0,
        "online": True,
        "endereco": "Av. Presidente Castelo Branco, 3200 — Coxipó, Cuiabá-MT",
        "horario": "Seg–Sex, 08h–17h",
        "lat": -15.6320,
        "lng": -56.0900,
    },
]

DESCARTES_BASE: List[Dict[str, Any]] = [
    {
        "protocolo": "PROTO-2026-0001",
        "categoria_item": "Monitor/Eletroportátil",
        "peso_kg": 2.5,
        "ecocoins_gerados": 500,
        "valor_iptu_reais": 25.0,
        "sincronizado_offline": False,
        "codigo_totem": "TOT-01",
        "dias": 12,
    },
    {
        "protocolo": "PROTO-2026-0002",
        "categoria_item": "Notebook/Placa-mãe",
        "peso_kg": 1.8,
        "ecocoins_gerados": 360,
        "valor_iptu_reais": 18.0,
        "sincronizado_offline": False,
        "codigo_totem": "TOT-03",
        "dias": 8,
    },
    {
        "protocolo": "PROTO-2026-0003",
        "categoria_item": "Cabos/Roteador",
        "peso_kg": 1.2,
        "ecocoins_gerados": 240,
        "valor_iptu_reais": 12.0,
        "sincronizado_offline": True,
        "codigo_totem": "TOT-04",
        "dias": 4,
    },
    {
        "protocolo": "PROTO-2026-0004",
        "categoria_item": "Smartphone/Tablet",
        "peso_kg": 0.7,
        "ecocoins_gerados": 140,
        "valor_iptu_reais": 7.0,
        "sincronizado_offline": False,
        "codigo_totem": "TOT-05",
        "dias": 2,
    },
]


def _seed_memoria() -> Dict[str, List[Dict[str, Any]]]:
    """Espelho local idêntico ao estado base de supabase/schema.sql."""
    usuario_id = str(uuid.uuid4())
    agora = _agora_dt()

    ids: Dict[str, str] = {}
    totens: List[Dict[str, Any]] = []
    for indice, base in enumerate(TOTENS_BASE):
        codigo = base["codigo"]
        ids[codigo] = str(uuid.uuid4())
        totens.append(
            {
                "id": ids[codigo],
                **deepcopy(base),
                "capacidade_max_kg": 50.0,
                "atualizado_em": (agora - timedelta(minutes=indice * 3)).isoformat(),
            }
        )

    descartes: List[Dict[str, Any]] = []
    for base in DESCARTES_BASE:
        detalhes = [
            {
                "categoria_item": base["categoria_item"],
                "quantidade": 1,
                "peso_kg": base["peso_kg"],
                "peso_total_kg": base["peso_kg"],
            }
        ]
        descartes.append(
            {
                "id": str(uuid.uuid4()),
                "usuario_id": usuario_id,
                "totem_id": ids[base["codigo_totem"]],
                "protocolo": base["protocolo"],
                "categoria_item": base["categoria_item"],
                "itens_detalhe": detalhes,
                "peso_kg": base["peso_kg"],
                "sensor_indutivo_ok": True,
                "camera_circuitos_ok": True,
                "ecocoins_gerados": base["ecocoins_gerados"],
                "valor_iptu_reais": base["valor_iptu_reais"],
                "sincronizado_offline": base["sincronizado_offline"],
                "criado_em": (agora - timedelta(days=base["dias"])).isoformat(),
            }
        )

    alertas = [
        {
            "id": str(uuid.uuid4()),
            "totem_id": ids["TOT-07"],
            "percentual_lotacao": 84.0,
            "peso_coletar_kg": 42.0,
            "status": "PENDENTE",
            "criado_em": agora.isoformat(),
            "comprovante_codigo": None,
            "concluido_em": None,
        }
    ]

    consentimento = (agora - timedelta(days=120)).isoformat()
    usuarios = [
        {
            "id": usuario_id,
            "nome": "Maria Silva",
            "email": "maria@ecocuiaba.mt.gov.br",
            "cpf": "123.456.789-00",
            "cpf_mascarado": _cpf_mascarado("123.456.789-00"),
            "cpf_hash": _cpf_hash("123.456.789-00"),
            "cpf_criptografado": _cpf_criptografado("123.456.789-00"),
            "senha_hash": _hash_senha(SENHA_SEED, "b5f1c2d3e4a5968778695a4b3c2d1e0f"),
            "perfil": "cidadao",
            "telefone": None,
            "bairro": "Centro Sul",
            "consentimento_lgpd": True,
            "consentimento_em": consentimento,
            "ativo": True,
            "ecocoins": 1240,
            "meta_iptu_reais": 100.0,
            "criado_em": consentimento,
            "atualizado_em": agora.isoformat(),
        },
        {
            "id": str(uuid.uuid4()),
            "nome": "Cooperativa Cuiabá Verde",
            "email": "coleta@cooperativa.mt.gov.br",
            "cpf": "234.567.890-11",
            "cpf_mascarado": _cpf_mascarado("234.567.890-11"),
            "cpf_hash": _cpf_hash("234.567.890-11"),
            "cpf_criptografado": _cpf_criptografado("234.567.890-11"),
            "senha_hash": _hash_senha(SENHA_SEED, "c6a2d4e8f0b1357913579bdf2468ace0"),
            "perfil": "cooperativa",
            "telefone": None,
            "bairro": "Cuiabá",
            "consentimento_lgpd": True,
            "consentimento_em": consentimento,
            "ativo": True,
            "ecocoins": 0,
            "meta_iptu_reais": 0.0,
            "criado_em": consentimento,
            "atualizado_em": agora.isoformat(),
        },
        {
            "id": str(uuid.uuid4()),
            "nome": "Auditoria SEFAZ Cuiabá",
            "email": "sefaz@cuiaba.mt.gov.br",
            "cpf": "345.678.901-22",
            "cpf_mascarado": _cpf_mascarado("345.678.901-22"),
            "cpf_hash": _cpf_hash("345.678.901-22"),
            "cpf_criptografado": _cpf_criptografado("345.678.901-22"),
            "senha_hash": _hash_senha(SENHA_SEED, "d7b3e5f901c2468a2468ace013579bdf"),
            "perfil": "prefeitura",
            "telefone": None,
            "bairro": "Cuiabá",
            "consentimento_lgpd": True,
            "consentimento_em": consentimento,
            "ativo": True,
            "ecocoins": 0,
            "meta_iptu_reais": 0.0,
            "criado_em": consentimento,
            "atualizado_em": agora.isoformat(),
        },
    ]

    return {
        "usuarios": usuarios,
        "totens": totens,
        "descartes": descartes,
        "alertas_cooperativa": alertas,
        "resgates": [],
        "audit_logs": [],
    }


MEMORY: Dict[str, List[Dict[str, Any]]] = _seed_memoria()


class SupabaseStore:
    """Cliente REST do Supabase com degradação automática para memória."""

    def __init__(self) -> None:
        url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        key = os.getenv("SUPABASE_KEY", "").strip()
        self.enabled = bool(url and key)
        self.url = url
        self.key = key
        self.client = httpx.Client(timeout=httpx.Timeout(6.0)) if self.enabled else None
        self.degraded = not self.enabled

    def _headers(self, prefer: Optional[str] = None) -> Dict[str, str]:
        headers = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    def select(self, table: str) -> Optional[List[Dict[str, Any]]]:
        if not self.enabled or self.client is None:
            return None
        try:
            response = self.client.get(
                f"{self.url}/rest/v1/{table}",
                params={"select": "*"},
                headers=self._headers(),
            )
            response.raise_for_status()
            payload = response.json()
            self.degraded = False
            return payload if isinstance(payload, list) else None
        except Exception:
            self.degraded = True
            return None

    def insert(self, table: str, row: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.enabled or self.client is None:
            return None
        try:
            response = self.client.post(
                f"{self.url}/rest/v1/{table}",
                headers=self._headers(prefer="return=representation"),
                json=row,
            )
            response.raise_for_status()
            payload = response.json()
            self.degraded = False
            if isinstance(payload, list) and payload:
                return payload[0]
            return None
        except Exception:
            self.degraded = True
            return None

    def update(self, table: str, row_id: str, patch: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.enabled or self.client is None:
            return None
        try:
            response = self.client.patch(
                f"{self.url}/rest/v1/{table}",
                params={"id": f"eq.{row_id}"},
                headers=self._headers(prefer="return=representation"),
                json=patch,
            )
            response.raise_for_status()
            payload = response.json()
            self.degraded = False
            if isinstance(payload, list) and payload:
                return payload[0]
            return None
        except Exception:
            self.degraded = True
            return None

    def delete(self, table: str, row_id: str) -> Optional[List[Dict[str, Any]]]:
        if not self.enabled or self.client is None:
            return None
        try:
            response = self.client.delete(
                f"{self.url}/rest/v1/{table}",
                params={"id": f"eq.{row_id}"},
                headers=self._headers(prefer="return=representation"),
            )
            response.raise_for_status()
            payload = response.json()
            self.degraded = False
            return payload if isinstance(payload, list) else None
        except Exception:
            self.degraded = True
            return None


STORE = SupabaseStore()


def db_select(table: str) -> List[Dict[str, Any]]:
    remoto = STORE.select(table)
    if remoto is not None:
        MEMORY[table] = deepcopy(remoto)
    return deepcopy(MEMORY[table])


def db_insert(table: str, row: Dict[str, Any]) -> Dict[str, Any]:
    local = deepcopy(row)
    MEMORY[table].append(local)
    remoto = STORE.insert(table, row)
    if remoto is not None:
        MEMORY[table][-1] = deepcopy(remoto)
        return deepcopy(remoto)
    return deepcopy(local)


def db_update(table: str, row_id: str, patch: Dict[str, Any]) -> Dict[str, Any]:
    indice = next(
        (i for i, item in enumerate(MEMORY[table]) if str(item.get("id")) == str(row_id)),
        None,
    )
    if indice is None:
        raise HTTPException(status_code=404, detail=f"Registro {row_id} não encontrado em {table}.")
    MEMORY[table][indice].update(deepcopy(patch))
    remoto = STORE.update(table, row_id, patch)
    if remoto is not None:
        MEMORY[table][indice] = deepcopy(remoto)
    return deepcopy(MEMORY[table][indice])


def db_delete(table: str, row_id: str) -> Optional[Dict[str, Any]]:
    indice = next(
        (i for i, item in enumerate(MEMORY[table]) if str(item.get("id")) == str(row_id)),
        None,
    )
    if indice is None:
        return None
    removido = MEMORY[table].pop(indice)
    remoto = STORE.delete(table, row_id)
    if remoto is not None:
        return deepcopy(remoto[0]) if remoto else removido
    return deepcopy(removido)


def _achar_usuario_por_email(email: Any) -> Optional[Dict[str, Any]]:
    alvo = str(email or "").strip().lower()
    if not alvo:
        return None
    return next(
        (
            usuario
            for usuario in db_select("usuarios")
            if str(usuario.get("email") or "").strip().lower() == alvo
        ),
        None,
    )


def _achar_usuario_por_cpf(cpf: Any) -> Optional[Dict[str, Any]]:
    digitos = _normalizar_cpf(cpf)
    if not digitos:
        return None
    return next(
        (
            usuario
            for usuario in db_select("usuarios")
            if _normalizar_cpf(usuario.get("cpf")) == digitos
        ),
        None,
    )


def _dados_pessoais_completos(cpf: Any, email: Any = None) -> Dict[str, Any]:
    digitos = _normalizar_cpf(cpf)
    return {
        "cpf": _formatar_cpf(digitos),
        "cpf_mascarado": _cpf_mascarado(digitos),
        "cpf_hash": _cpf_hash(digitos),
        "cpf_criptografado": _cpf_criptografado(digitos),
        "email": str(email or "").strip().lower() or None,
        "atualizado_em": _now(),
    }


def _garantir_contas_seed() -> None:
    """Cria/repara as três contas de demonstração sem apagar dados reais.

    Executado na inicialização da API e no reset. Também faz backfill das
    colunas de privacidade em usuários legados criados antes da migração.
    """
    seed = _seed_memoria()
    for semente in seed["usuarios"]:
        existente = _achar_usuario_por_cpf(semente["cpf"]) or _achar_usuario_por_email(
            semente["email"]
        )
        if existente is None:
            db_insert("usuarios", deepcopy(semente))
            continue
        patch = {
            "nome": semente["nome"],
            "email": existente.get("email") or semente["email"],
            "perfil": semente["perfil"],
            "ativo": True,
            "consentimento_lgpd": True,
            "consentimento_em": existente.get("consentimento_em")
            or semente["consentimento_em"],
            "consentimento_versao": LGPD_VERSAO_TERMOS,
            **_dados_pessoais_completos(semente["cpf"], semente["email"]),
        }
        if not existing_senha(existente):
            patch["senha_hash"] = semente["senha_hash"]
        if _normalizar_cpf(existente.get("cpf")) == "12345678900":
            patch["ecocoins"] = max(int(existente.get("ecocoins") or 0), 1240)
            patch["meta_iptu_reais"] = float(existente.get("meta_iptu_reais") or 100.0)
        db_update("usuarios", existente["id"], patch)

    # Backfill de privacidade para qualquer outro titular já cadastrado.
    for usuario in db_select("usuarios"):
        if str(usuario.get("perfil") or "") not in PERFIS_VALIDOS:
            db_update("usuarios", usuario["id"], {"perfil": "cidadao"})
        if not usuario.get("cpf_hash") or not usuario.get("cpf_mascarado"):
            db_update(
                "usuarios",
                usuario["id"],
                _dados_pessoais_completos(usuario.get("cpf"), usuario.get("email")),
            )
        if "ativo" not in usuario:
            db_update("usuarios", usuario["id"], {"ativo": True})


def existing_senha(usuario: Dict[str, Any]) -> bool:
    return bool(str(usuario.get("senha_hash") or "").strip())


def _registrar_auditoria(
    usuario: Optional[Dict[str, Any]],
    acao: str,
    detalhes: Optional[Dict[str, Any]] = None,
    request: Optional[Request] = None,
    perfil: Optional[str] = None,
) -> None:
    registro = {
        "id": str(uuid.uuid4()),
        "usuario_id": str(usuario.get("id")) if usuario else None,
        "perfil": perfil or (str(usuario.get("perfil")) if usuario else None),
        "acao": acao,
        "detalhes": deepcopy(detalhes or {}),
        "ip_origem": _ip_requisicao(request),
        "criado_em": _now(),
    }
    try:
        db_insert("audit_logs", registro)
    except Exception:
        # Auditoria nunca deve derrubar o fluxo principal.
        pass


def _ip_requisicao(request: Optional[Request]) -> str:
    if request is None:
        return "desconhecido"
    encaminhado = request.headers.get("x-forwarded-for", "")
    if encaminhado:
        return encaminhado.split(",")[0].strip()[:64]
    cliente = getattr(request, "client", None)
    return str(getattr(cliente, "host", "desconhecido"))[:64]


def _gerar_protocolo(existentes: Optional[List[Dict[str, Any]]] = None) -> str:
    linhas = existentes if existentes is not None else db_select("descartes")
    ano = _agora_dt().year
    numeros = []
    for linha in linhas:
        encontrado = re.fullmatch(r"PROTO-(\d{4})-(\d+)", str(linha.get("protocolo") or ""))
        if encontrado and int(encontrado.group(1)) == ano:
            numeros.append(int(encontrado.group(2)))
    proximo = max(numeros, default=0) + 1
    while True:
        candidato = f"PROTO-{ano}-{proximo:05d}"
        if all(str(linha.get("protocolo") or "") != candidato for linha in linhas):
            return candidato
        proximo += 1


def _gerar_mtr(codigo_totem: str, existentes: Optional[List[Dict[str, Any]]] = None) -> str:
    linhas = existentes if existentes is not None else db_select("alertas_cooperativa")
    numeros = []
    for linha in linhas:
        encontrado = re.fullmatch(
            r"MTR-\d{8}-TOT-(\d+)", str(linha.get("comprovante_codigo") or "")
        )
        if encontrado:
            numeros.append(int(encontrado.group(1)))
    proximo = max(numeros, default=0) + 1
    return f"MTR-{_agora_dt().strftime('%Y%m%d')}-TOT-{proximo:05d}"


def _gerar_voucher() -> str:
    return f"RESG-{_agora_dt().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"


def _usuario_por_id_ou_cpf(
    usuario_id: Optional[str] = None,
    cpf: Optional[str] = None,
    obrigatorio: bool = True,
) -> Optional[Dict[str, Any]]:
    usuarios = db_select("usuarios")
    if usuario_id:
        encontrado = next(
            (u for u in usuarios if str(u.get("id")) == str(usuario_id)), None
        )
    elif cpf:
        digitos = _normalizar_cpf(cpf)
        encontrado = (
            next((u for u in usuarios if _normalizar_cpf(u.get("cpf")) == digitos), None)
            if digitos
            else None
        )
    else:
        encontrado = next(
            (u for u in usuarios if _normalizar_cpf(u.get("cpf")) == "12345678900"), None
        )
        if encontrado is None and usuarios:
            encontrado = usuarios[0]
    if encontrado is None and obrigatorio:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return encontrado


def _usuario_principal() -> Dict[str, Any]:
    encontrado = _usuario_por_id_ou_cpf(obrigatorio=False)
    if encontrado is not None:
        return encontrado
    return db_insert("usuarios", deepcopy(_seed_memoria()["usuarios"][0]))


def _buscar_totem_opcional(totem_id: Any) -> Optional[Dict[str, Any]]:
    if totem_id is None:
        return None
    return next(
        (
            t
            for t in db_select("totens")
            if str(t.get("id")) == str(totem_id) or str(t.get("codigo")) == str(totem_id)
        ),
        None,
    )


def _buscar_totem(totem_id: str) -> Dict[str, Any]:
    totem = _buscar_totem_opcional(totem_id)
    if totem is None:
        raise HTTPException(status_code=404, detail=f"Totem {totem_id} não encontrado.")
    return totem


def _totens_formatados() -> List[Dict[str, Any]]:
    return [_formatar_totem(totem) for totem in db_select("totens")]


def _peso_padrao(categoria: str) -> Optional[float]:
    return PESOS_PADRAO.get(_normalizar(categoria))


def _comprovante(
    descarte: Dict[str, Any],
    usuario: Optional[Dict[str, Any]] = None,
    totem: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    if usuario is None:
        usuario = _usuario_por_id_ou_cpf(usuario_id=descarte.get("usuario_id"), obrigatorio=False)
    if totem is None:
        totem = _buscar_totem_opcional(descarte.get("totem_id"))
    usuario = usuario or {}
    totem = totem or {}

    itens = descarte.get("itens_detalhe")
    if not isinstance(itens, list) or not itens:
        peso = float(descarte.get("peso_kg") or 0)
        itens = [
            {
                "categoria_item": descarte.get("categoria_item") or "",
                "quantidade": 1,
                "peso_kg": peso,
                "peso_total_kg": peso,
            }
        ]

    return {
        "protocolo": str(descarte.get("protocolo") or ""),
        "cpf": _formatar_cpf(usuario.get("cpf")),
        "nome": usuario.get("nome") or "",
        "totem": totem.get("codigo") or str(totem.get("id") or ""),
        "bairro": totem.get("bairro") or "",
        "itens": deepcopy(itens),
        "categoria": descarte.get("categoria_item") or "",
        "peso_auditado_kg": round(float(descarte.get("peso_kg") or 0), 2),
        "ecocoins_creditadas": int(descarte.get("ecocoins_gerados") or 0),
        "valor_iptu_reais": round(float(descarte.get("valor_iptu_reais") or 0), 2),
        "emitido_em": descarte.get("criado_em") or _now(),
        "referencia_legal": LEI_REFERENCIA,
    }


def _resumo(
    usuario: Dict[str, Any],
    descartes: List[Dict[str, Any]],
    alertas: List[Dict[str, Any]],
    totens: List[Dict[str, Any]],
) -> Dict[str, Any]:
    ecocoins = int(usuario.get("ecocoins") or 0)
    desconto = round(ecocoins * REAIS_POR_COIN, 2)
    meta = float(usuario.get("meta_iptu_reais") or 100.0)
    kg_reciclados = round(sum(float(d.get("peso_kg") or 0) for d in descartes), 2)
    return {
        "ecocoins": ecocoins,
        "desconto_iptu_reais": desconto,
        "valor_iptu_reais": desconto,
        "meta_iptu_reais": meta,
        "falta_meta_reais": round(max(0.0, meta - desconto), 2),
        "progresso_percentual": min(100, int(round((desconto / meta) * 100))) if meta else 0,
        "total_descartes": len(descartes),
        "kg_reciclados": kg_reciclados,
        "co2_evitado_kg": round(kg_reciclados * KG_CO2_EVITADO_POR_KG, 2),
        "totens_online": sum(1 for t in totens if t.get("online")),
        "totens_total": len(totens),
        "alertas_ativos": sum(1 for a in alertas if a.get("status") in STATUS_ALERTA_ATIVOS),
        "peso_total_totens_kg": round(
            sum(float(t.get("peso_atual_kg") or 0) for t in totens), 2
        ),
        "cotacao": COTACAO,
    }


class ConfigPadrao(BaseModel):
    model_config = ConfigDict(extra="ignore")


class LoginRequest(ConfigPadrao):
    nome: str = Field(min_length=1, max_length=120)
    cpf: str = Field(min_length=1, max_length=30)

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, valor: str) -> str:
        limpo = valor.strip()
        if not limpo:
            raise ValueError("Nome é obrigatório.")
        return limpo

    @field_validator("cpf")
    @classmethod
    def validar_cpf(cls, valor: str) -> str:
        return valor.strip()


class UsuarioPatchRequest(ConfigPadrao):
    nome: Optional[str] = None
    meta_iptu_reais: Optional[float] = None
    telefone: Optional[str] = None
    bairro: Optional[str] = None

    @field_validator("nome")
    @classmethod
    def validar_nome(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        limpo = valor.strip()
        if not limpo:
            raise ValueError("Nome não pode ficar vazio.")
        return limpo

    @field_validator("meta_iptu_reais")
    @classmethod
    def validar_meta(cls, valor: Optional[float]) -> Optional[float]:
        if valor is not None and valor < 0:
            raise ValueError("meta_iptu_reais não pode ser negativa.")
        return valor

    @field_validator("telefone", "bairro")
    @classmethod
    def limpar_opcionais(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        limpo = valor.strip()
        return limpo or None


class RegistroRequest(ConfigPadrao):
    nome: str = Field(min_length=2, max_length=120)
    email: EmailStr
    cpf: str = Field(min_length=11, max_length=20)
    senha: str = Field(min_length=8, max_length=128)
    perfil: str = Field(default="cidadao")
    telefone: Optional[str] = Field(default=None, max_length=30)
    bairro: Optional[str] = Field(default=None, max_length=120)
    consentimento_lgpd: bool = False

    @field_validator("nome")
    @classmethod
    def validar_nome_registro(cls, valor: str) -> str:
        limpo = valor.strip()
        if len(limpo) < 2:
            raise ValueError("Informe o nome completo.")
        return limpo

    @field_validator("email")
    @classmethod
    def normalizar_email(cls, valor: Any) -> str:
        return str(valor).strip().lower()

    @field_validator("cpf")
    @classmethod
    def validar_cpf_registro(cls, valor: str) -> str:
        digitos = _normalizar_cpf(valor)
        if not _cpf_valido(digitos):
            raise ValueError("CPF inválido. Confira os 11 dígitos.")
        return _formatar_cpf(digitos)

    @field_validator("senha")
    @classmethod
    def validar_senha_registro(cls, valor: str) -> str:
        if len(valor) < 8:
            raise ValueError("A senha deve ter pelo menos 8 caracteres.")
        if not re.search(r"[A-Za-z]", valor) or not re.search(r"\d", valor):
            raise ValueError("A senha deve combinar letras e números.")
        return valor

    @field_validator("perfil")
    @classmethod
    def validar_perfil_registro(cls, valor: str) -> str:
        limpo = str(valor or "cidadao").strip().lower()
        if limpo in ("sefaz", "prefeitura_sefaz", "auditoria"):
            limpo = "prefeitura"
        if limpo not in PERFIS_VALIDOS:
            raise ValueError("Perfil inválido. Use cidadao, cooperativa ou prefeitura.")
        return limpo

    @field_validator("telefone", "bairro")
    @classmethod
    def limpar_opcionais(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        limpo = valor.strip()
        return limpo or None

    @model_validator(mode="after")
    def exigir_consentimento(self) -> "RegistroRequest":
        if not self.consentimento_lgpd:
            raise ValueError(
                "É obrigatório aceitar os Termos de Uso e a Política de Privacidade (LGPD)."
            )
        return self


class LoginAuthRequest(ConfigPadrao):
    email: Optional[str] = None
    cpf: Optional[str] = None
    senha: str = Field(min_length=1, max_length=128)

    @model_validator(mode="after")
    def exigir_identificador(self) -> "LoginAuthRequest":
        if not (self.email or self.cpf):
            raise ValueError("Informe e-mail ou CPF para entrar.")
        return self


class ItemDescarte(ConfigPadrao):
    categoria_item: str = Field(min_length=1)
    quantidade: int = Field(default=1, gt=0, le=1000)
    peso_kg: Optional[float] = Field(default=None, gt=0, le=50)

    @field_validator("categoria_item")
    @classmethod
    def validar_categoria(cls, valor: str) -> str:
        limpo = valor.strip()
        if not limpo:
            raise ValueError("categoria_item é obrigatório.")
        return limpo


class DescarteRequest(ConfigPadrao):
    totem_id: str = Field(min_length=1)
    usuario_id: Optional[str] = None
    itens: Optional[List[ItemDescarte]] = None
    categoria_item: Optional[str] = None
    peso_kg: Optional[float] = Field(default=None, gt=0, le=50)
    sensor_indutivo_ok: bool = True
    camera_circuitos_ok: bool = True
    modo_offline_sync: bool = False

    @field_validator("categoria_item")
    @classmethod
    def validar_categoria_legada(cls, valor: Optional[str]) -> Optional[str]:
        return valor.strip() if valor else valor

    @model_validator(mode="after")
    def aceitar_formato_legado(self) -> "DescarteRequest":
        if not self.itens:
            if not self.categoria_item:
                raise ValueError("Informe 'itens' ou 'categoria_item'.")
            self.itens = [
                ItemDescarte(
                    categoria_item=self.categoria_item,
                    quantidade=1,
                    peso_kg=self.peso_kg,
                )
            ]
        return self


class ResgateRequest(ConfigPadrao):
    item: str = Field(min_length=1)
    custo_ecocoins: Optional[int] = Field(default=None, gt=0)
    usuario_id: Optional[str] = None

    @field_validator("item")
    @classmethod
    def validar_item(cls, valor: str) -> str:
        return valor.strip()


class TotemStatusRequest(ConfigPadrao):
    online: Optional[bool] = None
    status: Optional[str] = None

    @field_validator("status")
    @classmethod
    def validar_status(cls, valor: Optional[str]) -> Optional[str]:
        if valor is None:
            return None
        limpo = valor.strip().upper()
        if limpo not in STATUS_TOTEM_PERMITIDOS:
            raise ValueError(f"Status inválido. Use: {', '.join(sorted(STATUS_TOTEM_PERMITIDOS))}.")
        return limpo

    @model_validator(mode="after")
    def exigir_payload(self) -> "TotemStatusRequest":
        if self.online is None and self.status is None:
            raise ValueError("Informe 'online' ou 'status'.")
        return self


class AlertaStatusRequest(ConfigPadrao):
    status: str

    @field_validator("status")
    @classmethod
    def validar_status(cls, valor: str) -> str:
        limpo = valor.strip().upper()
        if limpo not in STATUS_ALERTA_PERMITIDOS:
            raise ValueError("Status inválido. Use PENDENTE, EM_ROTA ou CONCLUIDO.")
        return limpo


def _itens_para_gravacao(itens: List[ItemDescarte]) -> tuple[List[Dict[str, Any]], float, str]:
    """Converte itens do novo formato em detalhes, peso total e categoria agregada."""
    detalhes: List[Dict[str, Any]] = []
    categorias: List[str] = []
    peso_total = 0.0
    for item in itens:
        categoria = item.categoria_item.strip()
        peso_unitario = item.peso_kg
        if peso_unitario is None:
            peso_unitario = _peso_padrao(categoria)
        if peso_unitario is None:
            raise HTTPException(
                status_code=400,
                detail=f"Informe peso_kg para '{categoria}' ou use uma categoria do catálogo.",
            )
        quantidade = int(item.quantidade)
        peso_item = round(float(peso_unitario) * quantidade, 4)
        detalhes.append(
            {
                "categoria_item": categoria,
                "quantidade": quantidade,
                "peso_kg": round(float(peso_unitario), 4),
                "peso_total_kg": round(peso_item, 2),
            }
        )
        categorias.append(categoria if quantidade == 1 else f"{categoria} x{quantidade}")
        peso_total += peso_item
    if not detalhes:
        raise HTTPException(status_code=400, detail="Nenhum item informado para o descarte.")
    return detalhes, round(peso_total, 2), " + ".join(categorias)


def _item_catalogo(item: str) -> tuple[str, int]:
    chave = _normalizar(item)
    for nome, custo in CATALOGO_RESGATES.items():
        if _normalizar(nome) == chave:
            return nome, custo
    if chave in ALIASES_RESGATE:
        nome = ALIASES_RESGATE[chave]
        return nome, CATALOGO_RESGATES[nome]
    raise HTTPException(
        status_code=400,
        detail=f"Item inválido. Catálogo: {', '.join(CATALOGO_RESGATES.keys())}.",
    )


_garantir_contas_seed()

app = FastAPI(
    title="EcoCuiabá API",
    description=f"Descarte inteligente de lixo eletrônico — {LEI_REFERENCIA}",
    version="3.0.0",
)

origins = [
    origem.strip()
    for origem in os.getenv("CORS_ORIGINS", ",".join(CORS_PADRAO)).split(",")
    if origem.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or CORS_PADRAO,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def blindagem_http(request: Request, call_next):
    """Rate limit, headers de segurança e resposta 429 padronizada."""
    caminho = request.url.path
    if request.method != "OPTIONS" and (
        caminho.startswith("/api/auth/") or caminho == "/api/descartar"
    ):
        ip = _ip_requisicao(request)
        agora = time.monotonic()
        fila = _RATE_LIMIT[ip]
        while fila and agora - fila[0] >= RATE_LIMIT_JANELA_SEGUNDOS:
            fila.popleft()
        if len(fila) >= RATE_LIMIT_MAX_REQUESTS:
            return JSONResponse(
                status_code=429,
                content={
                    "detail": "Muitas requisições. Aguarde um minuto e tente novamente."
                },
                headers={
                    "Retry-After": str(RATE_LIMIT_JANELA_SEGUNDOS),
                    "X-Content-Type-Options": "nosniff",
                    "X-Frame-Options": "DENY",
                    "Referrer-Policy": "no-referrer",
                },
            )
        fila.append(agora)

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "geolocation=(self), camera=(self)")
    return response


security = HTTPBearer(auto_error=False)


def get_current_user_optional(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Optional[Dict[str, Any]]:
    if credentials is None or not credentials.credentials:
        return None
    payload = _decodificar_token(credentials.credentials)
    usuario = next(
        (
            item
            for item in db_select("usuarios")
            if str(item.get("id")) == str(payload.get("sub"))
        ),
        None,
    )
    if usuario is None or usuario.get("ativo") is False:
        raise HTTPException(status_code=401, detail="Conta inativa ou não encontrada.")
    return usuario


def get_current_user(
    usuario: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    if usuario is None:
        raise HTTPException(
            status_code=401,
            detail="Autenticação obrigatória. Envie o token Bearer.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return usuario


def require_role(papeis: List[str]):
    permitidos = tuple(papeis)

    def dependencia(
        request: Request,
        usuario: Dict[str, Any] = Depends(get_current_user),
    ) -> Dict[str, Any]:
        perfil = str(usuario.get("perfil") or "cidadao")
        if perfil not in permitidos:
            _registrar_auditoria(
                usuario,
                "ACESSO_NEGADO",
                {
                    "rota": request.url.path,
                    "metodo": request.method,
                    "perfil_exigido": list(permitidos),
                },
                request,
                perfil=perfil,
            )
            raise HTTPException(
                status_code=403,
                detail="Seu perfil não tem permissão para acessar este recurso.",
            )
        return usuario

    return dependencia


@app.get("/")
def healthcheck() -> Dict[str, Any]:
    return {
        "status": "online",
        "projeto": "EcoCuiabá",
        "lei_referencia": LEI_REFERENCIA,
        "persistencia": "supabase" if STORE.enabled and not STORE.degraded else "memoria",
        "supabase_configurado": STORE.enabled,
    }


@app.post("/api/auth/register")
def registrar_usuario(payload: RegistroRequest, request: Request) -> Dict[str, Any]:
    if _achar_usuario_por_email(payload.email) is not None:
        raise HTTPException(status_code=409, detail="Já existe uma conta com este e-mail.")
    if _achar_usuario_por_cpf(payload.cpf) is not None:
        raise HTTPException(status_code=409, detail="Já existe uma conta com este CPF.")

    agora = _now()
    dados_cpf = _dados_pessoais_completos(payload.cpf, payload.email)
    usuario = db_insert(
        "usuarios",
        {
            "id": str(uuid.uuid4()),
            "nome": payload.nome,
            "email": payload.email,
            "cpf": dados_cpf["cpf"],
            "cpf_mascarado": dados_cpf["cpf_mascarado"],
            "cpf_hash": dados_cpf["cpf_hash"],
            "cpf_criptografado": dados_cpf["cpf_criptografado"],
            "senha_hash": _hash_senha(payload.senha),
            "perfil": payload.perfil,
            "telefone": payload.telefone,
            "bairro": payload.bairro,
            "consentimento_lgpd": True,
            "consentimento_em": agora,
            "consentimento_versao": LGPD_VERSAO_TERMOS,
            "ativo": True,
            "ecocoins": 100 if payload.perfil == "cidadao" else 0,
            "meta_iptu_reais": 100.0 if payload.perfil == "cidadao" else 0.0,
            "criado_em": agora,
            "atualizado_em": agora,
        },
    )
    token, expira_em = _criar_token(usuario)
    _registrar_auditoria(
        usuario,
        "CADASTRO",
        {"perfil": payload.perfil, "consentimento_versao": LGPD_VERSAO_TERMOS},
        request,
    )
    return {
        "mensagem": "Conta criada com sucesso. Consentimento LGPD registrado.",
        "access_token": token,
        "token_type": "bearer",
        "expira_em": expira_em,
        "usuario": _usuario_publico(usuario),
    }


@app.post("/api/auth/login")
def login_jwt(payload: LoginAuthRequest, request: Request) -> Dict[str, Any]:
    usuario: Optional[Dict[str, Any]] = None
    if payload.email:
        if "@" in payload.email:
            usuario = _achar_usuario_por_email(payload.email)
        else:
            usuario = _achar_usuario_por_cpf(payload.email)
    if usuario is None and payload.cpf:
        usuario = _achar_usuario_por_cpf(payload.cpf)

    if usuario is None:
        _registrar_auditoria(
            None,
            "LOGIN_FALHA",
            {"identificador": (payload.email or "CPF informado")[:80]},
            request,
        )
        raise HTTPException(status_code=401, detail="E-mail/CPF ou senha incorretos.")

    if usuario.get("ativo") is False:
        raise HTTPException(status_code=403, detail="Conta inativa. Procure o suporte.")

    if not _verificar_senha(payload.senha, usuario.get("senha_hash")):
        _registrar_auditoria(
            usuario, "LOGIN_FALHA", {"motivo": "senha_incorreta"}, request
        )
        raise HTTPException(status_code=401, detail="E-mail/CPF ou senha incorretos.")

    token, expira_em = _criar_token(usuario)
    _registrar_auditoria(
        usuario,
        "LOGIN",
        {"perfil": usuario.get("perfil")},
        request,
    )
    return {
        "mensagem": f"Bem-vindo(a), {usuario.get('nome') or 'titular'}.",
        "access_token": token,
        "token_type": "bearer",
        "expira_em": expira_em,
        "usuario": _usuario_publico(usuario),
    }


@app.get("/api/auth/me")
def auth_me(usuario: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    descartes = [
        item
        for item in db_select("descartes")
        if str(item.get("usuario_id")) == str(usuario.get("id"))
    ]
    resgates = [
        item
        for item in db_select("resgates")
        if str(item.get("usuario_id")) == str(usuario.get("id"))
    ]
    return {
        "usuario": _usuario_publico(usuario),
        "consentimento": {
            "aceito": bool(usuario.get("consentimento_lgpd")),
            "em": usuario.get("consentimento_em"),
            "versao": usuario.get("consentimento_versao") or LGPD_VERSAO_TERMOS,
        },
        "resumo": _resumo(
            usuario,
            descartes,
            [
                alerta
                for alerta in db_select("alertas_cooperativa")
                if alerta.get("status") in STATUS_ALERTA_ATIVOS
            ],
            _totens_formatados(),
        ),
        "total_descartes": len(descartes),
        "total_resgates": len(resgates),
        "lei_referencia": LEI_REFERENCIA,
    }


@app.get("/api/lgpd/exportar")
def exportar_dados_lgpd(
    response: Response,
    request: Request,
    usuario: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    uid = str(usuario.get("id"))
    descartes = [
        deepcopy(item)
        for item in db_select("descartes")
        if str(item.get("usuario_id")) == uid
    ]
    resgates = [
        deepcopy(item)
        for item in db_select("resgates")
        if str(item.get("usuario_id")) == uid
    ]
    auditoria = [
        deepcopy(item)
        for item in db_select("audit_logs")
        if str(item.get("usuario_id")) == uid
    ]
    _registrar_auditoria(
        usuario,
        "EXPORTACAO_LGPD",
        {"descartes": len(descartes), "resgates": len(resgates)},
        request,
    )
    response.headers["Content-Disposition"] = (
        'attachment; filename="ecocuiaba-meus-dados-lgpd.json"'
    )
    return {
        "gerado_em": _now(),
        "aviso": "Exportação de dados pessoais conforme art. 18 da LGPD (Lei 13.709/2018).",
        "titular": _usuario_publico(usuario),
        "consentimento": {
            "aceito": bool(usuario.get("consentimento_lgpd")),
            "em": usuario.get("consentimento_em"),
            "versao": usuario.get("consentimento_versao") or LGPD_VERSAO_TERMOS,
        },
        "descartes": descartes,
        "resgates": resgates,
        "auditoria": auditoria,
        "lei_referencia": LEI_REFERENCIA,
    }


@app.delete("/api/lgpd/excluir-conta")
def excluir_conta_lgpd(
    request: Request,
    confirmar: bool = Query(default=False),
    usuario: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if not confirmar:
        raise HTTPException(
            status_code=400,
            detail="Confirmação obrigatória. Envie ?confirmar=true para anonimizar a conta.",
        )
    _registrar_auditoria(
        usuario,
        "SOLICITACAO_EXCLUSAO_LGPD",
        {"perfil": usuario.get("perfil")},
        request,
    )
    anonimo = db_update(
        "usuarios",
        usuario["id"],
        {
            "nome": "Titular anonimizado",
            "email": None,
            "cpf": f"ANON-{uuid.uuid4().hex[:16]}",
            "cpf_mascarado": "***.***.***-**",
            "cpf_hash": None,
            "cpf_criptografado": None,
            "senha_hash": None,
            "telefone": None,
            "bairro": None,
            "consentimento_lgpd": False,
            "ativo": False,
            "anonimizado_em": _now(),
            "atualizado_em": _now(),
        },
    )
    _registrar_auditoria(
        anonimo,
        "CONTA_ANONIMIZADA_LGPD",
        {"direito": "art. 18, IV e VI da LGPD"},
        request,
        perfil=usuario.get("perfil"),
    )
    return {
        "mensagem": "Conta anonimizada com sucesso. Os registros de auditoria foram preservados.",
        "anonimizado_em": anonimo.get("anonimizado_em"),
        "usuario": _usuario_publico(anonimo),
    }


@app.post("/api/usuarios/login")
def login_legado(payload: LoginRequest) -> Dict[str, Any]:
    """Fluxo antigo (nome + CPF, sem senha) desativado por segurança.

    Mantido apenas para responder de forma explícita a clientes antigos.
    """
    raise HTTPException(
        status_code=410,
        detail=(
            "Este fluxo foi desativado. Use POST /api/auth/login com e-mail (ou CPF) "
            "e senha, ou POST /api/auth/register para criar sua conta."
        ),
    )


@app.patch("/api/usuarios/{usuario_id}")
def atualizar_usuario(
    usuario_id: str,
    payload: UsuarioPatchRequest,
    request: Request,
    autenticado: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    usuario = next(
        (u for u in db_select("usuarios") if str(u.get("id")) == str(usuario_id)), None
    )
    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    if (
        str(autenticado.get("id")) != str(usuario_id)
        and autenticado.get("perfil") != "prefeitura"
    ):
        raise HTTPException(status_code=403, detail="Você só pode alterar o próprio perfil.")

    patch: Dict[str, Any] = {}
    if payload.nome is not None:
        patch["nome"] = payload.nome
    if payload.meta_iptu_reais is not None:
        patch["meta_iptu_reais"] = round(float(payload.meta_iptu_reais), 2)
    if payload.telefone is not None:
        patch["telefone"] = payload.telefone
    if payload.bairro is not None:
        patch["bairro"] = payload.bairro
    if not patch:
        return {
            "mensagem": "Nenhuma alteração informada.",
            "usuario": _usuario_publico(usuario),
        }

    patch["atualizado_em"] = _now()
    atualizado = db_update("usuarios", usuario["id"], patch)
    _registrar_auditoria(
        autenticado,
        "PERFIL_ATUALIZADO",
        {"campos": sorted(patch.keys())},
        request,
    )
    return {
        "mensagem": "Perfil atualizado com sucesso.",
        "usuario": _usuario_publico(atualizado),
    }


@app.get("/api/dashboard")
def dashboard(
    usuario_id: Optional[str] = Query(default=None),
    cpf: Optional[str] = Query(default=None),
    autenticado: Optional[Dict[str, Any]] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    if autenticado is not None:
        # O token manda: nunca é possível ler o painel de outro titular.
        usuario = autenticado
        filtrado = True
    else:
        usuario = _usuario_por_id_ou_cpf(
            usuario_id=usuario_id, cpf=cpf, obrigatorio=False
        )
        filtrado = bool(usuario_id or cpf) and usuario is not None
    if usuario is None:
        usuario = _usuario_principal()
    uid = str(usuario.get("id")) if usuario else ""

    totens = _totens_formatados()
    todos_descartes = sorted(
        db_select("descartes"),
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    descartes = (
        [d for d in todos_descartes if str(d.get("usuario_id")) == uid]
        if filtrado
        else todos_descartes
    )
    todos_resgates = sorted(
        db_select("resgates"),
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    resgates = (
        [r for r in todos_resgates if str(r.get("usuario_id")) == uid]
        if filtrado
        else todos_resgates
    )
    alertas = sorted(
        [
            a
            for a in db_select("alertas_cooperativa")
            if a.get("status") in STATUS_ALERTA_ATIVOS
        ],
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )

    descartes_publicos = []
    for descarte in descartes:
        linha = deepcopy(descarte)
        linha.setdefault("cpf", _formatar_cpf(usuario.get("cpf")))
        linha.setdefault("usuario_nome", usuario.get("nome") or "")
        descartes_publicos.append(linha)

    return {
        "usuario": _usuario_publico(usuario),
        "totens": totens,
        "descartes": descartes_publicos,
        "alertas": alertas,
        "resgates": resgates,
        "catalogo_resgates": CATALOGO_RESGATES,
        "resumo": _resumo(usuario, descartes, alertas, totens),
        "sincronizado": STORE.enabled and not STORE.degraded,
        "lei_referencia": LEI_REFERENCIA,
    }


@app.get("/api/institucional")
def institucional(
    operador: Dict[str, Any] = Depends(require_role(list(PAPEIS_INSTITUCIONAIS))),
) -> Dict[str, Any]:
    perfil_operador = str(operador.get("perfil") or "")
    usuarios = db_select("usuarios")
    totens = _totens_formatados()
    usuarios_por_id = {str(u.get("id")): u for u in usuarios}
    totens_por_id = {str(t.get("id")): t for t in totens}
    descartes = []
    for bruto in sorted(
        db_select("descartes"),
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    ):
        linha = deepcopy(bruto)
        usuario_linha = usuarios_por_id.get(str(bruto.get("usuario_id"))) or {}
        totem_linha = totens_por_id.get(str(bruto.get("totem_id"))) or {}
        linha["totem_codigo"] = totem_linha.get("codigo") or ""
        linha["bairro"] = totem_linha.get("bairro") or ""
        if perfil_operador == "prefeitura":
            linha["cpf"] = _formatar_cpf(usuario_linha.get("cpf"))
            linha["usuario_nome"] = usuario_linha.get("nome") or ""
        else:
            # Cooperativa recebe apenas dados operacionais, nunca nome/CPF.
            linha.pop("cpf", None)
            linha.pop("usuario_nome", None)
            linha.pop("usuario_id", None)
            linha["titular"] = "Dados pessoais protegidos (LGPD)"
        descartes.append(linha)
    alertas = sorted(
        [
            a
            for a in db_select("alertas_cooperativa")
            if a.get("status") in STATUS_ALERTA_ATIVOS
        ],
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    kpis = {
        "total_usuarios": len(usuarios),
        "kg_reciclados": round(sum(float(d.get("peso_kg") or 0) for d in descartes), 2),
        "creditos_iptu_gerados": round(
            sum(float(d.get("valor_iptu_reais") or 0) for d in descartes), 2
        ),
        "totens_ativos": sum(1 for t in totens if t.get("online")),
        "totens_total": len(totens),
    }
    usuarios_visiveis = (
        [_usuario_publico(usuario) for usuario in usuarios]
        if perfil_operador == "prefeitura"
        else []
    )
    auditoria = (
        sorted(
            [
                {
                    "id": item.get("id"),
                    "usuario_id": item.get("usuario_id"),
                    "perfil": item.get("perfil"),
                    "acao": item.get("acao"),
                    "detalhes": item.get("detalhes") or {},
                    "criado_em": item.get("criado_em"),
                }
                for item in db_select("audit_logs")
            ],
            key=lambda item: item.get("criado_em") or "",
            reverse=True,
        )[:100]
        if perfil_operador == "prefeitura"
        else []
    )
    return {
        "kpis": kpis,
        "totens": totens,
        "descartes": descartes,
        "alertas": alertas,
        "usuarios": usuarios_visiveis,
        "auditoria": auditoria,
        "perfil_operador": perfil_operador,
        "isolamento_lgpd": {
            "cooperativa_sem_dados_pessoais": True,
            "prefeitura_audita_exportacoes": True,
        },
        "lei_referencia": LEI_REFERENCIA,
        "sincronizado": STORE.enabled and not STORE.degraded,
    }


@app.post("/api/reset")
def resetar_estado_base() -> Dict[str, Any]:
    """Restaura o estado base, incluindo as três contas de demonstração.

    O reset é idempotente e preserva contas de titulares reais. As contas seed
    voltam à senha padrão @Eco2026 para a apresentação.
    """
    seed = _seed_memoria()
    codigo_seed_por_id = {totem["id"]: totem["codigo"] for totem in seed["totens"]}

    maria: Optional[Dict[str, Any]] = None
    for semente in seed["usuarios"]:
        atual = _achar_usuario_por_cpf(semente["cpf"]) or _achar_usuario_por_email(
            semente["email"]
        )
        if atual is None:
            atual = db_insert("usuarios", deepcopy(semente))
        else:
            patch = {
                chave: deepcopy(valor)
                for chave, valor in semente.items()
                if chave not in ("id", "criado_em")
            }
            atual = db_update("usuarios", atual["id"], patch)
        if _normalizar_cpf(semente["cpf"]) == "12345678900":
            maria = atual
    if maria is None:
        maria = _achar_usuario_por_cpf("123.456.789-00")
    if maria is None:
        raise HTTPException(status_code=500, detail="Não foi possível restaurar a conta Maria.")

    totens_atuais = db_select("totens")
    for desejado in seed["totens"]:
        atual = next((t for t in totens_atuais if t.get("codigo") == desejado["codigo"]), None)
        payload = {chave: valor for chave, valor in desejado.items() if chave != "id"}
        if atual is None:
            db_insert("totens", payload)
        else:
            db_update("totens", atual["id"], payload)

    for tabela in ("descartes", "alertas_cooperativa", "resgates"):
        for registro in db_select(tabela):
            db_delete(tabela, registro["id"])

    codigo_para_id = {totem["codigo"]: totem["id"] for totem in db_select("totens")}

    for descarte in seed["descartes"]:
        payload = {chave: valor for chave, valor in descarte.items() if chave != "id"}
        payload["usuario_id"] = maria["id"]
        payload["totem_id"] = codigo_para_id[codigo_seed_por_id[descarte["totem_id"]]]
        db_insert("descartes", payload)

    alerta = seed["alertas_cooperativa"][0]
    payload_alerta = {chave: valor for chave, valor in alerta.items() if chave != "id"}
    payload_alerta["totem_id"] = codigo_para_id["TOT-07"]
    db_insert("alertas_cooperativa", payload_alerta)

    return {
        "mensagem": "Estado base restaurado com sucesso.",
        "contas_seed": [
            {
                "nome": semente["nome"],
                "email": semente["email"],
                "perfil": semente["perfil"],
            }
            for semente in seed["usuarios"]
        ],
        "dashboard": dashboard(usuario_id=str(maria["id"]), autenticado=None),
    }


@app.post("/api/descartar")
def descartar(
    payload: DescarteRequest,
    request: Request,
    usuario: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    totem = _buscar_totem(payload.totem_id)

    itens_detalhe, peso_total, categoria_agregada = _itens_para_gravacao(payload.itens or [])
    protocolo = _gerar_protocolo(db_select("descartes"))
    coins_gerados = int(round(peso_total * COINS_POR_KG))
    valor_iptu = round(peso_total * REAIS_POR_KG, 2)
    peso_atualizado = round(float(totem.get("peso_atual_kg") or 0) + peso_total, 2)

    descarte = db_insert(
        "descartes",
        {
            "id": str(uuid.uuid4()),
            "usuario_id": usuario["id"],
            "totem_id": totem["id"],
            "protocolo": protocolo,
            "categoria_item": categoria_agregada,
            "itens_detalhe": itens_detalhe,
            "peso_kg": peso_total,
            "sensor_indutivo_ok": payload.sensor_indutivo_ok,
            "camera_circuitos_ok": payload.camera_circuitos_ok,
            "ecocoins_gerados": coins_gerados,
            "valor_iptu_reais": valor_iptu,
            "sincronizado_offline": payload.modo_offline_sync or not totem.get("online", True),
            "criado_em": _now(),
        },
    )

    usuario_atualizado = db_update(
        "usuarios",
        usuario["id"],
        {"ecocoins": int(usuario.get("ecocoins") or 0) + coins_gerados},
    )
    totem_atualizado = db_update(
        "totens",
        totem["id"],
        {"peso_atual_kg": peso_atualizado, "atualizado_em": _now()},
    )

    percentual = _percentual(peso_atualizado, totem_atualizado["capacidade_max_kg"])
    alerta_gerado: Optional[Dict[str, Any]] = None
    if percentual >= LIMIAR_ALERTA:
        alertas = db_select("alertas_cooperativa")
        existente = next(
            (
                a
                for a in alertas
                if str(a.get("totem_id")) == str(totem["id"])
                and a.get("status") in STATUS_ALERTA_ATIVOS
            ),
            None,
        )
        if existente is not None:
            alerta_gerado = db_update(
                "alertas_cooperativa",
                existente["id"],
                {
                    "percentual_lotacao": float(percentual),
                    "peso_coletar_kg": peso_atualizado,
                },
            )
        else:
            alerta_gerado = db_insert(
                "alertas_cooperativa",
                {
                    "id": str(uuid.uuid4()),
                    "totem_id": totem["id"],
                    "percentual_lotacao": float(percentual),
                    "peso_coletar_kg": peso_atualizado,
                    "status": "PENDENTE",
                    "criado_em": _now(),
                    "comprovante_codigo": None,
                    "concluido_em": None,
                },
            )

    _registrar_auditoria(
        usuario,
        "DESCARTE_REGISTRADO",
        {
            "protocolo": protocolo,
            "totem": totem.get("codigo"),
            "peso_kg": peso_total,
            "ecocoins": coins_gerados,
        },
        request,
    )

    return {
        "mensagem": "Descarte auditado e creditado com sucesso.",
        "descarte": descarte,
        "usuario": usuario_atualizado,
        "totem": _formatar_totem(totem_atualizado),
        "alerta_gerado": alerta_gerado,
        "protocolo": protocolo,
        "comprovante": _comprovante(descarte, usuario_atualizado, totem_atualizado),
        "ecocoins_gerados": coins_gerados,
        "valor_iptu_reais": valor_iptu,
        "cotacao": COTACAO,
    }


@app.get("/api/comprovantes/{protocolo}")
def comprovante_por_protocolo(
    protocolo: str,
    autenticado: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    alvo = protocolo.strip().upper()
    linhas = sorted(
        [
            d
            for d in db_select("descartes")
            if str(d.get("protocolo") or "").strip().upper() == alvo
        ],
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    if not linhas:
        raise HTTPException(status_code=404, detail=f"Protocolo {protocolo} não encontrado.")

    descarte = linhas[0]
    dono = str(descarte.get("usuario_id"))
    if (
        dono != str(autenticado.get("id"))
        and autenticado.get("perfil") not in PAPEIS_INSTITUCIONAIS
    ):
        raise HTTPException(
            status_code=403, detail="Este comprovante pertence a outro titular."
        )
    usuario = _usuario_por_id_ou_cpf(usuario_id=descarte.get("usuario_id"), obrigatorio=False)
    totem = _buscar_totem_opcional(descarte.get("totem_id"))
    return {
        "comprovante": _comprovante(descarte, usuario, totem),
        "descartes": linhas,
        "usuario": _usuario_publico(usuario),
        "totem": _formatar_totem(totem) if totem else None,
        "referencia_legal": LEI_REFERENCIA,
    }


@app.post("/api/resgatar")
def resgatar(
    payload: ResgateRequest,
    request: Request,
    usuario: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    item, custo = _item_catalogo(payload.item)
    if payload.custo_ecocoins is not None and payload.custo_ecocoins != custo:
        raise HTTPException(
            status_code=400, detail=f"{item} custa exatamente {custo} EcoCoins."
        )

    saldo = int(usuario.get("ecocoins") or 0)
    if saldo < custo:
        raise HTTPException(
            status_code=400,
            detail=f"Saldo insuficiente: {saldo} EcoCoins disponíveis, {custo} necessários.",
        )

    usuario_atualizado = db_update("usuarios", usuario["id"], {"ecocoins": saldo - custo})
    codigo = _gerar_voucher()
    resgate = db_insert(
        "resgates",
        {
            "id": str(uuid.uuid4()),
            "usuario_id": usuario["id"],
            "item": item,
            "custo_ecocoins": custo,
            "codigo": codigo,
            "codigo_voucher": codigo,
            "status": "VALIDO",
            "criado_em": _now(),
        },
    )
    _registrar_auditoria(
        usuario,
        "RESGATE_CONFIRMADO",
        {"item": item, "custo_ecocoins": custo, "codigo": codigo},
        request,
    )
    return {
        "mensagem": f"Resgate de {item} confirmado.",
        "resgate": resgate,
        "usuario": usuario_atualizado,
        "voucher": {
            "codigo": codigo,
            "codigo_voucher": codigo,
            "status": "VALIDO",
            "item": item,
            "custo_ecocoins": custo,
        },
    }


@app.patch("/api/totens/{totem_id}/status")
def atualizar_status_totem(
    totem_id: str,
    payload: TotemStatusRequest,
    request: Request,
    operador: Dict[str, Any] = Depends(require_role(list(PAPEIS_INSTITUCIONAIS))),
) -> Dict[str, Any]:
    totem = next(
        (
            t
            for t in db_select("totens")
            if str(t.get("id")) == str(totem_id) or str(t.get("codigo")) == str(totem_id)
        ),
        None,
    )
    if totem is None:
        raise HTTPException(status_code=404, detail=f"Totem {totem_id} não encontrado.")

    online = (
        payload.online
        if payload.online is not None
        else payload.status not in ("MANUTENCAO", "SEM_CONEXAO")
    )
    atualizado = db_update(
        "totens", totem["id"], {"online": bool(online), "atualizado_em": _now()}
    )
    _registrar_auditoria(
        operador,
        "TOTEM_STATUS_ALTERADO",
        {"totem": atualizado.get("codigo"), "online": bool(online)},
        request,
    )
    return {
        "mensagem": f"Totem {atualizado.get('codigo')} atualizado para "
        f"{'online' if online else 'offline'}.",
        "totem": _formatar_totem(atualizado),
    }


@app.patch("/api/cooperativa/alertas/{alerta_id}")
def atualizar_alerta(
    alerta_id: str,
    payload: AlertaStatusRequest,
    request: Request,
    operador: Dict[str, Any] = Depends(require_role(list(PAPEIS_INSTITUCIONAIS))),
) -> Dict[str, Any]:
    alerta = next(
        (a for a in db_select("alertas_cooperativa") if str(a.get("id")) == str(alerta_id)),
        None,
    )
    if alerta is None:
        raise HTTPException(status_code=404, detail="Alerta não encontrado.")

    patch: Dict[str, Any] = {"status": payload.status}
    mtr: Optional[Dict[str, Any]] = None
    totem_resp: Optional[Dict[str, Any]] = None

    if payload.status == "CONCLUIDO":
        totem = _buscar_totem_opcional(alerta.get("totem_id"))
        codigo = str(alerta.get("comprovante_codigo") or "")
        if not codigo:
            codigo = _gerar_mtr(
                str(totem.get("codigo") or "TOT") if totem else "TOT",
                db_select("alertas_cooperativa"),
            )
        peso_coletado = (
            float(totem.get("peso_atual_kg") or 0)
            if totem
            else float(alerta.get("peso_coletar_kg") or 0)
        )
        patch["comprovante_codigo"] = codigo
        patch["concluido_em"] = _now()
        mtr = {
            "codigo": codigo,
            "totem": totem.get("codigo") if totem else "",
            "nome": totem.get("nome") if totem else "",
            "peso_coletado_kg": round(peso_coletado, 2),
            "destino": DESTINO_COOPERATIVA,
            "emitido_em": _now(),
            "referencia_legal": LEI_REFERENCIA,
        }
        if totem is not None:
            vazio = db_update(
                "totens", totem["id"], {"peso_atual_kg": 0.0, "atualizado_em": _now()}
            )
            totem_resp = _formatar_totem(vazio)
    elif payload.status == "PENDENTE":
        patch["concluido_em"] = None

    atualizado = db_update("alertas_cooperativa", alerta["id"], patch)
    mensagens = {
        "EM_ROTA": "Alerta enviado à cooperativa.",
        "CONCLUIDO": "Coleta concluída e MTR emitido.",
        "PENDENTE": "Alerta reaberto e aguardando coleta.",
    }
    _registrar_auditoria(
        operador,
        "ALERTA_ATUALIZADO",
        {
            "alerta_id": alerta_id,
            "status": payload.status,
            "mtr": (mtr or {}).get("codigo"),
        },
        request,
    )
    resposta: Dict[str, Any] = {
        "mensagem": mensagens[payload.status],
        "alerta": atualizado,
    }
    if totem_resp is not None:
        resposta["totem"] = totem_resp
    if mtr is not None:
        resposta["mtr"] = mtr
    return resposta


@app.post("/api/cooperativa/coletar/{totem_id}")
def coletar(
    totem_id: str,
    request: Request,
    operador: Dict[str, Any] = Depends(require_role(list(PAPEIS_INSTITUCIONAIS))),
) -> Dict[str, Any]:
    """Compatibilidade com a versão anterior: conclui o alerta pendente do totem."""
    totem = _buscar_totem(totem_id)
    pendentes = [
        a
        for a in db_select("alertas_cooperativa")
        if str(a.get("totem_id")) == str(totem["id"])
        and a.get("status") in STATUS_ALERTA_ATIVOS
    ]
    if pendentes:
        resultado = atualizar_alerta(
            pendentes[0]["id"],
            AlertaStatusRequest(status="CONCLUIDO"),
            request,
            operador,
        )
        return {
            "mensagem": resultado["mensagem"],
            "totem": resultado.get("totem"),
            "comprovante": resultado.get("mtr"),
            "alertas_concluidos": [resultado["alerta"]],
        }

    codigo = _gerar_mtr(str(totem.get("codigo") or "TOT"), db_select("alertas_cooperativa"))
    peso = round(float(totem.get("peso_atual_kg") or 0), 2)
    vazio = db_update("totens", totem["id"], {"peso_atual_kg": 0.0, "atualizado_em": _now()})
    return {
        "mensagem": "Coleta concluída e comprovante de logística reversa emitido.",
        "totem": _formatar_totem(vazio),
        "comprovante": {
            "codigo": codigo,
            "totem": totem.get("codigo"),
            "nome": totem.get("nome"),
            "peso_coletado_kg": peso,
            "destino": DESTINO_COOPERATIVA,
            "emitido_em": _now(),
            "referencia_legal": LEI_REFERENCIA,
        },
        "alertas_concluidos": [],
    }


def _registros_sefaz(
    cpf: Optional[str] = None, totem: Optional[str] = None
) -> List[Dict[str, Any]]:
    digitos = _normalizar_cpf(cpf) if cpf else ""
    totem_filtro = totem.strip().upper() if totem else ""
    usuarios_por_id = {str(u.get("id")): u for u in db_select("usuarios")}
    totens_por_id = {str(t.get("id")): t for t in db_select("totens")}

    registros: List[Dict[str, Any]] = []
    for descarte in sorted(
        db_select("descartes"),
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    ):
        usuario = usuarios_por_id.get(str(descarte.get("usuario_id"))) or {}
        totem_row = totens_por_id.get(str(descarte.get("totem_id"))) or {}
        if digitos and _normalizar_cpf(usuario.get("cpf")) != digitos:
            continue
        if totem_filtro and totem_filtro not in (
            str(totem_row.get("codigo") or "").upper(),
            str(totem_row.get("id") or "").upper(),
        ):
            continue
        registros.append(
            {
                "protocolo": str(descarte.get("protocolo") or ""),
                "data_hora": descarte.get("criado_em") or "",
                "cpf": _formatar_cpf(usuario.get("cpf")),
                "usuario": usuario.get("nome") or "",
                "totem": totem_row.get("codigo") or "",
                "bairro": totem_row.get("bairro") or "",
                "categoria": descarte.get("categoria_item") or "",
                "peso_kg": round(float(descarte.get("peso_kg") or 0), 2),
                "ecocoins": int(descarte.get("ecocoins_gerados") or 0),
                "valor_iptu_reais": round(float(descarte.get("valor_iptu_reais") or 0), 2),
                "lei_referencia": LEI_REFERENCIA,
            }
        )
    return registros


@app.get("/api/sefaz/exportar")
def exportar_sefaz(
    request: Request,
    cpf: Optional[str] = Query(default=None),
    totem: Optional[str] = Query(default=None),
    formato: str = Query(default="json"),
    operador: Dict[str, Any] = Depends(require_role(["prefeitura"])),
) -> Any:
    formato_normalizado = formato.strip().lower()
    if formato_normalizado not in ("csv", "json"):
        raise HTTPException(status_code=400, detail="formato deve ser 'csv' ou 'json'.")

    registros = _registros_sefaz(cpf=cpf, totem=totem)
    _registrar_auditoria(
        operador,
        "EXPORTACAO_SEFAZ",
        {
            "formato": formato_normalizado,
            "filtro_cpf": bool(cpf),
            "filtro_totem": bool(totem),
            "registros": len(registros),
        },
        request,
        perfil="prefeitura",
    )
    if formato_normalizado == "csv":
        buffer = io.StringIO(newline="")
        escritor = csv.DictWriter(buffer, fieldnames=COLUNAS_SEFAZ, extrasaction="ignore")
        escritor.writeheader()
        for registro in registros:
            escritor.writerow(registro)
        return Response(
            content="\ufeff" + buffer.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="remessa-sefaz-ecocuiaba.csv"'
            },
        )

    return {
        "gerado_em": _now(),
        "lei_referencia": LEI_REFERENCIA,
        "registros": registros,
        "resumo": {
            "total_registros": len(registros),
            "peso_kg_total": round(sum(r["peso_kg"] for r in registros), 2),
            "ecocoins_total": sum(r["ecocoins"] for r in registros),
            "valor_iptu_reais_total": round(
                sum(r["valor_iptu_reais"] for r in registros), 2
            ),
        },
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
