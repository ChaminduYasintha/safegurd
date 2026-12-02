<?php
/**
 * Payments.lk Checkout Verification Endpoint
 * GET /api/verify-checkout.php?id=chk_...
 */

header('Content-Type: application/json; charset=UTF-8');

$checkoutId = trim((string)($_GET['id'] ?? ''));
if ($checkoutId === '' && $_SERVER['REQUEST_METHOD'] === 'POST') {
  $body = json_decode(file_get_contents('php://input'), true);
  if (is_array($body)) {
    $checkoutId = trim((string)($body['checkoutId'] ?? ''));
  }
}

if (!preg_match('/^chk_[a-zA-Z0-9_-]+$/', $checkoutId)) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Invalid checkout ID.']);
  exit;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => 'Server payment config missing.']);
  exit;
}

$config    = require $configPath;
$secretKey = trim((string)($config['payments_lk_secret_key'] ?? ''));
$apiBase   = rtrim((string)($config['payments_lk_api_base'] ?? 'https://api.payments.lk/v1'), '/');

$ch = curl_init("$apiBase/checkouts/" . urlencode($checkoutId));
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT        => 20,
  CURLOPT_HTTPHEADER     => [
    "Authorization: Bearer $secretKey",
  ],
]);

$responseBody = curl_exec($ch);
$curlErr      = curl_error($ch);
$httpCode     = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($responseBody === false || $curlErr !== '') {
  http_response_code(502);
  echo json_encode(['ok' => false, 'error' => 'Failed to verify payment with Payments.lk: ' . $curlErr]);
  exit;
}

$data = json_decode($responseBody, true);
if ($httpCode < 200 || $httpCode >= 300 || !is_array($data)) {
  http_response_code($httpCode >= 400 ? $httpCode : 502);
  echo json_encode([
    'ok'    => false,
    'error' => $data['message'] ?? 'Unable to verify checkout status.',
  ]);
  exit;
}

$payment     = is_array($data['payment'] ?? null) ? $data['payment'] : [];
$amountCents = (int)($payment['amountCents'] ?? 0);

echo json_encode([
  'ok'            => true,
  'checkoutId'    => $data['id'] ?? $checkoutId,
  'status'        => $data['status'] ?? '',
  'paymentStatus' => $payment['status'] ?? '',
  'paymentId'     => $payment['id'] ?? '',
  'amountLkr'     => $amountCents > 0 ? (int)round($amountCents / 100) : 0,
  'reference'     => $payment['reference'] ?? '',
  'mode'          => $data['mode'] ?? ($payment['mode'] ?? 'test'),
]);
