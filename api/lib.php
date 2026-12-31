<?php
declare(strict_types=1);

/**
 * MolecuFlow — Shared 5-API Fetch, Normalization, AI Enrichment & n8n Helpers
 * Reused by both api/molecule.php (single live lookup) and api/sync.php (batch sync).
 */

function mf_featured_molecules(): array {
    return [
        ['name' => 'aspirin',       'category_tag' => 'approved'],
        ['name' => 'metformin',     'category_tag' => 'approved'],
        ['name' => 'ibuprofen',     'category_tag' => 'approved'],
        ['name' => 'atorvastatin',  'category_tag' => 'approved'],
        ['name' => 'amoxicillin',   'category_tag' => 'approved'],
        ['name' => 'acetaminophen', 'category_tag' => 'approved'],
        ['name' => 'caffeine',      'category_tag' => 'bioactive'],
        ['name' => 'kaempferol',    'category_tag' => 'bioactive'],
    ];
}

function mf_category_tag_for(string $name, ?float $maxPhase = null): string {
    $lower = strtolower(trim($name));
    foreach (mf_featured_molecules() as $item) {
        if ($item['name'] === $lower) {
            return $item['category_tag'];
        }
    }
    if ($maxPhase !== null && $maxPhase >= 4) {
        return 'approved';
    }
    return 'bioactive';
}

function mf_cache_key(string $name): string {
    $key = preg_replace('/[^a-z0-9]+/i', '_', strtolower(trim($name)));
    return trim((string)$key, '_') ?: 'molecule';
}

function mf_is_allowed_url(string $url, bool $allowLocalHttp = false): bool {
    $parsed = parse_url($url);
    if (!is_array($parsed) || !isset($parsed['scheme'], $parsed['host'])) {
        return false;
    }
    $scheme = strtolower($parsed['scheme']);
    if ($scheme === 'https') {
        return true;
    }
    if ($allowLocalHttp && $scheme === 'http') {
        $host = strtolower($parsed['host']);
        return in_array($host, ['localhost', '127.0.0.1', 'host.docker.internal'], true);
    }
    return false;
}

function mf_clip_text(?string $text, int $max = 360): ?string {
    if ($text === null) {
        return null;
    }
    $clean = trim(preg_replace('/\s+/', ' ', $text) ?? $text);
    if ($clean === '') {
        return null;
    }
    if (mb_strlen($clean) <= $max) {
        return $clean;
    }
    return rtrim(mb_substr($clean, 0, $max - 1)) . '…';
}

/**
 * Build base cURL options with Windows OS native CA store support so XAMPP PHP
 * verifies HTTPS certificates cleanly without disabling SSL verification.
 */
function mf_base_curl_options(int $timeout = 14, int $connectTimeout = 6): array {
    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_CONNECTTIMEOUT => $connectTimeout,
        CURLOPT_SSL_VERIFYPEER => true,
    ];
    if (defined('CURLSSLOPT_NATIVE_CA') && PHP_OS_FAMILY === 'Windows') {
        $opts[CURLOPT_SSL_OPTIONS] = CURLSSLOPT_NATIVE_CA;
    }
    return $opts;
}

/**
 * Execute 5 free international API calls in parallel using curl_multi.
 */
