<?php
/**
 * Contact Us Email Dispatcher
 * POST /api/send-contact.php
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
require_once __DIR__ . '/mailer.php';

$payload = json_decode(file_get_contents('php://input'), true);
if (!is_array($payload)) {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Invalid JSON request body.']);
  exit;
}

$name    = trim((string)($payload['name'] ?? ''));
$phone   = trim((string)($payload['phone'] ?? ''));
$message = trim((string)($payload['message'] ?? ''));

if ($name === '' || $phone === '' || $message === '') {
  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'Name, phone, and message are required.']);
  exit;
}

$emailResult = dispatchContactEmail($config, $payload);

echo json_encode([
  'ok'      => true,
  'sent'    => $emailResult['sent'] ?? false,
  'skipped' => $emailResult['skipped'] ?? false,
  'sentTo'  => $emailResult['sentTo'] ?? [],
  'errors'  => $emailResult['errors'] ?? [],
  'message' => $emailResult['message'] ?? null,
]);
