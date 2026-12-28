<?php

namespace App\Http\Controllers\Agency;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Http\Resources\VariantResource;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\NotificationService;
use App\Support\Media;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AgencyProductController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Request $request)
    {
        $store = $this->agencyStore($request);
        $query = Product::where('store_id', $store->id)->with(['category', 'brand', 'variants', 'store']);

        if ($request->filled('q')) {
            $query->where('name', 'like', '%'.trim((string) $request->input('q')).'%');
        }
        if ($request->filled('approval_status')) {
            $query->where('approval_status', $request->input('approval_status'));
        }
        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->input('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        $perPage = min(50, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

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
            'counts' => [
                'all' => Product::where('store_id', $store->id)->count(),
                'pending' => Product::where('store_id', $store->id)->where('approval_status', 'pending')->count(),
                'approved' => Product::where('store_id', $store->id)->where('approval_status', 'approved')->count(),
                'rejected' => Product::where('store_id', $store->id)->where('approval_status', 'rejected')->count(),
            ],
        ]);
    }

    public function show(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $product = Product::where('store_id', $store->id)->with(['category', 'brand', 'variants', 'store'])->findOrFail($id);

        return $this->ok(new ProductResource($product));
    }

    public function store(Request $request)
    {
        $store = $this->agencyStore($request);
        $data = $request->validate($this->rules(true));
        $this->assertNoDuplicateVariants($data['variants']);

        $product = DB::transaction(function () use ($data, $store) {
            $product = Product::create([
                'store_id' => $store->id,
                'category_id' => $data['category_id'],
                'brand_id' => $data['brand_id'] ?? null,
                'name' => $data['name'],
                'slug' => Slug::unique(Product::class, $data['name'], null, 'piece'),
                'description' => $data['description'] ?? null,
                'price' => $data['price'],
                'compare_at_price' => $data['compare_at_price'] ?? null,
                'images' => array_values($data['images'] ?? []),
                'approval_status' => 'pending',
                'is_active' => true,
            ]);

            foreach ($data['variants'] as $v) {
                $product->variants()->create([
                    'size' => trim($v['size']),
                    'color' => trim($v['color']),
                    'color_hex' => $v['color_hex'] ?? null,
                    'sku' => $v['sku'] ?? null,
                    'price_override' => $v['price_override'] ?? null,
                    'stock_quantity' => $v['stock_quantity'],
                    'is_available' => $v['is_available'] ?? true,
                ]);
            }
            return $product;
        });

        $this->notifications->sendToAdmins(
            'منتج جديد بانتظار الاعتماد',
            'أضافت وكالة «'.$store->name.'» منتجاً جديداً: «'.$product->name.'» وهو بانتظار الاعتماد.',
            ['type' => 'product_pending', 'product_id' => $product->id],
            '/admin/products'
        );

        return $this->ok(new ProductResource($product->load(['category', 'brand', 'variants', 'store'])), 'تمت إضافة المنتج بنجاح، وهو الآن بانتظار اعتماد الإدارة.', 201);
    }

    public function update(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $product = Product::where('store_id', $store->id)->with('variants')->findOrFail($id);
        $data = $request->validate($this->rules(false));

        if (isset($data['variants'])) {
            $this->assertNoDuplicateVariants($data['variants']);
            foreach ($data['variants'] as $v) {
                if (! empty($v['id']) && ! $product->variants->contains('id', (int) $v['id'])) {
                    throw ValidationException::withMessages(['variants' => 'أحد المتغيرات لا ينتمي لهذا المنتج.']);
                }
            }
        }

        DB::transaction(function () use ($product, $data) {
            $attrs = [
                'category_id' => $data['category_id'],
                'brand_id' => $data['brand_id'] ?? null,
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'price' => $data['price'],
                'compare_at_price' => $data['compare_at_price'] ?? null,
            ];
            if (array_key_exists('images', $data)) {
                $attrs['images'] = array_values($data['images'] ?? []);
            }
            if ($product->approval_status === 'rejected') {
                $attrs['approval_status'] = 'pending';
                $attrs['rejection_reason'] = null;
            }
            $product->update($attrs);

            if (isset($data['variants'])) {
                $existing = $product->variants()->get()->keyBy('id');
                $keptIds = [];
                foreach ($data['variants'] as $v) {
                    $payload = [
                        'size' => trim($v['size']),
                        'color' => trim($v['color']),
                        'color_hex' => $v['color_hex'] ?? null,
                        'sku' => $v['sku'] ?? null,
                        'price_override' => $v['price_override'] ?? null,
                        'stock_quantity' => $v['stock_quantity'],
                        'is_available' => $v['is_available'] ?? true,
                    ];
                    if (! empty($v['id']) && $existing->has((int) $v['id'])) {
                        $variant = $existing->get((int) $v['id']);
                        $variant->update($payload);
                        $keptIds[] = $variant->id;
                    } else {
                        $created = $product->variants()->create($payload);
                        $keptIds[] = $created->id;
                    }
                }
                $product->variants()->whereNotIn('id', $keptIds)->delete();
            }
        });

        if ($product->wasChanged('approval_status')) {
            $this->notifications->sendToAdmins(
                'منتج بانتظار الاعتماد',
                'أعادت وكالة «'.$store->name.'» تقديم المنتج «'.$product->name.'» للاعتماد بعد تعديله.',
                ['type' => 'product_pending', 'product_id' => $product->id],
                '/admin/products'
            );
        }

        return $this->ok(new ProductResource($product->fresh(['category', 'brand', 'variants', 'store'])), 'تم تحديث المنتج بنجاح');
    }

    public function destroy(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $product = Product::where('store_id', $store->id)->findOrFail($id);
        $product->delete();

        return $this->ok(null, 'تم حذف المنتج');
    }

    public function toggleActive(Request $request, int $id)
    {
        $store = $this->agencyStore($request);
        $product = Product::where('store_id', $store->id)->with(['category', 'brand', 'variants', 'store'])->findOrFail($id);
        $product->update(['is_active' => ! $product->is_active]);

        return $this->ok(new ProductResource($product->fresh(['category', 'brand', 'variants', 'store'])), $product->is_active ? 'تم إعادة نشر المنتج' : 'تم إخفاء المنتج مؤقتاً');
    }

    public function uploadImage(Request $request)
    {
        $store = $this->agencyStore($request);
        $request->validate([
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);
        $path = $request->file('image')->store("stores/{$store->id}/products", 'public');

        return $this->ok(['path' => $path, 'url' => Media::url($path)], 'تم رفع الصورة بنجاح', 201);
    }

    public function storeVariant(Request $request, int $productId)
    {
        $store = $this->agencyStore($request);
        $product = Product::where('store_id', $store->id)->findOrFail($productId);
        $data = $request->validate($this->variantRules());
        $this->assertVariantUnique($product->id, $data['size'], $data['color']);

        $variant = $product->variants()->create([
            'size' => trim($data['size']),
            'color' => trim($data['color']),
            'color_hex' => $data['color_hex'] ?? null,
            'sku' => $data['sku'] ?? null,
            'price_override' => $data['price_override'] ?? null,
            'stock_quantity' => $data['stock_quantity'] ?? 0,
            'is_available' => $data['is_available'] ?? true,
        ]);

        return $this->ok(new VariantResource($variant->load('product')), 'تمت إضافة المتغير بنجاح', 201);
    }

    public function updateVariant(Request $request, int $variantId)
    {
        $store = $this->agencyStore($request);
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->where('store_id', $store->id))->findOrFail($variantId);
        $data = $request->validate($this->variantRules(true));

        $size = $data['size'] ?? $variant->size;
        $color = $data['color'] ?? $variant->color;
        $this->assertVariantUnique($variant->product_id, $size, $color, $variant->id);

        $payload = $data;
        if (array_key_exists('size', $payload)) $payload['size'] = trim($payload['size']);
        if (array_key_exists('color', $payload)) $payload['color'] = trim($payload['color']);
        $variant->update($payload);

        return $this->ok(new VariantResource($variant->fresh('product')), 'تم تحديث المتغير');
    }

    /**
     * التحكم السريع: إيقاف/تفعيل التوفر أو تحديث الكمية بضغطة واحدة.
     */
    public function updateAvailability(Request $request, int $variantId)
    {
        $store = $this->agencyStore($request);
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->where('store_id', $store->id))->findOrFail($variantId);
        $data = $request->validate([
            'is_available' => ['sometimes', 'boolean'],
            'stock_quantity' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ]);
        $variant->update($data);
        $variant->load('product');

        $message = ! $variant->is_available
            ? 'تم إيقاف المتغير مؤقتاً ولن يظهر للزبائن كمتوفر'
            : ($variant->stock_quantity <= 0 ? 'تم تحديث الكمية — المتغير الآن نفدت كميته' : 'المتغير متوفر الآن');

        return $this->ok(new VariantResource($variant), $message);
    }

    public function destroyVariant(Request $request, int $variantId)
    {
        $store = $this->agencyStore($request);
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->where('store_id', $store->id))->findOrFail($variantId);
        $variant->delete();

        return $this->ok(null, 'تم حذف المتغير');
    }

    private function rules(bool $creating): array
    {
        return [
            'name' => ['required', 'string', 'max:180'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'description' => ['nullable', 'string', 'max:5000'],
            'price' => ['required', 'numeric', 'min:1', 'max:999999'],
            'compare_at_price' => ['nullable', 'numeric', 'min:0', 'max:999999'],
            'images' => ['nullable', 'array', 'max:8'],
            'images.*' => ['string', 'max:500'],
            'variants' => $creating ? ['required', 'array', 'min:1', 'max:80'] : ['sometimes', 'array', 'min:1', 'max:80'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.size' => ['required', 'string', 'max:30'],
            'variants.*.color' => ['required', 'string', 'max:60'],
            'variants.*.color_hex' => ['nullable', 'string', 'max:9'],
            'variants.*.sku' => ['nullable', 'string', 'max:80'],
            'variants.*.price_override' => ['nullable', 'numeric', 'min:0', 'max:999999'],
            'variants.*.stock_quantity' => ['required', 'integer', 'min:0', 'max:100000'],
            'variants.*.is_available' => ['nullable', 'boolean'],
        ];
    }

    private function variantRules(bool $updating = false): array
    {
        $req = $updating ? 'sometimes' : 'required';
        return [
            'size' => [$req, 'string', 'max:30'],
            'color' => [$req, 'string', 'max:60'],
            'color_hex' => ['nullable', 'string', 'max:9'],
            'sku' => ['nullable', 'string', 'max:80'],
            'price_override' => ['nullable', 'numeric', 'min:0', 'max:999999'],
            'stock_quantity' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'is_available' => ['sometimes', 'boolean'],
        ];
    }

    private function assertNoDuplicateVariants(array $variants): void
    {
        $seen = [];
        foreach ($variants as $v) {
            $key = mb_strtolower(trim($v['size'])).'|'.mb_strtolower(trim($v['color']));
            if (isset($seen[$key])) {
                throw ValidationException::withMessages(['variants' => 'لا يمكن تكرار نفس المقاس واللون أكثر من مرة.']);
            }
            $seen[$key] = true;
        }
    }

    private function assertVariantUnique(int $productId, string $size, string $color, ?int $ignoreId = null): void
    {
        $exists = ProductVariant::where('product_id', $productId)
            ->where('size', trim($size))->where('color', trim($color))
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();
        if ($exists) {
            throw ValidationException::withMessages(['size' => 'هذا المقاس واللون موجودان مسبقاً لنفس المنتج.']);
        }
    }
}
