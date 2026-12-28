<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\BrandResource;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ProductResource;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\Setting;
use App\Services\OrderService;
use App\Services\SellerTrustService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    private const PRODUCT_RELATIONS = ['brand', 'category', 'store', 'variants'];

    public function home()
    {
        $featured = Product::visible()->with(self::PRODUCT_RELATIONS)->where('is_featured', true)
            ->latest()->limit(8)->get();
        $newest = Product::visible()->with(self::PRODUCT_RELATIONS)->latest()->limit(8)->get();
        $brands = Brand::withCount(['products' => fn ($q) => $q->visible()])->orderByDesc('is_featured')->orderByDesc('products_count')->get();
        $categories = Category::withCount(['products' => fn ($q) => $q->visible()])->orderBy('sort_order')->get();

        return $this->ok([
            'featured' => ProductResource::collection($featured),
            'newest' => ProductResource::collection($newest),
            'brands' => BrandResource::collection($brands),
            'categories' => CategoryResource::collection($categories),
            'settings' => Setting::publicSettings(),
        ]);
    }

    public function products(Request $request)
    {
        $query = Product::visible()->with(self::PRODUCT_RELATIONS);
        $this->applyProductFilters($query, $request);

        $perPage = min(48, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->paginate($perPage)->withQueryString();

        return $this->paginated($paginator, ProductResource::class);
    }

    public function product(Request $request, string $slug, SellerTrustService $trust)
    {
        $product = Product::visible()->with(self::PRODUCT_RELATIONS)->where('slug', $slug)->firstOrFail();
        Product::whereKey($product->id)->increment('views_count');
        $product->views_count++;

        $related = Product::visible()->with(self::PRODUCT_RELATIONS)
            ->where('id', '!=', $product->id)
            ->where(function ($q) use ($product) {
                $q->where('category_id', $product->category_id)->orWhere('brand_id', $product->brand_id);
            })
            ->inRandomOrder()->limit(4)->get();

        return $this->ok([
            'product' => new ProductResource($product),
            'related' => ProductResource::collection($related),
            'seller_trust' => $product->store ? $trust->metrics($product->store) : null,
            'size_exchange_policy' => Setting::get('size_exchange_policy'),
        ]);
    }

    public function brands(Request $request)
    {
        $query = Brand::withCount(['products' => fn ($q) => $q->visible()]);
        if ($request->filled('featured')) {
            $query->where('is_featured', true);
        }

        return $this->ok(BrandResource::collection($query->orderByDesc('products_count')->orderBy('name')->get()));
    }

    public function brand(Request $request, string $slug)
    {
        $brand = Brand::withCount(['products' => fn ($q) => $q->visible()])->where('slug', $slug)->firstOrFail();
        $query = Product::visible()->with(self::PRODUCT_RELATIONS)->where('brand_id', $brand->id);
        $this->applyProductFilters($query, $request, false);
        $perPage = min(48, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'brand' => new BrandResource($brand),
            'data' => ProductResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function categories()
    {
        $categories = Category::withCount(['products' => fn ($q) => $q->visible()])->orderBy('sort_order')->get();

        return $this->ok(CategoryResource::collection($categories));
    }

    public function category(Request $request, string $slug)
    {
        $category = Category::withCount(['products' => fn ($q) => $q->visible()])->where('slug', $slug)->firstOrFail();
        $query = Product::visible()->with(self::PRODUCT_RELATIONS)->where('category_id', $category->id);
        $this->applyProductFilters($query, $request, false);
        $perPage = min(48, max(1, (int) $request->input('per_page', 12)));
        $paginator = $query->paginate($perPage)->withQueryString();

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'category' => new CategoryResource($category),
            'data' => ProductResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function settings()
    {
        return $this->ok(Setting::publicSettings());
    }

    public function validateCoupon(Request $request, OrderService $orderService)
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:60'],
            'subtotal' => ['required', 'numeric', 'min:0'],
        ]);
        $user = auth('sanctum')->user();
        $result = $orderService->previewCoupon($user, $data['code'], (float) $data['subtotal']);

        return $this->ok($result, $result['message']);
    }

    /**
     * تطبيق التصفية الذكية: الماركة، الفئة، المقاس، اللون، السعر، البحث، الترتيب.
     */
    private function applyProductFilters(Builder $query, Request $request, bool $withTaxonomy = true): void
    {
        if ($request->filled('brand')) {
            $brands = array_filter(explode(',', (string) $request->input('brand')));
            $query->whereHas('brand', fn ($q) => $q->whereIn('slug', $brands)->orWhereIn('id', array_map('intval', $brands)));
        }
        if ($request->filled('category')) {
            $categories = array_filter(explode(',', (string) $request->input('category')));
            $query->whereHas('category', fn ($q) => $q->whereIn('slug', $categories)->orWhereIn('id', array_map('intval', $categories)));
        }
        if ($request->filled('size')) {
            $sizes = array_filter(explode(',', (string) $request->input('size')));
            $query->whereHas('variants', fn ($q) => $q->whereIn('size', $sizes)->where('is_available', true)->where('stock_quantity', '>', 0));
        }
        if ($request->filled('color')) {
            $colors = array_filter(explode(',', (string) $request->input('color')));
            $query->whereHas('variants', fn ($q) => $q->whereIn('color', $colors)->where('is_available', true)->where('stock_quantity', '>', 0));
        }
        if ($request->filled('min_price')) {
            $query->where('price', '>=', (float) $request->input('min_price'));
        }
        if ($request->filled('max_price')) {
            $query->where('price', '<=', (float) $request->input('max_price'));
        }
        if ($request->filled('q')) {
            $term = trim((string) $request->input('q'));
            $query->where(function ($q) use ($term) {
                $like = '%'.$term.'%';
                $q->where('name', 'like', $like)
                    ->orWhereHas('brand', fn ($b) => $b->where('name', 'like', $like))
                    ->orWhereHas('category', fn ($c) => $c->where('name', 'like', $like))
                    ->orWhereHas('store', fn ($s) => $s->where('name', 'like', $like));
            });
        }
        if ($request->filled('featured')) {
            $query->where('is_featured', filter_var($request->input('featured'), FILTER_VALIDATE_BOOLEAN));
        }
        if ($request->filled('in_stock')) {
            $query->whereHas('variants', fn ($q) => $q->where('is_available', true)->where('stock_quantity', '>', 0));
        }
        if ($request->filled('store')) {
            $query->whereHas('store', fn ($q) => $q->where('slug', $request->input('store')));
        }

        $sort = $request->input('sort', 'newest');
        match ($sort) {
            'price_asc' => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'popular' => $query->orderByDesc('views_count'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };
    }
}
