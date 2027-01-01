<?php
declare(strict_types=1);

/**
 * MolecuFlow — Advanced AI Intelligence Engine (Zero Paid Plan Required)
 *
 * Endpoints (POST JSON or GET):
 *   action=admet      → Computes Lipinski RO5, Veber, Egan/BOILED-Egg GI & BBB,
 *                       Pfizer 3/75 toxicity flag, Evidence & Readiness scores,
 *                       and Formulation Strategy (plus optional live LLM brief).
 *   action=compare    → Side-by-side 2-molecule comparison + radar vectors +
 *                       AI Comparative Verdict (deterministic or live LLM).
 *   action=chat       → Grounded RAG AI Research Copilot (English or Hinglish)
 *                       answering questions over the active molecule & catalog.
 *   action=datasheet  → Cafoli-style B2B Executive Molecule Datasheet (Markdown
 *                       + structured sections, deterministic or live LLM).
 *
 * Works $0 / free out of the box using transparent medicinal-chemistry rules
 * grounded strictly in the live 5-API data — and upgrades automatically to
 * OpenAI, Google Gemini Free, Groq Free, or local Ollama when configured!
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-AI-Api-Key, X-AI-Api-Url, X-AI-Model, X-AI-Provider');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$config = require __DIR__ . '/config.php';
require __DIR__ . '/lib.php';

// Parse request body
$body = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $body = $decoded;
        }
    }
}

$action = strtolower(trim((string)($body['action'] ?? $_GET['action'] ?? 'chat')));

$aiOverrides = [
    'api_key' => $_SERVER['HTTP_X_AI_API_KEY'] ?? ($body['ai_config']['api_key'] ?? null),
    'api_url' => $_SERVER['HTTP_X_AI_API_URL'] ?? ($body['ai_config']['api_url'] ?? null),
    'model' => $_SERVER['HTTP_X_AI_MODEL'] ?? ($body['ai_config']['model'] ?? null),
    'provider' => $_SERVER['HTTP_X_AI_PROVIDER'] ?? ($body['ai_config']['provider'] ?? null),
];

function mfa_ai_settings(array $config, array $overrides): array {
    $apiKey = trim((string)($overrides['api_key'] ?? $config['ai_api_key']));
    $apiUrl = trim((string)($overrides['api_url'] ?? $config['ai_api_url']));
    $model = trim((string)($overrides['model'] ?? $config['ai_model']));
    $provider = trim((string)($overrides['provider'] ?? $config['ai_provider_label']));
    $isLocalOllama = str_contains($apiUrl, 'localhost:11434')
        || str_contains($apiUrl, '127.0.0.1:11434')
        || str_contains($apiUrl, 'host.docker.internal:11434');
    $enabled = ($apiKey !== '' || $isLocalOllama) && mf_is_allowed_url($apiUrl, true);
    return [
        'enabled' => $enabled,
        'api_key' => $apiKey,
        'api_url' => $apiUrl,
        'model' => $model !== '' ? $model : 'gpt-4o-mini',
        'provider' => $provider !== '' ? $provider : 'OpenAI-Compatible LLM',
    ];
}

function mfa_call_llm(array $aiCfg, string $systemPrompt, string $userPrompt, bool $expectJson = false): ?string {
    if (!$aiCfg['enabled']) {
        return null;
    }
    $payload = [
        'model' => $aiCfg['model'],
        'temperature' => 0.25,
        'messages' => [
            ['role' => 'system', 'content' => $systemPrompt],
            ['role' => 'user', 'content' => $userPrompt],
        ],
    ];
    if ($expectJson) {
        $payload['response_format'] = ['type' => 'json_object'];
    }

    $headers = ['Content-Type: application/json'];
    if ($aiCfg['api_key'] !== '') {
        $headers[] = 'Authorization: Bearer ' . $aiCfg['api_key'];
    }

    $ch = curl_init($aiCfg['api_url']);
    $opts = mf_base_curl_options(24, 6);
    $opts[CURLOPT_POST] = true;
    $opts[CURLOPT_POSTFIELDS] = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $raw = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);

    if ($err !== '' || $code < 200 || $code >= 300 || !is_string($raw)) {
        return null;
    }
    $decoded = json_decode($raw, true);
    $content = $decoded['choices'][0]['message']['content'] ?? null;
    if (!is_string($content) || trim($content) === '') {
        return null;
    }
    return trim($content);
}

function mfa_clamp(float $val, float $min = 0, float $max = 100): int {
    return (int)round(max($min, min($max, $val)));
}

/**
 * Load all available molecules from data/molecules-synced.json (plus optional payload passed by client)
 */
function mfa_load_catalog(array $config, array $clientCatalog = []): array {
    $map = [];
    $synced = mf_read_synced_catalog($config);
    if (is_array($synced['molecules'] ?? null)) {
        foreach ($synced['molecules'] as $item) {
            if (!is_array($item) || !isset($item['molecule']['name'])) continue;
            $k = strtolower(trim((string)($item['molecule']['query'] ?? $item['molecule']['name'])));
            $map[$k] = $item;
        }
    }
    foreach ($clientCatalog as $item) {
        if (!is_array($item) || !isset($item['molecule']['name'])) continue;
        $k = strtolower(trim((string)($item['molecule']['query'] ?? $item['molecule']['name'])));
        if (!isset($map[$k])) {
            $map[$k] = $item;
        }
    }
    return array_values($map);
}

function mfa_find_molecule(array $catalog, string $name): ?array {
    $needle = strtolower(trim($name));
    if ($needle === '') return null;
    foreach ($catalog as $item) {
        $q = strtolower(trim((string)($item['molecule']['query'] ?? '')));
        $n = strtolower(trim((string)($item['molecule']['name'] ?? '')));
        if ($q === $needle || $n === $needle) {
            return $item;
        }
    }
    foreach ($catalog as $item) {
        $n = strtolower(trim((string)($item['molecule']['name'] ?? '')));
        if ($n !== '' && str_contains($n, $needle)) {
            return $item;
        }
    }
    return null;
}

/**
 * Transparent Medicinal-Chemistry ADMET, Bioavailability & Readiness Engine
 */
