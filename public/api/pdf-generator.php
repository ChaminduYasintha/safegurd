<?php
/**
 * Zero-Dependency Pure-PHP A4 Quotation PDF Generator
 * Produces a clean PDF 1.4 document with embedded Safeguard logo (JPEG DCTDecode).
 */

function pdfNormalizeText(string $text): string {
  $map = [
    "\xE2\x80\x94" => '-',   // em dash —
    "\xE2\x80\x93" => '-',   // en dash –
    "\xE2\x80\x98" => "'",   // ‘
    "\xE2\x80\x99" => "'",   // ’
    "\xE2\x80\x9C" => '"',   // “
    "\xE2\x80\x9D" => '"',   // ”
    "\xC3\x97"     => 'x',   // ×
    "\xC2\xB7"     => '|',   // ·
    "\xE2\x80\xA2" => '-',   // •
    "\xC2\xA0"     => ' ',   // non-breaking space
  ];
  $clean = strtr($text, $map);
  $clean = preg_replace('/[^\x20-\x7E]/', '', $clean) ?? '';
  $clean = preg_replace('/\s+/', ' ', $clean) ?? '';
  return trim($clean);
}

function pdfEscapeString(string $text): string {
  return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text);
}

function pdfEstimateTextWidth(string $text, float $fontSize, bool $bold = false): float {
  $width = 0.0;
  $len = strlen($text);
  for ($i = 0; $i < $len; $i++) {
    $ch = $text[$i];
    if ($ch === ' ' || $ch === 'i' || $ch === 'l' || $ch === '!' || $ch === '|' || $ch === '.' || $ch === ',' || $ch === ':' || $ch === ';' || $ch === "'") {
      $unit = 0.28;
    } elseif ($ch === 'f' || $ch === 'j' || $ch === 'r' || $ch === 't' || $ch === '(' || $ch === ')' || $ch === '-' || $ch === '/') {
      $unit = 0.34;
    } elseif ($ch === 'm' || $ch === 'w' || $ch === 'M' || $ch === 'W' || $ch === 'G' || $ch === 'O' || $ch === 'Q') {
      $unit = 0.78;
    } elseif ($ch >= 'A' && $ch <= 'Z') {
      $unit = 0.67;
    } elseif ($ch >= '0' && $ch <= '9') {
      $unit = 0.56;
    } else {
      $unit = 0.52;
    }
    $width += $unit * $fontSize;
  }
  return $bold ? $width * 1.06 : $width;
}

function pdfWrapText(string $text, float $maxWidth, float $fontSize, bool $bold = false): array {
  $text = str_replace(["\r\n", "\r"], "\n", $text);
  $paragraphs = explode("\n", $text);
  $lines = [];

  foreach ($paragraphs as $para) {
    $norm = pdfNormalizeText($para);
    if ($norm === '') {
      continue;
    }
    $words = explode(' ', $norm);
    $current = '';

    foreach ($words as $word) {
      $candidate = $current === '' ? $word : ($current . ' ' . $word);
      if (pdfEstimateTextWidth($candidate, $fontSize, $bold) <= $maxWidth) {
        $current = $candidate;
      } else {
        if ($current !== '') {
          $lines[] = $current;
        }
        if (pdfEstimateTextWidth($word, $fontSize, $bold) > $maxWidth) {
          $chunk = '';
          $wLen = strlen($word);
          for ($k = 0; $k < $wLen; $k++) {
            $nextChunk = $chunk . $word[$k];
            if (pdfEstimateTextWidth($nextChunk, $fontSize, $bold) > $maxWidth && $chunk !== '') {
              $lines[] = $chunk;
              $chunk = $word[$k];
            } else {
              $chunk = $nextChunk;
            }
          }
          $current = $chunk;
        } else {
          $current = $word;
        }
      }
    }
    if ($current !== '') {
      $lines[] = $current;
    }
  }

  return $lines;
}

function pdfColorFill(float $r, float $g, float $b): string {
  return sprintf("%.3F %.3F %.3F rg\n", $r, $g, $b);
}

