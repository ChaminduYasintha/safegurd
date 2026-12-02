<?php
/**
 * Authoritative Server-Side Pricing Calculator
 * Mirrors the pricing rules in src/components/Hero.jsx.
 */

function getEquipmentPrices(): array {
  return [
    'Vacuum Cleaner'                 => 2500,
    'Scrubbing Machine'              => 6500,
    'High-Pressure Cleaning Machine' => 4500,
    'Sofa Shampoo Cleaning Machine'  => 5000,
    'Steam Cleaning Machine'         => 4500,
    'Steam Cleaning'                 => 4500,
    'Grass Cutting Machine'          => 5500,
    'Ladder'                         => 4000,
    'Ladder 1'                       => 4000,
  ];
}

function getLongTermPricingTable(): array {
  return [
    'Weekly' => [
      'Within 20 KM' => [
        'Once a Week'        => 27950,
        'Twice a Week'       => 55900,
        'Three Times a Week' => 83850,
        'Once (1x)'          => 27950,
        'Twice (2x)'         => 55900,
        'Three Times (3x)'   => 83850,
      ],
      'Beyond 20 KM' => [
        'Once a Week'        => 31500,
        'Twice a Week'       => 63500,
        'Three Times a Week' => 94500,
        'Once (1x)'          => 31500,
        'Twice (2x)'         => 63500,
        'Three Times (3x)'   => 94500,
      ],
    ],
    'Monthly' => [
      'Within 20 KM' => [
        'Once a Month'  => 10500,
        'Twice a Month' => 19500,
        'Once (1x)'     => 10500,
        'Twice (2x)'    => 19500,
      ],
      'Beyond 20 KM' => [
        'Once a Month'  => 12500,
        'Twice a Month' => 21500,
        'Once (1x)'     => 12500,
        'Twice (2x)'    => 21500,
      ],
    ],
  ];
}

function getPackageTitle(string $category, string $subService): string {
  $map = [
    'residential-customized' => 'Customized Cleaning Package — Residential',
    'residential-longterm'   => 'Long-Term Cleaning Agreement — Residential',
    'residential-premium'    => 'Full House Deep Cleaning',
    'corporate-customized'   => 'Customized Cleaning Package — Corporate',
    'corporate-longterm'     => 'Long-Term Cleaning Agreement — Corporate',
    'corporate-fullservice'  => 'Full Premises Deep Cleaning',
  ];
  return $map["$category-$subService"] ?? 'Safeguard Cleaning Service';
}

function calculateBookingPricing(array $payload): array {
  $category     = strtolower(trim((string)($payload['category'] ?? '')));
  $subService   = strtolower(trim((string)($payload['subService'] ?? '')));
  $formData     = is_array($payload['formData'] ?? null) ? $payload['formData'] : [];
  $userLocation = is_array($payload['userLocation'] ?? null) ? $payload['userLocation'] : [];
  $key          = "$category-$subService";
  $title        = getPackageTitle($category, $subService);

  $inspectionKeys = ['residential-premium', 'corporate-longterm', 'corporate-fullservice'];
  if (in_array($key, $inspectionKeys, true)) {
    return [
      'key'          => $key,
      'title'        => $title,
      'isInspection' => true,
      'isLongTerm'   => false,
      'amountLkr'    => 0,
      'description'  => $title . ' (Site Inspection)',
    ];
  }

  if ($key === 'residential-longterm') {
    $frequency = trim((string)($formData['frequency'] ?? ''));
    $times     = trim((string)($formData['times'] ?? ''));
    $rawDist   = $formData['distance'] ?? ($userLocation['distanceCategory'] ?? 'Within 20 KM');
    $distCat   = 'Within 20 KM';
    if (is_numeric($rawDist)) {
      $distCat = ((float)$rawDist <= 20.0) ? 'Within 20 KM' : 'Beyond 20 KM';
    } elseif (is_string($rawDist) && stripos($rawDist, 'Beyond') !== false) {
      $distCat = 'Beyond 20 KM';
    }

    $table     = getLongTermPricingTable();
    $amountLkr = (int)($table[$frequency][$distCat][$times] ?? 0);

    return [
      'key'          => $key,
      'title'        => $title,
      'isInspection' => false,
      'isLongTerm'   => true,
      'frequency'    => $frequency,
      'times'        => $times,
      'distanceCat'  => $distCat,
      'amountLkr'    => $amountLkr,
      'description'  => "$title ($frequency - $times - $distCat)",
    ];
  }

  if ($key === 'residential-customized' || $key === 'corporate-customized') {
    $cleanersCount  = max(1, (int)($formData['cleanersCount'] ?? 1));
    $ratePerCleaner = $cleanersCount > 5 ? 8000 : 8500;
    $cleanerTotal   = $cleanersCount * $ratePerCleaner;

    $eqPrices = getEquipmentPrices();
    $rawEq    = $formData['equipment'] ?? [];
    $counts   = [];

    if (is_array($rawEq)) {
      $isList = array_keys($rawEq) === range(0, count($rawEq) - 1);
      if ($isList) {
        foreach ($rawEq as $item) {
          $name = (string)$item;
          if ($name !== '') {
            $counts[$name] = ($counts[$name] ?? 0) + 1;
          }
        }
      } else {
        foreach ($rawEq as $name => $qty) {
          $n = (int)$qty;
          if ($n > 0) {
            $counts[(string)$name] = $n;
          }
        }
      }
    }

    $selectedEquipment  = [];
    $equipmentTotal     = 0;
    $totalEquipmentUnits = 0;

    foreach ($counts as $name => $qty) {
      $unitPrice = (int)($eqPrices[$name] ?? 0);
      $subtotal  = $qty * $unitPrice;
      $equipmentTotal      += $subtotal;
      $totalEquipmentUnits += $qty;
      $selectedEquipment[] = [
        'name'      => $name,
        'count'     => $qty,
        'unitPrice' => $unitPrice,
        'subtotal'  => $subtotal,
      ];
    }

    $equipmentTypeCount = count($selectedEquipment);
    $totalTransportRate = 2000 + ($equipmentTypeCount * 2000);
    $costSubtotal       = $cleanerTotal + $equipmentTotal + $totalTransportRate;
    $serviceFee         = (int)round($costSubtotal * 0.15);
    $total              = $costSubtotal + $serviceFee;

    return [
      'key'                 => $key,
      'title'               => $title,
      'isInspection'        => false,
      'isLongTerm'          => false,
      'cleanersCount'       => $cleanersCount,
      'ratePerCleaner'      => $ratePerCleaner,
      'cleanerTotal'        => $cleanerTotal,
      'selectedEquipment'   => $selectedEquipment,
      'totalEquipmentUnits' => $totalEquipmentUnits,
      'equipmentTotal'      => $equipmentTotal,
      'totalTransportRate'  => $totalTransportRate,
      'serviceFee'          => $serviceFee,
      'amountLkr'           => $total,
      'description'         => "$title ({$cleanersCount} cleaner" . ($cleanersCount > 1 ? 's' : '') . ")",
    ];
  }

  return [
    'key'          => $key,
    'title'        => $title,
    'isInspection' => false,
    'isLongTerm'   => false,
    'amountLkr'    => 0,
    'description'  => $title,
  ];
}
