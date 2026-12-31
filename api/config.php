<?php
declare(strict_types=1);

/**
 * MolecuFlow Configuration
 * Reads optional settings from .env file in project root.
 * No paid keys are required — all 5 chemical/molecule APIs are free and public.
 */

function loadEnvFile(string $path): array {
    if (!is_file($path)) {
        return [];
    }
    $vars = [];
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return [];
    }
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $eqPos = strpos($trimmed, '=');
        if ($eqPos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $eqPos));
        $val = trim(substr($trimmed, $eqPos + 1));
        if ((str_starts_with($val, '"') && str_ends_with($val, '"')) ||
            (str_starts_with($val, "'") && str_ends_with($val, "'"))) {
            $val = substr($val, 1, -1);
        }
        $vars[$key] = $val;
    }
    return $vars;
}

$env = loadEnvFile(dirname(__DIR__) . DIRECTORY_SEPARATOR . '.env');

return [
    'app_name' => 'MolecuFlow',
    'timeout_seconds' => 22,
    'cache_ttl_seconds' => 1800,
    'cache_dir' => dirname(__DIR__) . DIRECTORY_SEPARATOR . 'cache',
    'data_dir' => dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data',
    'synced_file' => dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'molecules-synced.json',
    'sync_log_file' => dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'sync-log.json',
    'n8n_webhook_url' => $env['N8N_WEBHOOK_URL'] ?? getenv('N8N_WEBHOOK_URL') ?: 'http://localhost:5678/webhook/molecule-lookup',
    'sync_token' => $env['SYNC_TOKEN'] ?? getenv('SYNC_TOKEN') ?: '',
    'sync_delay_ms' => (int)($env['SYNC_DELAY_MS'] ?? getenv('SYNC_DELAY_MS') ?: 350),
    'user_agent' => 'MolecuFlow-Demo/1.0 (https://localhost/n8n-Demo-Work; educational demo)',
    // Optional OpenAI-compatible AI settings (leave empty to use built-in free demo synthesizer)
    'ai_api_url' => $env['AI_API_URL'] ?? getenv('AI_API_URL') ?: 'https://api.openai.com/v1/chat/completions',
    'ai_api_key' => $env['AI_API_KEY'] ?? getenv('AI_API_KEY') ?: '',
    'ai_model'   => $env['AI_MODEL']   ?? getenv('AI_MODEL')   ?: 'gpt-4o-mini',
    'ai_provider_label' => $env['AI_PROVIDER_LABEL'] ?? getenv('AI_PROVIDER_LABEL') ?: 'OpenAI',
];
