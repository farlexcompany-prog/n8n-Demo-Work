/**
 * MolecuFlow — Advanced AI Studio Frontend Module
 * Powers:
 *   1. AI Research Copilot (floating slide-over RAG drawer, English & Hinglish)
 *   2. Head-to-Head Molecule Comparator (6-axis SVG Radar Chart + AI Verdict)
 *   3. ADMET, Bioavailability & Formulation Lab (Lipinski RO5, Veber, BOILED-Egg, Pfizer 3/75)
 *   4. Cafoli-style B2B Executive Datasheet Generator (Copy / Download .md / Print PDF)
 *   5. Smart Natural-Language Intent Hinting on the main catalog search bar
 */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  let stateRef = {
    getCatalog: () => window.MOLECUFLOW_DEMO_DATA || [],
    getSettings: () => ({ engineMode: 'php', aiPreset: 'none' }),
    switchTab: () => {},
    toast: () => {},
    formatFormula: (f) => escapeHtml(f || '—'),
    fallbackSvg: () => '',
    getActiveMolecule: () => null,
    openDetail: () => {},
    onComparePicked: () => {}
  };

  let compareA = 'aspirin';
  let compareB = 'ibuprofen';
  let currentDatasheet = null;
  let copilotHistory = [];
  let copilotBooted = false;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Safe lightweight Markdown → HTML renderer (escapes HTML FIRST to prevent XSS).
   */
  function renderSafeMarkdown(md) {
    const rawLines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inList = false;
    let inTable = false;
    let headerDone = false;

    const inlineFmt = (line) => {
      let s = escapeHtml(line);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return s;
    };

    const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
    const closeTable = () => { if (inTable) { out.push('</tbody></table>'); inTable = false; headerDone = false; } };

    for (const rawLine of rawLines) {
      const line = rawLine.trim();
      if (!line) {
        closeList();
        closeTable();
        continue;
      }
      if (/^---+$/.test(line)) {
        closeList();
        closeTable();
        out.push('<hr class="divider" />');
        continue;
      }
      if (line.startsWith('|') && line.endsWith('|')) {
        closeList();
        const cells = line.slice(1, -1).split('|').map((c) => c.trim());
        if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
        if (!inTable) {
          out.push('<table><thead><tr>' + cells.map((c) => `<th>${inlineFmt(c)}</th>`).join('') + '</tr></thead><tbody>');
          inTable = true;
          headerDone = true;
        } else if (headerDone) {
          out.push('<tr>' + cells.map((c) => `<td>${inlineFmt(c)}</td>`).join('') + '</tr>');
        }
        continue;
      }
      closeTable();

      if (line.startsWith('### ')) { closeList(); out.push(`<h3>${inlineFmt(line.slice(4))}</h3>`); continue; }
      if (line.startsWith('## ')) { closeList(); out.push(`<h2>${inlineFmt(line.slice(3))}</h2>`); continue; }
      if (line.startsWith('# ')) { closeList(); out.push(`<h1>${inlineFmt(line.slice(2))}</h1>`); continue; }
      if (line.startsWith('> ')) { closeList(); out.push(`<blockquote>${inlineFmt(line.slice(2))}</blockquote>`); continue; }
      if (/^[-*]\s+/.test(line)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inlineFmt(line.replace(/^[-*]\s+/, ''))}</li>`);
        continue;
      }
      closeList();
      out.push(`<p>${inlineFmt(line)}</p>`);
    }
    closeList();
    closeTable();
    return out.join('');
  }

  function clamp(v, min = 0, max = 100) {
    return Math.round(Math.max(min, Math.min(max, v)));
  }

  /**
   * Client-side ADMET calculator (mirrors api/ai.php for instant zero-latency rendering).
   */
  function computeAdmetLocal(item) {
    const m = item?.molecule || {};
    const s = item?.sources || {};
    const mw = m.molecular_weight !== null && m.molecular_weight !== undefined ? Number(m.molecular_weight) : null;
    const xlogp = m.xlogp !== null && m.xlogp !== undefined ? Number(m.xlogp) : null;
    const tpsa = m.tpsa !== null && m.tpsa !== undefined ? Number(m.tpsa) : null;
    const hbd = m.h_bond_donors !== null && m.h_bond_donors !== undefined ? Number(m.h_bond_donors) : null;
    const hba = m.h_bond_acceptors !== null && m.h_bond_acceptors !== undefined ? Number(m.h_bond_acceptors) : null;
    const rot = m.rotatable_bonds !== null && m.rotatable_bonds !== undefined ? Number(m.rotatable_bonds) : null;
    const complexity = m.complexity !== null && m.complexity !== undefined ? Number(m.complexity) : null;
    const qed = m.qed_weighted !== null && m.qed_weighted !== undefined ? Number(m.qed_weighted) : null;
    const phase = Number(m.max_phase || 0);
    const trials = Number(s.clinicaltrials?.total_count || 0);
    const papers = Number(s.europepmc?.hit_count || 0);
    const activeSrc = Number(item?.meta?.active_sources_count || (item?.sources_status || []).filter((x) => x.status === 'ok').length);

    const lipinskiRules = [
      { rule: 'MW ≤ 500 Da', value: mw !== null ? `${mw.toFixed(1)} Da` : 'N/A', pass: mw === null ? null : mw <= 500 },
      { rule: 'XLogP ≤ 5', value: xlogp !== null ? `${xlogp}` : 'N/A', pass: xlogp === null ? null : xlogp <= 5 },
      { rule: 'H-Donors ≤ 5', value: hbd !== null ? `${hbd}` : 'N/A', pass: hbd === null ? null : hbd <= 5 },
      { rule: 'H-Acceptors ≤ 10', value: hba !== null ? `${hba}` : 'N/A', pass: hba === null ? null : hba <= 10 }
    ];
    const violations = lipinskiRules.filter((r) => r.pass === false).length;

    const veberRules = [
      { rule: 'TPSA ≤ 140 Å²', value: tpsa !== null ? `${tpsa} Å²` : 'N/A', pass: tpsa === null ? null : tpsa <= 140 },
      { rule: 'Rot. Bonds ≤ 10', value: rot !== null ? `${rot}` : 'N/A', pass: rot === null ? null : rot <= 10 }
    ];
    const veberPass = (tpsa === null || tpsa <= 140) && (rot === null || rot <= 10);

    let giAbsorption = 'Moderate', giScore = 62;
    if (tpsa !== null && xlogp !== null) {
      if (tpsa <= 131.6 && xlogp >= -2 && xlogp <= 5.8) {
        giAbsorption = 'High';
        giScore = clamp(92 - Math.max(0, tpsa - 60) * 0.25 - Math.max(0, Math.abs(xlogp - 2) - 1.5) * 4);
      } else if (tpsa > 140 || xlogp > 6.5 || xlogp < -3) {
        giAbsorption = 'Low';
        giScore = 36;
      }
    }

    let bbbPenetration = 'Low', bbbScore = 24;
    if (tpsa !== null && xlogp !== null) {
      if (tpsa <= 79 && xlogp >= 0.4 && xlogp <= 5.0) {
        bbbPenetration = 'Likely (CNS-accessible)';
        bbbScore = clamp(86 - Math.abs(xlogp - 2.2) * 8 - Math.max(0, tpsa - 45) * 0.4);
      } else if (tpsa <= 90 && xlogp >= -0.5 && xlogp <= 5.5) {
        bbbPenetration = 'Borderline';
        bbbScore = 54;
      }
    }

    const pfizerFlag = xlogp !== null && tpsa !== null && xlogp > 3.0 && tpsa < 75.0;
    const trialPts = trials > 0 ? Math.min(45, Math.log10(trials + 1) * 14) : 0;
    const paperPts = papers > 0 ? Math.min(40, Math.log10(papers + 1) * 8.2) : 0;
    const srcPts = Math.min(15, activeSrc * 3);
    const evidenceScore = clamp(trialPts + paperPts + srcPts);
    const simplicityScore = complexity !== null ? clamp(100 - (complexity / 11.5) - ((rot ?? 3) * 1.6)) : 70;
    const drugLikenessScore = qed !== null ? clamp(qed * 100) : clamp(85 - violations * 18 - (veberPass ? 0 : 12));
    const clinicalScore = clamp((phase / 4) * 100);
    const overallScore = clamp(drugLikenessScore * 0.24 + giScore * 0.22 + evidenceScore * 0.24 + clinicalScore * 0.20 + simplicityScore * 0.10);

    const tips = [];
    if (mw !== null && mw > 500) tips.push('High MW (>500 Da): consider salt formation or amorphous solid dispersion (ASD) to aid dissolution.');
    if (xlogp !== null && xlogp > 3.5) tips.push(`Lipophilic profile (XLogP ${xlogp}): lipid-based carriers or cyclodextrin complexes can help oral exposure.`);
    else if (xlogp !== null && xlogp < 0) tips.push(`Hydrophilic molecule (XLogP ${xlogp}): check BCS Class III permeability & consider sustained-release matrix.`);
    if (violations === 0 && veberPass) tips.push('Passes Lipinski RO5 & Veber rules — ideal for standard immediate-release oral tablet/capsule dosage.');
    if (pfizerFlag) tips.push('Pfizer 3/75 watch triggered (XLogP > 3 & TPSA < 75): prioritize off-target/hepatic safety screening.');
    if (!tips.length) tips.push('Balanced descriptor profile suited for standard excipient compatibility testing.');

    return {
      molecule_name: m.name || 'Molecule',
      overall_readiness_score: overallScore,
      lipinski: { pass: violations <= 1, strict_pass: violations === 0, violations, rules: lipinskiRules },
      veber: { pass: veberPass, rules: veberRules },
      boiledegg: { gi_absorption: giAbsorption, gi_score: giScore, bbb_penetration: bbbPenetration, bbb_score: bbbScore },
      pfizer_3_75: {
        flagged: pfizerFlag,
        label: pfizerFlag ? 'Watch (Elevated Flag)' : 'Favorable (Clear)',
        detail: pfizerFlag ? 'XLogP > 3 and TPSA < 75 Å².' : 'Outside XLogP > 3 + TPSA < 75 risk zone.'
      },
      radar: {
        drug_likeness: drugLikenessScore,
        oral_absorption: giScore,
        bbb_access: bbbScore,
        evidence_strength: evidenceScore,
        clinical_maturity: clinicalScore,
        simplicity: simplicityScore
      },
      formulation_tips: tips,
      provider: 'Medicinal-Chemistry Rules Engine (Free · Instant)'
    };
  }

  /**
   * Pure inline SVG 6-axis Radar Chart (supports 1 or 2 overlaid series).
   */
  function renderRadarSvg(seriesA, seriesB = null) {
    const axes = [
      { key: 'drug_likeness', label: 'Drug-Like' },
      { key: 'oral_absorption', label: 'Oral GI' },
      { key: 'evidence_strength', label: 'Evidence' },
      { key: 'clinical_maturity', label: 'Clinical' },
      { key: 'simplicity', label: 'Simplicity' },
      { key: 'bbb_access', label: 'BBB' }
    ];
    const cx = 130, cy = 115, rMax = 76;
    const pt = (idx, pct) => {
      const ang = (Math.PI * 2 * idx) / axes.length - Math.PI / 2;
      const r = (Math.max(6, Math.min(100, pct)) / 100) * rMax;
      return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
    };

    const gridPolys = [25, 50, 75, 100].map((lvl) => {
      const pts = axes.map((_, i) => pt(i, lvl).map((n) => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${pts}" fill="${lvl === 100 ? 'rgba(15,36,56,0.02)' : 'none'}" stroke="#cbd5e1" stroke-width="0.9"/>`;
    }).join('');

    const spokes = axes.map((ax, i) => {
      const [x, y] = pt(i, 100);
      const [lx, ly] = pt(i, 126);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#dce4ec" stroke-width="0.9"/>
              <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="middle" fill="#475b70" font-size="9.5" font-weight="700" font-family="Plus Jakarta Sans, sans-serif">${ax.label}</text>`;
    }).join('');

    const polyFor = (radarObj, stroke, fill) => {
      const pts = axes.map((ax, i) => pt(i, Number(radarObj?.[ax.key] || 0)).map((n) => n.toFixed(1)).join(',')).join(' ');
      const dots = axes.map((ax, i) => {
        const [x, y] = pt(i, Number(radarObj?.[ax.key] || 0));
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.8" fill="${stroke}"/>`;
      }).join('');
      return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${dots}`;
    };

    return `<svg viewBox="0 0 260 230" role="img" aria-label="6-axis molecule readiness radar chart">
      ${gridPolys}${spokes}
      ${seriesB ? polyFor(seriesB, '#0284c7', 'rgba(2,132,199,0.18)') : ''}
      ${polyFor(seriesA, '#0b7a6c', 'rgba(11,122,108,0.22)')}
    </svg>`;
  }

  function buildAiHeaders() {
    const s = stateRef.getSettings();
    const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
    const presetUrls = {
      gemini: { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', model: 'gemini-2.0-flash', label: 'Google Gemini (Free)' },
      groq: { url: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile', label: 'Groq (Free Tier)' },
      ollama: { url: 'http://localhost:11434/v1/chat/completions', model: 'llama3.2', label: 'Ollama (Local Free)' },
      openai: { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', label: 'OpenAI' }
    };
    if (s.aiPreset && s.aiPreset !== 'none') {
      const p = presetUrls[s.aiPreset] || {};
      headers['X-AI-Api-Url'] = s.aiApiUrl || p.url || '';
      headers['X-AI-Model'] = s.aiModel || p.model || 'gpt-4o-mini';
      headers['X-AI-Provider'] = p.label || s.aiPreset;
      if (s.aiApiKey) headers['X-AI-Api-Key'] = s.aiApiKey;
    }
    return headers;
  }

  // ==================== ADMET Lab inside Molecule Detail Modal ====================
  function renderAdmetHtml(admet) {
    const lipBadge = admet.lipinski.strict_pass
      ? `<span class="badge badge-green">PASS (0 viol.)</span>`
      : (admet.lipinski.pass ? `<span class="badge badge-amber">COND. (${admet.lipinski.violations} viol.)</span>` : `<span class="badge badge-rose">REVIEW (${admet.lipinski.violations} viol.)</span>`);
    const vebBadge = admet.veber.pass ? `<span class="badge badge-green">PASS</span>` : `<span class="badge badge-amber">FAIL</span>`;
    const pfBadge = admet.pfizer_3_75.flagged ? `<span class="badge badge-amber">WATCH</span>` : `<span class="badge badge-green">CLEAR</span>`;

    return `
      <div class="admet-card" id="admetLabCard">
        <div class="admet-head">
          <h3><span class="ai-sparkle">◈</span> AI ADMET &amp; Formulation Readiness Lab</h3>
          <span class="badge badge-blue" id="admetProviderBadge">${escapeHtml(admet.provider || 'Rules Engine')}</span>
        </div>
        <div class="admet-grid">
          <div class="admet-radar-box">
            ${renderRadarSvg(admet.radar)}
            <div class="readiness-pill">Readiness ${admet.overall_readiness_score}/100</div>
          </div>
          <div class="admet-panels">
            <div class="admet-tile">
              <div class="admet-tile-top"><strong>Lipinski Rule of Five</strong>${lipBadge}</div>
              ${admet.lipinski.rules.map((r) => `<div class="admet-rule-row"><span>${escapeHtml(r.rule)}</span><span class="${r.pass === false ? 'fail' : 'ok'}">${escapeHtml(r.value)}</span></div>`).join('')}
            </div>
            <div class="admet-tile">
              <div class="admet-tile-top"><strong>Veber Oral Rule</strong>${vebBadge}</div>
              ${admet.veber.rules.map((r) => `<div class="admet-rule-row"><span>${escapeHtml(r.rule)}</span><span class="${r.pass === false ? 'fail' : 'ok'}">${escapeHtml(r.value)}</span></div>`).join('')}
            </div>
            <div class="admet-tile">
              <div class="admet-tile-top"><strong>BOILED-Egg Absorption</strong><span class="badge badge-blue">GI ${admet.boiledegg.gi_score}%</span></div>
              <div class="admet-rule-row"><span>GI Absorption</span><span class="ok">${escapeHtml(admet.boiledegg.gi_absorption)}</span></div>
              <div class="admet-rule-row"><span>BBB Penetration</span><span>${escapeHtml(admet.boiledegg.bbb_penetration)}</span></div>
            </div>
            <div class="admet-tile">
              <div class="admet-tile-top"><strong>Pfizer 3/75 Risk Rule</strong>${pfBadge}</div>
              <div class="admet-rule-row"><span>${escapeHtml(admet.pfizer_3_75.detail)}</span></div>
            </div>
          </div>
        </div>
        <div class="admet-tips">
          <h4>AI Formulation Recommendations</h4>
          <ul>${(admet.formulation_tips || []).map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
        </div>
        <div id="admetLiveNoteSlot"></div>
      </div>`;
  }

  async function hydrateAdmetWithServer(item) {
    const settings = stateRef.getSettings();
    if (settings.engineMode === 'demo' || settings.aiPreset === 'none') return;
    try {
      const resp = await fetch('api/ai.php', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({ action: 'admet', molecule_data: item })
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data?.ok && data.admet?.ai_note) {
        const slot = $('#admetLiveNoteSlot');
        const badge = $('#admetProviderBadge');
        if (badge) badge.textContent = data.admet.provider;
        if (slot) slot.innerHTML = `<p class="admet-ai-note"><strong>✦ Live Formulation Brief:</strong> ${escapeHtml(data.admet.ai_note)}</p>`;
      }
    } catch {
      // Quietly keep instant local ADMET analysis
    }
  }

  // ==================== B2B Datasheet Modal ====================
  function buildLocalDatasheetMarkdown(item, admet) {
    const m = item.molecule || {};
    const s = item.sources || {};
    const ai = item.ai_enrichment || {};
    const fda = s.openfda || {};
    return `# ${m.name} — B2B Technical & Regulatory Datasheet\n\n`
      + `> Generated by **MolecuFlow AI Studio** · Verified across ${item.meta?.active_sources_count ?? 0}/5 international registries\n\n`
      + `## 1. Executive Summary\n${ai.executive_summary || ''}\n\n`
      + `## 2. Key Specifications\n| Parameter | Value |\n|---|---|\n`
      + `| Formula | \`${m.formula || 'N/A'}\` |\n`
      + `| Molecular Weight | ${m.molecular_weight || 'N/A'} g/mol |\n`
      + `| PubChem CID | ${m.cid || 'N/A'} |\n`
      + `| ChEMBL ID | ${m.chembl_id || 'N/A'} |\n`
      + `| SMILES | \`${m.smiles || 'N/A'}\` |\n`
      + `| XLogP / TPSA | ${m.xlogp ?? 'N/A'} / ${m.tpsa ?? 'N/A'} Å² |\n\n`
      + `## 3. Regulatory & Safety\n- **Clinical Phase:** Phase ${m.max_phase ?? 'N/A'}\n`
      + `- **FDA Brands:** ${(fda.brand_names || []).join(', ') || 'Generic / Research'}\n`
      + `- **Indications:** ${fda.indications || 'Refer to official monograph.'}\n`
      + `- **Warnings:** ${fda.warnings || ai.safety_overview || 'Consult prescribing docs.'}\n\n`
      + `## 4. AI ADMET Readiness (${admet.overall_readiness_score}/100)\n`
      + `- **Lipinski RO5:** ${admet.lipinski.violations} violation(s)\n`
      + `- **Veber Oral Rule:** ${admet.veber.pass ? 'PASS' : 'FAIL'}\n`
      + `- **BOILED-Egg GI / BBB:** ${admet.boiledegg.gi_absorption} / ${admet.boiledegg.bbb_penetration}\n\n`
      + `### Formulation Tips\n${(admet.formulation_tips || []).map((t) => `- ${t}`).join('\n')}\n`;
  }

  async function openDatasheet(item) {
    if (!item) return;
    const modal = $('#datasheetModal');
    const titleEl = $('#datasheetTitle');
    const provEl = $('#datasheetProvider');
    const contentEl = $('#datasheetContent');
    titleEl.textContent = `${item.molecule?.name || 'Molecule'} — B2B Datasheet`;
    provEl.textContent = 'Generating structured datasheet…';
    contentEl.innerHTML = '<p style="color:var(--ink-muted)">Preparing technical brief…</p>';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    const localAd = computeAdmetLocal(item);
    let sheet = {
      title: titleEl.textContent,
      filename: `${String(item.molecule?.name || 'molecule').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-datasheet.md`,
      markdown: buildLocalDatasheetMarkdown(item, localAd),
      provider: 'MolecuFlow Datasheet Studio (Instant)'
    };

    if (stateRef.getSettings().engineMode !== 'demo') {
      try {
        const resp = await fetch('api/ai.php', {
          method: 'POST',
          headers: buildAiHeaders(),
          body: JSON.stringify({ action: 'datasheet', molecule_data: item })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data?.ok && data.datasheet?.markdown) {
            sheet = data.datasheet;
          }
        }
      } catch {
        // Keep local datasheet fallback
      }
    }

    currentDatasheet = sheet;
    provEl.textContent = `Engine: ${sheet.provider}`;
    contentEl.innerHTML = renderSafeMarkdown(sheet.markdown);
  }

  // ==================== Head-to-Head Comparator ====================
  function populateCompareSelects() {
    const selA = $('#compareSelectA');
    const selB = $('#compareSelectB');
    if (!selA || !selB) return;
    const cat = stateRef.getCatalog();
    const optsHtml = cat.map((it) => {
      const val = (it.molecule?.query || it.molecule?.name || '').toLowerCase();
      return `<option value="${escapeHtml(val)}">${escapeHtml(it.molecule?.name)} (${escapeHtml(it.molecule?.formula || '')})</option>`;
    }).join('');
    selA.innerHTML = optsHtml;
    selB.innerHTML = optsHtml;
    if (cat.some((x) => (x.molecule?.query || x.molecule?.name || '').toLowerCase() === compareA)) selA.value = compareA;
    if (cat.some((x) => (x.molecule?.query || x.molecule?.name || '').toLowerCase() === compareB)) selB.value = compareB;
    else if (cat.length > 1) { selB.selectedIndex = 1; compareB = selB.value; }
  }

  function renderCompareResult(itemA, adA, itemB, adB, verdict) {
    const mA = itemA.molecule || {}, mB = itemB.molecule || {};
    const imgA = mA.structure_image_url || stateRef.fallbackSvg(mA.formula || mA.name);
    const imgB = mB.structure_image_url || stateRef.fallbackSvg(mB.formula || mB.name);

    const bars = [
      { label: 'AI Readiness Score', a: adA.overall_readiness_score, b: adB.overall_readiness_score, fmt: (v) => `${v}/100` },
      { label: 'Molecular Weight (Da)', a: Number(mA.molecular_weight || 0), b: Number(mB.molecular_weight || 0), fmt: (v) => v ? v.toFixed(1) : 'N/A' },
      { label: 'Oral GI Absorption', a: adA.boiledegg.gi_score, b: adB.boiledegg.gi_score, fmt: (v) => `${v}%` },
      { label: 'TPSA (Å²)', a: Number(mA.tpsa || 0), b: Number(mB.tpsa || 0), fmt: (v) => `${v}` },
      { label: 'Clinical Trials', a: Number(itemA.sources?.clinicaltrials?.total_count || 0), b: Number(itemB.sources?.clinicaltrials?.total_count || 0), fmt: (v) => v.toLocaleString() },
      { label: 'Europe PMC Papers', a: Number(itemA.sources?.europepmc?.hit_count || 0), b: Number(itemB.sources?.europepmc?.hit_count || 0), fmt: (v) => v.toLocaleString() }
    ];

    $('#compareStage').innerHTML = `
      <div class="compare-hero-grid">
        <div class="cmp-mol-card a">
          <img src="${escapeHtml(imgA)}" alt="${escapeHtml(mA.name)}" data-fb="${escapeHtml(mA.name)}" />
          <h3>${escapeHtml(mA.name)}</h3>
          <div class="mol-formula">${stateRef.formatFormula(mA.formula)}</div>
          <div class="readiness-pill">Readiness ${adA.overall_readiness_score}/100</div>
        </div>
        <div class="cmp-radar-card">
          ${renderRadarSvg(adA.radar, adB.radar)}
          <div class="radar-legend">
            <span><i class="legend-dot" style="background:var(--teal)"></i>${escapeHtml(mA.name)}</span>
            <span><i class="legend-dot" style="background:var(--blue)"></i>${escapeHtml(mB.name)}</span>
          </div>
        </div>
        <div class="cmp-mol-card b">
          <img src="${escapeHtml(imgB)}" alt="${escapeHtml(mB.name)}" data-fb="${escapeHtml(mB.name)}" />
          <h3>${escapeHtml(mB.name)}</h3>
          <div class="mol-formula" style="color:var(--blue)">${stateRef.formatFormula(mB.formula)}</div>
          <div class="readiness-pill" style="background:var(--blue-soft);color:var(--blue)">Readiness ${adB.overall_readiness_score}/100</div>
        </div>
      </div>

      <div class="ai-card">
        <div class="ai-card-head">
          <div class="ai-title"><span class="ai-sparkle">✦</span><span>${escapeHtml(verdict.headline || 'AI Comparative Verdict')}</span></div>
          <div class="ai-meta"><span>${escapeHtml(verdict.provider || 'AI Comparator')}</span></div>
        </div>
        <p class="ai-summary">${escapeHtml(verdict.executive_summary || '')}</p>
        <div class="ai-grid">
          <div class="ai-box">
            <h4>Key Differentiators</h4>
            <ul>${(verdict.key_differences || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
          </div>
          <div class="ai-box">
            <h4>B2B Positioning Recommendation</h4>
            <p>${escapeHtml(verdict.b2b_recommendation || '')}</p>
          </div>
        </div>
        <div class="cmp-winner-chips">
          <div class="cmp-win-tile"><span>Overall Readiness</span><strong>${escapeHtml(verdict.winners?.overall_readiness || '—')}</strong></div>
          <div class="cmp-win-tile"><span>Oral GI Absorption</span><strong>${escapeHtml(verdict.winners?.oral_absorption || '—')}</strong></div>
          <div class="cmp-win-tile"><span>Evidence Depth</span><strong>${escapeHtml(verdict.winners?.evidence_depth || '—')}</strong></div>
          <div class="cmp-win-tile"><span>Manufacturability</span><strong>${escapeHtml(verdict.winners?.manufacturability || '—')}</strong></div>
        </div>
      </div>

      <div class="cmp-bars-card">
        <h3 style="margin:0 0 0.7rem;font-size:1rem;">Descriptor &amp; Evidence Comparison</h3>
        ${bars.map((row) => {
          const max = Math.max(row.a, row.b, 1);
          const pctA = Math.round((row.a / max) * 100);
          const pctB = Math.round((row.b / max) * 100);
          return `<div class="cmp-bar-row">
            <strong>${escapeHtml(row.label)}</strong>
            <div class="cmp-dual-track">
              <div class="cmp-bar-track"><div class="cmp-bar-fill a" style="width:${pctA}%"></div></div>
              <div class="cmp-bar-track"><div class="cmp-bar-fill b" style="width:${pctB}%"></div></div>
            </div>
            <div class="cmp-bar-vals"><div>${escapeHtml(row.fmt(row.a))}</div><div>${escapeHtml(row.fmt(row.b))}</div></div>
          </div>`;
        }).join('')}
      </div>
    `;

    $$('#compareStage img[data-fb]').forEach((img) => {
      img.addEventListener('error', () => { img.src = stateRef.fallbackSvg(img.dataset.fb); }, { once: true });
    });
  }

  async function runComparison() {
    populateCompareSelects();
    compareA = $('#compareSelectA')?.value || compareA;
    compareB = $('#compareSelectB')?.value || compareB;
    const cat = stateRef.getCatalog();
    const find = (key) => cat.find((x) => (x.molecule?.query || x.molecule?.name || '').toLowerCase() === key.toLowerCase()) || cat[0];
    const localA = find(compareA);
    const localB = find(compareB) || cat[1] || cat[0];
    if (!localA || !localB) return;

    const btn = $('#btnRunCompare');
    const lbl = btn?.querySelector('.btn-label');
    const spin = btn?.querySelector('.btn-spinner');
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Analyzing…';
    if (spin) spin.hidden = false;

    const adA = computeAdmetLocal(localA);
    const adB = computeAdmetLocal(localB);
    const localVerdict = {
      provider: 'MolecuFlow AI Comparator (Free · Instant)',
      headline: `${adA.overall_readiness_score >= adB.overall_readiness_score ? localA.molecule.name : localB.molecule.name} leads overall readiness (${adA.overall_readiness_score} vs ${adB.overall_readiness_score})`,
      executive_summary: `Side-by-side analysis of ${localA.molecule.name} (${localA.molecule.formula}) vs ${localB.molecule.name} (${localB.molecule.formula}) using live PubChem, ChEMBL, ClinicalTrials.gov & Europe PMC descriptors.`,
      winners: {
        overall_readiness: adA.overall_readiness_score >= adB.overall_readiness_score ? localA.molecule.name : localB.molecule.name,
        oral_absorption: adA.boiledegg.gi_score >= adB.boiledegg.gi_score ? localA.molecule.name : localB.molecule.name,
        evidence_depth: adA.radar.evidence_strength >= adB.radar.evidence_strength ? localA.molecule.name : localB.molecule.name,
        manufacturability: adA.radar.simplicity >= adB.radar.simplicity ? localA.molecule.name : localB.molecule.name
      },
      key_differences: [
        `MW: ${localA.molecule.name} ${localA.molecule.molecular_weight} g/mol vs ${localB.molecule.name} ${localB.molecule.molecular_weight} g/mol.`,
        `Lipinski RO5 violations: ${adA.lipinski.violations} vs ${adB.lipinski.violations}.`,
        `BOILED-Egg BBB: ${adA.boiledegg.bbb_penetration} vs ${adB.boiledegg.bbb_penetration}.`,
        `Trials: ${(localA.sources?.clinicaltrials?.total_count || 0).toLocaleString()} vs ${(localB.sources?.clinicaltrials?.total_count || 0).toLocaleString()}.`
      ],
      b2b_recommendation: `Choose based on clinical target and oral delivery needs; configure a free Gemini/Groq/OpenAI key in Engine Settings for deeper generative positioning.`
    };

    // Instant preview first
    renderCompareResult(localA, adA, localB, adB, localVerdict);

    if (stateRef.getSettings().engineMode !== 'demo') {
      try {
        const resp = await fetch('api/ai.php', {
          method: 'POST',
          headers: buildAiHeaders(),
          body: JSON.stringify({ action: 'compare', a: compareA, b: compareB, data_a: localA, data_b: localB })
        });
        if (resp.ok) {
          const res = await resp.json();
          if (res?.ok && res.verdict) {
            renderCompareResult(res.a.data, res.a.admet, res.b.data, res.b.admet, res.verdict);
          }
        }
      } catch {
        // Keep instant local comparison
      }
    }

    if (btn) btn.disabled = false;
    if (lbl) lbl.textContent = '✦ Run AI Compare';
    if (spin) spin.hidden = true;
  }

  // ==================== AI Research Copilot Drawer ====================
  function updateCopilotContext() {
    const pill = $('#copilotContextPill');
    if (!pill) return;
    const active = stateRef.getActiveMolecule();
    const count = stateRef.getCatalog().length;
    pill.textContent = active?.molecule?.name
      ? `Active: ${active.molecule.name} (+ ${count} catalog molecules)`
      : `Grounded in ${count} catalog molecules · 5 Global APIs`;
  }

  function renderChatMessage(msg) {
    const box = $('#copilotMessages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `chat-msg ${msg.role === 'user' ? 'user' : 'ai'}`;
    if (msg.role === 'user') {
      div.textContent = msg.text;
    } else {
      const cites = (msg.citations || []).map((c) => `<span class="cite-pill">${escapeHtml(c)}</span>`).join('');
      div.innerHTML = `${renderSafeMarkdown(msg.text)}
        <div class="chat-meta">${cites}${msg.provider ? `<span>· ${escapeHtml(msg.provider)}</span>` : ''}</div>`;
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function setCopilotPrompts(prompts) {
    const wrap = $('#copilotPrompts');
    if (!wrap || !Array.isArray(prompts) || !prompts.length) return;
    wrap.innerHTML = prompts.slice(0, 4).map((p) => `<button type="button" class="prompt-chip" data-prompt="${escapeHtml(p)}">${escapeHtml(p)}</button>`).join('');
    wrap.querySelectorAll('[data-prompt]').forEach((b) => b.addEventListener('click', () => sendCopilot(b.dataset.prompt)));
  }

  function openCopilot(prefillQuestion = '') {
    const drawer = $('#copilotDrawer');
    if (!drawer) return;
    updateCopilotContext();
    drawer.hidden = false;
    if (!copilotBooted) {
      copilotBooted = true;
      renderChatMessage({
        role: 'ai',
        text: 'Namaste! Main **MolecuFlow AI Copilot** hoon — grounded in your live 5-API molecule catalog. English ya Hinglish mein kuch bhi poocho: comparisons, safety warnings, Lipinski/ADMET scores, ya B2B datasheet pitches!',
        citations: ['PubChem', 'ChEMBL', 'openFDA', 'ClinicalTrials.gov', 'Europe PMC'],
        provider: 'Ready ($0 Free Local RAG)'
      });
    }
    if (prefillQuestion) {
      sendCopilot(prefillQuestion);
    } else {
      setTimeout(() => $('#copilotInput')?.focus(), 80);
    }
  }

  async function sendCopilot(text) {
    const question = String(text || '').trim();
    if (!question) return;
    const input = $('#copilotInput');
    const sendBtn = $('#copilotSendBtn');
    if (input) input.value = '';
    if (sendBtn) sendBtn.disabled = true;

    renderChatMessage({ role: 'user', text: question });
    copilotHistory.push({ role: 'user', text: question });

    const active = stateRef.getActiveMolecule();
    let answerPayload = null;
    try {
      const resp = await fetch('api/ai.php', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({
          action: 'chat',
          message: question,
          active_molecule: active?.molecule?.name || '',
          active_data: active || null,
          catalog: stateRef.getCatalog().slice(0, 12)
        })
      });
      if (resp.ok) {
        answerPayload = await resp.json();
      }
    } catch {
      answerPayload = null;
    }

    if (!answerPayload?.ok) {
      // Offline / file:// fallback
      const target = active || stateRef.getCatalog()[0];
      answerPayload = {
        answer: target
          ? `Offline snapshot mode active. **${target.molecule.name}** (\`${target.molecule.formula}\`, MW \`${target.molecule.molecular_weight}\` g/mol) is loaded — start XAMPP/PHP to unlock full live RAG chat & comparisons!`
          : 'Start XAMPP/PHP to enable the live AI Copilot endpoint (`api/ai.php`).',
        citations: ['Offline Snapshot'],
        provider: 'Local Fallback',
        follow_ups: ['Compare Aspirin vs Ibuprofen', 'Lipinski & Veber winners']
      };
    }

    renderChatMessage({
      role: 'ai',
      text: answerPayload.answer,
      citations: answerPayload.citations || [],
      provider: answerPayload.provider || ''
    });
    if (answerPayload.follow_ups) setCopilotPrompts(answerPayload.follow_ups);
    if (sendBtn) sendBtn.disabled = false;
  }

  // ==================== Smart Intent Search Hint ====================
  function updateSmartMatchHint(rawQuery) {
    const bar = $('#smartMatchBar');
    if (!bar) return;
    const q = String(rawQuery || '').trim().toLowerCase();
    if (q.length < 3) { bar.hidden = true; return; }
    const tokens = q.split(/\s+/).filter((t) => t.length >= 3);
    if (tokens.length === 1 && !/^(pain|fever|heart|statin|diabet|natural|antibiot|oral|approved|lipinski|antioxid)/.test(q)) {
      bar.hidden = true;
      return;
    }
    const matches = stateRef.getCatalog().filter((it) => {
      const hay = [
        it.molecule?.name, it.molecule?.formula, it.ai_enrichment?.therapeutic_category,
        it.ai_enrichment?.executive_summary, it.ai_enrichment?.mechanism_of_action,
        ...(it.sources?.openfda?.pharm_class_epc || []),
        it.category_tag
      ].join(' ').toLowerCase();
      return tokens.some((tk) => hay.includes(tk));
    });

    if (!matches.length) { bar.hidden = true; return; }
    const chips = matches.slice(0, 4).map((m) => `<button type="button" class="chip" data-smart-open="${escapeHtml(m.molecule.name)}">${escapeHtml(m.molecule.name)}</button>`).join('');
    bar.innerHTML = `<span><strong>✦ AI Smart Match:</strong> ${matches.length} catalog molecule(s) match <em>"${escapeHtml(rawQuery)}"</em> — ${chips}</span>
      <button type="button" class="text-link" id="btnAskSmartCopilot">Ask Copilot →</button>`;
    bar.hidden = false;
    bar.querySelectorAll('[data-smart-open]').forEach((b) => {
      b.addEventListener('click', () => {
        const picked = stateRef.getCatalog().find((x) => x.molecule?.name === b.dataset.smartOpen);
        if (picked) stateRef.openDetail(picked);
      });
    });
    $('#btnAskSmartCopilot')?.addEventListener('click', () => openCopilot(rawQuery));
  }

  // ==================== Public Hook for app.js ====================
  window.MolecuFlowAI = {
    init(hooks) {
      stateRef = { ...stateRef, ...hooks };

      $('#copilotFab')?.addEventListener('click', () => openCopilot());
      $('#btnOpenCopilotTop')?.addEventListener('click', () => openCopilot());
      $('#btnCloseCopilot')?.addEventListener('click', () => { $('#copilotDrawer').hidden = true; });
      $('#btnClearCopilot')?.addEventListener('click', () => {
        $('#copilotMessages').innerHTML = '';
        copilotBooted = false;
        openCopilot();
      });
      $('#copilotForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        sendCopilot($('#copilotInput')?.value);
      });
      $$('#copilotPrompts [data-prompt]').forEach((b) => {
        b.addEventListener('click', () => sendCopilot(b.dataset.prompt));
      });

      $('#btnRunCompare')?.addEventListener('click', runComparison);
      $('#btnSwapCompare')?.addEventListener('click', () => {
        const sA = $('#compareSelectA'), sB = $('#compareSelectB');
        if (!sA || !sB) return;
        const tmp = sA.value; sA.value = sB.value; sB.value = tmp;
        runComparison();
      });

      $('#closeDatasheetModal')?.addEventListener('click', () => {
        $('#datasheetModal').hidden = true;
        document.body.style.overflow = '';
      });
      $('#datasheetModal')?.addEventListener('click', (e) => {
        if (e.target === $('#datasheetModal')) {
          $('#datasheetModal').hidden = true;
          document.body.style.overflow = '';
        }
      });
      $('#btnCopyDatasheet')?.addEventListener('click', () => {
        if (currentDatasheet?.markdown) {
          navigator.clipboard?.writeText(currentDatasheet.markdown);
          stateRef.toast('Datasheet Markdown copied!');
        }
      });
      $('#btnDownloadDatasheet')?.addEventListener('click', () => {
        if (!currentDatasheet?.markdown) return;
        const blob = new Blob([currentDatasheet.markdown], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = currentDatasheet.filename || 'molecule-datasheet.md';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        stateRef.toast('Downloaded Markdown datasheet!');
      });
      $('#btnPrintDatasheet')?.addEventListener('click', () => window.print());

      $('#searchInput')?.addEventListener('input', (e) => updateSmartMatchHint(e.target.value));

      populateCompareSelects();
      runComparison();
    },

    onCatalogUpdated() {
      populateCompareSelects();
      updateCopilotContext();
    },

    openCompareWith(name) {
      const key = String(name || '').toLowerCase();
      if (key) {
        compareA = key;
        if (compareB === compareA) {
          const alt = stateRef.getCatalog().find((x) => (x.molecule?.query || x.molecule?.name || '').toLowerCase() !== key);
          if (alt) compareB = (alt.molecule?.query || alt.molecule?.name || '').toLowerCase();
        }
      }
      stateRef.switchTab('compare');
      populateCompareSelects();
      runComparison();
    },

    openCopilot,
    openDatasheet,
    computeAdmetLocal,
    renderAdmetHtml,
    hydrateAdmetWithServer,
    updateCopilotContext
  };
})();
