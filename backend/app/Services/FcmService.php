<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * إرسال الإشعارات الفورية عبر Firebase Cloud Messaging (HTTP v1).
 * يتطلب ملف حساب خدمة (Service Account JSON) من إعدادات Firebase:
 *   FCM_CREDENTIALS_PATH=/path/to/service-account.json
 *   FCM_PROJECT_ID=your-project-id
 * إن لم يتوفر الإعداد يتم تخطي الإرسال بهدوء مع بقاء الإشعارات داخل التطبيق (قاعدة البيانات).
 */
class FcmService
{
    public function isConfigured(): bool
    {
        $path = config('services.fcm.credentials_path');
        return $path && is_file($path) && config('services.fcm.project_id');
    }

    public function sendToTokens(array $tokens, string $title, string $body, array $data = []): void
    {
        if (! $this->isConfigured() || empty($tokens)) {
            return;
        }

        try {
            $accessToken = $this->accessToken();
            if (! $accessToken) {
                return;
            }
            $projectId = config('services.fcm.project_id');
            $url = "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send";
            $stringData = [];
            foreach ($data as $k => $v) {
                $stringData[(string) $k] = is_scalar($v) ? (string) $v : json_encode($v, JSON_UNESCAPED_UNICODE);
            }

            foreach ($tokens as $token) {
                Http::withToken($accessToken)->timeout(8)->post($url, [
                    'message' => [
                        'token' => $token,
                        'notification' => ['title' => $title, 'body' => $body],
                        'data' => $stringData,
                        'android' => ['priority' => 'high', 'notification' => ['sound' => 'default']],
                        'apns' => ['payload' => ['aps' => ['sound' => 'default']]],
                    ],
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('FCM send failed: '.$e->getMessage());
        }
    }

    private function accessToken(): ?string
    {
        return Cache::remember('fcm.access_token', 3300, function () {
            $credentials = json_decode(file_get_contents(config('services.fcm.credentials_path')), true);
            if (! $credentials || empty($credentials['client_email']) || empty($credentials['private_key'])) {
                return null;
            }
            $now = time();
            $header = ['alg' => 'RS256', 'typ' => 'JWT'];
            $claims = [
                'iss' => $credentials['client_email'],
                'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
                'aud' => $credentials['token_uri'] ?? 'https://oauth2.googleapis.com/token',
                'iat' => $now,
                'exp' => $now + 3600,
            ];
            $encode = fn (array $data) => rtrim(strtr(base64_encode(json_encode($data)), '+/', '-_'), '=');
            $unsigned = $encode($header).'.'.$encode($claims);
            $signature = '';
            openssl_sign($unsigned, $signature, $credentials['private_key'], OPENSSL_ALGO_SHA256);
            $jwt = $unsigned.'.'.rtrim(strtr(base64_encode($signature), '+/', '-_'), '=');

            $response = Http::asForm()->timeout(10)->post($credentials['token_uri'] ?? 'https://oauth2.googleapis.com/token', [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]);
            return $response->successful() ? $response->json('access_token') : null;
        });
    }
}