function mfa_compute_admet(array $item): array {
    $m = $item['molecule'] ?? [];
    $s = $item['sources'] ?? [];

    $mw = isset($m['molecular_weight']) ? (float)$m['molecular_weight'] : null;
    $xlogp = isset($m['xlogp']) ? (float)$m['xlogp'] : null;
    $tpsa = isset($m['tpsa']) ? (float)$m['tpsa'] : null;
    $hbd = isset($m['h_bond_donors']) ? (int)$m['h_bond_donors'] : null;
    $hba = isset($m['h_bond_acceptors']) ? (int)$m['h_bond_acceptors'] : null;
    $rot = isset($m['rotatable_bonds']) ? (int)$m['rotatable_bonds'] : null;
    $complexity = isset($m['complexity']) ? (float)$m['complexity'] : null;
    $qed = isset($m['qed_weighted']) ? (float)$m['qed_weighted'] : null;
    $phase = isset($m['max_phase']) ? (float)$m['max_phase'] : 0.0;
    $trials = (int)($s['clinicaltrials']['total_count'] ?? 0);
    $papers = (int)($s['europepmc']['hit_count'] ?? 0);
    $activeSources = (int)($item['meta']['active_sources_count'] ?? count(array_filter(
        $item['sources_status'] ?? [],
        static fn($st) => ($st['status'] ?? '') === 'ok'
    )));

    // 1. Lipinski Rule of Five
    $lipinskiRules = [
        ['rule' => 'Molecular Weight ≤ 500 Da', 'value' => $mw !== null ? round($mw, 2) . ' Da' : 'N/A', 'pass' => $mw === null ? null : $mw <= 500],
        ['rule' => 'Lipophilicity (XLogP) ≤ 5', 'value' => $xlogp !== null ? (string)$xlogp : 'N/A', 'pass' => $xlogp === null ? null : $xlogp <= 5],
        ['rule' => 'H-Bond Donors ≤ 5', 'value' => $hbd !== null ? (string)$hbd : 'N/A', 'pass' => $hbd === null ? null : $hbd <= 5],
        ['rule' => 'H-Bond Acceptors ≤ 10', 'value' => $hba !== null ? (string)$hba : 'N/A', 'pass' => $hba === null ? null : $hba <= 10],
    ];
    $lipinskiViolations = count(array_filter($lipinskiRules, static fn($r) => $r['pass'] === false));

    // 2. Veber Oral Bioavailability Rule
    $veberRules = [
        ['rule' => 'TPSA ≤ 140 Å²', 'value' => $tpsa !== null ? $tpsa . ' Å²' : 'N/A', 'pass' => $tpsa === null ? null : $tpsa <= 140],
        ['rule' => 'Rotatable Bonds ≤ 10', 'value' => $rot !== null ? (string)$rot : 'N/A', 'pass' => $rot === null ? null : $rot <= 10],
    ];
    $veberPass = ($tpsa === null || $tpsa <= 140) && ($rot === null || $rot <= 10);

    // 3. Egan / BOILED-Egg Qualitative Predictions (GI Absorption + BBB Penetration)
    $giAbsorption = 'Moderate';
    $giScore = 62;
    if ($tpsa !== null && $xlogp !== null) {
        if ($tpsa <= 131.6 && $xlogp >= -2.0 && $xlogp <= 5.8) {
            $giAbsorption = 'High';
            $giScore = mfa_clamp(92 - max(0, $tpsa - 60) * 0.25 - max(0, abs($xlogp - 2.0) - 1.5) * 4);
        } elseif ($tpsa > 140 || $xlogp > 6.5 || $xlogp < -3.0) {
            $giAbsorption = 'Low';
            $giScore = 36;
        }
    }

    $bbbPenetration = 'Low';
    $bbbScore = 24;
    if ($tpsa !== null && $xlogp !== null) {
        if ($tpsa <= 79 && $xlogp >= 0.4 && $xlogp <= 5.0) {
            $bbbPenetration = 'Likely (CNS-accessible)';
            $bbbScore = mfa_clamp(86 - abs($xlogp - 2.2) * 8 - max(0, $tpsa - 45) * 0.4);
        } elseif ($tpsa <= 90 && $xlogp >= -0.5 && $xlogp <= 5.5) {
            $bbbPenetration = 'Borderline';
            $bbbScore = 54;
        }
    }

    // 4. Pfizer 3/75 Rule (XLogP > 3 AND TPSA < 75 => elevated promiscuity/toxicity watch)
    $pfizerFlag = ($xlogp !== null && $tpsa !== null && $xlogp > 3.0 && $tpsa < 75.0);

    // 5. Evidence Strength (Log-scaled across Trials + Europe PMC + Active Registries)
    $trialPts = $trials > 0 ? min(45, log10($trials + 1) * 14) : 0;
    $paperPts = $papers > 0 ? min(40, log10($papers + 1) * 8.2) : 0;
    $srcPts = min(15, $activeSources * 3);
    $evidenceScore = mfa_clamp($trialPts + $paperPts + $srcPts);

    // 6. Manufacturability / Simplicity Score (lower complexity + fewer rotatable bonds = easier synthesis)
    $simplicityScore = 70;
    if ($complexity !== null) {
        $simplicityScore = mfa_clamp(100 - ($complexity / 11.5) - (($rot ?? 3) * 1.6));
    }

    // 7. Drug-Likeness Score
    $drugLikenessScore = $qed !== null
        ? mfa_clamp($qed * 100)
        : mfa_clamp(85 - ($lipinskiViolations * 18) - ($veberPass ? 0 : 12));

    // 8. Clinical Maturity Score
    $clinicalScore = mfa_clamp(($phase / 4.0) * 100);

    // 9. Overall Oral & Commercial Readiness Score
    $overallScore = mfa_clamp(
        ($drugLikenessScore * 0.24) +
        ($giScore * 0.22) +
        ($evidenceScore * 0.24) +
        ($clinicalScore * 0.20) +
        ($simplicityScore * 0.10)
    );

    // 10. Formulation Strategy Tips
    $tips = [];
    if ($mw !== null && $mw > 500) {
        $tips[] = 'High molecular weight (>500 Da): evaluate salt formation, amorphous solid dispersion (ASD), or particle-size reduction to maximize dissolution.';
    }
    if ($xlogp !== null && $xlogp > 3.5) {
        $tips[] = 'Lipophilic character (XLogP ' . $xlogp . '): lipid-based carriers, surfactants, or cyclodextrin complexation can stabilize oral bioavailability.';
    } elseif ($xlogp !== null && $xlogp < 0) {
        $tips[] = 'Hydrophilic profile (XLogP ' . $xlogp . '): verify BCS Class III permeability and consider sustained-release matrix tablets for steady exposure.';
    }
    if ($tpsa !== null && $tpsa > 110) {
        $tips[] = 'Elevated polar surface area (' . $tpsa . ' Å²): passive membrane diffusion is slower; monitor fed/fasted bioequivalence during formulation.';
    }
    if ($lipinskiViolations === 0 && $veberPass) {
        $tips[] = 'Passes both Lipinski RO5 and Veber rules — strong candidate for standard immediate-release oral tablet/capsule dosage forms.';
    }
    if ($pfizerFlag) {
        $tips[] = 'Pfizer 3/75 watch triggered (XLogP > 3 & TPSA < 75): prioritize in-vitro off-target & hepatotoxicity screening during development.';
    }
    if (empty($tips)) {
        $tips[] = 'Balanced physicochemical envelope suitable for standard small-molecule excipient compatibility screening.';
    }

    return [
        'molecule_name' => $m['name'] ?? 'Molecule',
        'overall_readiness_score' => $overallScore,
        'lipinski' => [
            'pass' => $lipinskiViolations <= 1,
            'strict_pass' => $lipinskiViolations === 0,
            'violations' => $lipinskiViolations,
            'rules' => $lipinskiRules,
        ],
        'veber' => [
            'pass' => $veberPass,
            'rules' => $veberRules,
        ],
        'boiledegg' => [
            'gi_absorption' => $giAbsorption,
            'gi_score' => $giScore,
            'bbb_penetration' => $bbbPenetration,
            'bbb_score' => $bbbScore,
        ],
        'pfizer_3_75' => [
            'flagged' => $pfizerFlag,
            'label' => $pfizerFlag ? 'Watch (Elevated Risk Flag)' : 'Favorable (Clear)',
            'detail' => $pfizerFlag
                ? 'XLogP > 3 and TPSA < 75 Å² — higher lipophilic promiscuity potential.'
                : 'Does not trigger the XLogP > 3 + TPSA < 75 Å² toxicity watch.',
        ],
        'radar' => [
            'drug_likeness' => $drugLikenessScore,
            'oral_absorption' => $giScore,
            'bbb_access' => $bbbScore,
            'evidence_strength' => $evidenceScore,
            'clinical_maturity' => $clinicalScore,
            'simplicity' => $simplicityScore,
        ],
        'formulation_tips' => $tips,
        'methodology_note' => 'Predicted via standard medicinal-chemistry rules (Lipinski RO5, Veber, Egan/BOILED-Egg, Pfizer 3/75) on live PubChem & ChEMBL descriptors. Educational/screening use only.',
    ];
}

