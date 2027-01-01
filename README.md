# MolecuFlow — Molecules Automation Demo (5 Free APIs + n8n + OpenAI)

A Kefoli-inspired **Molecules Intelligence** demo project built with **100% free international chemical/pharma APIs**, a **ready-to-import n8n automation workflow**, **OpenAI (or free LLM) enrichment**, and a zero-build **XAMPP-ready frontend**.

No paid plan is required to run or demo this project!

---

## Architecture Overview

```text
Frontend (index.html — Kefoli-style Molecules UI)
       │
       ├── Mode 1 (Instant on XAMPP): PHP 5-API Bridge (api/molecule.php)
       ├── Mode 2 (Full Automation):  n8n Webhook (POST /webhook/molecule-lookup)
       └── Mode 3 (Offline):          Built-in Demo Snapshots (assets/js/demo-data.js)
       │
       ▼ (Fetches ALL 5 Free International APIs in Parallel)
  1. PubChem (USA · NCBI/NIH)        → Formula, MW, IUPAC, SMILES, InChIKey, 2D PNG
  2. ChEMBL (Europe · EMBL-EBI)      → ChEMBL ID, Phase 0–4, RO5, QED, First Approval
  3. openFDA (USA · U.S. FDA)        → Brands, Manufacturers, Class, Indications, Warnings
  4. ClinicalTrials.gov (USA · NLM)  → Global Trials Count, NCT IDs, Phases, Status
  5. Europe PMC (Europe · EMBL-EBI)  → Research Paper Count, Cited Articles, PMIDs
       │
       ▼
  Merge & Normalize Node (Unified JSON schema)
       │
       ▼
  OpenAI / Free LLM Enrichment Node
  (Works with OpenAI, Google Gemini Free, Groq Free, Local Ollama,
   OR Built-in $0 Deterministic Synthesizer fallback when no key is set!)
       │
       ▼
  Structured JSON Response → Frontend Catalog, Detail Modal, Provenance Tabs & Trace
```

---

## Quick Start (XAMPP — 30 Seconds!)

1. Start **Apache** in XAMPP Control Panel (or run `php -S localhost:8000` in this folder).
2. Open: **http://localhost/n8n-Demo-Work/**
3. Click any molecule card (`Aspirin`, `Metformin`, `Ibuprofen`, `Atorvastatin`, `Amoxicillin`, `Acetaminophen`, `Caffeine`, `Kaempferol`) or **search any molecule live** (e.g., `Sildenafil`, `Dexamethasone`, `Curcumin`, `Omeprazole`).

> **Hindi / Hinglish Note:** Default mode **PHP 5-API Bridge** bina kisi paid API ya Docker setup ke direct 5 international websites se live data laakar OpenAI-style structured briefing frontend par show karta hai!

---

## Full n8n Automation Setup (Free Self-Hosted Docker)

1. Make sure **Docker Desktop** is running, then from this folder run:
   ```powershell
   docker compose up -d
   ```
