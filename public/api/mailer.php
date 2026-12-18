<?php
/**
 * Lightweight Zero-Dependency SMTP Mailer & Quotation HTML Builder
 * Supports Gmail SMTP (smtp.gmail.com:465 SSL or 587 TLS) and Hostinger SMTP.
 */

require_once __DIR__ . '/pdf-generator.php';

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

function smtpWriteAll($socket, string $data): void {
  $total   = strlen($data);
  $written = 0;
  while ($written < $total) {
    $chunk = substr($data, $written, 8192);
    $bytes = @fwrite($socket, $chunk);
    if ($bytes === false || $bytes === 0) {
      $meta = stream_get_meta_data($socket);
      if (!empty($meta['timed_out'])) {
        throw new RuntimeException('SMTP socket timed out while sending data.');
      }
      throw new RuntimeException("SMTP write failed after $written of $total bytes.");
    }
    $written += $bytes;
  }
  @fflush($socket);
}

function smtpSendCommand($socket, string $command, array $expectedCodes): void {
  if ($command !== '') {
    smtpWriteAll($socket, $command . "\r\n");
  }
  $response = smtpReadResponse($socket);
  $code     = (int)substr($response, 0, 3);
  if (!in_array($code, $expectedCodes, true)) {
    throw new RuntimeException("SMTP error ($code): " . trim($response));
  }
}

