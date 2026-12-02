<?php
/**
 * Lightweight Zero-Dependency SMTP Mailer & Quotation HTML Builder
 * Supports Gmail SMTP (smtp.gmail.com:465 SSL or 587 TLS) and Hostinger SMTP.
 */

function smtpReadResponse($socket): string {
  $response = '';
  while ($line = fgets($socket, 515)) {
    $response .= $line;
    if (isset($line[3]) && $line[3] === ' ') {
      break;
    }
  }
  return $response;
}

function smtpSendCommand($socket, string $command, array $expectedCodes): void {
  if ($command !== '') {
    fwrite($socket, $command . "\r\n");
  }
  $response = smtpReadResponse($socket);
  $code     = (int)substr($response, 0, 3);
  if (!in_array($code, $expectedCodes, true)) {
    throw new RuntimeException("SMTP error ($code): " . trim($response));
  }
}

function sendSmtpEmail(array $config, string $toEmail, string $subject, string $htmlBody, ?string $replyTo = null): void {
  $host       = trim((string)($config['smtp_host'] ?? ''));
  $port       = (int)($config['smtp_port'] ?? 465);
  $encryption = strtolower(trim((string)($config['smtp_encryption'] ?? 'ssl')));
  $user       = trim((string)($config['smtp_user'] ?? ''));
  $pass       = (string)($config['smtp_pass'] ?? '');
  $fromEmail  = trim((string)($config['from_email'] ?? $user));
  $fromName   = trim((string)($config['from_name'] ?? 'Safeguard Cleaning Services'));

  if ($host === '' || $user === '' || $pass === '') {
    throw new RuntimeException('SMTP credentials are not configured.');
  }

  $transport = $encryption === 'ssl' ? "ssl://$host:$port" : "tcp://$host:$port";
  $context   = stream_context_create([
    'ssl' => [
      'verify_peer'       => true,
      'verify_peer_name'  => true,
      'allow_self_signed' => false,
    ],
  ]);

  $socket = @stream_socket_client($transport, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
  if (!$socket) {
    throw new RuntimeException("Unable to connect to SMTP server $transport ($errno: $errstr)");
  }

  stream_set_timeout($socket, 15);

  try {
    smtpSendCommand($socket, '', [220]);
    $ehloHost = $_SERVER['SERVER_NAME'] ?? 'localhost';
    smtpSendCommand($socket, "EHLO $ehloHost", [250]);

    if ($encryption === 'tls') {
      smtpSendCommand($socket, 'STARTTLS', [220]);
      if (!@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
        throw new RuntimeException('Failed to establish STARTTLS encryption.');
      }
      smtpSendCommand($socket, "EHLO $ehloHost", [250]);
    }

    smtpSendCommand($socket, 'AUTH LOGIN', [334]);
    smtpSendCommand($socket, base64_encode($user), [334]);
    smtpSendCommand($socket, base64_encode($pass), [235]);

    smtpSendCommand($socket, "MAIL FROM:<$fromEmail>", [250]);
    smtpSendCommand($socket, "RCPT TO:<$toEmail>", [250, 251]);
    smtpSendCommand($socket, 'DATA', [354]);

    $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $encodedFrom    = '=?UTF-8?B?' . base64_encode($fromName) . '?= <' . $fromEmail . '>';

    $headers = [
      "Date: " . date('r'),
      "From: $encodedFrom",
      "To: <$toEmail>",
      "Subject: $encodedSubject",
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
    ];
    if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
      $headers[] = "Reply-To: <$replyTo>";
    }

    $bodyChunked = rtrim(chunk_split(base64_encode($htmlBody)));
    $message     = implode("\r\n", $headers) . "\r\n\r\n" . $bodyChunked . "\r\n.";

    fwrite($socket, $message . "\r\n");
    smtpSendCommand($socket, '', [250]);
    smtpSendCommand($socket, 'QUIT', [221, 250]);
  } finally {
    fclose($socket);
  }
}