function pdfColorStroke(float $r, float $g, float $b): string {
  return sprintf("%.3F %.3F %.3F RG\n", $r, $g, $b);
}

function pdfFillRect(float $x, float $y, float $w, float $h, array $rgb): string {
  return pdfColorFill($rgb[0], $rgb[1], $rgb[2])
    . sprintf("%.2F %.2F %.2F %.2F re f\n", $x, $y, $w, $h);
}

function pdfStrokeRect(float $x, float $y, float $w, float $h, array $rgb, float $lineWidth = 0.75): string {
  return sprintf("%.2F w\n", $lineWidth)
    . pdfColorStroke($rgb[0], $rgb[1], $rgb[2])
    . sprintf("%.2F %.2F %.2F %.2F re S\n", $x, $y, $w, $h);
}

function pdfDrawLine(float $x1, float $y1, float $x2, float $y2, array $rgb, float $lineWidth = 0.75): string {
  return sprintf("%.2F w\n", $lineWidth)
    . pdfColorStroke($rgb[0], $rgb[1], $rgb[2])
    . sprintf("%.2F %.2F m %.2F %.2F l S\n", $x1, $y1, $x2, $y2);
}

function pdfDrawText(float $x, float $y, string $text, float $fontSize, bool $bold, array $rgb): string {
  $clean = pdfEscapeString(pdfNormalizeText($text));
  if ($clean === '') return '';
  $font = $bold ? '/F2' : '/F1';
  return "BT\n"
    . "$font " . sprintf("%.2F", $fontSize) . " Tf\n"
    . pdfColorFill($rgb[0], $rgb[1], $rgb[2])
    . sprintf("1 0 0 1 %.2F %.2F Tm\n", $x, $y)
    . "($clean) Tj\n"
    . "ET\n";
}

function pdfDrawTextRight(float $rightX, float $y, string $text, float $fontSize, bool $bold, array $rgb): string {
  $norm = pdfNormalizeText($text);
  if ($norm === '') return '';
  $w = pdfEstimateTextWidth($norm, $fontSize, $bold);
  return pdfDrawText($rightX - $w, $y, $norm, $fontSize, $bold, $rgb);
}

