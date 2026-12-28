<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReviewController extends Controller
{
    public function index(string $slug)
    {
        $product = Product::visible()->where('slug', $slug)->firstOrFail();
        $page = DB::table('product_reviews')->where('product_id', $product->id)->where('status', 'published')
            ->latest('id')->paginate(10, ['id', 'rating', 'body', 'created_at']);

        return $this->ok(['items' => $page->items(), 'page' => $page->currentPage(), 'last_page' => $page->lastPage()]);
    }

    public function store(Request $request, string $slug)
    {
        $buyer = $request->user();
        abort_unless($buyer->isCustomer(), 403);
        $data = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'body' => ['required', 'string', 'min:5', 'max:1000'],
        ]);
        $product = Product::visible()->where('slug', $slug)->firstOrFail();

        $status = DB::transaction(function () use ($buyer, $product, $data) {
            User::query()->lockForUpdate()->findOrFail($buyer->id);
            $item = OrderItem::where('product_id', $product->id)->where('status', 'confirmed')
                ->whereHas('order', fn ($order) => $order->where('user_id', $buyer->id)
                    ->where('status', Order::STATUS_DELIVERED)->where('payment_status', 'paid'))
                ->whereDoesntHave('returnRequests', fn ($returns) => $returns->where('type', 'return')->where('status', 'completed'))
                ->latest('id')->first();
            if (! $item) {
                throw ValidationException::withMessages(['body' => 'يمكن تقييم القطع التي تم شراؤها وتسليمها فقط.']);
            }

            $reviews = DB::table('product_reviews');
            if ((clone $reviews)->where('product_id', $product->id)->where('user_id', $buyer->id)->exists()) {
                throw ValidationException::withMessages(['body' => 'تم تقييم هذه القطعة مسبقاً.']);
            }
            $normalized = preg_replace('/[^\p{L}\p{N}]+/u', '', mb_strtolower($data['body']));
            $signature = hash('sha256', $normalized);
            $flags = [];
            if (mb_strlen($normalized) >= 20 && (clone $reviews)->where('normalized_body', $signature)->exists()) {
                $flags[] = 'duplicate_text';
            }
            if (preg_match('~https?://|www\.~i', $data['body'])) {
                $flags[] = 'external_link';
            }
            if ((clone $reviews)->where('user_id', $buyer->id)->where('created_at', '>=', now()->subHour())->count() >= 3) {
                $flags[] = 'review_burst';
            }
            $status = $flags === [] ? 'published' : 'pending';
            $id = $reviews->insertGetId([
                'product_id' => $product->id,
                'user_id' => $buyer->id,
                'order_item_id' => $item->id,
                'rating' => $data['rating'],
                'body' => $data['body'],
                'normalized_body' => $signature,
                'flags' => json_encode($flags, JSON_THROW_ON_ERROR),
                'status' => $status,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            AuditService::record($buyer->id, 'review.submitted', $id, ['flags' => $flags, 'status' => $status]);

            return $status;
        }, 3);

        return $this->ok(['status' => $status], $status === 'pending' ? 'تم إرسال التقييم للمراجعة.' : 'تم نشر التقييم.', 201);
    }

    public function pending()
    {
        $page = DB::table('product_reviews')->where('status', 'pending')->latest('id')->paginate(20);

        return $this->ok(['items' => $page->items(), 'page' => $page->currentPage(), 'last_page' => $page->lastPage()]);
    }

    public function moderate(Request $request, int $id)
    {
        $data = $request->validate(['status' => ['required', 'in:published,rejected']]);
        DB::transaction(function () use ($request, $id, $data) {
            $updated = DB::table('product_reviews')->where('id', $id)->where('status', 'pending')
                ->update(['status' => $data['status'], 'updated_at' => now()]);
            abort_unless($updated, 404);
            AuditService::record($request->user()->id, 'review.moderated', $id, ['status' => $data['status']]);
        });

        return $this->ok(null, 'تمت مراجعة التقييم.');
    }
}