function sendSmtpEmail(array $config, string $toEmail, string $subject, string $htmlBody, ?string $replyTo = null, array $attachments = []): void {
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

  if (($encryption === 'tls' || $encryption === 'ssl') && !extension_loaded('openssl')) {
    throw new RuntimeException('PHP OpenSSL extension is not enabled (required for SMTP TLS/SSL).');
  }

  $transport = $encryption === 'ssl' ? "ssl://$host:$port" : "tcp://$host:$port";
  $context   = stream_context_create([
    'ssl' => [
      'peer_name'         => $host,
      'verify_peer'       => true,
      'verify_peer_name'  => true,
      'allow_self_signed' => false,
    ],
  ]);

  $socket = @stream_socket_client($transport, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
  if (!$socket) {
    throw new RuntimeException("Unable to connect to SMTP server $transport ($errno: $errstr)");
  }

  stream_set_timeout($socket, 30);

  try {
    smtpSendCommand($socket, '', [220]);
    $ehloHost = $_SERVER['SERVER_NAME'] ?? 'localhost';
    smtpSendCommand($socket, "EHLO $ehloHost", [250]);

    if ($encryption === 'tls') {
      smtpSendCommand($socket, 'STARTTLS', [220]);
      $cryptoMethod = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT
        | (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT') ? STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT : 0);
      error_clear_last();
      if (!@stream_socket_enable_crypto($socket, true, $cryptoMethod)) {
        $lastErr = error_get_last();
        $detail  = !empty($lastErr['message']) ? ' (' . $lastErr['message'] . ')' : '';
        throw new RuntimeException('Failed to establish STARTTLS encryption.' . $detail);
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
    ];
    if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
      $headers[] = "Reply-To: <$replyTo>";
    }

    $bodyChunked = rtrim(chunk_split(base64_encode($htmlBody)));

    if (count($attachments) === 0) {
      $headers[] = "Content-Type: text/html; charset=UTF-8";
      $headers[] = "Content-Transfer-Encoding: base64";
      $message   = implode("\r\n", $headers) . "\r\n\r\n" . $bodyChunked . "\r\n.";
    } else {
      $boundary  = '=_Safeguard_' . bin2hex(random_bytes(12));
      $headers[] = "Content-Type: multipart/mixed; boundary=\"$boundary\"";

      $parts   = [];
      $parts[] = "--$boundary\r\n"
        . "Content-Type: text/html; charset=UTF-8\r\n"
        . "Content-Transfer-Encoding: base64\r\n\r\n"
        . $bodyChunked;

      foreach ($attachments as $att) {
        $attName    = preg_replace('/[^A-Za-z0-9._-]/', '_', (string)($att['filename'] ?? 'quotation.pdf'));
        $attType    = (string)($att['contentType'] ?? 'application/pdf');
        $attContent = (string)($att['content'] ?? '');
        if ($attContent === '') continue;

        $parts[] = "--$boundary\r\n"
          . "Content-Type: $attType; name=\"$attName\"\r\n"
          . "Content-Transfer-Encoding: base64\r\n"
          . "Content-Disposition: attachment; filename=\"$attName\"\r\n\r\n"
          . rtrim(chunk_split(base64_encode($attContent)));
      }

      $message = implode("\r\n", $headers) . "\r\n\r\n"
        . implode("\r\n", $parts) . "\r\n--$boundary--\r\n.";
    }

    smtpWriteAll($socket, $message . "\r\n");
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

  $address  = trim((string)($formData['address'] ?? ($userLocation['address'] ?? ($userLocation['name'] ?? ''))));
  $district = trim((string)($userLocation['district'] ?? ''));
  $province = trim((string)($userLocation['province'] ?? ($formData['province'] ?? '')));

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
      . '<td class="detail-label" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:38%;vertical-align:top;">' . h($label) . '</td>'
      . '<td class="detail-value" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;vertical-align:top;word-break:break-word;">' . h($value) . '</td>'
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
  if ($province !== '' && $district !== '') {
    $addRow('District / Province', "$district ($province)");
  } elseif ($province !== '') {
    $addRow('Province', $province);
  } elseif ($district !== '') {
    $addRow('District', $district);
  }
  if ($address !== '' && $address !== $province) {
    $addRow('Service Address', $address);
  }
  if ($date !== '') {
    $dateStr = $date . ($time !== '' ? " at $time" : '') . ($day !== '' ? " ($day)" : '');
    $addRow($pricing['isInspection'] ? 'Inspection Date' : 'Cleaning Date', $dateStr);
  }
  if ($propDetails !== '')  $addRow('Property / Premises', $propDetails);
  if ($instructions !== '') $addRow('Scope / Instructions', $instructions);

  $pricingHtml = '';
  if (!empty($pricing['isInspection'])) {
    $pricingHtml = '<div style="margin-top:18px;padding:14px 16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;color:#075985;font-size:13px;font-weight:600;line-height:1.5;">'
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
      . '<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">Cleaners (' . (int)$pricing['cleanersCount'] . ' &times; LKR ' . number_format((int)$pricing['ratePerCleaner']) . ')</td>'
      . '<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">LKR ' . number_format((int)$pricing['cleanerTotal']) . '</td>'
      . '</tr>';

    foreach ($pricing['selectedEquipment'] as $eq) {
      $breakdownRows .= '<tr>'
        . '<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">' . h($eq['name']) . ' (&times;' . (int)$eq['count'] . ' &times; LKR ' . number_format((int)$eq['unitPrice']) . ')</td>'
        . '<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">+ LKR ' . number_format((int)$eq['subtotal']) . '</td>'
        . '</tr>';
    }

    $breakdownRows .= '<tr>'
      . '<td style="padding:7px 0;color:#334155;font-size:13px;vertical-align:top;">Transport Fee</td>'
      . '<td style="padding:7px 0 7px 12px;color:#0f172a;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;vertical-align:top;">+ LKR ' . number_format((int)$pricing['totalTransportRate']) . '</td>'
      . '</tr>';

    $breakdownRows .= '<tr>'
      . '<td style="padding:9px 0 6px;color:#64748b;font-size:13px;border-top:1px solid #cbd5e1;vertical-align:top;">Service Fee</td>'
      . '<td style="padding:9px 0 6px 12px;color:#334155;font-size:13px;font-weight:600;text-align:right;border-top:1px solid #cbd5e1;white-space:nowrap;vertical-align:top;">+ LKR ' . number_format((int)$pricing['serviceFee']) . '</td>'
      . '</tr>';

    $totalRow = '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;margin-top:10px;border-top:2px solid #7dd3fc;">'
      . '<tr>'
      . '<td style="padding-top:12px;font-size:14px;font-weight:800;color:#0f172a;vertical-align:middle;">Total Quotation</td>'
      . '<td class="total-amount" style="padding-top:12px;padding-left:12px;font-size:20px;font-weight:900;color:#0369a1;text-align:right;white-space:nowrap;vertical-align:middle;">LKR ' . number_format((int)$pricing['amountLkr']) . '</td>'
      . '</tr>'
      . '</table>';

    $pricingHtml = '<div class="pricing-box" style="margin-top:18px;padding:16px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:12px;">'
      . '<div style="font-size:11px;font-weight:800;color:#0369a1;letter-spacing:0.06em;text-transform:uppercase;margin-bottom:8px;">Price Breakdown</div>'
      . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;">' . $breakdownRows . '</table>'
      . $totalRow
      . '</div>';
  }

  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">'
    . '<style>'
    . 'body{margin:0;padding:0;background:#f1f5f9;-webkit-text-size-adjust:100%;}'
    . '@media only screen and (max-width:600px){'
    . '  .email-wrapper{padding:12px 8px !important;}'
    . '  .email-header{padding:18px 16px !important;}'
    . '  .email-body{padding:18px 16px !important;}'
    . '  .email-title{font-size:18px !important;}'
    . '  .detail-label{display:block !important;width:100% !important;padding:8px 12px 2px !important;border-bottom:none !important;font-size:11px !important;text-transform:uppercase;letter-spacing:0.04em;}'
    . '  .detail-value{display:block !important;width:100% !important;padding:0 12px 10px !important;font-size:14px !important;}'
    . '  .pricing-box{padding:14px 12px !important;}'
    . '  .total-amount{font-size:18px !important;}'
    . '}'
    . '</style></head>'
    . '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f1f5f9;">'
    . '<tr><td align="center" class="email-wrapper" style="padding:24px 16px;">'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">'
    . '<tr><td class="email-header" style="background:#0c1929;padding:22px 24px;color:#ffffff;">'
    . '<div style="font-size:18px;font-weight:800;letter-spacing:0.02em;line-height:1.3;">Safeguard Cleaning Services (Pvt) Ltd</div>'
    . '<div style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.5;">14/1/A, Kandy Road, Kadawatha &middot; <a href="tel:+94775305650" style="color:#38bdf8;text-decoration:none;font-weight:700;">+94 77 530 5650</a></div>'
    . '</td></tr>'
    . '<tr><td class="email-body" style="padding:24px;">'
    . '<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:' . $badgeBg . ';color:' . $badgeColor . ';">' . h($badgeText) . '</span>'
    . '<h2 class="email-title" style="margin:12px 0 6px;font-size:20px;color:#0f172a;line-height:1.3;">' . h($heading) . '</h2>'
    . '<p style="margin:0 0 18px;font-size:13px;color:#475569;line-height:1.5;">' . h($intro) . '</p>'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">' . $rowsHtml . '</table>'
    . $pricingHtml
    . '<p style="margin:18px 0 0;font-size:12px;color:#0369a1;font-weight:700;">'
    . (!empty($pricing['isInspection'])
        ? 'Your inspection request summary PDF is attached to this email.'
        : 'Your official PDF quotation is attached to this email.')
    . '</p>'
    . '<p style="margin:10px 0 0;font-size:12px;color:#64748b;line-height:1.6;">Need assistance? Contact us on WhatsApp at <a href="https://wa.me/94775305650" style="color:#0369a1;font-weight:700;text-decoration:none;">+94 77 530 5650</a>.</p>'
    . '</td></tr>'
    . '</table>'
    . '</td></tr>'
    . '</table>'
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

  $sentTo      = [];
  $errors      = [];
  $quoteRef    = $ref !== '' ? $ref : ('SG-' . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(2)), 0, 4)));
  $attachments = [];

  try {
    $pdfBinary   = generateQuotationPdf($payload, $pricing, $quoteRef, __DIR__ . '/logo.jpg');
    $pdfFilename = (!empty($pricing['isInspection']) ? 'Safeguard-Inspection-' : 'Safeguard-Quotation-') . $quoteRef . '.pdf';
    if ($pdfBinary !== '') {
      $attachments[] = [
        'filename'    => $pdfFilename,
        'content'     => $pdfBinary,
        'contentType' => 'application/pdf',
      ];
    }
  } catch (Throwable $e) {
    $errors[] = 'PDF generation failed: ' . $e->getMessage();
  }

  if ($adminEmail !== '' && filter_var($adminEmail, FILTER_VALIDATE_EMAIL)) {
    try {
      $adminSubject = ($isPaid ? 'Paid Booking Confirmed' : 'New Quotation Request')
        . " [$quoteRef] - $customerName (" . $pricing['title'] . ')';
      $adminHtml = buildQuotationEmailHtml($payload, $pricing, true, $paymentMeta);
      sendSmtpEmail(
        $config,
        $adminEmail,
        $adminSubject,
        $adminHtml,
        filter_var($customerEmail, FILTER_VALIDATE_EMAIL) ? $customerEmail : null,
        $attachments
      );
      $sentTo[] = 'admin';
    } catch (Throwable $e) {
      $errors[] = 'Admin email failed: ' . $e->getMessage();
    }
  }

  if ($customerEmail !== '' && filter_var($customerEmail, FILTER_VALIDATE_EMAIL)) {
    try {
      $custSubject = ($isPaid ? 'Payment Receipt & Booking Confirmation' : 'Your Quotation Summary')
        . " [$quoteRef] - Safeguard Cleaning Services";
      $custHtml = buildQuotationEmailHtml($payload, $pricing, false, $paymentMeta);
      sendSmtpEmail($config, $customerEmail, $custSubject, $custHtml, $adminEmail ?: null, $attachments);
      $sentTo[] = 'customer';
    } catch (Throwable $e) {
      $errors[] = 'Customer email failed: ' . $e->getMessage();
    }
  }

  return [
    'sent'        => count($sentTo) > 0,
    'skipped'     => false,
    'sentTo'      => $sentTo,
    'errors'      => $errors,
    'quoteRef'    => $quoteRef,
    'pdfAttached' => count($attachments) > 0,
  ];
}

