<?php

namespace App\Support;

use Illuminate\Support\Str;

class Slug
{
    /**
     * توليد slug فريد يدعم الأسماء العربية (مع لاحقة عشوائية عند الحاجة).
     */
    public static function unique(string $modelClass, string $name, ?int $ignoreId = null, string $fallbackPrefix = 'item'): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = $fallbackPrefix.'-'.Str::lower(Str::random(5));
        }
        $base = Str::limit($base, 80, '');
        $slug = $base;
        $i = 1;
        while ($modelClass::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.(++$i);
        }
        return $slug;
    }
}