function mfa_compact_fact_block(array $item): string {
    $m = $item['molecule'] ?? [];
    $s = $item['sources'] ?? [];
    $admet = mfa_compute_admet($item);
    $fda = $s['openfda'] ?? [];
    $ct = $s['clinicaltrials'] ?? [];
    $ep = $s['europepmc'] ?? [];

    $lines = [
        "Molecule: {$m['name']} (Formula: " . ($m['formula'] ?? 'N/A') . ", MW: " . ($m['molecular_weight'] ?? 'N/A') . " g/mol)",
        "IDs: PubChem CID " . ($m['cid'] ?? 'N/A') . " | ChEMBL " . ($m['chembl_id'] ?? 'N/A'),
        "Clinical Phase: " . ($m['max_phase'] ?? 'N/A') . " | First Approval: " . ($m['first_approval'] ?? 'Investigational'),
        "Physicochemical: XLogP=" . ($m['xlogp'] ?? 'N/A') . ", TPSA=" . ($m['tpsa'] ?? 'N/A') . " Å², HBD=" . ($m['h_bond_donors'] ?? 'N/A') . ", HBA=" . ($m['h_bond_acceptors'] ?? 'N/A') . ", RotBonds=" . ($m['rotatable_bonds'] ?? 'N/A') . ", Complexity=" . ($m['complexity'] ?? 'N/A') . ", QED=" . ($m['qed_weighted'] ?? 'N/A'),
        "ADMET Predictions: Overall Readiness={$admet['overall_readiness_score']}/100, Lipinski violations={$admet['lipinski']['violations']}, Veber=" . ($admet['veber']['pass'] ? 'PASS' : 'FAIL') . ", GI={$admet['boiledegg']['gi_absorption']}, BBB={$admet['boiledegg']['bbb_penetration']}, Pfizer3/75={$admet['pfizer_3_75']['label']}",
        "openFDA Class: " . (!empty($fda['pharm_class_epc']) ? implode(', ', $fda['pharm_class_epc']) : 'None returned'),
        "openFDA Brands: " . (!empty($fda['brand_names']) ? implode(', ', $fda['brand_names']) : 'None returned'),
        "openFDA Routes: " . (!empty($fda['routes']) ? implode(', ', $fda['routes']) : 'None returned'),
        "openFDA Indications: " . ($fda['indications'] ?? 'None returned'),
        "openFDA Warnings: " . ($fda['warnings'] ?? 'None returned'),
        "ClinicalTrials.gov total studies: " . ($ct['total_count'] ?? 0),
        "Europe PMC total papers: " . ($ep['hit_count'] ?? 0),
    ];
    if (!empty($ep['articles'][0]['title'])) {
        $a = $ep['articles'][0];
        $lines[] = "Top cited paper: {$a['title']} ({$a['journal']}, {$a['year']}, cited by {$a['cited_by']})";
    }
    return implode("\n", $lines);
}

/**
 * Detect Hinglish / Hindi conversational cues
 */
function mfa_wants_hinglish(string $text): bool {
    return (bool)preg_match('/\b(hinglish|hindi|batao|bata|kaise|kya|hai|liye|mein|aur|matlab|simple\s+mein|samjhao|fark|behtar|kaunsa|kaunsi)\b/i', $text);
}