function h($value): string {
  return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function buildQuotationEmailHtml(array $payload, array $pricing, bool $isAdmin, array $paymentMeta = []): string {
  $category     = ucfirst(strtolower((string)($payload['category'] ?? 'Residential')));
  $formData     = is_array($payload['formData'] ?? null) ? $payload['formData'] : [];
  $userLocation = is_array($payload['userLocation'] ?? null) ? $payload['userLocation'] : [];

  $name         = trim((string)($formData['name'] ?? 'Valued Customer'));
  $phone        = trim((string)($formData['contact'] ?? '-'));
  $email        = trim((string)($formData['email'] ?? '-'));
  $company      = trim((string)($formData['companyName'] ?? ''));
  $role         = trim((string)($formData['role'] ?? ''));
  $date         = trim((string)($formData['date'] ?? ''));
  $time         = trim((string)($formData['startTime'] ?? ($formData['time'] ?? '')));
  $day          = trim((string)($formData['day'] ?? ''));
  $propDetails  = trim((string)($formData['propertyDetails'] ?? ''));
  $instructions = trim((string)($formData['instructions'] ?? ''));

  $locName  = trim((string)($userLocation['address'] ?? ($userLocation['name'] ?? '-')));
  $district = trim((string)($userLocation['district'] ?? ''));
  $province = trim((string)($userLocation['province'] ?? ''));

  $isPaid      = !empty($paymentMeta['paid']);
  $paymentRef  = trim((string)($paymentMeta['reference'] ?? ''));
  $paymentId   = trim((string)($paymentMeta['paymentId'] ?? ''));
  $paymentMode = trim((string)($paymentMeta['mode'] ?? ''));

  $badgeBg    = $isPaid ? '#dcfce7' : '#e0f2fe';
  $badgeColor = $isPaid ? '#166534' : '#075985';
  $badgeText  = $isPaid
    ? ('PAYMENT CONFIRMED' . ($paymentMode === 'test' ? ' (SANDBOX)' : ''))
    : ($pricing['isInspection'] ? 'SITE INSPECTION REQUEST' : 'QUOTATION SUMMARY');

  $heading = $isAdmin
    ? ($isPaid ? 'New Paid Booking Received' : 'New Quotation / Booking Request')
    : ($isPaid ? 'Thank You! Your Booking Payment Is Confirmed' : 'Your Safeguard Cleaning Quotation');

  $intro = $isAdmin
    ? 'A customer has submitted a booking request via the Safeguard website.'
    : ($isPaid
        ? 'Thank you for booking with Safeguard Cleaning Services. Below is your official payment receipt and booking summary.'
        : 'Thank you for choosing Safeguard Cleaning Services. Here is a copy of your quotation & booking request.');

  $rowsHtml = '';
  $addRow = function (string $label, string $value) use (&$rowsHtml) {
    if ($value === '') return;
    $rowsHtml .= '<tr>'
      . '<td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:40%;">' . h($label) . '</td>'
      . '<td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;">' . h($value) . '</td>'
      . '</tr>';
  };

  if ($paymentRef !== '') $addRow('Booking Reference', $paymentRef);
  if ($paymentId !== '')  $addRow('Payment ID', $paymentId);
  $addRow('Client Type', $category);
  $addRow('Service Package', (string)$pricing['title']);
  if ($company !== '') $addRow('Company Name', $company);
  $addRow($role !== '' ? 'Authorized Person' : 'Customer Name', $role !== '' ? "$name ($role)" : $name);
  $addRow('Contact Number', $phone);
  $addRow('Email Address', $email);
  $addRow('Service Location', $locName);
  if ($district !== '') {
    $addRow('District / Province', $district . ($province !== '' ? " ($province)" : ''));
  }
  if ($date !== '') {
    $dateStr = $date . ($time !== '' ? " at $time" : '') . ($day !== '' ? " ($day)" : '');
    $addRow($pricing['isInspection'] ? 'Inspection Date' : 'Cleaning Date', $dateStr);
  }
  if ($propDetails !== '')  $addRow('Property / Premises', $propDetails);
  if ($instructions !== '') $addRow('Scope / Instructions', $instructions);

  $pricingHtml = '';
  if (!empty($pricing['isInspection'])) {
    $pricingHtml = '<div style="margin-top:18px;padding:14px 16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;color:#075985;font-size:13px;font-weight:600;">'
      . 'A site inspection is compulsory before providing a final quotation. Our team will contact you shortly.'
      . '</div>';
  } elseif (!empty($pricing['isLongTerm'])) {
    $pricingHtml = '<div style="margin-top:18px;padding:16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;">'
      . '<div style="font-size:12px;color:#64748b;font-weight:700;text-transform:uppercase;">Contract Rate</div>'
      . '<div style="font-size:22px;color:#0369a1;font-weight:800;margin-top:4px;">LKR ' . number_format((int)$pricing['amountLkr']) . ' / month</div>'
      . '<div style="font-size:12px;color:#475569;margin-top:4px;">' . h($pricing['frequency']) . ' &middot; ' . h($pricing['times']) . ' &middot; ' . h($pricing['distanceCat']) . '</div>'
      . '</div>';
  } elseif ((int)$pricing['amountLkr'] > 0) {
    $breakdownRows = '<tr>'
      . '<td style="padding:6px 0;color:#334155;font-size:13px;">Cleaners (' . (int)$pricing['cleanersCount'] . ' &times; LKR ' . number_format((int)$pricing['ratePerCleaner']) . ')</td>'
      . '<td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:700;text-align:right;">LKR ' . number_format((int)$pricing['cleanerTotal']) . '</td>'
      . '</tr>';

    foreach ($pricing['selectedEquipment'] as $eq) {
      $breakdownRows .= '<tr>'
        . '<td style="padding:6px 0;color:#334155;font-size:13px;">' . h($eq['name']) . ' (&times;' . (int)$eq['count'] . ' &times; LKR ' . number_format((int)$eq['unitPrice']) . ')</td>'
        . '<td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:700;text-align:right;">+ LKR ' . number_format((int)$eq['subtotal']) . '</td>'
        . '</tr>';
    }

    $breakdownRows .= '<tr>'
      . '<td style="padding:6px 0;color:#334155;font-size:13px;">Transport Fee</td>'
      . '<td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:700;text-align:right;">+ LKR ' . number_format((int)$pricing['totalTransportRate']) . '</td>'
      . '</tr>';

    $breakdownRows .= '<tr>'
      . '<td style="padding:6px 0;color:#64748b;font-size:13px;border-top:1px solid #e2e8f0;padding-top:8px;">Service Fee</td>'
      . '<td style="padding:6px 0;color:#334155;font-size:13px;font-weight:600;text-align:right;border-top:1px solid #e2e8f0;padding-top:8px;">+ LKR ' . number_format((int)$pricing['serviceFee']) . '</td>'
      . '</tr>';

    $pricingHtml = '<div style="margin-top:18px;padding:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;">'
      . '<div style="font-size:11px;font-weight:800;color:#0369a1;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:10px;">Price Breakdown</div>'
      . '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' . $breakdownRows . '</table>'
      . '<div style="margin-top:12px;padding-top:12px;border-top:2px solid #7dd3fc;display:flex;justify-content:space-between;align-items:center;">'
      . '<span style="font-size:14px;font-weight:800;color:#0f172a;">Total Quotation</span>'
      . '<span style="font-size:20px;font-weight:900;color:#0369a1;float:right;">LKR ' . number_format((int)$pricing['amountLkr']) . '</span>'
      . '</div>'
      . '</div>';
  }

  return '<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">'
    . '<div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">'
    . '<div style="background:#0c1929;padding:22px 24px;color:#ffffff;">'
    . '<div style="font-size:18px;font-weight:800;letter-spacing:0.02em;">Safeguard Cleaning Services (Pvt) Ltd</div>'
    . '<div style="font-size:12px;color:#94a3b8;margin-top:4px;">14/1/A, Kandy Road, Kadawatha &middot; +94 71 156 9849</div>'
    . '</div>'
    . '<div style="padding:24px;">'
    . '<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:' . $badgeBg . ';color:' . $badgeColor . ';">' . h($badgeText) . '</span>'
    . '<h2 style="margin:12px 0 6px;font-size:20px;color:#0f172a;">' . h($heading) . '</h2>'
    . '<p style="margin:0 0 18px;font-size:13px;color:#475569;line-height:1.5;">' . h($intro) . '</p>'
    . '<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">' . $rowsHtml . '</table>'
    . $pricingHtml
    . '<p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.5;">Need assistance? Reply to this email or contact us on WhatsApp at <strong>+94 71 156 9849</strong>.</p>'
    . '</div>'
    . '</div>'
    . '</body></html>';
}

function dispatchQuotationEmails(array $config, array $payload, array $pricing, array $paymentMeta = []): array {
  $smtpPass = trim((string)($config['smtp_pass'] ?? ''));
  if ($smtpPass === '') {
    return [
      'sent'    => false,
      'skipped' => true,
      'message' => 'SMTP password not configured in api/config.php.',
    ];
  }

  $formData      = is_array($payload['formData'] ?? null) ? $payload['formData'] : [];
  $customerEmail = trim((string)($formData['email'] ?? ''));
  $customerName  = trim((string)($formData['name'] ?? 'Customer'));
  $adminEmail    = trim((string)($config['admin_email'] ?? ''));
  $isPaid        = !empty($paymentMeta['paid']);
  $ref           = trim((string)($paymentMeta['reference'] ?? ''));
  $refLabel      = $ref !== '' ? " [$ref]" : '';

  $sentTo = [];
  $errors = [];

  if ($adminEmail !== '' && filter_var($adminEmail, FILTER_VALIDATE_EMAIL)) {
    try {
      $adminSubject = ($isPaid ? 'Paid Booking Confirmed' : 'New Quotation Request')
        . "$refLabel - $customerName (" . $pricing['title'] . ')';
      $adminHtml = buildQuotationEmailHtml($payload, $pricing, true, $paymentMeta);
      sendSmtpEmail(
        $config,
        $adminEmail,
        $adminSubject,
        $adminHtml,
        filter_var($customerEmail, FILTER_VALIDATE_EMAIL) ? $customerEmail : null
      );
      $sentTo[] = 'admin';
    } catch (Throwable $e) {
      $errors[] = 'Admin email failed: ' . $e->getMessage();
    }
  }

  if ($customerEmail !== '' && filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
    try {
      $custSubject = ($isPaid ? 'Payment Receipt & Booking Confirmation' : 'Your Quotation Summary')
        . "$refLabel - Safeguard Cleaning Services";
      $custHtml = buildQuotationEmailHtml($payload, $pricing, false, $paymentMeta);
      sendSmtpEmail($config, $customerEmail, $custSubject, $custHtml, $adminEmail ?: null);
      $sentTo[] = 'customer';
    } catch (Throwable $e) {
      $errors[] = 'Customer email failed: ' . $e->getMessage();
    }
  }

  return [
    'sent'    => count($sentTo) > 0,
    'skipped' => false,
    'sentTo'  => $sentTo,
    'errors'  => $errors,
  ];
}
