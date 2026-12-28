<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\AppNotification;

class NotificationService
{
    public function __construct(private FcmService $fcm) {}

    /**
     * إرسال إشعار داخل التطبيق (قاعدة البيانات) + إشعار فوري عبر Firebase إن كان مفعّلاً.
     */
    public function send(?User $user, string $title, string $body, array $data = [], ?string $url = null): void
    {
        if (! $user) {
            return;
        }

        try {
            $user->notify(new AppNotification($title, $body, $data, $url));
        } catch (\Throwable $e) {
            report($e);
        }

        if ($this->fcm->isConfigured()) {
            $tokens = $user->deviceTokens()->pluck('token')->all();
            $this->fcm->sendToTokens($tokens, $title, $body, $data);
        }
    }

    /**
     * إشعار جميع مدراء المنصة.
     */
    public function sendToAdmins(string $title, string $body, array $data = [], ?string $url = null): void
    {
        $admins = User::where('role', User::ROLE_ADMIN)->where('is_active', true)->get();
        foreach ($admins as $admin) {
            $this->send($admin, $title, $body, $data, $url);
        }
    }
}