function mfa_local_compare_verdict(array $a, array $b, array $admetA, array $admetB): array {
    $ma = $a['molecule'];
    $mb = $b['molecule'];
    $nameA = $ma['name'] ?? 'Molecule A';
    $nameB = $mb['name'] ?? 'Molecule B';
    $trialsA = (int)($a['sources']['clinicaltrials']['total_count'] ?? 0);
    $trialsB = (int)($b['sources']['clinicaltrials']['total_count'] ?? 0);
    $papersA = (int)($a['sources']['europepmc']['hit_count'] ?? 0);
    $papersB = (int)($b['sources']['europepmc']['hit_count'] ?? 0);

    $overallWinner = $admetA['overall_readiness_score'] >= $admetB['overall_readiness_score'] ? $nameA : $nameB;
    $absorptionWinner = $admetA['boiledegg']['gi_score'] >= $admetB['boiledegg']['gi_score'] ? $nameA : $nameB;
    $evidenceWinner = $admetA['radar']['evidence_strength'] >= $admetB['radar']['evidence_strength'] ? $nameA : $nameB;
    $simplicityWinner = $admetA['radar']['simplicity'] >= $admetB['radar']['simplicity'] ? $nameA : $nameB;

    $diffPoints = [];
    if (isset($ma['molecular_weight'], $mb['molecular_weight'])) {
        $lighter = $ma['molecular_weight'] <= $mb['molecular_weight'] ? $nameA : $nameB;
        $diff = round(abs((float)$ma['molecular_weight'] - (float)$mb['molecular_weight']), 2);
        $diffPoints[] = "{$lighter} is lighter by {$diff} g/mol ({$ma['molecular_weight']} vs {$mb['molecular_weight']} g/mol).";
    }
    $diffPoints[] = "Lipinski RO5: {$nameA} has {$admetA['lipinski']['violations']} violation(s) vs {$nameB} with {$admetB['lipinski']['violations']} violation(s).";
    $diffPoints[] = "ClinicalTrials.gov depth: {$nameA} ({$trialsA} studies) vs {$nameB} ({$trialsB} studies); Europe PMC papers: {$papersA} vs {$papersB}.";
    $diffPoints[] = "Predicted BBB access: {$nameA} ({$admetA['boiledegg']['bbb_penetration']}) vs {$nameB} ({$admetB['boiledegg']['bbb_penetration']}).";

    return [
        'provider' => 'MolecuFlow AI Comparator (Free · Rule Engine)',
        'used_live_llm' => false,
        'headline' => "{$overallWinner} leads overall commercial & oral readiness ({$admetA['overall_readiness_score']} vs {$admetB['overall_readiness_score']})",
        'executive_summary' => "Comparing {$nameA} ({$ma['formula']}) and {$nameB} ({$mb['formula']}): {$absorptionWinner} scores higher on predicted oral GI absorption, {$simplicityWinner} offers a simpler scaffold for manufacturing/formulation, and {$evidenceWinner} carries stronger clinical and literature evidence across global registries.",
        'winners' => [
            'overall_readiness' => $overallWinner,
            'oral_absorption' => $absorptionWinner,
            'evidence_depth' => $evidenceWinner,
            'manufacturability' => $simplicityWinner,
        ],
        'key_differences' => $diffPoints,
        'b2b_recommendation' => "Position {$nameA} and {$nameB} according to clinical profile and target route: {$absorptionWinner} is favored where passive oral permeability matters most, while {$evidenceWinner} provides the broader clinical dossier for buyer validation.",
    ];
}