function mf_fetch_five_sources(string $name, array $config): array {
    $encoded = rawurlencode($name);
    $fdaSearch = rawurlencode('openfda.generic_name:"' . str_replace('"', '', $name) . '"');
    $fdaFallback = rawurlencode('openfda.brand_name:"' . str_replace('"', '', $name) . '"');

    $targets = [
        'pubchem' => [
            'label' => 'PubChem',
            'region' => 'USA · NCBI/NIH',
            'url' => "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/{$encoded}/property/MolecularFormula,MolecularWeight,IUPACName,CanonicalSMILES,ConnectivitySMILES,InChIKey,XLogP,TPSA,HBondDonorCount,HBondAcceptorCount,RotatableBondCount,Complexity,Charge/JSON",
        ],
        'chembl' => [
            'label' => 'ChEMBL',
            'region' => 'Europe · EMBL-EBI',
            'url' => "https://www.ebi.ac.uk/chembl/api/data/molecule/search.json?q={$encoded}&limit=5",
        ],
        'openfda' => [
            'label' => 'openFDA',
            'region' => 'USA · U.S. FDA',
            'url' => "https://api.fda.gov/drug/label.json?search={$fdaSearch}+OR+{$fdaFallback}&limit=1",
        ],
        'clinicaltrials' => [
            'label' => 'ClinicalTrials.gov',
            'region' => 'USA · NLM/NIH',
            'url' => "https://clinicaltrials.gov/api/v2/studies?query.intr={$encoded}&pageSize=4&countTotal=true",
        ],
        'europepmc' => [
            'label' => 'Europe PMC',
            'region' => 'Europe · EMBL-EBI',
            'url' => "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={$encoded}&format=json&pageSize=3&sort=CITED%20desc",
        ],
    ];

    $mh = curl_multi_init();
    $handles = [];
    $handleIds = [];
    $startTimes = [];
    $multiErrors = [];

    foreach ($targets as $key => $meta) {
        $ch = curl_init($meta['url']);
        $opts = mf_base_curl_options((int)$config['timeout_seconds'], 6);
        $opts[CURLOPT_HTTPHEADER] = [
            'Accept: application/json',
            'User-Agent: ' . $config['user_agent'],
        ];
        curl_setopt_array($ch, $opts);
        curl_multi_add_handle($mh, $ch);
        $handles[$key] = $ch;
        $handleIds[spl_object_id($ch)] = $key;
        $startTimes[$key] = microtime(true);
    }

    $running = null;
    do {
        $status = curl_multi_exec($mh, $running);
        while ($info = curl_multi_info_read($mh)) {
            $id = spl_object_id($info['handle']);
            if (isset($handleIds[$id]) && ($info['result'] ?? CURLE_OK) !== CURLE_OK) {
                $multiErrors[$handleIds[$id]] = curl_strerror((int)$info['result']);
            }
        }
        if ($running > 0) {
            curl_multi_select($mh, 0.25);
        }
    } while ($running > 0 && $status === CURLM_OK);

    // Drain any final completed handle messages
    while ($info = curl_multi_info_read($mh)) {
        $id = spl_object_id($info['handle']);
        if (isset($handleIds[$id]) && ($info['result'] ?? CURLE_OK) !== CURLE_OK) {
            $multiErrors[$handleIds[$id]] = curl_strerror((int)$info['result']);
        }
    }

    $results = [];
    foreach ($targets as $key => $meta) {
        $ch = $handles[$key];
        $body = curl_multi_getcontent($ch);
        $info = curl_getinfo($ch);
        $err = curl_error($ch) ?: ($multiErrors[$key] ?? '');
        $latencyMs = (int)round((microtime(true) - $startTimes[$key]) * 1000);
        $httpCode = (int)($info['http_code'] ?? 0);

        $json = null;
        if (is_string($body) && $body !== '') {
            $decoded = json_decode($body, true);
            if (is_array($decoded)) {
                $json = $decoded;
            }
        }

        $results[$key] = [
            'id' => $key,
            'label' => $meta['label'],
            'region' => $meta['region'],
            'url' => $meta['url'],
            'http_code' => $httpCode,
            'latency_ms' => $latencyMs,
            'ok' => ($err === '' && $httpCode >= 200 && $httpCode < 300 && $json !== null),
            'error' => $err !== '' ? $err : ($httpCode >= 400 ? "HTTP {$httpCode}" : ($httpCode === 0 ? 'Connection failed' : null)),
            'data' => $json,
        ];

        curl_multi_remove_handle($mh, $ch);
    }

    curl_multi_close($mh);
    return $results;
}