function generateQuotationPdf(array $payload, array $pricing, string $quoteRef, string $logoPath = ''): string {
  $pageW = 595.28;
  $pageH = 841.89;
  $margin = 40.0;
  $rightEdge = $pageW - $margin; // 555.28
  $contentW = $rightEdge - $margin; // 515.28

  // Color palette
  $cTeal      = [0.031, 0.447, 0.624]; // #08729F
  $cGreen     = [0.086, 0.639, 0.290]; // #16A34A
  $cNavy      = [0.047, 0.098, 0.161]; // #0C1929
  $cSkyDark   = [0.012, 0.412, 0.631]; // #0369A1
  $cSkyTint   = [0.941, 0.976, 1.000]; // #F0F9FF
  $cSkyBadge  = [0.878, 0.949, 0.996]; // #E0F2FE
  $cSkyBorder = [0.729, 0.902, 0.992]; // #BAE6FD
  $cGreenTint = [0.863, 0.988, 0.906]; // #DCFCE7
  $cGreenText = [0.086, 0.396, 0.204]; // #166534
  $cSlate900  = [0.059, 0.090, 0.165]; // #0F172A
  $cSlate700  = [0.200, 0.255, 0.333]; // #334155
  $cSlate500  = [0.392, 0.455, 0.545]; // #64748B
  $cSlate200  = [0.886, 0.910, 0.941]; // #E2E8F0
  $cSlate50   = [0.973, 0.980, 0.988]; // #F8FAFC
  $cWhite     = [1.000, 1.000, 1.000];

  // Check JPEG logo
  $hasLogo = false;
  $imgBytes = '';
  $imgW = 0;
  $imgH = 0;
  if ($logoPath !== '' && is_file($logoPath) && is_readable($logoPath)) {
    $info = @getimagesize($logoPath);
    if (is_array($info) && ($info[2] ?? 0) === IMAGETYPE_JPEG && ($info[0] ?? 0) > 0 && ($info[1] ?? 0) > 0) {
      $rawBytes = @file_get_contents($logoPath);
      if ($rawBytes !== false && $rawBytes !== '') {
        $hasLogo  = true;
        $imgBytes = $rawBytes;
        $imgW     = (int)$info[0];
        $imgH     = (int)$info[1];
      }
    }
  }

  $category     = ucfirst(strtolower(trim((string)($payload['category'] ?? 'Residential'))));
  $formData     = is_array($payload['formData'] ?? null) ? $payload['formData'] : [];
  $userLocation = is_array($payload['userLocation'] ?? null) ? $payload['userLocation'] : [];

  $name         = trim((string)($formData['name'] ?? 'Valued Customer'));
  $phone        = trim((string)($formData['contact'] ?? '-'));
  $email        = trim((string)($formData['email'] ?? '-'));
  $company      = trim((string)($formData['companyName'] ?? ''));
  $role         = trim((string)($formData['role'] ?? ''));
  $address      = trim((string)($formData['address'] ?? ($userLocation['address'] ?? ($userLocation['name'] ?? ''))));
  $province     = trim((string)($userLocation['province'] ?? ($formData['province'] ?? '')));
  $date         = trim((string)($formData['date'] ?? ''));
  $time         = trim((string)($formData['startTime'] ?? ($formData['time'] ?? '')));
  $day          = trim((string)($formData['day'] ?? ''));
  $propDetails  = trim((string)($formData['propertyDetails'] ?? ''));
  $instructions = trim((string)($formData['instructions'] ?? ''));

  $isInspection = !empty($pricing['isInspection']);
  $isLongTerm   = !empty($pricing['isLongTerm']);
  $issueDate    = date('Y-m-d');

  $stream = '';

  // 1. White page background + Top brand bars
  $stream .= pdfFillRect(0, 0, $pageW, $pageH, $cWhite);
  $stream .= pdfFillRect(0, $pageH - 6.0, $pageW, 6.0, $cTeal);
  $stream .= pdfFillRect(0, $pageH - 8.5, $pageW, 2.5, $cGreen);

  // 2. Header: Logo & company info (left) + Document title & meta (right)
  if ($hasLogo) {
    $drawW = 174.0;
    $drawH = round($drawW * ($imgH / $imgW), 2);
    $logoY = $pageH - 18.0 - $drawH; // ~765.9
    $stream .= sprintf("q\n%.2F 0 0 %.2F %.2F %.2F cm\n/Im1 Do\nQ\n", $drawW, $drawH, $margin, $logoY);
    $companyInfoY = $logoY - 12.0;
  } else {
    $stream .= pdfDrawText($margin, $pageH - 42.0, 'Safeguard Cleaning Services (Pvt) Ltd', 16.0, true, $cNavy);
    $companyInfoY = $pageH - 58.0;
  }

  $stream .= pdfDrawText($margin, $companyInfoY, '14/1/A, Kandy Road, Kadawatha, Sri Lanka', 8.5, false, $cSlate500);
  $stream .= pdfDrawText($margin, $companyInfoY - 12.0, 'Hotline: +94 70 490 5655   |   WhatsApp: +94 77 530 5650', 8.5, false, $cSlate700);

  $docTitle = $isInspection ? 'SITE INSPECTION' : 'QUOTATION';
  $stream .= pdfDrawTextRight($rightEdge, $pageH - 40.0, $docTitle, $isInspection ? 17.0 : 20.0, true, $cNavy);
  $stream .= pdfDrawTextRight($rightEdge, $pageH - 58.0, "Ref: $quoteRef", 9.0, true, $cSkyDark);
  $stream .= pdfDrawTextRight($rightEdge, $pageH - 71.0, "Issue Date: $issueDate", 8.5, false, $cSlate500);

  // Status badge pill on right
  $badgeText = $isInspection ? 'INSPECTION REQUEST' : ($isLongTerm ? 'LONG-TERM AGREEMENT' : 'ESTIMATED QUOTATION');
  $badgeBg   = $isInspection ? $cSkyBadge : $cGreenTint;
  $badgeFg   = $isInspection ? $cSkyDark : $cGreenText;
  $badgeW    = pdfEstimateTextWidth($badgeText, 7.5, true) + 18.0;
  $badgeX    = $rightEdge - $badgeW;
  $badgeY    = $pageH - 93.0;
  $stream .= pdfFillRect($badgeX, $badgeY, $badgeW, 16.0, $badgeBg);
  $stream .= pdfDrawText($badgeX + 9.0, $badgeY + 5.0, $badgeText, 7.5, true, $badgeFg);

  // Header divider line
  $dividerY = min($companyInfoY - 22.0, $badgeY - 10.0);
  $stream .= pdfDrawLine($margin, $dividerY, $rightEdge, $dividerY, $cSlate200, 1.0);

  // 3. Two-column Customer & Service detail cards
  $cardGap = 15.28;
  $cardW   = ($contentW - $cardGap) / 2.0; // 250.0
  $leftX   = $margin;
  $rightX  = $margin + $cardW + $cardGap;
  $cardTop = $dividerY - 14.0;

  $custItems = [];
  if ($company !== '') {
    $custItems[] = ['Company', $company];
  }
  $custItems[] = [$role !== '' ? 'Authorized' : 'Customer', $role !== '' ? "$name ($role)" : $name];
  $custItems[] = ['Phone', $phone];
  if ($email !== '' && $email !== '-') {
    $custItems[] = ['Email', $email];
  }
  if ($province !== '') {
    $custItems[] = ['Province', $province];
  }
  if ($address !== '' && $address !== $province) {
    $custItems[] = ['Address', $address];
  }

  $svcItems = [
    ['Client Type', $category],
    ['Package', (string)($pricing['title'] ?? 'Safeguard Cleaning Service')],
  ];
  if ($date !== '') {
    $dateStr = $date . ($time !== '' ? " at $time" : '') . ($day !== '' ? " ($day)" : '');
    $svcItems[] = [$isInspection ? 'Inspection' : 'Service Date', $dateStr];
  }
  if ($isLongTerm && !empty($pricing['distanceCat'])) {
    $svcItems[] = ['Hub Distance', (string)$pricing['distanceCat']];
  }
  if ($propDetails !== '') {
    $svcItems[] = ['Property', $propDetails];
  }

  $measureCardLines = function (array $items) use ($cardW): array {
    $labelW = 62.0;
    $valMaxW = $cardW - 24.0 - $labelW;
    $rendered = [];
    $totalRows = 0;
    foreach ($items as [$lbl, $val]) {
      $wrapped = pdfWrapText((string)$val, $valMaxW, 8.5, false);
      if (count($wrapped) === 0) {
        $wrapped = ['-'];
      }
      if (count($wrapped) > 3) {
        $wrapped = array_slice($wrapped, 0, 3);
        $wrapped[2] = substr($wrapped[2], 0, max(0, strlen($wrapped[2]) - 3)) . '...';
      }
      $rendered[] = [$lbl, $wrapped];
      $totalRows += count($wrapped);
    }
    $height = 32.0 + ($totalRows * 13.0) + 10.0;
    return [$rendered, $height];
  };

  [$leftRows, $leftH]   = $measureCardLines($custItems);
  [$rightRows, $rightH] = $measureCardLines($svcItems);
  $cardH = max($leftH, $rightH, 108.0);
  $cardBottom = $cardTop - $cardH;

  $drawCard = function (float $x, string $heading, array $rows) use (&$stream, $cardTop, $cardW, $cardH, $cardBottom, $cSlate50, $cSlate200, $cSkyDark, $cSlate500, $cSlate900) {
    $stream .= pdfFillRect($x, $cardBottom, $cardW, $cardH, $cSlate50);
    $stream .= pdfStrokeRect($x, $cardBottom, $cardW, $cardH, $cSlate200, 0.75);
    $stream .= pdfDrawText($x + 12.0, $cardTop - 16.0, $heading, 8.0, true, $cSkyDark);
    $stream .= pdfDrawLine($x + 12.0, $cardTop - 22.0, $x + $cardW - 12.0, $cardTop - 22.0, $cSlate200, 0.6);

    $rowY = $cardTop - 36.0;
    foreach ($rows as [$lbl, $lines]) {
      $stream .= pdfDrawText($x + 12.0, $rowY, $lbl . ':', 8.5, true, $cSlate500);
      foreach ($lines as $idx => $lineText) {
        $stream .= pdfDrawText($x + 74.0, $rowY - ($idx * 13.0), $lineText, 8.5, false, $cSlate900);
      }
      $rowY -= count($lines) * 13.0;
    }
  };

  $drawCard($leftX, 'CUSTOMER DETAILS', $leftRows);
  $drawCard($rightX, 'SERVICE DETAILS', $rightRows);

  // 4. Pricing / Inspection section
  $curY = $cardBottom - 20.0;

  if ($isInspection) {
    $boxH = 74.0;
    $boxBottom = $curY - $boxH;
    $stream .= pdfFillRect($margin, $boxBottom, $contentW, $boxH, $cSkyTint);
    $stream .= pdfStrokeRect($margin, $boxBottom, $contentW, $boxH, $cSkyBorder, 1.0);
    $stream .= pdfFillRect($margin, $boxBottom, 4.0, $boxH, $cTeal);
    $stream .= pdfDrawText($margin + 16.0, $curY - 22.0, 'Site Inspection Required Before Final Quotation', 11.0, true, $cSkyDark);
    $stream .= pdfDrawText($margin + 16.0, $curY - 40.0, 'A site inspection is compulsory before providing a final quotation for this service.', 9.0, false, $cSlate700);
    $stream .= pdfDrawText($margin + 16.0, $curY - 55.0, 'Our management team will contact you shortly to confirm your inspection schedule.', 9.0, false, $cSlate700);
    $curY = $boxBottom - 16.0;
  } elseif ($isLongTerm) {
    $amountLkr = (int)($pricing['amountLkr'] ?? 0);
    $freq      = trim((string)($pricing['frequency'] ?? ''));
    $times     = trim((string)($pricing['times'] ?? ''));
    $distCat   = trim((string)($pricing['distanceCat'] ?? 'Within 20 KM'));

    // Table header
    $hdrH = 24.0;
    $stream .= pdfFillRect($margin, $curY - $hdrH, $contentW, $hdrH, $cNavy);
    $stream .= pdfDrawText($margin + 12.0, $curY - 15.5, 'DESCRIPTION', 8.0, true, $cWhite);
    $stream .= pdfDrawText($margin + 310.0, $curY - 15.5, 'COVERAGE', 8.0, true, $cWhite);
    $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 15.5, 'MONTHLY RATE (LKR)', 8.0, true, $cWhite);
    $curY -= $hdrH;

    $rowH = 26.0;
    $stream .= pdfFillRect($margin, $curY - $rowH, $contentW, $rowH, $cWhite);
    $stream .= pdfDrawLine($margin, $curY - $rowH, $rightEdge, $curY - $rowH, $cSlate200, 0.6);
    $stream .= pdfDrawText($margin + 12.0, $curY - 16.5, "Long-Term Cleaning Agreement ($freq - $times)", 9.0, false, $cSlate900);
    $stream .= pdfDrawText($margin + 310.0, $curY - 16.5, $distCat, 8.5, false, $cSlate500);
    $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 16.5, 'LKR ' . number_format($amountLkr), 9.0, true, $cSlate900);
    $curY -= $rowH;

    $noteRowH = 22.0;
    $stream .= pdfFillRect($margin, $curY - $noteRowH, $contentW, $noteRowH, $cSlate50);
    $stream .= pdfDrawLine($margin, $curY - $noteRowH, $rightEdge, $curY - $noteRowH, $cSlate200, 0.6);
    $stream .= pdfDrawText($margin + 12.0, $curY - 14.5, 'All cleaning chemicals & standard equipment included', 8.5, false, $cGreenText);
    $curY -= $noteRowH;

    // Total bar
    $totH = 34.0;
    $stream .= pdfFillRect($margin, $curY - $totH, $contentW, $totH, $cSkyTint);
    $stream .= pdfStrokeRect($margin, $curY - $totH, $contentW, $totH, $cSkyBorder, 1.0);
    $stream .= pdfDrawText($margin + 12.0, $curY - 21.0, 'MONTHLY CONTRACT RATE', 10.0, true, $cNavy);
    $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 22.0, 'LKR ' . number_format($amountLkr) . ' / month', 13.0, true, $cSkyDark);
    $curY = $curY - $totH - 16.0;
  } else {
    // Customized Package itemized breakdown
    $cleanersCount      = (int)($pricing['cleanersCount'] ?? 1);
    $ratePerCleaner     = (int)($pricing['ratePerCleaner'] ?? 8500);
    $cleanerTotal       = (int)($pricing['cleanerTotal'] ?? 0);
    $selectedEquipment  = is_array($pricing['selectedEquipment'] ?? null) ? $pricing['selectedEquipment'] : [];
    $totalTransportRate = (int)($pricing['totalTransportRate'] ?? 2000);
    $serviceFee         = (int)($pricing['serviceFee'] ?? 0);
    $total              = (int)($pricing['amountLkr'] ?? 0);

    $rows = [];
    $rows[] = [
      'Professional Cleaners (incl. chemicals & gear)',
      "$cleanersCount x LKR " . number_format($ratePerCleaner),
      'LKR ' . number_format($cleanerTotal),
      false,
    ];
    foreach ($selectedEquipment as $eq) {
      $rows[] = [
        (string)($eq['name'] ?? 'Equipment'),
        (int)($eq['count'] ?? 1) . ' x LKR ' . number_format((int)($eq['unitPrice'] ?? 0)),
        'LKR ' . number_format((int)($eq['subtotal'] ?? 0)),
        false,
      ];
    }
    $rows[] = ['Transport Fee', 'Standard & equipment', 'LKR ' . number_format($totalTransportRate), false];
    $rows[] = ['Service Fee', '15% service charge', 'LKR ' . number_format($serviceFee), true];

    // Table header
    $hdrH = 24.0;
    $stream .= pdfFillRect($margin, $curY - $hdrH, $contentW, $hdrH, $cNavy);
    $stream .= pdfDrawText($margin + 12.0, $curY - 15.5, 'DESCRIPTION', 8.0, true, $cWhite);
    $stream .= pdfDrawText($margin + 280.0, $curY - 15.5, 'QTY / RATE', 8.0, true, $cWhite);
    $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 15.5, 'AMOUNT (LKR)', 8.0, true, $cWhite);
    $curY -= $hdrH;

    $rowH = 22.0;
    foreach ($rows as $idx => [$desc, $qtyRate, $amt, $isMuted]) {
      $bg = ($idx % 2 === 1) ? $cSlate50 : $cWhite;
      $stream .= pdfFillRect($margin, $curY - $rowH, $contentW, $rowH, $bg);
      $stream .= pdfDrawLine($margin, $curY - $rowH, $rightEdge, $curY - $rowH, $cSlate200, 0.5);
      $descColor = $isMuted ? $cSlate500 : $cSlate900;
      $stream .= pdfDrawText($margin + 12.0, $curY - 14.5, $desc, 9.0, false, $descColor);
      $stream .= pdfDrawText($margin + 280.0, $curY - 14.5, $qtyRate, 8.5, false, $cSlate500);
      $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 14.5, $amt, 9.0, !$isMuted, $descColor);
      $curY -= $rowH;
    }

    // Total bar
    $totH = 34.0;
    $stream .= pdfFillRect($margin, $curY - $totH, $contentW, $totH, $cSkyTint);
    $stream .= pdfStrokeRect($margin, $curY - $totH, $contentW, $totH, $cSkyBorder, 1.0);
    $stream .= pdfDrawText($margin + 12.0, $curY - 21.0, 'TOTAL QUOTATION', 10.5, true, $cNavy);
    $stream .= pdfDrawTextRight($rightEdge - 12.0, $curY - 22.0, 'LKR ' . number_format($total), 14.0, true, $cSkyDark);
    $curY = $curY - $totH - 16.0;
  }

  // 5. Scope / Special Instructions Box (if provided and space permits)
  if ($instructions !== '' && $curY > 150.0) {
    $instLines = pdfWrapText($instructions, $contentW - 24.0, 8.5, false);
    $maxLines = min(count($instLines), max(1, (int)floor(($curY - 125.0) / 12.5)));
    $instLines = array_slice($instLines, 0, $maxLines);
    if (count($instLines) > 0) {
      $instH = 26.0 + (count($instLines) * 12.5) + 8.0;
      $instBottom = $curY - $instH;
      $stream .= pdfFillRect($margin, $instBottom, $contentW, $instH, $cSlate50);
      $stream .= pdfStrokeRect($margin, $instBottom, $contentW, $instH, $cSlate200, 0.75);
      $stream .= pdfDrawText($margin + 12.0, $curY - 16.0, 'SCOPE OF WORK / SPECIAL INSTRUCTIONS', 8.0, true, $cSkyDark);
      $lineY = $curY - 31.0;
      foreach ($instLines as $line) {
        $stream .= pdfDrawText($margin + 12.0, $lineY, $line, 8.5, false, $cSlate700);
        $lineY -= 12.5;
      }
      $curY = $instBottom - 14.0;
    }
  }

  // 6. Validity Notes & Footer
  $footerTop = 64.0;
  $notesY = min($curY - 4.0, 108.0);
  if ($notesY > $footerTop + 26.0) {
    $stream .= pdfDrawText($margin, $notesY, 'Notes & Terms:', 8.5, true, $cSlate700);
    $note1 = $isInspection
      ? '- Final quotation will be issued upon completion of the on-site inspection.'
      : '- This quotation is valid for 14 days from the date of issue.';
    $stream .= pdfDrawText($margin, $notesY - 13.0, $note1, 8.0, false, $cSlate500);
    $stream .= pdfDrawText($margin, $notesY - 25.0, '- To confirm or reschedule your booking, contact us on WhatsApp (+94 77 530 5650) or Hotline (+94 70 490 5655).', 8.0, false, $cSlate500);
  }

  // Bottom footer band
  $stream .= pdfDrawLine($margin, 52.0, $rightEdge, 52.0, $cSlate200, 0.75);
  $stream .= pdfDrawText($margin, 38.0, 'Safeguard Cleaning Services (Pvt) Ltd  |  14/1/A, Kandy Road, Kadawatha, Sri Lanka', 8.0, false, $cSlate500);
  $stream .= pdfDrawTextRight($rightEdge, 38.0, 'Thank you for choosing Safeguard!', 8.0, true, $cSkyDark);
  $stream .= pdfFillRect(0, 0, $pageW, 5.0, $cTeal);

  // Assemble PDF objects
  $objects = [];
  $xObjRef = $hasLogo ? ' /XObject << /Im1 7 0 R >>' : '';
  $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  $objects[2] = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";
  $objects[3] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>$xObjRef >> /Contents 6 0 R >>";
  $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  $objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  $objects[6] = "<< /Length " . strlen($stream) . " >>\nstream\n" . $stream . "endstream";

  if ($hasLogo) {
    $objects[7] = "<< /Type /XObject /Subtype /Image /Width $imgW /Height $imgH /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " . strlen($imgBytes) . " >>\nstream\n" . $imgBytes . "\nendstream";
  }

  $pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  $offsets = [0];

  foreach ($objects as $num => $body) {
    $offsets[$num] = strlen($pdf);
    $pdf .= "$num 0 obj\n$body\nendobj\n";
  }

  $xrefOffset = strlen($pdf);
  $totalObjs = count($objects) + 1;
  $pdf .= "xref\n0 $totalObjs\n";
  $pdf .= "0000000000 65535 f \n";
  for ($i = 1; $i < $totalObjs; $i++) {
    $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
  }

  $pdf .= "trailer\n<< /Size $totalObjs /Root 1 0 R >>\n";
  $pdf .= "startxref\n$xrefOffset\n%%EOF\n";

  return $pdf;
}