function mfa_local_chat_answer(string $question, array $catalog, ?array $activeItem): array {
    $q = strtolower(trim($question));
    $hinglish = mfa_wants_hinglish($question);

    // Find mentioned molecules in the question
    $mentioned = [];
    foreach ($catalog as $item) {
        $name = strtolower((string)($item['molecule']['name'] ?? ''));
        $query = strtolower((string)($item['molecule']['query'] ?? ''));
        if ($name !== '' && str_contains($q, $name)) {
            $mentioned[$name] = $item;
        } elseif ($query !== '' && str_contains($q, $query)) {
            $mentioned[$name] = $item;
        }
    }
    $mentionedList = array_values($mentioned);

    // Case 1: Comparison question mentioning 2 molecules
    if (count($mentionedList) >= 2 && preg_match('/\b(compare|vs|versus|difference|diff|fark|better|behtar|which)\b/i', $q)) {
        $a = $mentionedList[0];
        $b = $mentionedList[1];
        $adA = mfa_compute_admet($a);
        $adB = mfa_compute_admet($b);
        $v = mfa_local_compare_verdict($a, $b, $adA, $adB);
        $ans = $hinglish
            ? "**{$a['molecule']['name']} vs {$b['molecule']['name']} (Quick Comparison):**\n"
              . "- **Formula / MW:** {$a['molecule']['formula']} ({$a['molecule']['molecular_weight']} g/mol) vs {$b['molecule']['formula']} ({$b['molecule']['molecular_weight']} g/mol)\n"
              . "- **Overall Readiness:** {$a['molecule']['name']} `{$adA['overall_readiness_score']}/100` vs {$b['molecule']['name']} `{$adB['overall_readiness_score']}/100`\n"
              . "- **Oral Absorption (GI):** {$adA['boiledegg']['gi_absorption']} vs {$adB['boiledegg']['gi_absorption']}\n"
              . "- **Lipinski Violations:** {$adA['lipinski']['violations']} vs {$adB['lipinski']['violations']}\n"
              . "- **Clinical Trials:** " . number_format((int)($a['sources']['clinicaltrials']['total_count'] ?? 0)) . " vs " . number_format((int)($b['sources']['clinicaltrials']['total_count'] ?? 0)) . "\n\n"
              . "**Verdict:** {$v['winners']['overall_readiness']} overall readiness mein aage hai, jabki {$v['winners']['evidence_depth']} ke paas zyada clinical evidence hai."
            : "**{$a['molecule']['name']} vs {$b['molecule']['name']}:**\n"
              . "- {$v['executive_summary']}\n"
              . implode("\n", array_map(static fn($d) => "- {$d}", $v['key_differences']));
        return [
            'answer' => $ans,
            'citations' => ['PubChem', 'ChEMBL', 'ClinicalTrials.gov', 'Europe PMC'],
            'follow_ups' => [
                "Safety warning comparison of {$a['molecule']['name']} and {$b['molecule']['name']}",
                "Generate a B2B pitch for {$v['winners']['overall_readiness']}",
                'Which molecules pass Lipinski & Veber with lowest MW?',
            ],
        ];
    }

    // Case 2: Catalog-wide query ("which", "lowest mw", "highest trials", "all", "list", "lipinski")
    if (empty($mentionedList) && preg_match('/\b(which|catalog|all|list|lowest|highest|top|most|compare|kaunsa|kaunsi|best)\b/i', $q)) {
        $scored = [];
        foreach ($catalog as $item) {
            $scored[] = ['item' => $item, 'admet' => mfa_compute_admet($item)];
        }
        if (str_contains($q, 'mw') || str_contains($q, 'weight') || str_contains($q, 'light')) {
            usort($scored, static fn($x, $y) => ($x['item']['molecule']['molecular_weight'] ?? 9999) <=> ($y['item']['molecule']['molecular_weight'] ?? 9999));
            $top = array_slice($scored, 0, 4);
            $lines = array_map(static fn($x) => "- **{$x['item']['molecule']['name']}** (`{$x['item']['molecule']['formula']}`) — **{$x['item']['molecule']['molecular_weight']} g/mol**, Readiness {$x['admet']['overall_readiness_score']}/100", $top);
            return [
                'answer' => ($hinglish ? "Aapke catalog mein sabse **kam Molecular Weight** wale molecules:\n" : "Lowest molecular weight molecules in your current catalog:\n") . implode("\n", $lines),
                'citations' => ['PubChem', 'ChEMBL'],
                'follow_ups' => ['Which molecules have the most clinical trials?', 'Compare Aspirin vs Ibuprofen', 'Show natural/research molecules'],
            ];
        }
        if (str_contains($q, 'trial') || str_contains($q, 'evidence') || str_contains($q, 'paper') || str_contains($q, 'research')) {
            usort($scored, static fn($x, $y) => ($y['item']['sources']['clinicaltrials']['total_count'] ?? 0) <=> ($x['item']['sources']['clinicaltrials']['total_count'] ?? 0));
            $top = array_slice($scored, 0, 4);
            $lines = array_map(static fn($x) => "- **{$x['item']['molecule']['name']}** — " . number_format((int)($x['item']['sources']['clinicaltrials']['total_count'] ?? 0)) . ' trials · ' . number_format((int)($x['item']['sources']['europepmc']['hit_count'] ?? 0)) . ' papers', $top);
            return [
                'answer' => ($hinglish ? "Sabse zyada **Clinical Trials** wale top molecules:\n" : "Top molecules ranked by global ClinicalTrials.gov volume:\n") . implode("\n", $lines),
                'citations' => ['ClinicalTrials.gov', 'Europe PMC'],
                'follow_ups' => ['Rank catalog by AI readiness score', 'Compare Metformin vs Aspirin', 'Which molecules pass Lipinski RO5?'],
            ];
        }
        if (str_contains($q, 'lipinski') || str_contains($q, 'veber') || str_contains($q, 'oral') || str_contains($q, 'ro5')) {
            $pass = array_filter($scored, static fn($x) => $x['admet']['lipinski']['strict_pass'] && $x['admet']['veber']['pass']);
            $lines = array_map(static fn($x) => "- **{$x['item']['molecule']['name']}** (`{$x['item']['molecule']['formula']}`) — GI: {$x['admet']['boiledegg']['gi_absorption']}, QED: " . ($x['item']['molecule']['qed_weighted'] ?? 'N/A'), array_slice(array_values($pass), 0, 6));
            return [
                'answer' => ($hinglish ? "Ye molecules **Lipinski RO5 + Veber** dono strictly pass karte hain (0 violations):\n" : "Molecules strictly passing both Lipinski RO5 (0 violations) and Veber oral rules:\n") . implode("\n", $lines),
                'citations' => ['PubChem', 'ChEMBL'],
                'follow_ups' => ['Which molecule has highest readiness score?', 'Lowest MW molecules', 'Compare Ibuprofen vs Aspirin'],
            ];
        }

        usort($scored, static fn($x, $y) => $y['admet']['overall_readiness_score'] <=> $x['admet']['overall_readiness_score']);
        $top = array_slice($scored, 0, 4);
        $lines = array_map(static fn($x) => "- **{$x['item']['molecule']['name']}** (`{$x['item']['molecule']['formula']}`) — AI Readiness **{$x['admet']['overall_readiness_score']}/100**, Phase " . ($x['item']['molecule']['max_phase'] ?? 'N/A'), $top);
        return [
            'answer' => ($hinglish ? "AI Readiness Score ke hisaab se aapke catalog ke top molecules:\n" : "Top molecules in your catalog ranked by AI Oral & Commercial Readiness:\n") . implode("\n", $lines),
            'citations' => ['PubChem', 'ChEMBL', 'ClinicalTrials.gov', 'Europe PMC'],
            'follow_ups' => ['Compare Aspirin vs Ibuprofen', 'Which molecules have the most clinical trials?', 'Explain Metformin in Hinglish'],
        ];
    }

    // Case 3: Single molecule Q&A (mentioned or currently active in detail modal)
    $target = $mentionedList[0] ?? $activeItem;
    if ($target !== null) {
        $m = $target['molecule'];
        $s = $target['sources'] ?? [];
        $ai = $target['ai_enrichment'] ?? [];
        $ad = mfa_compute_admet($target);
        $name = $m['name'];

        if (preg_match('/\b(safe|safety|warn|warning|side|toxic|risk|liver|kidney|allergy)\b/i', $q)) {
            $warn = $s['openfda']['warnings'] ?? ($ai['safety_overview'] ?? 'No FDA warning returned in this record. Always review official prescribing & SDS docs.');
            return [
                'answer' => "**{$name} — Safety & Risk Profile:**\n- **openFDA / Regulatory Warning:** {$warn}\n- **Pfizer 3/75 Medicinal Chemistry Flag:** {$ad['pfizer_3_75']['label']} — {$ad['pfizer_3_75']['detail']}",
                'citations' => ['openFDA', 'PubChem'],
                'follow_ups' => ["Explain {$name} formulation tips", "What is {$name}'s mechanism of action?", "Generate a B2B datasheet for {$name}"],
            ];
        }
        if (preg_match('/\b(admet|lipinski|veber|bbb|brain|absorb|absorption|oral|bioavail|formula|formulation|mw|weight|logp|tpsa)\b/i', $q)) {
            $tips = implode("\n", array_map(static fn($t) => "- {$t}", array_slice($ad['formulation_tips'], 0, 3)));
            return [
                'answer' => "**{$name} (`{$m['formula']}`) — ADMET & Formulation Brief:**\n"
                    . "- **Readiness Score:** `{$ad['overall_readiness_score']}/100` | **MW:** {$m['molecular_weight']} g/mol | **XLogP:** " . ($m['xlogp'] ?? 'N/A') . " | **TPSA:** " . ($m['tpsa'] ?? 'N/A') . " Å²\n"
                    . "- **Lipinski RO5:** {$ad['lipinski']['violations']} violation(s) · **Veber:** " . ($ad['veber']['pass'] ? 'PASS' : 'FAIL') . "\n"
                    . "- **BOILED-Egg:** GI Absorption **{$ad['boiledegg']['gi_absorption']}** · BBB **{$ad['boiledegg']['bbb_penetration']}**\n"
                    . "{$tips}",
                'citations' => ['PubChem', 'ChEMBL'],
                'follow_ups' => ["Safety profile of {$name}", "Clinical trials for {$name}", "Compare {$name} vs Aspirin"],
            ];
        }
        if (preg_match('/\b(trial|study|clinical|paper|research|cite|citation|pubmed|pmc)\b/i', $q)) {
            $topPaper = $s['europepmc']['articles'][0] ?? null;
            $topStudy = $s['clinicaltrials']['studies'][0] ?? null;
            $extra = '';
            if ($topStudy) $extra .= "\n- **Sample Trial:** `{$topStudy['nct_id']}` — {$topStudy['title']} ({$topStudy['status']})";
            if ($topPaper) $extra .= "\n- **Top Cited Paper:** {$topPaper['title']} (*{$topPaper['journal']}*, {$topPaper['year']}, cited by {$topPaper['cited_by']})";
            return [
                'answer' => "**{$name} — Global Evidence Snapshot:**\n- **ClinicalTrials.gov:** " . number_format((int)($s['clinicaltrials']['total_count'] ?? 0)) . " registered studies\n- **Europe PMC:** " . number_format((int)($s['europepmc']['hit_count'] ?? 0)) . " peer-reviewed publications{$extra}",
                'citations' => ['ClinicalTrials.gov', 'Europe PMC'],
                'follow_ups' => ["ADMET profile for {$name}", "B2B pitch for {$name}", "Safety warnings for {$name}"],
            ];
        }
        if (preg_match('/\b(pitch|b2b|buyer|sales|summary|datasheet|marketing|cafoli|kefoli)\b/i', $q)) {
            $brands = !empty($s['openfda']['brand_names']) ? implode(', ', $s['openfda']['brand_names']) : 'Generic / Research';
            return [
                'answer' => "**{$name} (`{$m['formula']}`) — B2B Buyer Summary:**\n"
                    . "- **Category:** " . ($ai['therapeutic_category'] ?? $m['molecule_type'] ?? 'Small Molecule') . "\n"
                    . "- **Global Footprint:** Phase " . ($m['max_phase'] ?? 'N/A') . " · Reference Brands: {$brands}\n"
                    . "- **Why it stands out:** Readiness `{$ad['overall_readiness_score']}/100`, {$ad['boiledegg']['gi_absorption']} predicted GI absorption, backed by " . number_format((int)($s['clinicaltrials']['total_count'] ?? 0)) . " trials.\n"
                    . "- **Tip:** Click **Generate B2B Datasheet** inside the molecule modal to export a complete Markdown / printable PDF sheet!",
                'citations' => ['PubChem', 'ChEMBL', 'openFDA', 'ClinicalTrials.gov'],
                'follow_ups' => ["Safety profile of {$name}", "Explain {$name} in Hinglish", "Compare {$name} vs Ibuprofen"],
            ];
        }

        // Default concise grounded overview (English or Hinglish)
        $moa = $ai['mechanism_of_action'] ?? 'See ChEMBL bioactivity & Europe PMC literature.';
        $ans = $hinglish
            ? "**{$name}** (`{$m['formula']}`, MW `{$m['molecular_weight']} g/mol`) ek **" . ($ai['therapeutic_category'] ?? 'bioactive molecule') . "** hai.\n"
              . "- **Kaam kaise karta hai (MoA):** {$moa}\n"
              . "- **Clinical Status:** Phase " . ($m['max_phase'] ?? 'N/A') . " · First approval: " . ($m['first_approval'] ?? 'Investigational') . "\n"
              . "- **AI Readiness Score:** `{$ad['overall_readiness_score']}/100` (GI Absorption: **{$ad['boiledegg']['gi_absorption']}**, Lipinski violations: **{$ad['lipinski']['violations']}**)\n"
              . "- **Global Evidence:** " . number_format((int)($s['clinicaltrials']['total_count'] ?? 0)) . " clinical trials · " . number_format((int)($s['europepmc']['hit_count'] ?? 0)) . " research papers."
            : "**{$name}** (`{$m['formula']}`, MW `{$m['molecular_weight']} g/mol`): " . ($ai['executive_summary'] ?? '') . "\n"
              . "- **Mechanism:** {$moa}\n"
              . "- **ADMET Readiness:** `{$ad['overall_readiness_score']}/100` (GI: **{$ad['boiledegg']['gi_absorption']}**, BBB: **{$ad['boiledegg']['bbb_penetration']}**, Lipinski violations: **{$ad['lipinski']['violations']}**)";
        return [
            'answer' => $ans,
            'citations' => ['PubChem', 'ChEMBL', 'openFDA', 'ClinicalTrials.gov', 'Europe PMC'],
            'follow_ups' => ["Is {$name} safe? Any warnings?", "ADMET & formulation tips for {$name}", "Generate a B2B pitch for {$name}"],
        ];
    }

    return [
        'answer' => $hinglish
            ? "Main aapke **5-API molecule catalog** se grounded answers de sakta hoon! Try karein:\n- *\"Compare Aspirin vs Ibuprofen\"*\n- *\"Metformin simple Hinglish mein samjhao\"*\n- *\"Which molecules have the lowest MW?\"*\n- *\"Lipinski & Veber pass karne wale molecules dikhao\"*"
            : "I can answer grounded questions across your live 5-API molecule catalog! Try:\n- *\"Compare Aspirin vs Ibuprofen\"*\n- *\"Which molecules have the most clinical trials?\"*\n- *\"Which molecules strictly pass Lipinski & Veber rules?\"*\n- *\"Explain Atorvastatin in simple Hinglish for buyers\"*",
        'citations' => ['MolecuFlow Local RAG'],
        'follow_ups' => [
            'Compare Aspirin vs Ibuprofen',
            'Which molecules have the lowest MW?',
            'Rank catalog by AI readiness score',
        ],
    ];
}