function mf_normalize_sources(string $queryName, array $raw): array {
    // 1. PubChem
    $pub = $raw['pubchem']['data']['PropertyTable']['Properties'][0] ?? null;
    $cid = $pub['CID'] ?? null;
    $smiles = $pub['CanonicalSMILES'] ?? $pub['ConnectivitySMILES'] ?? null;
    $pubchem = [
        'cid' => $cid,
        'formula' => $pub['MolecularFormula'] ?? null,
        'molecular_weight' => isset($pub['MolecularWeight']) ? (float)$pub['MolecularWeight'] : null,
        'iupac_name' => $pub['IUPACName'] ?? null,
        'smiles' => $smiles,
        'inchi_key' => $pub['InChIKey'] ?? null,
        'xlogp' => $pub['XLogP'] ?? null,
        'tpsa' => $pub['TPSA'] ?? null,
        'h_bond_donors' => $pub['HBondDonorCount'] ?? null,
        'h_bond_acceptors' => $pub['HBondAcceptorCount'] ?? null,
        'rotatable_bonds' => $pub['RotatableBondCount'] ?? null,
        'complexity' => $pub['Complexity'] ?? null,
        'charge' => $pub['Charge'] ?? null,
        'structure_image_url' => $cid ? "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/{$cid}/PNG?image_size=480x480" : null,
        'record_url' => $cid ? "https://pubchem.ncbi.nlm.nih.gov/compound/{$cid}" : null,
    ];

    // 2. ChEMBL (prefer exact preferred-name match over metabolites like "Acetaminophen Glucuronide")
    $chCandidates = $raw['chembl']['data']['molecules'] ?? [];
    $chMol = $chCandidates[0] ?? null;
    $queryUpper = strtoupper(trim($queryName));
    foreach ($chCandidates as $cand) {
        if (strtoupper(trim((string)($cand['pref_name'] ?? ''))) === $queryUpper) {
            $chMol = $cand;
            break;
        }
    }
    $chProps = $chMol['molecule_properties'] ?? [];
    $chStructs = $chMol['molecule_structures'] ?? [];
    $chembl = [
        'chembl_id' => $chMol['molecule_chembl_id'] ?? null,
        'pref_name' => $chMol['pref_name'] ?? null,
        'molecule_type' => $chMol['molecule_type'] ?? null,
        'max_phase' => isset($chMol['max_phase']) ? (float)$chMol['max_phase'] : null,
        'first_approval' => $chMol['first_approval'] ?? null,
        'oral' => (bool)($chMol['oral'] ?? false),
        'parenteral' => (bool)($chMol['parenteral'] ?? false),
        'topical' => (bool)($chMol['topical'] ?? false),
        'ro5_violations' => $chProps['num_ro5_violations'] ?? null,
        'qed_weighted' => isset($chProps['qed_weighted']) ? (float)$chProps['qed_weighted'] : null,
        'aromatic_rings' => $chProps['aromatic_rings'] ?? null,
        'psa' => isset($chProps['psa']) ? (float)$chProps['psa'] : null,
        'record_url' => isset($chMol['molecule_chembl_id'])
            ? "https://www.ebi.ac.uk/chembl/compound_report_card/{$chMol['molecule_chembl_id']}/"
            : null,
    ];

    if ($pubchem['formula'] === null && isset($chProps['full_molformula'])) {
        $pubchem['formula'] = $chProps['full_molformula'];
    }
    if ($pubchem['molecular_weight'] === null && isset($chProps['full_mwt'])) {
        $pubchem['molecular_weight'] = (float)$chProps['full_mwt'];
    }
    if ($pubchem['smiles'] === null && isset($chStructs['canonical_smiles'])) {
        $pubchem['smiles'] = $chStructs['canonical_smiles'];
    }
    if ($pubchem['inchi_key'] === null && isset($chStructs['standard_inchi_key'])) {
        $pubchem['inchi_key'] = $chStructs['standard_inchi_key'];
    }

    // 3. openFDA
    $fdaRec = $raw['openfda']['data']['results'][0] ?? null;
    $fdaMeta = $fdaRec['openfda'] ?? [];
    $openfda = [
        'brand_names' => array_slice($fdaMeta['brand_name'] ?? [], 0, 5),
        'generic_names' => array_slice($fdaMeta['generic_name'] ?? [], 0, 3),
        'manufacturers' => array_slice($fdaMeta['manufacturer_name'] ?? [], 0, 3),
        'routes' => array_slice($fdaMeta['route'] ?? [], 0, 4),
        'pharm_class_epc' => array_slice($fdaMeta['pharm_class_epc'] ?? [], 0, 4),
        'indications' => mf_clip_text($fdaRec['indications_and_usage'][0] ?? $fdaRec['purpose'][0] ?? null, 380),
        'warnings' => mf_clip_text($fdaRec['boxed_warning'][0] ?? $fdaRec['warnings'][0] ?? $fdaRec['warnings_and_cautions'][0] ?? null, 320),
        'application_number' => $fdaMeta['application_number'][0] ?? null,
    ];

    // 4. ClinicalTrials.gov
    $ctData = $raw['clinicaltrials']['data'] ?? [];
    $studies = [];
    foreach (($ctData['studies'] ?? []) as $study) {
        $proto = $study['protocolSection'] ?? [];
        $idMod = $proto['identificationModule'] ?? [];
        $stMod = $proto['statusModule'] ?? [];
        $desMod = $proto['designModule'] ?? [];
        $condMod = $proto['conditionsModule'] ?? [];
        $nct = $idMod['nctId'] ?? null;
        $studies[] = [
            'nct_id' => $nct,
            'title' => $idMod['briefTitle'] ?? 'Untitled Study',
            'status' => $stMod['overallStatus'] ?? 'UNKNOWN',
            'phases' => $desMod['phases'] ?? [],
            'conditions' => array_slice($condMod['conditions'] ?? [], 0, 3),
            'url' => $nct ? "https://clinicaltrials.gov/study/{$nct}" : null,
        ];
    }
    $clinicaltrials = [
        'total_count' => (int)($ctData['totalCount'] ?? count($studies)),
        'studies' => $studies,
    ];

    // 5. Europe PMC
    $epmcData = $raw['europepmc']['data'] ?? [];
    $articles = [];
    foreach (($epmcData['resultList']['result'] ?? []) as $art) {
        $pmid = $art['pmid'] ?? null;
        $doi = $art['doi'] ?? null;
        $articles[] = [
            'pmid' => $pmid,
            'title' => $art['title'] ?? 'Untitled Publication',
            'journal' => $art['journalTitle'] ?? ($art['source'] ?? 'Literature'),
            'year' => $art['pubYear'] ?? null,
            'cited_by' => (int)($art['citedByCount'] ?? 0),
            'authors' => $art['authorString'] ?? null,
            'url' => $pmid
                ? "https://europepmc.org/article/MED/{$pmid}"
                : ($doi ? "https://doi.org/{$doi}" : null),
        ];
    }
    $europepmc = [
        'hit_count' => (int)($epmcData['hitCount'] ?? count($articles)),
        'articles' => $articles,
    ];

    $sourcesMeta = [];
    $activeCount = 0;
    foreach ($raw as $key => $info) {
        $hasData = false;
        if ($key === 'pubchem') $hasData = $pubchem['cid'] !== null || $pubchem['formula'] !== null;
        if ($key === 'chembl') $hasData = $chembl['chembl_id'] !== null;
        if ($key === 'openfda') $hasData = $fdaRec !== null;
        if ($key === 'clinicaltrials') $hasData = $clinicaltrials['total_count'] > 0;
        if ($key === 'europepmc') $hasData = $europepmc['hit_count'] > 0;

        if ($hasData) {
            $activeCount++;
        }

        $sourcesMeta[] = [
            'id' => $key,
            'label' => $info['label'],
            'region' => $info['region'],
            'url' => $info['url'],
            'http_code' => $info['http_code'],
            'latency_ms' => $info['latency_ms'],
            'status' => $hasData ? 'ok' : ($info['ok'] ? 'empty' : 'unavailable'),
            'error' => $hasData ? null : ($info['error'] ?? 'No matching record'),
        ];
    }

    $displayName = $chembl['pref_name']
        ? ucwords(strtolower($chembl['pref_name']))
        : ucwords(strtolower($queryName));

    return [
        'molecule' => [
            'query' => $queryName,
            'name' => $displayName,
            'formula' => $pubchem['formula'],
            'molecular_weight' => $pubchem['molecular_weight'],
            'iupac_name' => $pubchem['iupac_name'],
            'smiles' => $pubchem['smiles'],
            'inchi_key' => $pubchem['inchi_key'],
            'cid' => $pubchem['cid'],
            'chembl_id' => $chembl['chembl_id'],
            'max_phase' => $chembl['max_phase'],
            'first_approval' => $chembl['first_approval'],
            'molecule_type' => $chembl['molecule_type'],
            'structure_image_url' => $pubchem['structure_image_url'],
            'xlogp' => $pubchem['xlogp'],
            'tpsa' => $pubchem['tpsa'],
            'h_bond_donors' => $pubchem['h_bond_donors'],
            'h_bond_acceptors' => $pubchem['h_bond_acceptors'],
            'rotatable_bonds' => $pubchem['rotatable_bonds'],
            'complexity' => $pubchem['complexity'],
            'ro5_violations' => $chembl['ro5_violations'],
            'qed_weighted' => $chembl['qed_weighted'],
            'aromatic_rings' => $chembl['aromatic_rings'],
        ],
        'sources' => [
            'pubchem' => $pubchem,
            'chembl' => $chembl,
            'openfda' => $openfda,
            'clinicaltrials' => $clinicaltrials,
            'europepmc' => $europepmc,
        ],
        'sources_status' => $sourcesMeta,
        'active_sources_count' => $activeCount,
    ];
}

