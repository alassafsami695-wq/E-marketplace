<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'يجب تسجيل الدخول أولاً.'], 401);
        }
        if (! $user->is_active) {
            return response()->json(['message' => 'حسابك غير مفعّل.'], 403);
        }
        if (! empty($roles) && ! in_array($user->role, $roles, true)) {
            return response()->json(['message' => 'غير مصرح لك بالوصول إلى هذا المورد.'], 403);
        }
        return $next($request);
    }
}