function mfa_build_datasheet(array $item, array $admet): array {
    $m = $item['molecule'];
    $s = $item['sources'] ?? [];
    $ai = $item['ai_enrichment'] ?? [];
    $fda = $s['openfda'] ?? [];
    $ct = $s['clinicaltrials'] ?? [];
    $ep = $s['europepmc'] ?? [];

    $title = ($m['name'] ?? 'Molecule') . ' — B2B Technical & Regulatory Datasheet';
    $brands = !empty($fda['brand_names']) ? implode(', ', $fda['brand_names']) : 'Generic / Research';
    $routes = !empty($fda['routes']) ? implode(', ', $fda['routes']) : 'Not specified in FDA label';
    $classes = !empty($fda['pharm_class_epc']) ? implode('; ', $fda['pharm_class_epc']) : ($ai['therapeutic_category'] ?? 'Bioactive Small Molecule');
    $indications = $fda['indications'] ?? 'Refer to official regional monograph and published clinical literature.';
    $warnings = $fda['warnings'] ?? ($ai['safety_overview'] ?? 'Consult official prescribing & SDS sheets.');

    $tipsMd = implode("\n", array_map(static fn($t) => "- {$t}", $admet['formulation_tips']));
    $highlightsMd = implode("\n", array_map(static fn($h) => "- {$h}", $ai['key_highlights'] ?? []));
    $trialsLines = array_map(
        static fn($st) => "- **{$st['nct_id']}** ({$st['status']}): {$st['title']}",
        array_slice($ct['studies'] ?? [], 0, 3)
    );
    $paperLines = array_map(
        static fn($p) => "- {$p['title']} — *{$p['journal']}* ({$p['year']}, cited by {$p['cited_by']})",
        array_slice($ep['articles'] ?? [], 0, 3)
    );

    $markdown = "# {$title}\n\n"
        . "> Generated by **MolecuFlow AI Studio** · Verified across " . ($item['meta']['active_sources_count'] ?? 0) . "/5 free international registries · " . gmdate('Y-m-d H:i') . " UTC\n\n"
        . "## 1. Executive Summary\n{$ai['executive_summary']}\n\n"
        . "**Buyer-Friendly Overview:** " . ($ai['plain_explanation'] ?? $ai['executive_summary']) . "\n\n"
        . "## 2. Identity & Physicochemical Specifications\n"
        . "| Parameter | Value |\n|---|---|\n"
        . "| Chemical Formula | `" . ($m['formula'] ?? 'N/A') . "` |\n"
        . "| Molecular Weight | " . ($m['molecular_weight'] ?? 'N/A') . " g/mol |\n"
        . "| IUPAC Name | " . ($m['iupac_name'] ?? 'N/A') . " |\n"
        . "| PubChem CID | " . ($m['cid'] ?? 'N/A') . " |\n"
        . "| ChEMBL ID | " . ($m['chembl_id'] ?? 'N/A') . " |\n"
        . "| Canonical SMILES | `" . ($m['smiles'] ?? 'N/A') . "` |\n"
        . "| InChIKey | `" . ($m['inchi_key'] ?? 'N/A') . "` |\n"
        . "| XLogP / TPSA | " . ($m['xlogp'] ?? 'N/A') . " / " . ($m['tpsa'] ?? 'N/A') . " Å² |\n"
        . "| H-Bond Donors / Acceptors | " . ($m['h_bond_donors'] ?? 'N/A') . " / " . ($m['h_bond_acceptors'] ?? 'N/A') . " |\n"
        . "| Rotatable Bonds / QED | " . ($m['rotatable_bonds'] ?? 'N/A') . " / " . ($m['qed_weighted'] ?? 'N/A') . " |\n\n"
        . "## 3. Regulatory & Therapeutic Profile\n"
        . "- **Pharmacological Class:** {$classes}\n"
        . "- **Clinical Phase:** Phase " . ($m['max_phase'] ?? 'N/A') . " · First Approval: " . ($m['first_approval'] ?? 'Investigational') . "\n"
        . "- **Reference Brands:** {$brands}\n"
        . "- **Routes of Administration:** {$routes}\n"
        . "- **Indications:** {$indications}\n"
        . "- **Safety & Warnings:** {$warnings}\n\n"
        . "## 4. AI ADMET & Formulation Readiness ({$admet['overall_readiness_score']}/100)\n"
        . "- **Lipinski RO5:** {$admet['lipinski']['violations']} violation(s) (" . ($admet['lipinski']['strict_pass'] ? 'Strict PASS' : ($admet['lipinski']['pass'] ? 'Conditional PASS' : 'Review Required')) . ")\n"
        . "- **Veber Oral Rule:** " . ($admet['veber']['pass'] ? 'PASS' : 'FAIL') . "\n"
        . "- **BOILED-Egg GI Absorption:** {$admet['boiledegg']['gi_absorption']} ({$admet['boiledegg']['gi_score']}/100)\n"
        . "- **BBB Penetration:** {$admet['boiledegg']['bbb_penetration']}\n"
        . "- **Pfizer 3/75 Flag:** {$admet['pfizer_3_75']['label']}\n\n"
        . "### Formulation Recommendations\n{$tipsMd}\n\n"
        . "## 5. Key Commercial Highlights\n" . ($highlightsMd ?: '- Multi-registry verified molecule.') . "\n\n"
        . "## 6. Global Clinical & Literature Evidence\n"
        . "- **ClinicalTrials.gov:** " . number_format((int)($ct['total_count'] ?? 0)) . " registered studies\n"
        . ($trialsLines ? implode("\n", $trialsLines) . "\n" : '')
        . "- **Europe PMC:** " . number_format((int)($ep['hit_count'] ?? 0)) . " publications\n"
        . ($paperLines ? implode("\n", $paperLines) . "\n" : '')
        . "\n---\n*Disclaimer: Informational B2B/educational datasheet compiled from public international registries. Not clinical or regulatory filing advice.*\n";

    return [
        'title' => $title,
        'filename' => strtolower(preg_replace('/[^a-z0-9]+/i', '-', (string)($m['name'] ?? 'molecule')) ?: 'molecule') . '-datasheet.md',
        'markdown' => $markdown,
    ];
}

