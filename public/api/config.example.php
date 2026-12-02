<?php
/**
 * Payments.lk & SMTP Configuration Template
 * Copy this file to config.php on Hostinger and fill in your keys & SMTP password.
 */
return [
  // Payments.lk API credentials (swap sk_test_ for sk_live_ when going live)
  'payments_lk_merchant_id' => 'mer_your_merchant_id',
  'payments_lk_secret_key'  => 'sk_test_your_secret_key',
  'payments_lk_api_base'    => 'https://api.payments.lk/v1',

  // Admin notification recipient
  'admin_email'             => 'igcysenarathna@gmail.com',

  // SMTP Settings
  // Option A: Gmail SMTP (host: smtp.gmail.com, port: 465, encryption: ssl, pass: 16-char Google App Password)
  // Option B: Hostinger Email SMTP (host: smtp.hostinger.com, port: 465, encryption: ssl, pass: your email password)
  'smtp_host'               => 'smtp.gmail.com',
  'smtp_port'               => 465,
  'smtp_encryption'         => 'ssl', // 'ssl' (port 465) or 'tls' (port 587)
  'smtp_user'               => 'igcysenarathna@gmail.com',
  'smtp_pass'               => '', // Paste your 16-character Gmail App Password or Hostinger email password here

  // Sender identity
  'from_name'               => 'Safeguard Cleaning Services',
  'from_email'              => 'igcysenarathna@gmail.com',
];