function buildContactEmailHtml(array $data): string {
  $name    = trim((string)($data['name'] ?? 'Website Visitor'));
  $phone   = trim((string)($data['phone'] ?? '-'));
  $email   = trim((string)($data['email'] ?? '-'));
  $subject = trim((string)($data['subject'] ?? 'General Inquiry'));
  $message = trim((string)($data['message'] ?? ''));

  $rowsHtml = '';
  $addRow = function (string $label, string $value, bool $multiline = false) use (&$rowsHtml) {
    if ($value === '') return;
    $formatted = $multiline ? nl2br(h($value)) : h($value);
    $rowsHtml .= '<tr>'
      . '<td class="detail-label" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:32%;vertical-align:top;">' . h($label) . '</td>'
      . '<td class="detail-value" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:600;vertical-align:top;word-break:break-word;">' . $formatted . '</td>'
      . '</tr>';
  };

  $addRow('Name', $name);
  $addRow('Phone Number', $phone);
  $addRow('Email Address', $email !== '' ? $email : '-');
  $addRow('Subject', $subject !== '' ? $subject : 'General Inquiry');
  $addRow('Message', $message, true);

  return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">'
    . '<style>'
    . 'body{margin:0;padding:0;background:#f1f5f9;-webkit-text-size-adjust:100%;}'
    . '@media only screen and (max-width:600px){'
    . '  .email-wrapper{padding:12px 8px !important;}'
    . '  .email-header{padding:18px 16px !important;}'
    . '  .email-body{padding:18px 16px !important;}'
    . '  .email-title{font-size:18px !important;}'
    . '  .detail-label{display:block !important;width:100% !important;padding:8px 12px 2px !important;border-bottom:none !important;font-size:11px !important;text-transform:uppercase;letter-spacing:0.04em;}'
    . '  .detail-value{display:block !important;width:100% !important;padding:0 12px 10px !important;font-size:14px !important;}'
    . '}'
    . '</style></head>'
    . '<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f1f5f9;">'
    . '<tr><td align="center" class="email-wrapper" style="padding:24px 16px;">'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">'
    . '<tr><td class="email-header" style="background:#0c1929;padding:22px 24px;color:#ffffff;">'
    . '<div style="font-size:18px;font-weight:800;letter-spacing:0.02em;line-height:1.3;">Safeguard Cleaning Services (Pvt) Ltd</div>'
    . '<div style="font-size:12px;color:#cbd5e1;margin-top:6px;line-height:1.5;">14/1/A, Kandy Road, Kadawatha &middot; <a href="tel:+94775305650" style="color:#38bdf8;text-decoration:none;font-weight:700;">+94 77 530 5650</a></div>'
    . '</td></tr>'
    . '<tr><td class="email-body" style="padding:24px;">'
    . '<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;background:#e0f2fe;color:#075985;">CONTACT US MESSAGE</span>'
    . '<h2 class="email-title" style="margin:12px 0 6px;font-size:20px;color:#0f172a;line-height:1.3;">New Contact Us Message</h2>'
    . '<p style="margin:0 0 18px;font-size:13px;color:#475569;line-height:1.5;">A visitor has sent a message through the Contact Us form on the Safeguard website.</p>'
    . '<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">' . $rowsHtml . '</table>'
    . '<p style="margin:20px 0 0;font-size:12px;color:#64748b;line-height:1.6;">Need assistance? Contact us on WhatsApp at <a href="https://wa.me/94775305650" style="color:#0369a1;font-weight:700;text-decoration:none;">+94 77 530 5650</a>.</p>'
    . '</td></tr>'
    . '</table>'
    . '</td></tr>'
    . '</table>'
    . '</body></html>';
}

