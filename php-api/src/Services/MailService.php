<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Env;

class MailService
{
    public static function send(string $to, string $subject, string $html): array
    {
        $host = Env::get('SMTP_HOST');
        $user = Env::get('SMTP_USER');
        $pass = Env::get('SMTP_PASS');
        $port = (int)Env::get('SMTP_PORT', '465');
        $secure = Env::get('SMTP_SECURE', 'true') !== 'false';
        $fromName = Env::get('SMTP_FROM_NAME', 'Punto Creativo Flow');
        $fromEmail = Env::get('SMTP_FROM_EMAIL', $user);

        if (!$host || !$user || !$pass) {
            return ['sent' => false, 'message' => 'SMTP no configurado en .env'];
        }

        $prefix = $secure && $port === 465 ? 'ssl://' : '';
        $socket = @stream_socket_client($prefix . $host . ':' . $port, $errno, $errstr, 15);
        if (!$socket) {
            return ['sent' => false, 'message' => "No se pudo conectar a SMTP: {$errstr}"];
        }

        $read = static function () use ($socket): string {
            $out = '';
            while ($line = fgets($socket, 515)) {
                $out .= $line;
                if (isset($line[3]) && $line[3] === ' ') {
                    break;
                }
            }
            return $out;
        };
        $cmd = static function (string $c) use ($socket, $read): string {
            fwrite($socket, $c . "\r\n");
            return $read();
        };

        $read();
        $cmd('EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'));
        if ($secure && $port === 587) {
            $cmd('STARTTLS');
            stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
            $cmd('EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'));
        }

        $cmd('AUTH LOGIN');
        $cmd(base64_encode($user));
        $authRes = $cmd(base64_encode($pass));
        if (!str_starts_with($authRes, '235')) {
            fclose($socket);
            return ['sent' => false, 'message' => 'Error de autenticación SMTP'];
        }

        $cmd("MAIL FROM:<{$fromEmail}>");
        $cmd("RCPT TO:<{$to}>");
        $cmd('DATA');

        $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $headers = [
            "From: \"{$fromName}\" <{$fromEmail}>",
            "To: <{$to}>",
            "Subject: {$encodedSubject}",
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
        ];
        fwrite($socket, implode("\r\n", $headers) . "\r\n\r\n" . $html . "\r\n.\r\n");
        $dataRes = $read();
        $cmd('QUIT');
        fclose($socket);

        return str_starts_with($dataRes, '250')
            ? ['sent' => true, 'message' => 'Correo enviado']
            : ['sent' => false, 'message' => 'El servidor SMTP rechazó el envío'];
    }
}
