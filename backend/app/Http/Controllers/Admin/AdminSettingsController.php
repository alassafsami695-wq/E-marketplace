<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;

class AdminSettingsController extends Controller
{
    public function index()
    {
        return $this->ok(Setting::publicSettings());
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'platform_name' => ['sometimes', 'required', 'string', 'max:120'],
            'shipping_fee' => ['sometimes', 'required', 'numeric', 'min:0', 'max:10000'],
            'free_shipping_threshold' => ['sometimes', 'required', 'numeric', 'min:0', 'max:1000000'],
            'default_commission_rate' => ['sometimes', 'required', 'numeric', 'min:0', 'max:100'],
            'support_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'size_exchange_policy' => ['sometimes', 'required', 'string', 'max:2000'],
        ]);

        foreach ($data as $key => $value) {
            Setting::set($key, $value);
        }

        return $this->ok(Setting::publicSettings(), 'تم حفظ الإعدادات بنجاح');
    }
}