function dispatchContactEmail(array $config, array $data): array {
  $smtpPass = trim((string)($config['smtp_pass'] ?? ''));
  if ($smtpPass === '') {
    return [
      'sent'    => false,
      'skipped' => true,
      'message' => 'SMTP password not configured in api/config.php.',
    ];
  }

  $name          = trim((string)($data['name'] ?? 'Website Visitor'));
  $subject       = trim((string)($data['subject'] ?? 'General Inquiry'));
  $customerEmail = trim((string)($data['email'] ?? ''));
  $adminEmail    = trim((string)($config['admin_email'] ?? ''));

  $sentTo = [];
  $errors = [];

  if ($adminEmail !== '' && filter_var($adminEmail, FILTER_VALIDATE_EMAIL)) {
    try {
      $emailSubject = 'Contact Us: ' . ($subject !== '' ? $subject : 'General Inquiry') . " - $name";
      $htmlBody     = buildContactEmailHtml($data);
      sendSmtpEmail(
        $config,
        $adminEmail,
        $emailSubject,
        $htmlBody,
        filter_var($customerEmail, FILTER_VALIDATE_EMAIL) ? $customerEmail : null
      );
      $sentTo[] = 'admin';
    } catch (Throwable $e) {
      $errors[] = 'Admin email failed: ' . $e->getMessage();
    }
  } else {
    $errors[] = 'Admin email is not configured.';
  }

  return [
    'sent'    => count($sentTo) > 0,
    'skipped' => false,
    'sentTo'  => $sentTo,
    'errors'  => $errors,
  ];
}