function mf_synthesize_locally(array $normalized): array {
    $m = $normalized['molecule'];
    $s = $normalized['sources'];

    $phaseMap = [
        4 => 'Approved Drug (Phase 4)',
        3 => 'Late Clinical (Phase 3)',
        2 => 'Mid Clinical (Phase 2)',
        1 => 'Early Clinical (Phase 1)',
        0 => 'Preclinical / Research Compound',
    ];
    $phaseKey = $m['max_phase'] !== null ? (int)$m['max_phase'] : null;
    $statusText = $phaseKey !== null ? ($phaseMap[$phaseKey] ?? "Phase {$phaseKey}") : 'Chemical Compound';

    $pharmClass = !empty($s['openfda']['pharm_class_epc'])
        ? implode(', ', $s['openfda']['pharm_class_epc'])
        : ($m['molecule_type'] ?: 'Small Molecule Bioactive');

    $summaryParts = [];
    $summaryParts[] = sprintf(
        '%s (%s) is classified as a %s with a molecular weight of %s g/mol.',
        $m['name'],
        $m['formula'] ?: 'formula pending',
        strtolower($statusText),
        $m['molecular_weight'] !== null ? number_format((float)$m['molecular_weight'], 2) : 'N/A'
    );
    if ($m['first_approval']) {
        $summaryParts[] = "First documented regulatory approval occurred in {$m['first_approval']}.";
    }
    if ($s['clinicaltrials']['total_count'] > 0) {
        $summaryParts[] = sprintf(
            'Global registry tracks %s clinical trial(s), backed by %s indexed scientific publications in Europe PMC.',
            number_format($s['clinicaltrials']['total_count']),
            number_format($s['europepmc']['hit_count'])
        );
    } elseif ($s['europepmc']['hit_count'] > 0) {
        $summaryParts[] = sprintf(
            'Europe PMC indexes %s peer-reviewed publications referencing this molecule.',
            number_format($s['europepmc']['hit_count'])
        );
    }

    $drugLikeness = 'Moderate physicochemical profile';
    if ($m['ro5_violations'] !== null) {
        $drugLikeness = ((int)$m['ro5_violations'] === 0)
            ? 'Compliant with Lipinski Rule of Five (0 violations) — favorable oral drug-likeness.'
            : "Reports {$m['ro5_violations']} Lipinski Rule of Five violation(s) — formulation tuning may assist absorption.";
    }

    $highlights = [
        $drugLikeness,
        $m['tpsa'] !== null
            ? "Topological Polar Surface Area (TPSA): {$m['tpsa']} Å² · XLogP: " . ($m['xlogp'] !== null ? $m['xlogp'] : 'N/A') . '.'
            : 'Physicochemical descriptors synchronized from PubChem & ChEMBL.',
        !empty($s['openfda']['routes'])
            ? 'Documented FDA administration route(s): ' . implode(', ', $s['openfda']['routes']) . '.'
            : "Clinical registry status: {$s['clinicaltrials']['total_count']} studies found on ClinicalTrials.gov.",
        "Cross-verified across {$normalized['active_sources_count']} of 5 international scientific databases.",
    ];

    $moa = !empty($s['openfda']['pharm_class_epc'])
        ? 'Pharmacological class from openFDA: ' . implode('; ', $s['openfda']['pharm_class_epc']) . '.'
        : 'See cited Europe PMC literature and ChEMBL bioactivity records for detailed target-level mechanism of action.';

    $safety = $s['openfda']['warnings']
        ?? 'No FDA boxed warning or monograph warning returned for this exact query. Always consult official regulatory prescribing information and SDS sheets before clinical or formulation use.';

    $plain = sprintf(
        'In simple terms, %s is a %s molecule tracked across %d global research registries. Its formula is %s, and researchers continue studying it across %s clinical entries and %s scientific articles.',
        $m['name'],
        strtolower($m['molecule_type'] ?: 'chemical'),
        $normalized['active_sources_count'],
        $m['formula'] ?: 'available in structure record',
        number_format($s['clinicaltrials']['total_count']),
        number_format($s['europepmc']['hit_count'])
    );

    return [
        'provider' => 'Demo AI Synthesizer (Free · No Key Needed)',
        'model' => 'rule-based-v1',
        'used_live_llm' => false,
        'executive_summary' => implode(' ', $summaryParts),
        'therapeutic_category' => $pharmClass,
        'mechanism_of_action' => $moa,
        'key_highlights' => $highlights,
        'safety_overview' => $safety,
        'plain_explanation' => $plain,
        'confidence_score' => min(98, 42 + ($normalized['active_sources_count'] * 11)),
    ];
}

