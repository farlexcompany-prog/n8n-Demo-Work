/**
 * MolecuFlow — Interactive Frontend Controller
 * Connects the Kefoli-style Molecules UI to:
 *   1. PHP 5-API Bridge (api/molecule.php) — works immediately on XAMPP!
 *   2. n8n Webhook Live (http://localhost:5678/webhook/molecule-lookup)
 *   3. Built-in Offline Demo Snapshots
 */
(() => {
  const STORAGE_KEY = 'molecuflow_settings_v1';

  const AI_PRESETS = {
    none: { label: 'Free Local Synthesizer', url: '', model: '' },
    gemini: {
      label: 'Google Gemini (Free)',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      model: 'gemini-2.0-flash'
    },
    groq: {
      label: 'Groq (Free Tier)',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'llama-3.3-70b-versatile'
    },
    ollama: {
      label: 'Ollama (Local Free)',
      url: 'http://localhost:11434/v1/chat/completions',
      model: 'llama3.2'
    },
    openai: {
      label: 'OpenAI',
      url: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4o-mini'
    }
  };

  const DEFAULT_SETTINGS = {
    engineMode: 'php',
    n8nWebhookUrl: 'http://localhost:5678/webhook/molecule-lookup',
    aiPreset: 'none',
    aiApiUrl: '',
    aiModel: '',
    aiApiKey: ''
  };

  // App state
  let settings = loadSettings();
  let catalog = [...(window.MOLECUFLOW_DEMO_DATA || [])];
  let activeFilter = 'all';
  let activeSort = 'featured';
  let currentDetail = null;
  let activeSourceTab = 'pubchem';

  // DOM helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...DEFAULT_SETTINGS, ...saved };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(next) {
    settings = { ...DEFAULT_SETTINGS, ...next };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
    updateEnginePill();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Format chemical formula with proper subscripts: C9H8O4 -> C<sub>9</sub>H<sub>8</sub>O<sub>4</sub>
  function formatFormula(formula) {
    if (!formula) return '—';
    return escapeHtml(formula).replace(/(\d+)/g, '<sub>$1</sub>');
  }

  function formatNumber(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
    return Number(n).toLocaleString();
  }

  // Inline SVG molecule fallback when offline / image blocked
  function fallbackSvgDataUri(label = 'C') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" fill="none">
      <polygon points="100,26 142,50 142,98 100,122 58,98 58,50" stroke="#0b7a6c" stroke-width="3.2" fill="rgba(11,122,108,0.06)"/>
      <polygon points="100,42 128,58 128,90 100,106 72,90 72,58" stroke="#0284c7" stroke-width="1.8" stroke-dasharray="6 4"/>
      <line x1="142" y1="50" x2="170" y2="34" stroke="#0f2438" stroke-width="2.6"/>
      <line x1="58" y1="98" x2="32" y2="112" stroke="#0f2438" stroke-width="2.6"/>
      <circle cx="100" cy="26" r="5" fill="#0b7a6c"/>
      <circle cx="142" cy="98" r="5" fill="#0284c7"/>
      <circle cx="58" cy="50" r="5" fill="#0b7a6c"/>
      <text x="172" y="34" fill="#0f2438" font-family="sans-serif" font-size="14" font-weight="700">OH</text>
      <text x="14" y="122" fill="#0284c7" font-family="sans-serif" font-size="14" font-weight="700">O</text>
      <text x="100" y="143" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">${escapeHtml(label)}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => { el.hidden = true; }, 2400);
  }

  function setBanner(msg, isError = false) {
    const banner = $('#statusBanner');
    if (!msg) {
      banner.hidden = true;
      return;
    }
    banner.textContent = msg;
    banner.className = isError ? 'status-banner error' : 'status-banner';
    banner.hidden = false;
  }

  function updateEnginePill() {
    const dot = $('#engineStatusDot');
    const txt = $('#engineStatusText');
    const presetLabel = AI_PRESETS[settings.aiPreset]?.label || '';
    if (settings.engineMode === 'n8n') {
      dot.className = 'status-dot n8n';
      txt.textContent = 'n8n Webhook Live';
    } else if (settings.engineMode === 'demo') {
      dot.className = 'status-dot demo';
      txt.textContent = 'Demo Snapshots';
    } else {
      dot.className = 'status-dot';
      txt.textContent = settings.aiPreset !== 'none'
        ? `PHP Bridge · ${presetLabel.split(' ')[0]}`
        : 'PHP 5-API Bridge';
    }
  }

  // ==================== Navigation Tabs ====================
  function switchTab(tabName) {
    $$('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    $$('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ==================== Render Catalog Grid ====================
  function getFilteredCatalog() {
    let list = [...catalog];
    if (activeFilter === 'approved') {
      list = list.filter((item) => Number(item.molecule?.max_phase) >= 4);
    } else if (activeFilter === 'bioactive') {
      list = list.filter((item) => item.category_tag === 'bioactive' || Number(item.molecule?.max_phase || 0) < 4);
    } else if (activeFilter === 'ro5') {
      list = list.filter((item) => Number(item.molecule?.ro5_violations) === 0);
    }

    if (activeSort === 'name') {
      list.sort((a, b) => (a.molecule?.name || '').localeCompare(b.molecule?.name || ''));
    } else if (activeSort === 'mw_asc') {
      list.sort((a, b) => (a.molecule?.molecular_weight || 9999) - (b.molecule?.molecular_weight || 9999));
    } else if (activeSort === 'trials_desc') {
      list.sort((a, b) => (b.sources?.clinicaltrials?.total_count || 0) - (a.sources?.clinicaltrials?.total_count || 0));
    }
    return list;
  }

  function renderGrid() {
    const grid = $('#moleculeGrid');
    const items = getFilteredCatalog();
    if (!items.length) {
      grid.innerHTML = `<div class="card-block" style="grid-column:1/-1;text-align:center;">
        <p style="margin:0;color:var(--ink-secondary);">No molecules match this filter. Try searching any molecule above!</p>
      </div>`;
      return;
    }

    const srcCodes = [
      { id: 'pubchem', code: 'PC', title: 'PubChem (USA)' },
      { id: 'chembl', code: 'CB', title: 'ChEMBL (Europe)' },
      { id: 'openfda', code: 'FD', title: 'openFDA (USA)' },
      { id: 'clinicaltrials', code: 'CT', title: 'ClinicalTrials.gov (USA)' },
      { id: 'europepmc', code: 'EP', title: 'Europe PMC (Europe)' }
    ];

    grid.innerHTML = items.map((item, idx) => {
      const m = item.molecule || {};
      const ai = item.ai_enrichment || {};
      const isApproved = Number(m.max_phase) >= 4;
      const phaseLabel = isApproved
        ? 'Phase 4 · Approved'
        : (m.max_phase !== null && m.max_phase !== undefined ? `Phase ${m.max_phase} · Research` : 'Compound');
      const imgSrc = m.structure_image_url || fallbackSvgDataUri(m.formula || m.name);
      const statusMap = Object.fromEntries((item.sources_status || []).map((s) => [s.id, s.status]));

      const dotsHtml = srcCodes.map((sc) => {
        const on = statusMap[sc.id] === 'ok';
        return `<span class="src-dot ${on ? 'on' : ''}" title="${sc.title}: ${on ? 'Connected' : 'No record'}">${sc.code}</span>`;
      }).join('');

      return `
        <article class="mol-card" data-idx="${idx}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(m.name)}">
          <div class="mol-card-visual">
            <span class="phase-badge ${isApproved ? '' : 'research'}">${escapeHtml(phaseLabel)}</span>
            ${m.molecular_weight ? `<span class="mw-chip">${Number(m.molecular_weight).toFixed(1)} g/mol</span>` : ''}
            <img src="${escapeHtml(imgSrc)}" alt="2D chemical structure of ${escapeHtml(m.name)}" loading="lazy" data-fallback="${escapeHtml(m.formula || m.name)}" />
          </div>
          <div class="mol-card-body">
            <h3 class="mol-card-title">${escapeHtml(m.name || 'Unknown')}</h3>
            <div class="mol-formula">${formatFormula(m.formula)}</div>
            <div class="mol-cat">${escapeHtml(ai.therapeutic_category || m.molecule_type || 'Bioactive Molecule')}</div>
            <p class="mol-summary-short">${escapeHtml(ai.executive_summary || '')}</p>
            <div class="mol-card-footer">
              <div class="source-dots">${dotsHtml}</div>
              <div class="card-quick-actions">
                <button type="button" class="mini-compare-btn" data-compare="${escapeHtml(m.query || m.name)}" title="Add ${escapeHtml(m.name)} to AI Comparator">⇄</button>
                <span class="inspect-cta">Inspect →</span>
              </div>
            </div>
          </div>
        </article>`;
    }).join('');

    // Wire image error fallback safely (avoid inline JS handlers)
    grid.querySelectorAll('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        img.src = fallbackSvgDataUri(img.dataset.fallback);
      }, { once: true });
    });

    grid.querySelectorAll('.mini-compare-btn').forEach((cbtn) => {
      cbtn.addEventListener('click', (e) => {
        e.stopPropagation();
        window.MolecuFlowAI?.openCompareWith(cbtn.dataset.compare);
      });
    });

    grid.querySelectorAll('.mol-card').forEach((card) => {
      const open = () => {
        const picked = items[Number(card.dataset.idx)];
        if (picked) openDetailModal(picked);
      };
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  // ==================== Live Pipeline Runner ====================
  async function runMoleculePipeline(name, { forceRefresh = false } = {}) {
    const query = String(name || '').trim();
    if (!query) return;

    const btn = $('#searchBtn');
    const lbl = btn.querySelector('.btn-label');
    const spin = btn.querySelector('.btn-spinner');
    btn.disabled = true;
    lbl.textContent = settings.engineMode === 'n8n' ? 'Running n8n…' : 'Fetching 5 APIs…';
    spin.hidden = false;
    setBanner(`Running ${settings.engineMode === 'n8n' ? 'n8n webhook' : '5-API pipeline'} for "${query}" across PubChem, ChEMBL, openFDA, ClinicalTrials.gov & Europe PMC…`);

    try {
      let data;
      if (settings.engineMode === 'demo') {
        data = findSnapshot(query);
        if (!data) throw new Error(`"${query}" is not in offline demo snapshots. Switch to PHP 5-API Bridge or n8n Webhook Live to fetch any molecule live.`);
      } else if (settings.engineMode === 'n8n') {
        data = await callN8nWebhook(query);
      } else {
        data = await callPhpBridge(query, forceRefresh);
      }

      if (!data || !data.molecule) {
        throw new Error(`No chemical records found for "${query}". Check spelling (try generic name like "Paracetamol", "Ibuprofen", or "Sildenafil").`);
      }

      // Add/update inside catalog grid so user sees their newly queried molecule pinned first
      const lower = (data.molecule.name || query).toLowerCase();
      catalog = catalog.filter((x) => (x.molecule?.name || '').toLowerCase() !== lower && (x.molecule?.query || '').toLowerCase() !== query.toLowerCase());
      catalog.unshift(data);
      renderGrid();
      window.MolecuFlowAI?.onCatalogUpdated();

      const engineTag = data.meta?.engine === 'n8n-webhook-live' ? 'n8n Webhook Live' : (data.meta?.engine === 'php-5api-bridge' ? 'PHP 5-API Bridge' : 'Demo Snapshot');
      setBanner(`Loaded ${data.molecule.name} (${data.molecule.formula || 'N/A'}) from ${data.meta?.active_sources_count || 0}/5 international APIs via ${engineTag}${data.meta?.total_latency_ms ? ` in ${data.meta.total_latency_ms} ms` : ''}.`);
      openDetailModal(data);
    } catch (err) {
      // Friendly fallback: if a live snapshot exists, notify & open it
      const snap = findSnapshot(query);
      if (snap && settings.engineMode === 'n8n') {
        setBanner(`Could not reach n8n webhook (${err.message}). Make sure Docker n8n is running & workflow is Active — showing local snapshot for "${snap.molecule.name}".`, true);
        openDetailModal(snap);
      } else {
        setBanner(err.message || 'Pipeline request failed.', true);
      }
    } finally {
      btn.disabled = false;
      lbl.textContent = 'Run Pipeline';
      spin.hidden = true;
    }
  }

  function findSnapshot(query) {
    const q = query.trim().toLowerCase();
    return (window.MOLECUFLOW_DEMO_DATA || []).find(
      (item) => item.molecule.query.toLowerCase() === q || item.molecule.name.toLowerCase() === q
    ) || null;
  }

  async function callPhpBridge(name, forceRefresh) {
    const url = `api/molecule.php?name=${encodeURIComponent(name)}${forceRefresh ? '&refresh=1' : ''}`;
    const headers = { 'Accept': 'application/json' };
    if (settings.aiPreset !== 'none' && settings.aiApiUrl) {
      headers['X-AI-Api-Url'] = settings.aiApiUrl;
      headers['X-AI-Model'] = settings.aiModel || 'gpt-4o-mini';
      headers['X-AI-Provider'] = AI_PRESETS[settings.aiPreset]?.label || 'Custom LLM';
      if (settings.aiApiKey) headers['X-AI-Api-Key'] = settings.aiApiKey;
    }
    const resp = await fetch(url, { headers });
    if (!resp.ok) {
      throw new Error(`PHP bridge returned HTTP ${resp.status}. Make sure this project is served through XAMPP/Apache or PHP built-in server.`);
    }
    return resp.json();
  }

  async function callN8nWebhook(name) {
    const webhookUrl = (settings.n8nWebhookUrl || '').trim();
    if (!webhookUrl) throw new Error('Please configure your n8n Webhook URL in Engine Settings.');
    const payload = { name };
    if (settings.aiPreset !== 'none' && settings.aiApiUrl) {
      payload.ai_config = {
        api_url: settings.aiApiUrl,
        api_key: settings.aiApiKey || '',
        model: settings.aiModel || 'gpt-4o-mini',
        provider: AI_PRESETS[settings.aiPreset]?.label || 'OpenAI-Compatible LLM'
      };
    }
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) throw new Error(`n8n webhook returned HTTP ${resp.status}`);
    return resp.json();
  }

  // ==================== Detail Modal ====================
  function openDetailModal(item) {
    currentDetail = item;
    activeSourceTab = 'pubchem';
    renderDetailModal();
    window.MolecuFlowAI?.updateCopilotContext();
    $('#detailModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeDetailModal() {
    $('#detailModal').hidden = true;
    document.body.style.overflow = '';
    currentDetail = null;
    window.MolecuFlowAI?.updateCopilotContext();
  }

  function renderSourcePanel(item, tabId) {
    const s = item.sources || {};
    if (tabId === 'pubchem') {
      const p = s.pubchem || {};
      return `
        <div class="source-detail-grid">
          <div class="sd-item"><span>PubChem CID</span><strong>${p.cid ? `<a class="text-link" href="${escapeHtml(p.record_url)}" target="_blank" rel="noopener">${p.cid} ↗</a>` : 'N/A'}</strong></div>
          <div class="sd-item"><span>Molecular Formula</span><strong class="mol-formula" style="margin:0">${formatFormula(p.formula)}</strong></div>
          <div class="sd-item"><span>Molecular Weight</span><strong>${p.molecular_weight ? `${Number(p.molecular_weight).toFixed(2)} g/mol` : 'N/A'}</strong></div>
          <div class="sd-item"><span>XLogP (Lipophilicity)</span><strong>${p.xlogp ?? 'N/A'}</strong></div>
          <div class="sd-item"><span>TPSA</span><strong>${p.tpsa !== null && p.tpsa !== undefined ? `${p.tpsa} Å²` : 'N/A'}</strong></div>
          <div class="sd-item"><span>H-Bond Donors / Acceptors</span><strong>${p.h_bond_donors ?? '—'} / ${p.h_bond_acceptors ?? '—'}</strong></div>
          <div class="sd-item"><span>Rotatable Bonds</span><strong>${p.rotatable_bonds ?? 'N/A'}</strong></div>
          <div class="sd-item"><span>Complexity Score</span><strong>${p.complexity ?? 'N/A'}</strong></div>
          <div class="sd-item"><span>Formal Charge</span><strong>${p.charge ?? '0'}</strong></div>
        </div>`;
    }

    if (tabId === 'chembl') {
      const c = s.chembl || {};
      const routes = [c.oral ? 'Oral' : null, c.parenteral ? 'Parenteral' : null, c.topical ? 'Topical' : null].filter(Boolean).join(', ') || 'Not specified';
      return `
        <div class="source-detail-grid">
          <div class="sd-item"><span>ChEMBL ID</span><strong>${c.chembl_id ? `<a class="text-link" href="${escapeHtml(c.record_url)}" target="_blank" rel="noopener">${escapeHtml(c.chembl_id)} ↗</a>` : 'N/A'}</strong></div>
          <div class="sd-item"><span>Preferred Name</span><strong>${escapeHtml(c.pref_name || 'N/A')}</strong></div>
          <div class="sd-item"><span>Molecule Type</span><strong>${escapeHtml(c.molecule_type || 'N/A')}</strong></div>
          <div class="sd-item"><span>Max Clinical Phase</span><strong>${c.max_phase !== null && c.max_phase !== undefined ? `Phase ${c.max_phase}` : 'N/A'}</strong></div>
          <div class="sd-item"><span>First Approval Year</span><strong>${c.first_approval || 'Investigational'}</strong></div>
          <div class="sd-item"><span>Lipinski RO5 Violations</span><strong>${c.ro5_violations ?? 'N/A'}</strong></div>
          <div class="sd-item"><span>QED Drug-Likeness</span><strong>${c.qed_weighted !== null && c.qed_weighted !== undefined ? Number(c.qed_weighted).toFixed(2) : 'N/A'}</strong></div>
          <div class="sd-item"><span>Aromatic Rings</span><strong>${c.aromatic_rings ?? 'N/A'}</strong></div>
          <div class="sd-item"><span>Formulation Routes</span><strong>${escapeHtml(routes)}</strong></div>
        </div>`;
    }

    if (tabId === 'openfda') {
      const f = s.openfda || {};
      if (!f.indications && !(f.brand_names || []).length && !(f.pharm_class_epc || []).length) {
        return `<div class="list-card"><p>No FDA Drug Label matched this molecule.</p><small>Common for natural bioactive or early-stage research molecules (like Kaempferol or Curcumin). The other international registries still populate cleanly!</small></div>`;
      }
      return `
        <div class="source-detail-grid" style="margin-bottom:0.75rem">
          <div class="sd-item"><span>FDA Brand Names</span><strong>${escapeHtml((f.brand_names || []).join(', ') || 'Generic / N/A')}</strong></div>
          <div class="sd-item"><span>Manufacturers</span><strong>${escapeHtml((f.manufacturers || []).join(', ') || 'N/A')}</strong></div>
          <div class="sd-item"><span>Routes</span><strong>${escapeHtml((f.routes || []).join(', ') || 'N/A')}</strong></div>
        </div>
        <div class="list-items">
          ${f.pharm_class_epc?.length ? `<div class="list-card"><div class="list-card-head"><span class="badge badge-blue">Pharmacological Class (EPC)</span></div><p>${escapeHtml(f.pharm_class_epc.join(' · '))}</p></div>` : ''}
          ${f.indications ? `<div class="list-card"><div class="list-card-head"><span class="badge badge-green">Indications &amp; Usage</span></div><small style="color:var(--ink-secondary);font-size:0.83rem">${escapeHtml(f.indications)}</small></div>` : ''}
          ${f.warnings ? `<div class="list-card"><div class="list-card-head"><span class="badge badge-amber">Safety / Warnings</span></div><small style="color:var(--ink-secondary);font-size:0.83rem">${escapeHtml(f.warnings)}</small></div>` : ''}
        </div>`;
    }

    if (tabId === 'clinicaltrials') {
      const ct = s.clinicaltrials || {};
      const studies = ct.studies || [];
      if (!studies.length) {
        return `<div class="list-card"><p>No clinical trials returned from ClinicalTrials.gov.</p></div>`;
      }
      return `
        <div style="margin-bottom:0.65rem;font-size:0.82rem;color:var(--ink-secondary);">Total matching global studies indexed: <strong>${formatNumber(ct.total_count)}</strong></div>
        <div class="list-items">
          ${studies.map((st) => `
            <div class="list-card">
              <div class="list-card-head">
                <a class="text-link" href="${escapeHtml(st.url || '#')}" target="_blank" rel="noopener">${escapeHtml(st.nct_id || 'NCT')} ↗</a>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                  ${(st.phases || []).map((ph) => `<span class="badge badge-blue">${escapeHtml(ph)}</span>`).join('')}
                  <span class="badge badge-green">${escapeHtml(st.status || 'UNKNOWN')}</span>
                </div>
              </div>
              <p>${escapeHtml(st.title)}</p>
              ${st.conditions?.length ? `<small>Conditions: ${escapeHtml(st.conditions.join(', '))}</small>` : ''}
            </div>`).join('')}
        </div>`;
    }

    if (tabId === 'europepmc') {
      const ep = s.europepmc || {};
      const articles = ep.articles || [];
      if (!articles.length) {
        return `<div class="list-card"><p>No publications returned from Europe PMC.</p></div>`;
      }
      return `
        <div style="margin-bottom:0.65rem;font-size:0.82rem;color:var(--ink-secondary);">Total peer-reviewed literature hits: <strong>${formatNumber(ep.hit_count)}</strong></div>
        <div class="list-items">
          ${articles.map((a) => `
            <div class="list-card">
              <div class="list-card-head">
                <span class="badge badge-blue">${escapeHtml(a.journal || 'Journal')}${a.year ? ` · ${escapeHtml(a.year)}` : ''}</span>
                <span class="badge badge-amber">Cited by ${formatNumber(a.cited_by)}</span>
              </div>
              <p>${a.url ? `<a class="text-link" href="${escapeHtml(a.url)}" target="_blank" rel="noopener" style="color:var(--ink)">${escapeHtml(a.title)} ↗</a>` : escapeHtml(a.title)}</p>
              ${a.pmid ? `<small>PMID: ${escapeHtml(a.pmid)}</small>` : ''}
            </div>`).join('')}
        </div>`;
    }

    return '';
  }

  function renderDetailModal() {
    const item = currentDetail;
    if (!item) return;
    const m = item.molecule || {};
    const ai = item.ai_enrichment || {};
    const s = item.sources || {};
    const imgSrc = m.structure_image_url || fallbackSvgDataUri(m.formula || m.name);
    const isApproved = Number(m.max_phase) >= 4;

    const trace = item.pipeline_trace || [
      { step: 'Snapshot Loaded', status: 'ok', detail: 'Instant preview catalog record', latency_ms: 0 },
      { step: '5 Free APIs', status: 'ok', detail: `${item.meta?.active_sources_count || 5}/5 sources included`, latency_ms: 0 },
      { step: 'Merge & Normalize', status: 'ok', detail: 'Unified JSON schema ready', latency_ms: 0 },
      { step: 'OpenAI Layer', status: 'fallback', detail: ai.provider || 'Snapshot', latency_ms: 0 },
      { step: 'UI Rendered', status: 'ok', detail: 'Click Refresh Live for real fetch', latency_ms: 0 }
    ];

    const srcTabs = [
      { id: 'pubchem', label: 'PubChem (US)' },
      { id: 'chembl', label: 'ChEMBL (EU)' },
      { id: 'openfda', label: 'openFDA (US)' },
      { id: 'clinicaltrials', label: `ClinicalTrials (${formatNumber(s.clinicaltrials?.total_count || 0)})` },
      { id: 'europepmc', label: `Europe PMC (${formatNumber(s.europepmc?.hit_count || 0)})` }
    ];

    const statusMap = Object.fromEntries((item.sources_status || []).map((st) => [st.id, st.status]));

    $('#detailBody').innerHTML = `
      <div class="detail-hero">
        <div class="detail-structure">
          <img id="detailImg" src="${escapeHtml(imgSrc)}" alt="2D chemical structure of ${escapeHtml(m.name)}" />
          <div class="structure-links">
            ${s.pubchem?.record_url ? `<a class="text-link" href="${escapeHtml(s.pubchem.record_url)}" target="_blank" rel="noopener">PubChem ↗</a>` : ''}
            ${s.chembl?.record_url ? `<a class="text-link" href="${escapeHtml(s.chembl.record_url)}" target="_blank" rel="noopener">ChEMBL ↗</a>` : ''}
          </div>
          ${item.is_snapshot ? `<button class="btn btn-outline" id="btnRefreshLive" style="width:100%;margin-top:0.75rem;padding:0.45rem 0.65rem;font-size:0.76rem;">↻ Fetch Live 5-API Data</button>` : ''}
        </div>

        <div>
          <div class="detail-title-row">
            <h2 id="detailTitle">${escapeHtml(m.name || 'Molecule')}</h2>
            <span class="badge ${isApproved ? 'badge-green' : 'badge-amber'}">${isApproved ? 'Approved · Phase 4' : (m.max_phase !== null && m.max_phase !== undefined ? `Phase ${m.max_phase}` : 'Research')}</span>
            <span class="badge badge-blue">${item.meta?.active_sources_count ?? 0}/5 Sources Live</span>
          </div>
          <p class="detail-iupac">${escapeHtml(m.iupac_name || 'IUPAC name available from PubChem')}</p>

          <div class="metrics-grid">
            <div class="metric-box"><span>Formula</span><strong class="mol-formula" style="margin:0">${formatFormula(m.formula)}</strong></div>
            <div class="metric-box"><span>Mol. Weight</span><strong>${m.molecular_weight ? `${Number(m.molecular_weight).toFixed(2)}` : 'N/A'}</strong></div>
            <div class="metric-box"><span>XLogP / TPSA</span><strong>${m.xlogp ?? '—'} / ${m.tpsa ?? '—'}</strong></div>
            <div class="metric-box"><span>RO5 Violations</span><strong>${m.ro5_violations ?? 'N/A'}</strong></div>
          </div>

          <div class="identifier-bar">
            ${m.formula ? `<button class="id-chip" data-copy-text="${escapeHtml(m.formula)}" title="Copy formula">Formula: ${escapeHtml(m.formula)} ⧉</button>` : ''}
            ${m.cid ? `<button class="id-chip" data-copy-text="${escapeHtml(m.cid)}" title="Copy PubChem CID">CID: ${escapeHtml(m.cid)} ⧉</button>` : ''}
            ${m.chembl_id ? `<button class="id-chip" data-copy-text="${escapeHtml(m.chembl_id)}" title="Copy ChEMBL ID">${escapeHtml(m.chembl_id)} ⧉</button>` : ''}
            ${m.inchi_key ? `<button class="id-chip" data-copy-text="${escapeHtml(m.inchi_key)}" title="Copy InChIKey">InChIKey: ${escapeHtml(m.inchi_key)} ⧉</button>` : ''}
            ${m.smiles ? `<button class="id-chip" data-copy-text="${escapeHtml(m.smiles)}" title="Copy SMILES">SMILES: ${escapeHtml(m.smiles.slice(0, 34))}${m.smiles.length > 34 ? '…' : ''} ⧉</button>` : ''}
          </div>

          <div class="detail-ai-actions">
            <button type="button" class="btn btn-primary" id="btnAskAiMolecule">✦ Ask AI Copilot</button>
            <button type="button" class="btn btn-outline" id="btnCompareMolecule">⇄ Compare</button>
            <button type="button" class="btn btn-outline" id="btnDatasheetMolecule">▤ Generate B2B Datasheet</button>
          </div>
        </div>
      </div>

      ${window.MolecuFlowAI ? window.MolecuFlowAI.renderAdmetHtml(window.MolecuFlowAI.computeAdmetLocal(item)) : ''}

      <!-- OpenAI Synthesized Intelligence Card -->
      <div class="ai-card">
        <div class="ai-card-head">
          <div class="ai-title">
            <span class="ai-sparkle">✦</span>
            <span>OpenAI-Synthesized Molecule Briefing</span>
          </div>
          <div class="ai-meta">
            <span>${escapeHtml(ai.provider || 'AI Synthesizer')}</span>
            ${ai.confidence_score ? `<span class="badge badge-green">Confidence ${ai.confidence_score}%</span>` : ''}
          </div>
        </div>
        <p class="ai-summary">${escapeHtml(ai.executive_summary || '')}</p>
        ${ai.fallback_reason ? `<p style="margin:0 0 0.75rem;font-size:0.75rem;color:var(--amber);">Note: ${escapeHtml(ai.fallback_reason)}</p>` : ''}
        <div class="ai-grid">
          <div class="ai-box">
            <h4>Plain-Language Overview (Buyer Ready)</h4>
            <p>${escapeHtml(ai.plain_explanation || ai.executive_summary || '')}</p>
          </div>
          <div class="ai-box">
            <h4>Mechanism of Action</h4>
            <p>${escapeHtml(ai.mechanism_of_action || 'See ChEMBL and literature tabs.')}</p>
          </div>
          <div class="ai-box">
            <h4>Key Formulation Highlights</h4>
            <ul>${(ai.key_highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join('') || '<li>Verified against 5 global registries.</li>'}</ul>
          </div>
          <div class="ai-box">
            <h4>Safety &amp; Regulatory Note</h4>
            <p>${escapeHtml(ai.safety_overview || 'Consult official prescribing documentation.')}</p>
          </div>
        </div>
      </div>

      <!-- 5 International Sources Tabs -->
      <div class="subtabs" role="tablist">
        ${srcTabs.map((t) => `
          <button class="subtab ${activeSourceTab === t.id ? 'active' : ''}" data-srctab="${t.id}">
            <span class="dot-mini ${statusMap[t.id] || ''}"></span>
            ${escapeHtml(t.label)}
          </button>`).join('')}
      </div>
      <div id="sourcePanel">${renderSourcePanel(item, activeSourceTab)}</div>

      <!-- Pipeline Trace & Raw JSON -->
      <div class="trace-section">
        <div class="trace-head">
          <h3>Automation Pipeline Trace</h3>
          <span class="badge ${item.meta?.engine === 'n8n-webhook-live' ? 'badge-amber' : 'badge-blue'}">
            Engine: ${escapeHtml(item.meta?.engine || 'demo')}
          </span>
        </div>
        <div class="trace-row">
          ${trace.map((st) => `
            <div class="trace-step ${escapeHtml(st.status || 'ok')}">
              <strong>${escapeHtml(st.step)}</strong>
              <small>${escapeHtml(st.detail)}</small>
              <span class="trace-ms">${st.latency_ms ? `${st.latency_ms} ms` : 'cached'}</span>
            </div>`).join('')}
        </div>

        <details class="json-drawer">
          <summary>Inspect Raw Aggregated JSON Payload (from n8n / PHP Bridge)</summary>
          <div style="display:flex;justify-content:flex-end;margin-top:0.5rem;">
            <button class="copy-mini" id="btnCopyJson" style="color:var(--ink);border-color:var(--border-strong);background:var(--surface-soft);">Copy JSON</button>
          </div>
          <pre class="pre-code"><code>${escapeHtml(JSON.stringify(item, null, 2))}</code></pre>
        </details>
      </div>
    `;

    const img = $('#detailImg');
    img.addEventListener('error', () => {
      img.src = fallbackSvgDataUri(m.formula || m.name);
    }, { once: true });

    const refreshBtn = $('#btnRefreshLive');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        closeDetailModal();
        runMoleculePipeline(m.query || m.name, { forceRefresh: true });
      });
    }

    $$('#detailBody [data-srctab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSourceTab = btn.dataset.srctab;
        $$('#detailBody [data-srctab]').forEach((b) => b.classList.toggle('active', b === btn));
        $('#sourcePanel').innerHTML = renderSourcePanel(currentDetail, activeSourceTab);
      });
    });

    $$('#detailBody [data-copy-text]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copyText, 'Copied!'));
    });

    const copyJsonBtn = $('#btnCopyJson');
    if (copyJsonBtn) {
      copyJsonBtn.addEventListener('click', () => copyText(JSON.stringify(currentDetail, null, 2), 'Full JSON copied!'));
    }

    $('#btnAskAiMolecule')?.addEventListener('click', () => {
      window.MolecuFlowAI?.openCopilot();
    });
    $('#btnCompareMolecule')?.addEventListener('click', () => {
      closeDetailModal();
      window.MolecuFlowAI?.openCompareWith(m.query || m.name);
    });
    $('#btnDatasheetMolecule')?.addEventListener('click', () => {
      window.MolecuFlowAI?.openDatasheet(currentDetail);
    });
    window.MolecuFlowAI?.hydrateAdmetWithServer(item);
  }

  // ==================== Settings Modal ====================
  function openSettingsModal() {
    $$('input[name="engineMode"]').forEach((r) => { r.checked = r.value === settings.engineMode; });
    $('#n8nWebhookUrl').value = settings.n8nWebhookUrl;
    $('#aiPreset').value = settings.aiPreset;
    $('#aiApiUrl').value = settings.aiApiUrl;
    $('#aiModel').value = settings.aiModel;
    $('#aiApiKey').value = settings.aiApiKey;
    syncSettingsVisibility();
    $('#settingsModal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeSettingsModal() {
    $('#settingsModal').hidden = true;
    document.body.style.overflow = '';
  }

  function syncSettingsVisibility() {
    const mode = $('input[name="engineMode"]:checked')?.value || 'php';
    $('#n8nUrlGroup').style.display = mode === 'n8n' ? 'flex' : 'none';
    const preset = $('#aiPreset').value;
    $('#aiCustomFields').hidden = preset === 'none';
  }

  async function copyText(text, successMsg = 'Copied to clipboard') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg);
    }
  }

  function setSyncMeta(info) {
    const el = $('#syncMetaBar');
    if (!el) return;
    if (!info || !info.synced_at) {
      el.hidden = true;
      return;
    }
    const dt = new Date(info.synced_at);
    const when = Number.isNaN(dt.getTime()) ? info.synced_at : dt.toLocaleString();
    const eng = info.engine === 'n8n-webhook-live' ? 'n8n Webhook' : 'PHP 5-API Bridge';
    el.textContent = `✓ Synced catalog loaded: ${info.count} molecules · ${eng} · ${when}`;
    el.hidden = false;
  }

  async function loadSyncedCatalog() {
    if (settings.engineMode === 'demo') return;
    try {
      const resp = await fetch('api/molecule.php?action=synced', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && data.synced && Array.isArray(data.molecules) && data.molecules.length) {
        catalog = data.molecules;
        renderGrid();
        window.MolecuFlowAI?.onCatalogUpdated();
        setSyncMeta({
          synced_at: data.synced_at,
          engine: data.engine,
          count: data.molecules.length
        });
      }
    } catch {
      // Quietly keep instant demo snapshots when PHP server isn't active
    }
  }

  async function runCatalogSync() {
    if (settings.engineMode === 'demo') {
      setBanner('Switch from Offline Demo Snapshots to PHP 5-API Bridge or n8n Webhook Live in Engine Settings to run a live sync.', true);
      return;
    }
    const btn = $('#btnSyncAll');
    const lbl = btn?.querySelector('.btn-label');
    const spin = btn?.querySelector('.btn-spinner');
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Syncing…';
    if (spin) spin.hidden = false;
    setBanner(`Running api/sync.php via ${settings.engineMode === 'n8n' ? 'n8n Webhook' : 'PHP 5-API Bridge'} for featured molecules…`);

    try {
      const payload = {
        engine: settings.engineMode === 'n8n' ? 'n8n' : 'php',
        webhook_url: settings.n8nWebhookUrl
      };
      if (settings.aiPreset !== 'none' && settings.aiApiUrl) {
        payload.ai_config = {
          api_url: settings.aiApiUrl,
          api_key: settings.aiApiKey || '',
          model: settings.aiModel || 'gpt-4o-mini',
          provider: AI_PRESETS[settings.aiPreset]?.label || 'OpenAI-Compatible LLM'
        };
      }
      const resp = await fetch('api/sync.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await resp.json();
      if (!resp.ok || !result.ok) {
        throw new Error(result.error || `Sync failed (HTTP ${resp.status}).`);
      }
      await loadSyncedCatalog();
      const msg = `Synced ${result.succeeded}/${result.requested} molecules into data/molecules-synced.json in ${result.duration_ms} ms.`;
      setBanner(msg);
      showToast('Catalog synced!');
    } catch (err) {
      setBanner(`Sync failed: ${err.message}`, true);
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = '↻ Sync All';
      if (spin) spin.hidden = true;
    }
  }

  // ==================== Wire Events ====================
  function init() {
    updateEnginePill();
    renderGrid();
    window.MolecuFlowAI?.init({
      getCatalog: () => catalog,
      getSettings: () => settings,
      switchTab,
      toast: showToast,
      formatFormula,
      fallbackSvg: fallbackSvgDataUri,
      getActiveMolecule: () => currentDetail,
      openDetail: openDetailModal
    });
    loadSyncedCatalog();

    // Navigation buttons & jumps
    $$('[data-tab]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
    $$('[data-nav]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); switchTab(a.dataset.nav); }));
    $$('[data-tab-jump]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tabJump)));

    // Search form & quick chips
    $('#searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      runMoleculePipeline($('#searchInput').value);
    });
    $$('.chip[data-query]').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('#searchInput').value = chip.dataset.query;
        runMoleculePipeline(chip.dataset.query);
      });
    });

    // Filters & sorting
    $$('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        activeFilter = pill.dataset.filter;
        $$('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
        renderGrid();
      });
    });
    // Sort & Sync All
    $('#sortSelect').addEventListener('change', (e) => {
      activeSort = e.target.value;
      renderGrid();
    });
    const syncBtn = $('#btnSyncAll');
    if (syncBtn) syncBtn.addEventListener('click', runCatalogSync);

    // Copy buttons on Workflow tab
    $$('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copy, 'Command copied!'));
    });

    // Modals
    $('#closeDetailModal').addEventListener('click', closeDetailModal);
    $('#detailModal').addEventListener('click', (e) => { if (e.target === $('#detailModal')) closeDetailModal(); });

    $('#btnOpenSettings').addEventListener('click', openSettingsModal);
    $('#btnFooterSettings').addEventListener('click', openSettingsModal);
    $('#closeSettingsModal').addEventListener('click', closeSettingsModal);
    $('#settingsModal').addEventListener('click', (e) => { if (e.target === $('#settingsModal')) closeSettingsModal(); });

    $$('input[name="engineMode"]').forEach((r) => r.addEventListener('change', syncSettingsVisibility));
    $('#aiPreset').addEventListener('change', () => {
      const p = AI_PRESETS[$('#aiPreset').value];
      if (p && p.url) {
        $('#aiApiUrl').value = p.url;
        $('#aiModel').value = p.model;
      }
      syncSettingsVisibility();
    });

    $('#settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveSettings({
        engineMode: $('input[name="engineMode"]:checked')?.value || 'php',
        n8nWebhookUrl: $('#n8nWebhookUrl').value.trim() || DEFAULT_SETTINGS.n8nWebhookUrl,
        aiPreset: $('#aiPreset').value,
        aiApiUrl: $('#aiApiUrl').value.trim(),
        aiModel: $('#aiModel').value.trim(),
        aiApiKey: $('#aiApiKey').value.trim()
      });
      closeSettingsModal();
      showToast('Settings saved! Ready to run pipeline.');
    });

    $('#btnResetSettings').addEventListener('click', () => {
      saveSettings(DEFAULT_SETTINGS);
      openSettingsModal();
      showToast('Reset to defaults.');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const ds = $('#datasheetModal');
        const cp = $('#copilotDrawer');
        if (ds && !ds.hidden) { ds.hidden = true; document.body.style.overflow = ''; }
        else if (cp && !cp.hidden) cp.hidden = true;
        else if (!$('#detailModal').hidden) closeDetailModal();
        else if (!$('#settingsModal').hidden) closeSettingsModal();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