// ---- Dispatch Action ----
$aiCfg = mfa_ai_settings($config, $aiOverrides);
$clientCatalog = is_array($body['catalog'] ?? null) ? $body['catalog'] : [];
$catalog = mfa_load_catalog($config, $clientCatalog);

if ($action === 'admet') {
    $item = is_array($body['molecule_data'] ?? null)
        ? $body['molecule_data']
        : mfa_find_molecule($catalog, (string)($body['name'] ?? $_GET['name'] ?? ''));
    if (!$item && !empty($_GET['name'])) {
        $item = mf_build_molecule_payload((string)$_GET['name'], $config, $aiOverrides, false);
    }
    if (!$item || !isset($item['molecule'])) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Molecule not found for ADMET analysis.']);
        exit;
    }

    $admet = mfa_compute_admet($item);
    $admet['ai_note'] = null;
    $admet['provider'] = 'Medicinal-Chemistry Rules Engine (Free · Instant)';
    $admet['used_live_llm'] = false;

    if ($aiCfg['enabled']) {
        $llmNote = mfa_call_llm(
            $aiCfg,
            'You are a senior medicinal chemist & formulation scientist. Give a crisp 3-sentence formulation & bioavailability strategy strictly grounded in the provided molecule metrics. No markdown headers.',
            mfa_compact_fact_block($item)
        );
        if ($llmNote !== null) {
            $admet['ai_note'] = $llmNote;
            $admet['provider'] = $aiCfg['provider'] . ' (' . $aiCfg['model'] . ')';
            $admet['used_live_llm'] = true;
        }
    }

    echo json_encode(['ok' => true, 'admet' => $admet], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'compare') {
    $nameA = trim((string)($body['a'] ?? $_GET['a'] ?? 'aspirin'));
    $nameB = trim((string)($body['b'] ?? $_GET['b'] ?? 'ibuprofen'));

    $itemA = is_array($body['data_a'] ?? null) ? $body['data_a'] : mfa_find_molecule($catalog, $nameA);
    $itemB = is_array($body['data_b'] ?? null) ? $body['data_b'] : mfa_find_molecule($catalog, $nameB);

    if (!$itemA) $itemA = mf_build_molecule_payload($nameA, $config, $aiOverrides, false);
    if (!$itemB) $itemB = mf_build_molecule_payload($nameB, $config, $aiOverrides, false);

    if (empty($itemA['ok']) || empty($itemB['ok'])) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Could not load one or both molecules for comparison.']);
        exit;
    }

    $admetA = mfa_compute_admet($itemA);
    $admetB = mfa_compute_admet($itemB);
    $verdict = mfa_local_compare_verdict($itemA, $itemB, $admetA, $admetB);

    if ($aiCfg['enabled']) {
        $sys = 'You are a pharma R&D and B2B informatics strategist. Compare the two molecules strictly from the provided JSON/facts. Respond ONLY with valid JSON containing keys: headline (string), executive_summary (string, 2-3 sentences), key_differences (array of 4 crisp strings), b2b_recommendation (string, 2 sentences).';
        $usr = "MOLECULE A:\n" . mfa_compact_fact_block($itemA) . "\n\nMOLECULE B:\n" . mfa_compact_fact_block($itemB);
        $rawLlm = mfa_call_llm($aiCfg, $sys, $usr, true);
        if ($rawLlm !== null) {
            $cleaned = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', $rawLlm);
            $parsed = json_decode((string)$cleaned, true);
            if (is_array($parsed) && !empty($parsed['executive_summary'])) {
                $verdict['provider'] = $aiCfg['provider'] . ' (' . $aiCfg['model'] . ')';
                $verdict['used_live_llm'] = true;
                $verdict['headline'] = (string)($parsed['headline'] ?? $verdict['headline']);
                $verdict['executive_summary'] = (string)$parsed['executive_summary'];
                if (is_array($parsed['key_differences'] ?? null)) {
                    $verdict['key_differences'] = array_values($parsed['key_differences']);
                }
                $verdict['b2b_recommendation'] = (string)($parsed['b2b_recommendation'] ?? $verdict['b2b_recommendation']);
            }
        }
    }

    echo json_encode([
        'ok' => true,
        'a' => ['data' => $itemA, 'admet' => $admetA],
        'b' => ['data' => $itemB, 'admet' => $admetB],
        'verdict' => $verdict,
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'datasheet') {
    $item = is_array($body['molecule_data'] ?? null)
        ? $body['molecule_data']
        : mfa_find_molecule($catalog, (string)($body['name'] ?? $_GET['name'] ?? ''));
    if (!$item || !isset($item['molecule'])) {
        http_response_code(404);
        echo json_encode(['ok' => false, 'error' => 'Molecule not found for datasheet generation.']);
        exit;
    }

    $admet = mfa_compute_admet($item);
    $sheet = mfa_build_datasheet($item, $admet);
    $sheet['provider'] = 'MolecuFlow Datasheet Studio (Free · Instant)';
    $sheet['used_live_llm'] = false;

    if ($aiCfg['enabled']) {
        $sys = 'You are a pharmaceutical B2B technical writer (Cafoli-style molecules catalog). Produce a polished, buyer-ready Markdown Technical Datasheet using ONLY the verified facts provided. Include Executive Summary, Key Specifications table, Regulatory & Safety Summary, Formulation Notes, Clinical/Literature Proof, and a 3-question Buyer FAQ.';
        $llmMd = mfa_call_llm($aiCfg, $sys, mfa_compact_fact_block($item), false);
        if ($llmMd !== null && mb_strlen($llmMd) > 120) {
            $sheet['markdown'] = $llmMd;
            $sheet['provider'] = $aiCfg['provider'] . ' (' . $aiCfg['model'] . ')';
            $sheet['used_live_llm'] = true;
        }
    }

    echo json_encode(['ok' => true, 'datasheet' => $sheet, 'admet' => $admet], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

if ($action === 'chat') {
    $question = trim((string)($body['message'] ?? $body['question'] ?? $_GET['q'] ?? ''));
    if ($question === '') {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Please enter a question for the AI Copilot.']);
        exit;
    }
    if (mb_strlen($question) > 600) {
        $question = mb_substr($question, 0, 600);
    }

    $activeName = trim((string)($body['active_molecule'] ?? ''));
    $activeItem = is_array($body['active_data'] ?? null)
        ? $body['active_data']
        : ($activeName !== '' ? mfa_find_molecule($catalog, $activeName) : null);

    $provider = 'MolecuFlow Local RAG Copilot (Free · No Key)';
    $usedLive = false;
    $reply = null;

    if ($aiCfg['enabled']) {
        $catalogSummaries = array_map(static function (array $it): string {
            $ad = mfa_compute_admet($it);
            $m = $it['molecule'];
            return "- {$m['name']} ({$m['formula']}, MW {$m['molecular_weight']}, Phase " . ($m['max_phase'] ?? 'N/A') . ", RO5 viol {$ad['lipinski']['violations']}, GI {$ad['boiledegg']['gi_absorption']}, Trials " . ($it['sources']['clinicaltrials']['total_count'] ?? 0) . ", Papers " . ($it['sources']['europepmc']['hit_count'] ?? 0) . ", Readiness {$ad['overall_readiness_score']}/100)";
        }, array_slice($catalog, 0, 12));

        $context = "CATALOG INDEX:\n" . implode("\n", $catalogSummaries);
        if ($activeItem) {
            $context .= "\n\nACTIVE MOLECULE DETAIL:\n" . mfa_compact_fact_block($activeItem);
        }
        $sys = 'You are MolecuFlow AI Copilot — a sharp pharmaceutical informatics assistant. '
            . 'Answer strictly from the provided 5-API catalog context (PubChem, ChEMBL, openFDA, ClinicalTrials.gov, Europe PMC). '
            . 'Reply in the same language as the user (English or friendly Hinglish). Use concise bullets and cite source names in brackets when relevant. Never fabricate clinical claims.';

        $llmAnswer = mfa_call_llm($aiCfg, $sys, $context . "\n\nUSER QUESTION: " . $question, false);
        if ($llmAnswer !== null) {
            $reply = [
                'answer' => $llmAnswer,
                'citations' => ['PubChem', 'ChEMBL', 'openFDA', 'ClinicalTrials.gov', 'Europe PMC'],
                'follow_ups' => [
                    'Compare Aspirin vs Ibuprofen',
                    'Which molecules pass Lipinski & Veber rules?',
                    'Summarize in Hinglish for a B2B buyer',
                ],
            ];
            $provider = $aiCfg['provider'] . ' (' . $aiCfg['model'] . ')';
            $usedLive = true;
        }
    }

    if ($reply === null) {
        $reply = mfa_local_chat_answer($question, $catalog, $activeItem);
    }

    echo json_encode([
        'ok' => true,
        'provider' => $provider,
        'used_live_llm' => $usedLive,
        'answer' => $reply['answer'],
        'citations' => $reply['citations'],
        'follow_ups' => $reply['follow_ups'],
        'generated_at' => gmdate('c'),
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'error' => "Unknown action '{$action}'. Use admet, compare, chat, or datasheet."]);