2. Open **http://localhost:5678** and finish creating your free local n8n account.
3. Click **Workflows → Add Workflow → Menu (⋮) → Import from File**.
4. Import:
   - `n8n/workflows/molecule-pipeline.json` *(Recommended — includes automatic free fallback if no OpenAI key is entered!)*
   - *(Optional)* `n8n/workflows/molecule-pipeline-native-openai.json` *(Uses n8n's official OpenAI node icon if you want to showcase it with an OpenAI credential.)*
5. Toggle **Active** ON in n8n.
6. In MolecuFlow (`http://localhost/n8n-Demo-Work/`), click the **Engine Pill** (top-right) → choose **n8n Webhook Live** → URL:
   ```text
   http://localhost:5678/webhook/molecule-lookup
   ```
7. Search any molecule — watch every execution run visually inside n8n!

### Test the n8n Webhook directly (optional)
```powershell
curl.exe -X POST http://localhost:5678/webhook/molecule-lookup -H "Content-Type: application/json" -d "{\"name\":\"aspirin\"}"
```

---

## Using OpenAI or Free AI Alternatives ($0 Cost)

You can configure AI enrichment either in `.env` (copy `.env.example` → `.env`), directly inside the frontend **Engine Settings** modal (stored only in your browser `localStorage`), or inside the **OpenAI Enrichment** node in n8n:

| Provider | Cost | Endpoint | Model |
|---|---|---|---|
| Built-in Synthesizer | **$0 · No Key** | Automatic fallback | `rule-based-v1` |
| Google Gemini Free Tier | **Free Quota** | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | `gemini-2.0-flash` |
| Groq Free Tier | **Free Quota** | `https://api.groq.com/openai/v1/chat/completions` | `llama-3.3-70b-versatile` |
| Local Ollama | **100% Free Local** | `http://localhost:11434/v1/chat/completions` | `llama3.2` |
| OpenAI API | Usage Credits | `https://api.openai.com/v1/chat/completions` | `gpt-4o-mini` |

---

## Data Sync Script (`api/sync.php`)

Refresh and persist all 8 featured molecules (or any custom list) from the 5 free international APIs — or through your running n8n webhook — into `data/molecules-synced.json` (plus run history in `data/sync-log.json`). The frontend automatically loads the synced catalog on startup when available, and includes a **↻ Sync All** button.

```powershell
# Sync all 8 featured molecules via PHP 5-API bridge (CLI / Task Scheduler / cron)
php api/sync.php

# Preview what would be synced without calling APIs or writing files
php api/sync.php --dry-run

# Sync specific molecules (merges into existing data/molecules-synced.json)
php api/sync.php --molecules=aspirin,metformin,sildenafil

# Sync through your active n8n webhook workflow
php api/sync.php --engine=n8n --webhook=http://localhost:5678/webhook/molecule-lookup

# Trigger over HTTP (e.g. from an n8n Schedule Trigger → HTTP Request node)
curl.exe -X POST http://localhost/n8n-Demo-Work/api/sync.php -H "Content-Type: application/json" -d "{\"engine\":\"php\"}"
```

Optional `.env` settings for sync:
- `SYNC_DELAY_MS=350` — polite pause between molecules (respects PubChem rate guidelines).
- `SYNC_TOKEN=your-secret` — when set, HTTP calls to `api/sync.php` require `X-Sync-Token` header or `?token=...`.

---

## Advanced AI Studio (`api/ai.php` — $0 Free Out of the Box!)

Works immediately without a paid API key using transparent medicinal-chemistry rules grounded strictly in the live 5-API catalog — and upgrades automatically to live **OpenAI**, **Google Gemini Free**, **Groq Free**, or **Local Ollama** when configured in `.env` or **Engine Settings**:

1. **AI Research Copilot** (`action=chat`, floating **Ask AI** drawer + top-nav button): Ask natural-language questions in **English or Hinglish** (*"Compare Aspirin vs Ibuprofen"*, *"Metformin simple Hinglish mein samjhao"*, *"Lipinski & Veber pass karne wale molecules dikhao"*). Includes source citation pills & follow-up suggestions.
2. **AI Head-to-Head Comparator** (`action=compare`, **AI Compare** tab + `⇄` button on cards): Side-by-side 2D structures, **6-axis SVG Radar Chart**, dual descriptor progress bars, and AI B2B Positioning Verdict.
3. **AI ADMET & Formulation Lab** (`action=admet`, inside every Molecule Detail modal): Computes **Lipinski Rule of Five**, **Veber Oral Rule**, **BOILED-Egg GI & BBB predictions**, **Pfizer 3/75 toxicity watch**, **Readiness Score (0–100)**, and formulation recommendations.
4. **AI B2B Datasheet Studio** (`action=datasheet`, inside Molecule Detail modal): Generates a Cafoli-style executive Markdown datasheet with **Copy Markdown**, **Download `.md`**, and **Print / Save PDF**.
5. **AI Smart Intent Search**: Typing descriptive phrases (e.g., `"pain reliever"`, `"diabetes"`, `"cholesterol"`) highlights matching catalog molecules right under the hero search bar.
6. **Bonus n8n Workflow**: Import [n8n/workflows/ai-copilot-webhook.json](n8n/workflows/ai-copilot-webhook.json) to expose `POST /webhook/molecule-copilot` inside n8n!

---

## Project Structure

```text
n8n-Demo-Work/
├── index.html                                  # Kefoli-style Molecules UI (Catalog + n8n + APIs tabs)
├── assets/
│   ├── css/styles.css                          # Clean pharma/scientific light theme
│   └── js/
│       ├── demo-data.js                        # 8 curated molecule snapshots (instant load + offline fallback)
│       └── app.js                              # Frontend controller (PHP Bridge / n8n Webhook / Demo + Sync)
├── api/
│   ├── config.php                              # Reads optional .env config
│   ├── lib.php                                 # Shared 5-API fetch, normalize, OpenAI/free synthesizer & n8n helpers
│   ├── molecule.php                            # Single lookup, health check & synced catalog endpoint
│   └── sync.php                                # Batch sync script (CLI / HTTP / n8n Schedule Trigger)
├── data/                                       # Created by api/sync.php (molecules-synced.json + sync-log.json)
├── n8n/
│   └── workflows/
│       ├── molecule-pipeline.json              # Main importable n8n workflow (5 APIs + AI + fallback)
│       └── molecule-pipeline-native-openai.json# Alternate n8n workflow using official OpenAI node
├── docker-compose.yml                          # One-command free local n8n server
├── .env.example                                # Optional free/OpenAI API key template
└── README.md
```

---

## Disclaimer
Demo/educational informatics project referencing public chemical and clinical registries. Not intended for clinical diagnosis or medical advice.
