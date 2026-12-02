<?php
/**
 * Payments.lk Hosted Checkout Creator
 * POST /api/create-checkout.php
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
  echo json_encode(['ok' => false, 'error' => 'Server payment config missing (api/config.php).']);
  exit;
}

$config = require $configPath;
require_once __DIR__ . '/pricing.php';

$rawInput = file_get_contents('php://input');
$payload  = json_decode($rawInput, true);
if (!is_array($payload)) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Invalid JSON request body.']);
  exit;
}

$pricing   = calculateBookingPricing($payload);
$amountLkr = (int)($pricing['amountLkr'] ?? 0);

if (!empty($pricing['isInspection']) || $amountLkr <= 0) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Selected package does not support online checkout.']);
  exit;
}

$secretKey = trim((string)($config['payments_lk_secret_key'] ?? ''));
$apiBase   = rtrim((string)($config['payments_lk_api_base'] ?? 'https://api.payments.lk/v1'), '/');
if ($secretKey === '') {
  http_response_code(500);
  echo json_encode(['ok' => false, 'error' => 'Payments.lk secret key is not configured.']);
  exit;
}

$formData = is_array($payload['formData'] ?? null) ? $payload['formData'] : [];
$scheme   = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host     = $_SERVER['HTTP_HOST'] ?? 'localhost';
$defaultOrigin = "$scheme://$host";

$rawOrigin = trim((string)($payload['origin'] ?? ''));
$origin    = (preg_match('#^https?://[a-zA-Z0-9.-]+(:\d+)?$#', $rawOrigin)) ? $rawOrigin : $defaultOrigin;

$reference   = 'SG-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
$amountCents = $amountLkr * 100;

$customer = [];
$custName  = trim((string)($formData['name'] ?? ''));
$custEmail = trim((string)($formData['email'] ?? ''));
$custPhone = trim((string)($formData['contact'] ?? ''));
if ($custName !== '')  $customer['name']  = $custName;
if ($custEmail !== '' && filter_var($custEmail, FILTER_VALIDATE_EMAIL)) $customer['email'] = $custEmail;
if ($custPhone !== '') $customer['phone'] = $custPhone;

$body = [
  'amountCents' => $amountCents,
  'description' => $pricing['description'],
  'reference'   => $reference,
  'successUrl'  => "$origin/?payment=success&ref=" . urlencode($reference),
  'cancelUrl'   => "$origin/?payment=cancelled&ref=" . urlencode($reference),
];
if (!empty($customer)) {
  $body['customer'] = $customer;
}

$ch = curl_init("$apiBase/checkouts");
curl_setopt_array($ch, [
  CURLOPT_POST           => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT        => 20,
  CURLOPT_HTTPHEADER     => [
    "Authorization: Bearer $secretKey",
    "Idempotency-Key: $reference",
    "Content-Type: application/json",
  ],
  CURLOPT_POSTFIELDS     => json_encode($body),
]);

$responseBody = curl_exec($ch);
$curlErr      = curl_error($ch);
$httpCode     = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($responseBody === false || $curlErr !== '') {
  http_response_code(502);
  echo json_encode(['ok' => false, 'error' => 'Failed to reach Payments.lk: ' . $curlErr]);
  exit;
}

$data = json_decode($responseBody, true);
if ($httpCode < 200 || $httpCode >= 300 || !is_array($data) || empty($data['url'])) {
  http_response_code($httpCode >= 400 ? $httpCode : 502);
  echo json_encode([
    'ok'    => false,
    'error' => $data['message'] ?? 'Unable to initialize Payments.lk checkout.',
  ]);
  exit;
}

echo json_encode([
  'ok'          => true,
  'checkoutId'  => $data['id'] ?? '',
  'checkoutUrl' => $data['url'],
  'reference'   => $reference,
  'amountLkr'   => $amountLkr,
  'mode'        => $data['mode'] ?? 'test',
]);
