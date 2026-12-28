<?php

namespace App\Http\Controllers;

use App\Models\Store;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    protected function ok(mixed $data = null, string $message = 'تم بنجاح', int $status = 200): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $status);
    }

    protected function paginated(LengthAwarePaginator $paginator, string $resourceClass, string $message = 'تم بنجاح'): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $resourceClass::collection(collect($paginator->items()))->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * جلب وكالة المستخدم الحالي مع التحقق من كونها نشطة.
     */
    protected function agencyStore(Request $request): Store
    {
        $store = $request->user()?->store;
        if (! $store) {
            abort(response()->json(['message' => 'لا توجد وكالة مرتبطة بحسابك.'], 403));
        }
        if (! $store->isActive()) {
            abort(response()->json(['message' => 'حساب الوكالة غير مفعّل حالياً. يرجى التواصل مع إدارة المنصة.'], 403));
        }
        return $store;
    }
}
