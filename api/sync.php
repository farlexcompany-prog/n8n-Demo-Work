<?php
declare(strict_types=1);

/**
 * MolecuFlow — Molecule Catalog Data Sync Script (CLI + HTTP + n8n Schedule Ready)
 *
 * Fetches featured (or custom) molecules from all 5 free international APIs
 * (or through your running n8n webhook), refreshes individual cache entries,
 * saves the unified catalog to data/molecules-synced.json, and records run
 * history in data/sync-log.json.
 *
 * CLI usage (Cron / Windows Task Scheduler):
 *   php api/sync.php
 *   php api/sync.php --molecules=aspirin,metformin,sildenafil
 *   php api/sync.php --engine=n8n --webhook=http://localhost:5678/webhook/molecule-lookup
 *   php api/sync.php --only-missing
 *   php api/sync.php --replace
 *   php api/sync.php --dry-run
 *
 * HTTP usage (XAMPP / n8n Schedule Trigger -> HTTP Request node):
 *   GET  http://localhost/n8n-Demo-Work/api/sync.php
 *   POST http://localhost/n8n-Demo-Work/api/sync.php
 *        JSON body: { "molecules": ["aspirin","sildenafil"], "engine": "php", "replace": false }
 *
 * Optional .env protection:
 *   Set SYNC_TOKEN=your-secret in .env to require X-Sync-Token header (or ?token=...) on HTTP calls.
 */

$isCli = (PHP_SAPI === 'cli');
$config = require __DIR__ . '/config.php';
require __DIR__ . '/lib.php';

if (!$isCli) {
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-Sync-Token, X-AI-Api-Key, X-AI-Api-Url, X-AI-Model, X-AI-Provider');

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }

    // Optional token check when SYNC_TOKEN is set in .env
    if ($config['sync_token'] !== '') {
        $provided = (string)($_SERVER['HTTP_X_SYNC_TOKEN'] ?? $_GET['token'] ?? '');
        if (!hash_equals($config['sync_token'], $provided)) {
            http_response_code(401);
            echo json_encode(['ok' => false, 'error' => 'Unauthorized: invalid or missing SYNC_TOKEN.']);
            exit;
        }
    }
}

// Allow longer execution time for multi-molecule batches
@set_time_limit(240);

// ---- Parse inputs (CLI flags or HTTP GET/POST JSON) ----
$opts = [];
$httpBody = [];
if ($isCli) {
    $opts = getopt('', ['molecules:', 'engine:', 'webhook:', 'delay:', 'replace', 'only-missing', 'dry-run', 'help']);
    if (isset($opts['help'])) {
        echo "MolecuFlow Molecule Sync Script\n"
           . "Usage:\n"
           . "  php api/sync.php [options]\n\n"
           . "Options:\n"
           . "  --molecules=a,b,c    Comma-separated list (default: 8 featured molecules)\n"
           . "  --engine=php|n8n     Sync via direct PHP 5-API bridge or active n8n webhook\n"
           . "  --webhook=URL        Custom n8n webhook URL (used with --engine=n8n)\n"
           . "  --delay=MS           Polite delay between molecules in ms (default: {$config['sync_delay_ms']})\n"
           . "  --only-missing       Skip molecules already present in data/molecules-synced.json\n"
           . "  --replace            Replace entire synced catalog instead of merging\n"
           . "  --dry-run            Show what would be synced without calling APIs or writing files\n";
        exit(0);
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $httpBody = $decoded;
        }
    }
}

$engineRaw = strtolower(trim((string)($opts['engine'] ?? $httpBody['engine'] ?? $_GET['engine'] ?? 'php')));
$engine = ($engineRaw === 'n8n') ? 'n8n' : 'php';

$webhookUrl = trim((string)($opts['webhook'] ?? $httpBody['webhook_url'] ?? $_GET['webhook_url'] ?? $config['n8n_webhook_url']));

$delayMs = isset($opts['delay'])
    ? (int)$opts['delay']
    : (int)($httpBody['delay_ms'] ?? $_GET['delay_ms'] ?? $config['sync_delay_ms']);
$delayMs = max(0, min(5000, $delayMs));

$replace = isset($opts['replace'])
    || !empty($httpBody['replace'])
    || (isset($_GET['replace']) && $_GET['replace'] === '1');

$onlyMissing = isset($opts['only-missing'])
    || !empty($httpBody['only_missing'])
    || (isset($_GET['only_missing']) && $_GET['only_missing'] === '1');

$dryRun = isset($opts['dry-run'])
    || !empty($httpBody['dry_run'])
    || (isset($_GET['dry_run']) && $_GET['dry_run'] === '1');

