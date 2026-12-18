<?php
/**
 * Quotation & Receipt Email Dispatcher
 * POST /api/send-quotation.php
 */

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['ok' => false, 'error' => 'Method not allowed']);
  exit;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => 'Server config missing.']);
  exit;
}

$config = require $configPath;
require_once __DIR__ . '/pricing.php';
require_once __DIR__ . '/mailer.php';

$payload = json_decode(file_get_contents('php://input'), true);
if (!is_array($payload)) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Invalid JSON request body.']);
  exit;
}

$pricing     = calculateBookingPricing($payload);
$paymentMeta = is_array($payload['paymentMeta'] ?? null) ? $payload['paymentMeta'] : [];
$emailResult = dispatchQuotationEmails($config, $payload, $pricing, $paymentMeta);

echo json_encode([
  'ok'          => true,
  'sent'        => $emailResult['sent'] ?? false,
  'skipped'     => $emailResult['skipped'] ?? false,
  'sentTo'      => $emailResult['sentTo'] ?? [],
  'errors'      => $emailResult['errors'] ?? [],
  'quoteRef'    => $emailResult['quoteRef'] ?? null,
  'pdfAttached' => $emailResult['pdfAttached'] ?? false,
  'message'     => $emailResult['message'] ?? null,
]);