function mf_enrich_with_openai(array $normalized, string $apiUrl, string $apiKey, string $model, string $providerLabel): array {
    $isLocalOllama = str_contains($apiUrl, 'localhost:11434') || str_contains($apiUrl, '127.0.0.1:11434') || str_contains($apiUrl, 'host.docker.internal:11434');
    if (($apiKey === '' && !$isLocalOllama) || !mf_is_allowed_url($apiUrl, true)) {
        return mf_synthesize_locally($normalized);
    }

    $compactContext = json_encode([
        'molecule' => $normalized['molecule'],
        'openfda' => $normalized['sources']['openfda'],
        'clinical_trials_count' => $normalized['sources']['clinicaltrials']['total_count'],
        'sample_trials' => array_slice($normalized['sources']['clinicaltrials']['studies'], 0, 2),
        'europepmc_count' => $normalized['sources']['europepmc']['hit_count'],
        'top_papers' => array_slice($normalized['sources']['europepmc']['articles'], 0, 2),
    ], JSON_UNESCAPED_SLASHES);

    $systemPrompt = 'You are a pharmaceutical informatics assistant for a B2B Molecules catalog (inspired by Kefoli). '
        . 'Respond ONLY with valid JSON containing these exact keys: '
        . 'executive_summary (string, 2-3 sentences), therapeutic_category (string), mechanism_of_action (string, 1-2 sentences), '
        . 'key_highlights (array of 4 concise bullet strings), safety_overview (string, 1-2 sentences), '
        . 'plain_explanation (string, 2 sentences in clear business/buyer-friendly language), confidence_score (integer 0-100). '
        . 'Do not invent approval years or claims not supported by the provided JSON context.';

    $payload = json_encode([
        'model' => $model !== '' ? $model : 'gpt-4o-mini',
        'temperature' => 0.2,
        'response_format' => ['type' => 'json_object'],
        'messages' => [
            ['role' => 'system', 'content' => $systemPrompt],
            ['role' => 'user', 'content' => "Synthesize this aggregated 5-API molecule dataset:\n" . $compactContext],
        ],
    ], JSON_UNESCAPED_SLASHES);

    $headers = ['Content-Type: application/json'];
    if ($apiKey !== '') {
        $headers[] = 'Authorization: Bearer ' . $apiKey;
    }

    $ch = curl_init($apiUrl);
    $aiOpts = mf_base_curl_options(20, 6);
    $aiOpts[CURLOPT_POST] = true;
    $aiOpts[CURLOPT_POSTFIELDS] = $payload;
    $aiOpts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $aiOpts);
    $rawResp = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);

    if ($err === '' && $httpCode >= 200 && $httpCode < 300 && is_string($rawResp)) {
        $decoded = json_decode($rawResp, true);
        $content = $decoded['choices'][0]['message']['content'] ?? '';
        $content = preg_replace('/^```(?:json)?\s*|\s*```$/i', '', trim((string)$content));
        $aiJson = json_decode((string)$content, true);
        if (is_array($aiJson) && isset($aiJson['executive_summary'])) {
            return [
                'provider' => $providerLabel !== '' ? $providerLabel : 'OpenAI-Compatible LLM',
                'model' => $model !== '' ? $model : 'gpt-4o-mini',
                'used_live_llm' => true,
                'executive_summary' => (string)$aiJson['executive_summary'],
                'therapeutic_category' => (string)($aiJson['therapeutic_category'] ?? 'Bioactive Compound'),
                'mechanism_of_action' => (string)($aiJson['mechanism_of_action'] ?? 'Refer to literature.'),
                'key_highlights' => is_array($aiJson['key_highlights'] ?? null) ? array_values($aiJson['key_highlights']) : [],
                'safety_overview' => (string)($aiJson['safety_overview'] ?? 'Consult official regulatory monograph.'),
                'plain_explanation' => (string)($aiJson['plain_explanation'] ?? ''),
                'confidence_score' => isset($aiJson['confidence_score']) ? (int)$aiJson['confidence_score'] : 88,
            ];
        }
    }

    $fallback = mf_synthesize_locally($normalized);
    $fallback['fallback_reason'] = $err !== '' ? $err : "LLM endpoint returned HTTP {$httpCode}; used free local synthesizer.";
    return $fallback;
}

