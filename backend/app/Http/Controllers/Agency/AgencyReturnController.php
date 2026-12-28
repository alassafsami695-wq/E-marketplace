<?php

namespace App\Http\Controllers\Agency;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReturnRequestResource;
use App\Models\ReturnRequest;
use App\Services\ReturnService;
use Illuminate\Http\Request;

class AgencyReturnController extends Controller
{
    public function __construct(private ReturnService $returnService) {}

    public function index(Request $request)
    {
        $store = $this->agencyStore($request);
        $query = ReturnRequest::where('store_id', $store->id)->with(['item', 'order', 'user', 'store']);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }
        $perPage = min(50, max(1, (int) $request->input('per_page', 10)));
        $paginator = $query->latest()->paginate($perPage)->withQueryString();

        $counts = [];
        foreach (array_keys(ReturnRequest::STATUS_LABELS) as $status) {
            $counts[$status] = ReturnRequest::where('store_id', $store->id)->where('status', $status)->count();
        }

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
        $store = $this->agencyStore($request);
        $return = ReturnRequest::where('store_id', $store->id)->findOrFail($id);

        $data = $request->validate([
            'status' => ['required', 'in:approved,rejected,received,inspection_passed,inspection_failed,completed'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $return = $this->returnService->updateStatus($return, $data['status'], $data['note'] ?? null, $request->user(), false);

        return $this->ok(new ReturnRequestResource($return), 'تم تحديث حالة طلب الاستبدال/الإرجاع.');
    }
}
