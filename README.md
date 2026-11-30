# EcoCuiabá

Descarte inteligente de lixo eletrônico com app cidadão, totens IoT e desconto no IPTU — UNIC Beira Rio / Lei Complementar nº 515/2022.

## Estrutura

```
ecocuiaba/
├── supabase/schema.sql       # Tabelas, seed dos 10 totens, RLS e view de lotação
├── backend/                  # API FastAPI (Render)
└── frontend/                 # React + Vite + Tailwind v4 + lucide-react (Vercel)
```

## 1. Supabase

1. Crie um projeto em https://supabase.com/dashboard.
2. Aba **SQL Editor → New query**.
3. Cole o conteúdo integral de `supabase/schema.sql` e execute.
4. Em **Project Settings → API**, copie a URL e a `service_role` key.

O seed cria a usuária Maria (1.240 EcoCoins = R$ 62,00; meta R$ 100,00), os 10 totens de Cuiabá, o histórico auditado e o alerta pendente do TOT-07 (84%).

## 2. Backend (Render)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --host 0.0.0.0 --port 8000
```

O arquivo `render.yaml` permite deploy automático via **Blueprint** conectando o repositório `luansantosdmais-svg/ecocuiaba` (branch `main`, `rootDir: backend`). As variáveis `SUPABASE_URL` e `SUPABASE_KEY` devem ser preenchidas no painel (`sync: false`).

Para criar manualmente, use um **Web Service**:

- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
- **Environment Variables:** `SUPABASE_URL`, `SUPABASE_KEY`, `PORT=8000`, `CORS_ORIGINS=*`

Sem as variáveis do Supabase a API funciona integralmente em memória. Se o Supabase falhar em runtime, a API degrada automaticamente para o espelho em memória.

### Endpoints

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/` | Healthcheck e referência à LC 515/2022 |
| GET | `/api/dashboard` | Usuária, 10 totens com percentual, histórico e alertas |
| POST | `/api/descartar` | Creditamento e atualização de lotação; alerta ao atingir 80% |
| POST | `/api/cooperativa/coletar/{totem_id}` | Zera o totem e emite comprovante de logística reversa |
| POST | `/api/resgatar` | Troca de EcoCoins por mudas, ingressos ou passes |

Conversão: **1 kg = 200 EcoCoins = R$ 10,00** (1 EcoCoin = R$ 0,05).

## 3. Frontend (Vercel)

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Configure `VITE_API_URL` com a URL do serviço no Render e faça o deploy no Vercel:

- **Framework Preset:** Vite
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:** `VITE_API_URL`

Sem `VITE_API_URL`, o app roda em modo demonstração com estado local em `localStorage` e fila offline: descarte, resgate e coleta ficam pendentes e são sincronizados quando a API volta.

## Funcionalidades

- App cidadão responsivo (mobile nativo e moldura de smartphone no desktop).
- Início com anel de progresso EcoCoins, desconto/meta do IPTU e totem mais próximo.
- Mapa vetorial de Cuiabá com 10 pins interativos, legenda e lista de lotação.
- Fluxo de descarte em 4 etapas: ecoponto/item → QR de pareamento → 3 sensores IoT → confirmação.
- Carteira com vitrine de resgates e histórico auditado.
- Perfil com integração SEFAZ e impacto ambiental.
- Visão institucional com KPIs, telemetria, acionamento de coleta e auditoria tributária.
- Botão desktop para simular totem offline e sincronizar a fila.
- Botões de apresentação: **Resetar Demo** (POST `/api/reset`, restaura app e banco) e **QR Code** (abre a URL atual em um modal para teste no celular).

## Validação

```powershell
cd frontend
npm run build
```