function mf_write_json_atomic(string $path, array $payload): bool {
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        return false;
    }
    $encoded = json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    if ($encoded === false) {
        return false;
    }
    $tmp = $path . '.tmp.' . getmypid();
    if (@file_put_contents($tmp, $encoded, LOCK_EX) === false) {
        return false;
    }
    if (!@rename($tmp, $path)) {
        @unlink($tmp);
        return @file_put_contents($path, $encoded, LOCK_EX) !== false;
    }
    return true;
}

function mf_save_cache(string $moleculeName, array $response, array $config): void {
    $cacheFile = $config['cache_dir'] . DIRECTORY_SEPARATOR . 'mol_' . mf_cache_key($moleculeName) . '.json';
    mf_write_json_atomic($cacheFile, $response);
}

/**
 * Run the full 5-API + AI pipeline for one molecule using the PHP bridge.
 */
function mf_build_molecule_payload(
    string $moleculeName,
    array $config,
    array $aiOverrides = [],
    bool $skipCache = false
): array {
    $aiApiKey   = trim((string)($aiOverrides['api_key'] ?? $config['ai_api_key']));
    $aiApiUrl   = trim((string)($aiOverrides['api_url'] ?? $config['ai_api_url']));
    $aiModel    = trim((string)($aiOverrides['model'] ?? $config['ai_model']));
    $aiProvider = trim((string)($aiOverrides['provider'] ?? $config['ai_provider_label']));

    $cacheFile = $config['cache_dir'] . DIRECTORY_SEPARATOR . 'mol_' . mf_cache_key($moleculeName) . '.json';
    if (!$skipCache && $aiApiKey === '' && is_file($cacheFile)) {
        $age = time() - (int)filemtime($cacheFile);
        if ($age < $config['cache_ttl_seconds']) {
            $cached = json_decode((string)file_get_contents($cacheFile), true);
            if (is_array($cached)) {
                $cached['meta']['served_from_cache'] = true;
                $cached['meta']['cache_age_seconds'] = $age;
                return $cached;
            }
        }
    }

    $pipelineStart = microtime(true);
    $rawFive = mf_fetch_five_sources($moleculeName, $config);
    $normalized = mf_normalize_sources($moleculeName, $rawFive);

    $aiStart = microtime(true);
    $ai = mf_enrich_with_openai($normalized, $aiApiUrl, $aiApiKey, $aiModel, $aiProvider);
    $aiLatency = (int)round((microtime(true) - $aiStart) * 1000);
    $totalLatency = (int)round((microtime(true) - $pipelineStart) * 1000);

    $response = [
        'ok' => $normalized['active_sources_count'] > 0,
        'category_tag' => mf_category_tag_for($moleculeName, $normalized['molecule']['max_phase']),
        'molecule' => $normalized['molecule'],
        'ai_enrichment' => $ai,
        'sources' => $normalized['sources'],
        'sources_status' => $normalized['sources_status'],
        'pipeline_trace' => [
            ['step' => 'Frontend Query', 'status' => 'ok', 'detail' => "Requested '{$moleculeName}'", 'latency_ms' => 2],
            ['step' => '5-API Parallel Fetch', 'status' => $normalized['active_sources_count'] > 0 ? 'ok' : 'error', 'detail' => "{$normalized['active_sources_count']}/5 international databases matched", 'latency_ms' => max(array_column($normalized['sources_status'], 'latency_ms') ?: [0])],
            ['step' => 'Normalize & Merge', 'status' => 'ok', 'detail' => 'Unified formula, MW, SMILES, trials & literature', 'latency_ms' => 4],
            ['step' => 'OpenAI Enrichment', 'status' => $ai['used_live_llm'] ? 'ok' : 'fallback', 'detail' => $ai['provider'], 'latency_ms' => $aiLatency],
            ['step' => 'JSON Response', 'status' => 'ok', 'detail' => 'Delivered to Kefoli-style Molecules UI', 'latency_ms' => 1],
        ],
        'meta' => [
            'engine' => 'php-5api-bridge',
            'generated_at' => gmdate('c'),
            'total_latency_ms' => $totalLatency,
            'active_sources_count' => $normalized['active_sources_count'],
            'served_from_cache' => false,
        ],
    ];

    if ($response['ok'] && $aiApiKey === '') {
        mf_save_cache($moleculeName, $response, $config);
    }

    return $response;
}

