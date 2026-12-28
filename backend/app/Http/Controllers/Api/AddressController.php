<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AddressResource;
use App\Models\Address;
use Illuminate\Http\Request;

class AddressController extends Controller
{
    public function index(Request $request)
    {
        $addresses = $request->user()->addresses()->orderByDesc('is_default')->latest()->get();
        return $this->ok(AddressResource::collection($addresses));
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $data = $request->validate($this->rules());
        $isFirst = $user->addresses()->count() === 0;
        $makeDefault = $isFirst || ! empty($data['is_default']);

        if ($makeDefault) {
            $user->addresses()->update(['is_default' => false]);
        }
        $address = $user->addresses()->create([
            'label' => $data['label'] ?? 'المنزل',
            'recipient_name' => $data['recipient_name'],
            'phone' => $data['phone'],
            'city' => $data['city'],
            'district' => $data['district'] ?? null,
            'street_address' => $data['street_address'],
            'building_details' => $data['building_details'] ?? null,
            'is_default' => $makeDefault,
        ]);

        return $this->ok(new AddressResource($address), 'تم حفظ العنوان بنجاح', 201);
    }

    public function update(Request $request, Address $address)
    {
        $user = $request->user();
        abort_if($address->user_id !== $user->id, 403, 'غير مصرح');
        $data = $request->validate($this->rules());

        if (! empty($data['is_default'])) {
            $user->addresses()->where('id', '!=', $address->id)->update(['is_default' => false]);
        }
        $address->update($data);

        return $this->ok(new AddressResource($address->fresh()), 'تم تحديث العنوان');
    }

    public function destroy(Request $request, Address $address)
    {
        $user = $request->user();
        abort_if($address->user_id !== $user->id, 403, 'غير مصرح');
        $wasDefault = $address->is_default;
        $address->delete();
        if ($wasDefault) {
            $next = $user->addresses()->latest()->first();
            $next?->update(['is_default' => true]);
        }
        return $this->ok(null, 'تم حذف العنوان');
    }

    private function rules(): array
    {
        return [
            'label' => ['nullable', 'string', 'max:60'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:30'],
            'city' => ['required', 'string', 'max:80'],
            'district' => ['nullable', 'string', 'max:120'],
            'street_address' => ['required', 'string', 'max:255'],
            'building_details' => ['nullable', 'string', 'max:255'],
            'is_default' => ['nullable', 'boolean'],
        ];
    }
}
