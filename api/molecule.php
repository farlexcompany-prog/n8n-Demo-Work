<?php
declare(strict_types=1);

/**
 * MolecuFlow — Live 5-International-API Aggregator + OpenAI-Compatible Enrichment Bridge
 *
 * Endpoints:
 *   GET  api/molecule.php?action=health         → Bridge & sync status
 *   GET  api/molecule.php?action=synced         → Load data/molecules-synced.json
 *   GET  api/molecule.php?name=aspirin          → Fetch live 5-API + AI data (cached)
 *   GET  api/molecule.php?name=aspirin&refresh=1 → Bypass cache
 *   POST api/molecule.php {"name":"aspirin"}    → Same as GET lookup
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

$action = (string)($_GET['action'] ?? 'lookup');

if ($action === 'health') {
    $synced = mf_read_synced_catalog($config);
    echo json_encode([
        'ok' => true,
        'service' => 'MolecuFlow PHP 5-API Bridge',
        'php_version' => PHP_VERSION,
        'curl_enabled' => extension_loaded('curl'),
        'ai_configured' => $config['ai_api_key'] !== '',
        'ai_provider' => $config['ai_api_key'] !== '' ? $config['ai_provider_label'] : 'Local Demo Synthesizer (Free)',
        'synced_available' => $synced !== null,
        'synced_count' => $synced ? count($synced['molecules'] ?? []) : 0,
        'synced_at' => $synced['synced_at'] ?? null,
        'sources' => [
            'PubChem (USA - NCBI/NIH)',
            'ChEMBL (Europe - EMBL-EBI)',
            'openFDA (USA - FDA)',
            'ClinicalTrials.gov (USA - NLM)',
            'Europe PMC (Europe - EMBL-EBI)',
        ],
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit;
}

if ($action === 'synced') {
    $synced = mf_read_synced_catalog($config);
    if ($synced === null) {
        echo json_encode([
            'ok' => false,
            'synced' => false,
            'message' => 'No synced catalog yet. Run api/sync.php (CLI or HTTP) to populate data/molecules-synced.json.',
            'molecules' => [],
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }
    echo json_encode([
        'ok' => true,
        'synced' => true,
        'synced_at' => $synced['synced_at'] ?? null,
        'engine' => $synced['engine'] ?? 'php-5api-bridge',
        'total' => $synced['total'] ?? count($synced['molecules'] ?? []),
        'succeeded' => $synced['succeeded'] ?? count($synced['molecules'] ?? []),
        'failed' => $synced['failed'] ?? 0,
        'molecules' => $synced['molecules'] ?? [],
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

// Parse molecule name from GET or POST JSON
$inputBody = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $rawBody = file_get_contents('php://input');
    if ($rawBody !== false && $rawBody !== '') {
        $decoded = json_decode($rawBody, true);
        if (is_array($decoded)) {
            $inputBody = $decoded;
        }
    }
}

$moleculeName = trim((string)($inputBody['name'] ?? $_GET['name'] ?? ''));
if ($moleculeName === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Please provide a molecule name (e.g., ?name=aspirin).']);
    exit;
}

if (mb_strlen($moleculeName) > 80) {
    $moleculeName = mb_substr($moleculeName, 0, 80);
}
$skipCache = isset($_GET['refresh']) && $_GET['refresh'] === '1';

$aiOverrides = [
    'api_key' => $_SERVER['HTTP_X_AI_API_KEY'] ?? null,
    'api_url' => $_SERVER['HTTP_X_AI_API_URL'] ?? null,
    'model' => $_SERVER['HTTP_X_AI_MODEL'] ?? null,
    'provider' => $_SERVER['HTTP_X_AI_PROVIDER'] ?? null,
];

$response = mf_build_molecule_payload($moleculeName, $config, $aiOverrides, $skipCache);
echo json_encode($response, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
