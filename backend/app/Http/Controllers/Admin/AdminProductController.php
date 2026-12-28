<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AdminProductController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Request $request)
    {
        $query = Product::with(['store', 'category', 'brand', 'variants']);

        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }
        if ($request->filled('store_id')) {
            $query->where('store_id', (int) $request->input('store_id'));
        }
        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(fn ($q) => $q->where('name', 'like', "%{$term}%")->orWhereHas('store', fn ($s) => $s->where('name', 'like', "%{$term}%")));
        }

        $perPage = min(50, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

        $counts = [
            'all' => Product::count(),
            'pending' => Product::where('approval_status', 'pending')->count(),
            'approved' => Product::where('approval_status', 'approved')->count(),
            'rejected' => Product::where('approval_status', 'rejected')->count(),
        ];

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'data' => ProductResource::collection(collect($paginator->items()))->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'counts' => $counts,
        ]);
    }

    public function approval(Request $request, int $id)
    {
        $data = $request->validate([
            'approval_status' => ['required', 'in:pending,approved,rejected'],
            'rejection_reason' => ['nullable', 'required_if:approval_status,rejected', 'string', 'max:300'],
        ]);

        $product = Product::with(['store.user', 'category', 'brand', 'variants'])->findOrFail($id);

        if ($data['approval_status'] === 'approved' && $product->variants()->count() === 0) {
            throw ValidationException::withMessages(['approval_status' => 'لا يمكن اعتماد منتج بدون متغيرات (مقاسات/ألوان).']);
        }

        $product->update([
            'approval_status' => $data['approval_status'],
            'rejection_reason' => $data['approval_status'] === 'rejected' ? $data['rejection_reason'] : null,
        ]);

        $storeUser = $product->store?->user;
        if ($storeUser) {
            $message = match ($data['approval_status']) {
                'approved' => "تم اعتماد منتجك «{$product->name}» وهو الآن معروض للزبائن.",
                'rejected' => "تم رفض منتج «{$product->name}»: {$data['rejection_reason']}",
                default => "تمت إعادة منتج «{$product->name}» إلى حالة قيد المراجعة.",
            };
            $this->notifications->send(
                $storeUser,
                'تحديث اعتماد المنتج',
                $message,
                ['type' => 'product_approval', 'product_id' => $product->id, 'status' => $data['approval_status']],
                '/agency/products'
            );
        }

        $label = match ($data['approval_status']) {
            'approved' => 'تم اعتماد المنتج',
            'rejected' => 'تم رفض المنتج',
            default => 'تم إرجاع المنتج لقيد المراجعة',
        };

        return $this->ok(new ProductResource($product->fresh(['store', 'category', 'brand', 'variants'])), $label);
    }

    public function toggleActive(int $id)
    {
        $product = Product::with(['store', 'category', 'brand', 'variants'])->findOrFail($id);
        $product->update(['is_active' => ! $product->is_active]);

        return $this->ok(new ProductResource($product->fresh(['store', 'category', 'brand', 'variants'])), $product->is_active ? 'تم تفعيل عرض المنتج' : 'تم إيقاف عرض المنتج');
    }

    public function destroy(int $id)
    {
        $product = Product::findOrFail($id);
        $product->delete();

        return $this->ok(null, 'تم حذف المنتج');
    }
}
