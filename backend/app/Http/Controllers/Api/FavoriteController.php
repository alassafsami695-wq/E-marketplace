<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Favorite;
use App\Models\Product;
use Illuminate\Http\Request;

class FavoriteController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $favorites = Favorite::with(['product' => fn ($q) => $q->with(['brand', 'category', 'store', 'variants'])])
            ->where('user_id', $user->id)
            ->whereHas('product', fn ($q) => $q->visible())
            ->latest()->get();

        $products = $favorites->map(fn ($f) => (new ProductResource($f->product))->resolve())->values();

        return $this->ok([
            'items' => $products,
            'ids' => $favorites->pluck('product_id')->values(),
        ]);
    }

    public function toggle(Request $request, int $productId)
    {
        $user = $request->user();
        $product = Product::visible()->findOrFail($productId);

        $existing = Favorite::where('user_id', $user->id)->where('product_id', $product->id)->first();
        if ($existing) {
            $existing->delete();
            return $this->ok(['favorited' => false, 'product_id' => $product->id], 'تمت الإزالة من المفضلة');
        }
        Favorite::create(['user_id' => $user->id, 'product_id' => $product->id]);

        return $this->ok(['favorited' => true, 'product_id' => $product->id], 'تمت الإضافة إلى المفضلة');
    }

    public function destroy(Request $request, int $productId)
    {
        Favorite::where('user_id', $request->user()->id)->where('product_id', $productId)->delete();
        return $this->ok(null, 'تمت الإزالة من المفضلة');
    }
}