// Resolve molecule list
$moleculesInput = $opts['molecules'] ?? $httpBody['molecules'] ?? $_GET['molecules'] ?? null;
$targetNames = [];
if (is_array($moleculesInput)) {
    foreach ($moleculesInput as $item) {
        $clean = trim((string)$item);
        if ($clean !== '') {
            $targetNames[] = mb_substr($clean, 0, 80);
        }
    }
} elseif (is_string($moleculesInput) && trim($moleculesInput) !== '') {
    foreach (explode(',', $moleculesInput) as $part) {
        $clean = trim($part);
        if ($clean !== '') {
            $targetNames[] = mb_substr($clean, 0, 80);
        }
    }
}
if (empty($targetNames)) {
    $targetNames = array_column(mf_featured_molecules(), 'name');
}

// Deduplicate while preserving order
$seen = [];
$uniqueNames = [];
foreach ($targetNames as $name) {
    $k = strtolower($name);
    if (!isset($seen[$k])) {
        $seen[$k] = true;
        $uniqueNames[] = $name;
    }
}
$targetNames = $uniqueNames;

// Safety cap for HTTP requests so accidental huge batches don't hang PHP/APIs
$maxBatch = $isCli ? 100 : 25;
if (count($targetNames) > $maxBatch) {
    $targetNames = array_slice($targetNames, 0, $maxBatch);
}

$aiOverrides = [];
if (!$isCli) {
    $aiOverrides = [
        'api_key' => $_SERVER['HTTP_X_AI_API_KEY'] ?? ($httpBody['ai_config']['api_key'] ?? null),
        'api_url' => $_SERVER['HTTP_X_AI_API_URL'] ?? ($httpBody['ai_config']['api_url'] ?? null),
        'model' => $_SERVER['HTTP_X_AI_MODEL'] ?? ($httpBody['ai_config']['model'] ?? null),
        'provider' => $_SERVER['HTTP_X_AI_PROVIDER'] ?? ($httpBody['ai_config']['provider'] ?? null),
    ];
}

// Load existing synced catalog so partial syncs merge cleanly
$existingData = mf_read_synced_catalog($config);
$existingMap = [];
if (!$replace && is_array($existingData['molecules'] ?? null)) {
    foreach ($existingData['molecules'] as $entry) {
        $key = strtolower(trim((string)($entry['molecule']['query'] ?? $entry['molecule']['name'] ?? '')));
        if ($key !== '') {
            $existingMap[$key] = $entry;
        }
    }
}

if ($onlyMissing && !empty($existingMap)) {
    $targetNames = array_values(array_filter(
        $targetNames,
        static fn(string $n): bool => !isset($existingMap[strtolower($n)])
    ));
}

