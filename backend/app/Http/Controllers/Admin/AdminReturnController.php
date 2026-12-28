<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReturnRequestResource;
use App\Models\ReturnRequest;
use App\Services\ReturnService;
use Illuminate\Http\Request;

class AdminReturnController extends Controller
{
    public function __construct(private ReturnService $returnService) {}

    public function index(Request $request)
    {
        $query = ReturnRequest::with(['item', 'order', 'user', 'store']);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        if ($request->filled('store_id')) {
            $query->where('store_id', (int) $request->input('store_id'));
        }

        $counts = [];
        foreach (array_keys(ReturnRequest::STATUS_LABELS) as $status) {
            $counts[$status] = ReturnRequest::where('status', $status)->count();
        }
        $counts['all'] = array_sum($counts);

        $paginator = $query->latest()->paginate(min(50, max(1, (int) $request->input('per_page', 12))));

        return response()->json([
            'success' => true,
            'message' => 'تم بنجاح',
            'data' => ReturnRequestResource::collection(collect($paginator->items()))->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'counts' => $counts,
        ]);
    }

    public function updateStatus(Request $request, int $id)
    {
        $return = ReturnRequest::findOrFail($id);
        $data = $request->validate([
            'status' => ['required', 'in:approved,rejected,received,inspection_passed,inspection_failed,completed'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $return = $this->returnService->updateStatus($return, $data['status'], $data['note'] ?? null, $request->user(), true);

        return $this->ok(new ReturnRequestResource($return), 'تم تحديث حالة طلب الاستبدال/الإرجاع.');
    }
}