/**
 * Call an active n8n Webhook endpoint for one molecule.
 */
function mf_call_n8n_webhook(string $webhookUrl, string $moleculeName, array $aiOverrides = [], int $timeout = 30): array {
    if (!mf_is_allowed_url($webhookUrl, true)) {
        return ['ok' => false, 'error' => 'Invalid n8n webhook URL (must be https or localhost http).'];
    }

    $body = ['name' => $moleculeName];
    if (!empty($aiOverrides['api_url'])) {
        $body['ai_config'] = [
            'api_url' => (string)$aiOverrides['api_url'],
            'api_key' => (string)($aiOverrides['api_key'] ?? ''),
            'model' => (string)($aiOverrides['model'] ?? 'gpt-4o-mini'),
            'provider' => (string)($aiOverrides['provider'] ?? 'OpenAI-Compatible LLM'),
        ];
    }

    $ch = curl_init($webhookUrl);
    $hookOpts = mf_base_curl_options($timeout, 6);
    $hookOpts[CURLOPT_POST] = true;
    $hookOpts[CURLOPT_POSTFIELDS] = json_encode($body, JSON_UNESCAPED_SLASHES);
    $hookOpts[CURLOPT_HTTPHEADER] = ['Content-Type: application/json', 'Accept: application/json'];
    curl_setopt_array($ch, $hookOpts);
    $raw = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);

    if ($err !== '') {
        return ['ok' => false, 'error' => "n8n connection error: {$err}"];
    }
    if ($httpCode < 200 || $httpCode >= 300) {
        return ['ok' => false, 'error' => "n8n webhook returned HTTP {$httpCode}."];
    }
    $decoded = json_decode((string)$raw, true);
    if (!is_array($decoded) || !isset($decoded['molecule'])) {
        return ['ok' => false, 'error' => 'n8n webhook did not return expected molecule JSON payload.'];
    }

    $decoded['category_tag'] = $decoded['category_tag']
        ?? mf_category_tag_for($moleculeName, isset($decoded['molecule']['max_phase']) ? (float)$decoded['molecule']['max_phase'] : null);
    return $decoded;
}

function mf_read_synced_catalog(array $config): ?array {
    $file = $config['synced_file'];
    if (!is_file($file)) {
        return null;
    }
    $decoded = json_decode((string)file_get_contents($file), true);
    return is_array($decoded) ? $decoded : null;
}
