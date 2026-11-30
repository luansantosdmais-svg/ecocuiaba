"""
EcoCuiabá — API FastAPI
Descarte inteligente de lixo eletrônico • Lei Complementar nº 515/2022.

Deploy no Render:
    uvicorn main:app --host 0.0.0.0 --port $PORT

Sem SUPABASE_URL/SUPABASE_KEY a API opera integralmente em memória, com o
mesmo seed do arquivo supabase/schema.sql. Se o Supabase estiver configurado
mas indisponível, a API degrada automaticamente para o espelho em memória.
"""

from __future__ import annotations

import os
import uuid
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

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

CATALOGO_RESGATES: Dict[str, int] = {
    "Muda de Árvore Nativa": 100,
    "Ingresso Cultural": 250,
    "Passe de Ônibus": 120,
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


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


def _seed_memoria() -> Dict[str, List[Dict[str, Any]]]:
    """Espelho local idêntico ao seed de supabase/schema.sql."""
    usuario_id = str(uuid.uuid4())
    totens_seed = [
        ("TOT-01", "Totem Ganha Tempo Centro", "Centro Sul", 1.9, 38.5, 58.0, 30.0, True),
        ("TOT-02", "Totem Rodoviária", "Rodoviária Parque", 2.0, 34.0, 34.0, 62.0, True),
        ("TOT-03", "Totem UFMT", "Boa Esperança", 2.4, 31.0, 68.0, 54.0, True),
        ("TOT-04", "Totem Pantanal Shopping", "Jardim Aclimação", 2.5, 12.0, 48.0, 42.0, True),
        ("TOT-05", "Totem Parque Mãe Bonifácia", "Duque de Caxias", 2.9, 17.0, 72.0, 26.0, True),
        ("TOT-06", "Totem UNIC Beira Rio", "Beira Rio", 3.1, 27.0, 26.0, 34.0, True),
        ("TOT-07", "Totem CPA / Morada do Ouro", "CPA II", 4.8, 42.0, 80.0, 70.0, True),
        ("TOT-08", "Totem Parque das Águas", "Centro Político", 4.2, 21.0, 42.0, 20.0, False),
        ("TOT-09", "Totem Orla do Porto", "Porto", 3.6, 6.0, 20.0, 76.0, True),
        ("TOT-10", "Totem Coxipó", "Coxipó", 5.4, 9.0, 60.0, 86.0, True),
    ]
    ids = {codigo: str(uuid.uuid4()) for codigo, *_ in totens_seed}
    agora = datetime.now(timezone.utc)

    totens = [
        {
            "id": ids[codigo],
            "codigo": codigo,
            "nome": nome,
            "bairro": bairro,
            "distancia_km": distancia,
            "capacidade_max_kg": 50.0,
            "peso_atual_kg": peso,
            "pos_x": pos_x,
            "pos_y": pos_y,
            "online": online,
            "atualizado_em": (agora - timedelta(minutes=index * 3)).isoformat(),
        }
        for index, (codigo, nome, bairro, distancia, peso, pos_x, pos_y, online) in enumerate(totens_seed)
    ]

    historico = [
        ("Monitor/Eletroportátil", 2.5, 500, 25.0, False, "TOT-01", 12),
        ("Notebook/Placa-mãe", 1.8, 360, 18.0, False, "TOT-03", 8),
        ("Cabos/Roteador", 1.2, 240, 12.0, True, "TOT-04", 4),
        ("Smartphone/Tablet", 0.7, 140, 7.0, False, "TOT-05", 2),
    ]
    descartes = [
        {
            "id": str(uuid.uuid4()),
            "usuario_id": usuario_id,
            "totem_id": ids[codigo],
            "categoria_item": categoria,
            "peso_kg": peso,
            "sensor_indutivo_ok": True,
            "camera_circuitos_ok": True,
            "ecocoins_gerados": coins,
            "valor_iptu_reais": reais,
            "sincronizado_offline": offline,
            "criado_em": (agora - timedelta(days=dias)).isoformat(),
        }
        for categoria, peso, coins, reais, offline, codigo, dias in historico
    ]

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

    return {
        "usuarios": [
            {
                "id": usuario_id,
                "nome": "Maria",
                "cpf": "123.456.789-00",
                "ecocoins": 1240,
                "meta_iptu_reais": 100.0,
                "criado_em": (agora - timedelta(days=120)).isoformat(),
            }
        ],
        "totens": totens,
        "descartes": descartes,
        "alertas_cooperativa": alertas,
        "resgates": [],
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


def _usuario_principal() -> Dict[str, Any]:
    usuarios = db_select("usuarios")
    if not usuarios:
        return db_insert(
            "usuarios",
            {
                "id": str(uuid.uuid4()),
                "nome": "Maria",
                "cpf": "123.456.789-00",
                "ecocoins": 0,
                "meta_iptu_reais": 100.0,
                "criado_em": _now(),
            },
        )
    return usuarios[0]


def _buscar_totem(totem_id: str) -> Dict[str, Any]:
    for totem in db_select("totens"):
        if str(totem.get("id")) == totem_id or totem.get("codigo") == totem_id:
            return totem
    raise HTTPException(status_code=404, detail=f"Totem {totem_id} não encontrado.")


def _totens_formatados() -> List[Dict[str, Any]]:
    totens = []
    for totem in db_select("totens"):
        percentual = _percentual(totem["peso_atual_kg"], totem["capacidade_max_kg"])
        item = deepcopy(totem)
        item["percentual_lotacao"] = percentual
        item["status"] = _status(totem, percentual)
        totens.append(item)
    return totens


class DescarteRequest(BaseModel):
    totem_id: str = Field(min_length=1)
    categoria_item: str = Field(min_length=1)
    peso_kg: float = Field(gt=0, le=50)
    sensor_indutivo_ok: bool = True
    camera_circuitos_ok: bool = True
    modo_offline_sync: bool = False
    usuario_id: Optional[str] = None

    @field_validator("categoria_item")
    @classmethod
    def normalize_categoria(cls, valor: str) -> str:
        return valor.strip()


class ResgateRequest(BaseModel):
    item: str = Field(min_length=1)
    custo_ecocoins: Optional[int] = None
    usuario_id: Optional[str] = None

    @field_validator("item")
    @classmethod
    def normalize_item(cls, valor: str) -> str:
        return valor.strip()


app = FastAPI(
    title="EcoCuiabá API",
    description=f"Descarte inteligente de lixo eletrônico — {LEI_REFERENCIA}",
    version="1.0.0",
)

origins = [origem.strip() for origem in os.getenv("CORS_ORIGINS", "*").split(",") if origem.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def healthcheck() -> Dict[str, Any]:
    return {
        "status": "online",
        "projeto": "EcoCuiabá",
        "lei_referencia": LEI_REFERENCIA,
        "persistencia": "supabase" if STORE.enabled and not STORE.degraded else "memoria",
        "supabase_configurado": STORE.enabled,
    }


@app.get("/api/dashboard")
def dashboard() -> Dict[str, Any]:
    usuario = _usuario_principal()
    totens = _totens_formatados()
    descartes = sorted(
        db_select("descartes"),
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    alertas = sorted(
        [a for a in db_select("alertas_cooperativa") if a.get("status") == "PENDENTE"],
        key=lambda item: item.get("criado_em") or "",
        reverse=True,
    )
    kg_reciclados = round(sum(float(d.get("peso_kg") or 0) for d in descartes), 2)
    desconto = round(int(usuario.get("ecocoins") or 0) * REAIS_POR_COIN, 2)
    meta = float(usuario.get("meta_iptu_reais") or 100.0)

    return {
        "usuario": usuario,
        "totens": totens,
        "descartes": descartes,
        "alertas": alertas,
        "resgates": db_select("resgates"),
        "catalogo_resgates": CATALOGO_RESGATES,
        "resumo": {
            "ecocoins": int(usuario.get("ecocoins") or 0),
            "desconto_iptu_reais": desconto,
            "meta_iptu_reais": meta,
            "falta_meta_reais": round(max(0.0, meta - desconto), 2),
            "progresso_percentual": min(100, int(round((desconto / meta) * 100))) if meta else 0,
            "total_descartes": len(descartes),
            "kg_reciclados": kg_reciclados,
            "co2_evitado_kg": round(kg_reciclados * KG_CO2_EVITADO_POR_KG, 2),
            "totens_online": sum(1 for t in totens if t.get("online")),
            "totens_total": len(totens),
            "alertas_ativos": len(alertas),
            "peso_total_totens_kg": round(sum(float(t["peso_atual_kg"]) for t in totens), 2),
        },
        "sincronizado": STORE.enabled and not STORE.degraded,
        "lei_referencia": LEI_REFERENCIA,
    }


@app.post("/api/reset")
def resetar_demo() -> Dict[str, Any]:
    """Restaura o estado exato dos slides (Supabase + espelho em memória)."""
    seed = _seed_memoria()
    codigo_seed_por_id = {totem["id"]: totem["codigo"] for totem in seed["totens"]}

    usuarios = db_select("usuarios")
    usuario = next((u for u in usuarios if u.get("cpf") == "123.456.789-00"), None)
    if usuario is None:
        usuario = db_insert("usuarios", deepcopy(seed["usuarios"][0]))
    else:
        usuario = db_update(
            "usuarios",
            usuario["id"],
            {"ecocoins": 1240, "meta_iptu_reais": 100.0, "nome": "Maria"},
        )

    totens_atuais = db_select("totens")
    campos_totem = (
        "nome", "bairro", "distancia_km", "capacidade_max_kg",
        "peso_atual_kg", "pos_x", "pos_y", "online",
    )
    for desejado in seed["totens"]:
        atual = next((t for t in totens_atuais if t.get("codigo") == desejado["codigo"]), None)
        payload = {campo: desejado[campo] for campo in campos_totem}
        if atual is None:
            db_insert("totens", {"codigo": desejado["codigo"], **payload})
        else:
            db_update("totens", atual["id"], payload)

    for tabela in ("descartes", "alertas_cooperativa", "resgates"):
        for registro in db_select(tabela):
            db_delete(tabela, registro["id"])

    codigo_para_id = {totem["codigo"]: totem["id"] for totem in db_select("totens")}

    for descarte in seed["descartes"]:
        payload = {chave: valor for chave, valor in descarte.items() if chave != "id"}
        payload["usuario_id"] = usuario["id"]
        payload["totem_id"] = codigo_para_id[codigo_seed_por_id[descarte["totem_id"]]]
        db_insert("descartes", payload)

    alerta = seed["alertas_cooperativa"][0]
    payload_alerta = {chave: valor for chave, valor in alerta.items() if chave != "id"}
    payload_alerta["totem_id"] = codigo_para_id["TOT-07"]
    db_insert("alertas_cooperativa", payload_alerta)

    return {
        "mensagem": "Demo resetada para o estado inicial dos slides.",
        "dashboard": dashboard(),
    }


@app.post("/api/descartar")
def descartar(payload: DescarteRequest) -> Dict[str, Any]:
    totem = _buscar_totem(payload.totem_id)
    usuarios = db_select("usuarios")
    usuario = next(
        (u for u in usuarios if payload.usuario_id and str(u["id"]) == payload.usuario_id),
        None,
    ) or _usuario_principal()

    if not totem.get("online", True):
        raise HTTPException(
            status_code=409,
            detail="Totem sem conexão. O descarte ficou na fila offline e será sincronizado.",
        )

    coins_gerados = int(round(payload.peso_kg * COINS_POR_KG))
    valor_iptu = round(payload.peso_kg * REAIS_POR_KG, 2)
    peso_atualizado = round(float(totem["peso_atual_kg"]) + payload.peso_kg, 2)

    descarte = db_insert(
        "descartes",
        {
            "id": str(uuid.uuid4()),
            "usuario_id": usuario["id"],
            "totem_id": totem["id"],
            "categoria_item": payload.categoria_item,
            "peso_kg": payload.peso_kg,
            "sensor_indutivo_ok": payload.sensor_indutivo_ok,
            "camera_circuitos_ok": payload.camera_circuitos_ok,
            "ecocoins_gerados": coins_gerados,
            "valor_iptu_reais": valor_iptu,
            "sincronizado_offline": payload.modo_offline_sync,
            "criado_em": _now(),
        },
    )

    usuario_atualizado = db_update(
        "usuarios",
        usuario["id"],
        {"ecocoins": int(usuario.get("ecocoins") or 0) + coins_gerados},
    )
    totem_atualizado = db_update("totens", totem["id"], {"peso_atual_kg": peso_atualizado})

    percentual = _percentual(peso_atualizado, totem_atualizado["capacidade_max_kg"])
    alerta_gerado = None
    if percentual >= LIMIAR_ALERTA:
        pendentes = [
            a
            for a in db_select("alertas_cooperativa")
            if str(a.get("totem_id")) == str(totem["id"]) and a.get("status") == "PENDENTE"
        ]
        if pendentes:
            alerta_gerado = db_update(
                "alertas_cooperativa",
                pendentes[0]["id"],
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

    totem_atualizado["percentual_lotacao"] = percentual
    totem_atualizado["status"] = _status(totem_atualizado, percentual)

    return {
        "mensagem": "Descarte auditado e creditado com sucesso.",
        "descarte": descarte,
        "usuario": usuario_atualizado,
        "totem": totem_atualizado,
        "alerta_gerado": alerta_gerado,
        "ecocoins_gerados": coins_gerados,
        "valor_iptu_reais": valor_iptu,
        "cotacao": "1 kg = 200 EcoCoins = R$ 10,00 (1 EcoCoin = R$ 0,05)",
    }


@app.post("/api/cooperativa/coletar/{totem_id}")
def coletar(totem_id: str) -> Dict[str, Any]:
    totem = _buscar_totem(totem_id)
    totem_vazio = db_update("totens", totem["id"], {"peso_atual_kg": 0.0})
    codigo = "LGR-{}-{}-{}".format(
        datetime.now(timezone.utc).strftime("%Y%m%d"),
        totem.get("codigo", "TOT"),
        uuid.uuid4().hex[:6].upper(),
    )
    concluidos: List[Dict[str, Any]] = []
    for alerta in db_select("alertas_cooperativa"):
        if str(alerta.get("totem_id")) == str(totem["id"]) and alerta.get("status") == "PENDENTE":
            concluidos.append(
                db_update(
                    "alertas_cooperativa",
                    alerta["id"],
                    {
                        "status": "CONCLUIDO",
                        "comprovante_codigo": codigo,
                        "concluido_em": _now(),
                    },
                )
            )
    totem_vazio["percentual_lotacao"] = 0
    totem_vazio["status"] = _status(totem_vazio, 0)

    return {
        "mensagem": "Coleta concluída e comprovante de logística reversa emitido.",
        "totem": totem_vazio,
        "comprovante": {
            "codigo": codigo,
            "totem": totem.get("codigo"),
            "nome": totem.get("nome"),
            "peso_coletado_kg": float(totem.get("peso_atual_kg") or 0),
            "emitido_em": _now(),
            "referencia_legal": LEI_REFERENCIA,
        },
        "alertas_concluidos": concluidos,
    }


@app.post("/api/resgatar")
def resgatar(payload: ResgateRequest) -> Dict[str, Any]:
    usuarios = db_select("usuarios")
    usuario = next(
        (u for u in usuarios if payload.usuario_id and str(u["id"]) == payload.usuario_id),
        None,
    ) or _usuario_principal()

    if payload.item not in CATALOGO_RESGATES:
        raise HTTPException(
            status_code=400,
            detail=f"Item inválido. Catálogo: {', '.join(CATALOGO_RESGATES.keys())}.",
        )
    custo = CATALOGO_RESGATES[payload.item]
    if payload.custo_ecocoins is not None and payload.custo_ecocoins != custo:
        raise HTTPException(status_code=400, detail=f"{payload.item} custa exatamente {custo} EcoCoins.")

    saldo = int(usuario.get("ecocoins") or 0)
    if saldo < custo:
        raise HTTPException(
            status_code=400,
            detail=f"Saldo insuficiente: {saldo} EcoCoins disponíveis, {custo} necessários.",
        )

    usuario_atualizado = db_update("usuarios", usuario["id"], {"ecocoins": saldo - custo})
    codigo = "RESG-{}-{}".format(
        datetime.now(timezone.utc).strftime("%Y%m%d"),
        uuid.uuid4().hex[:6].upper(),
    )
    resgate = db_insert(
        "resgates",
        {
            "id": str(uuid.uuid4()),
            "usuario_id": usuario["id"],
            "item": payload.item,
            "custo_ecocoins": custo,
            "codigo": codigo,
            "criado_em": _now(),
        },
    )
    return {
        "mensagem": f"Resgate de {payload.item} confirmado.",
        "resgate": resgate,
        "usuario": usuario_atualizado,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))