if ($dryRun) {
    $plan = [
        'ok' => true,
        'dry_run' => true,
        'engine' => $engine,
        'webhook_url' => $engine === 'n8n' ? $webhookUrl : null,
        'target_file' => 'data/molecules-synced.json',
        'replace' => $replace,
        'delay_ms' => $delayMs,
        'count' => count($targetNames),
        'molecules' => $targetNames,
    ];
    if ($isCli) {
        echo "Dry run — would sync " . count($targetNames) . " molecule(s) via {$engine}: " . implode(', ', $targetNames) . PHP_EOL;
    } else {
        echo json_encode($plan, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
    exit(0);
}

// ---- Execute batch sync ----
$runStart = microtime(true);
$results = [];
$mergedMap = $existingMap;
$succeeded = 0;
$failed = 0;

if ($isCli) {
    echo "=== MolecuFlow Sync Started (" . gmdate('Y-m-d H:i:s') . " UTC) ===\n";
    echo "Engine: " . ($engine === 'n8n' ? "n8n Webhook ({$webhookUrl})" : 'PHP 5-API Bridge') . "\n";
    echo "Molecules (" . count($targetNames) . "): " . implode(', ', $targetNames) . "\n\n";
}

$totalTargets = count($targetNames);
foreach ($targetNames as $idx => $name) {
    $stepStart = microtime(true);
    if ($engine === 'n8n') {
        $payload = mf_call_n8n_webhook($webhookUrl, $name, $aiOverrides, 30);
    } else {
        $payload = mf_build_molecule_payload($name, $config, $aiOverrides, true);
    }
    $elapsedMs = (int)round((microtime(true) - $stepStart) * 1000);

    $ok = !empty($payload['ok']) && isset($payload['molecule']);
    if ($ok) {
        $succeeded++;
        $payload['meta']['synced_at'] = gmdate('c');
        $payload['meta']['sync_engine'] = $engine;
        $key = strtolower(trim((string)($payload['molecule']['query'] ?? $name)));
        $mergedMap[$key] = $payload;

        // Also cache individually when synced from n8n without a custom browser key
        if ($engine === 'n8n' && empty($aiOverrides['api_key'])) {
            mf_save_cache($name, $payload, $config);
        }

        $formula = $payload['molecule']['formula'] ?? 'N/A';
        $activeSrc = $payload['meta']['active_sources_count'] ?? 0;
        $results[] = [
            'query' => $name,
            'name' => $payload['molecule']['name'] ?? $name,
            'formula' => $formula,
            'status' => 'ok',
            'active_sources' => $activeSrc,
            'latency_ms' => $elapsedMs,
        ];
        if ($isCli) {
            echo sprintf("[%d/%d] OK    %-15s %-12s %d/5 sources (%d ms)\n", $idx + 1, $totalTargets, $name, $formula, $activeSrc, $elapsedMs);
        }
    } else {
        $failed++;
        $errMsg = (string)($payload['error'] ?? '');
        if ($errMsg === '' && !empty($payload['sources_status']) && is_array($payload['sources_status'])) {
            $srcErrs = [];
            foreach ($payload['sources_status'] as $st) {
                if (!empty($st['error'])) {
                    $srcErrs[] = ($st['id'] ?? 'src') . ': ' . $st['error'];
                }
            }
            if (!empty($srcErrs)) {
                $errMsg = implode(' | ', array_slice($srcErrs, 0, 3));
            }
        }
        if ($errMsg === '') {
            $errMsg = 'No matching chemical records found';
        }
        $results[] = [
            'query' => $name,
            'name' => $name,
            'status' => 'error',
            'error' => $errMsg,
            'latency_ms' => $elapsedMs,
        ];
        if ($isCli) {
            echo sprintf("[%d/%d] FAIL  %-15s %s (%d ms)\n", $idx + 1, $totalTargets, $name, $errMsg, $elapsedMs);
        }
    }

    // Polite rate-limit spacing between molecules
    if ($delayMs > 0 && $idx < $totalTargets - 1) {
        usleep($delayMs * 1000);
    }
}

// Keep featured order first, then any custom synced molecules
$orderedMolecules = [];
$featuredOrder = array_column(mf_featured_molecules(), 'name');
foreach ($featuredOrder as $fName) {
    if (isset($mergedMap[$fName])) {
        $orderedMolecules[] = $mergedMap[$fName];
        unset($mergedMap[$fName]);
    }
}
foreach ($mergedMap as $extra) {
    $orderedMolecules[] = $extra;
}

$totalDurationMs = (int)round((microtime(true) - $runStart) * 1000);
$syncedAt = gmdate('c');

$snapshot = [
    'ok' => $succeeded > 0 || ($totalTargets === 0 && !empty($orderedMolecules)),
    'synced_at' => $syncedAt,
    'engine' => $engine === 'n8n' ? 'n8n-webhook-live' : 'php-5api-bridge',
    'total' => count($orderedMolecules),
    'requested' => $totalTargets,
    'succeeded' => $succeeded,
    'failed' => $failed,
    'duration_ms' => $totalDurationMs,
    'molecules' => $orderedMolecules,
];

$wroteFile = false;
if ($succeeded > 0 || $replace) {
    $wroteFile = mf_write_json_atomic($config['synced_file'], $snapshot);
    $saved = $wroteFile;
} else {
    // Do not overwrite or create an empty synced catalog when every call failed
    $saved = is_file($config['synced_file']) && !empty($existingData['molecules']);
}

// Append compact run history (last 10 sync runs)
$history = [];
if (is_file($config['sync_log_file'])) {
    $prev = json_decode((string)file_get_contents($config['sync_log_file']), true);
    if (is_array($prev)) {
        $history = $prev;
    }
}
array_unshift($history, [
    'synced_at' => $syncedAt,
    'trigger' => $isCli ? 'cli' : 'http',
    'engine' => $snapshot['engine'],
    'requested' => $totalTargets,
    'succeeded' => $succeeded,
    'failed' => $failed,
    'duration_ms' => $totalDurationMs,
    'results' => $results,
]);
$history = array_slice($history, 0, 10);
mf_write_json_atomic($config['sync_log_file'], $history);

$summary = [
    'ok' => $saved && ($failed === 0 || $succeeded > 0 || $totalTargets === 0),
    'synced_at' => $syncedAt,
    'engine' => $snapshot['engine'],
    'file' => 'data/molecules-synced.json',
    'saved' => $saved,
    'catalog_total' => count($orderedMolecules),
    'requested' => $totalTargets,
    'succeeded' => $succeeded,
    'failed' => $failed,
    'duration_ms' => $totalDurationMs,
    'results' => $results,
];

if ($isCli) {
    echo "\n=== Sync Complete ===\n";
    echo "Succeeded: {$succeeded}/{$totalTargets} | Failed: {$failed} | Catalog Total: " . count($orderedMolecules) . " | Duration: {$totalDurationMs} ms\n";
    if ($wroteFile) {
        echo "Saved to: {$config['synced_file']}\n";
    } elseif ($saved) {
        echo "Kept existing catalog: {$config['synced_file']} (no new molecules synced)\n";
    } else {
        echo "Saved to: NOT SAVED (0 molecules succeeded)\n";
    }
    if ($engine === 'n8n' && $failed === $totalTargets && $totalTargets > 0) {
        echo "Tip: Start n8n first with 'docker compose up -d', open http://localhost:5678, import n8n/workflows/molecule-pipeline.json, and toggle it Active.\n";
    }
    exit($saved && ($succeeded > 0 || $totalTargets === 0) ? 0 : 1);
}

if (!$saved) {
    http_response_code(500);
}
echo json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
