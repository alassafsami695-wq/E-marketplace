<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use Database\Seeders\Concerns\SeedsImages;
use Illuminate\Database\Seeder;

class TaxonomySeeder extends Seeder
{
    use SeedsImages;

    public function run(): void
    {
        $categories = [
            ['name' => 'فساتين', 'slug' => 'dresses', 'sort_order' => 1, 'label' => 'DRESSES', 'hex' => '#6d1f2c'],
            ['name' => 'أحذية', 'slug' => 'shoes', 'sort_order' => 2, 'label' => 'SHOES', 'hex' => '#3f4a5a'],
            ['name' => 'حقائب', 'slug' => 'bags', 'sort_order' => 3, 'label' => 'BAGS', 'hex' => '#8a5a3a'],
            ['name' => 'عبايات', 'slug' => 'abayas', 'sort_order' => 4, 'label' => 'ABAYAS', 'hex' => '#1f1d1a'],
            ['name' => 'أطقم', 'slug' => 'sets', 'sort_order' => 5, 'label' => 'SETS', 'hex' => '#5b6247'],
            ['name' => 'إكسسوارات', 'slug' => 'accessories', 'sort_order' => 6, 'label' => 'ACCESSORIES', 'hex' => '#a07a45'],
        ];
        foreach ($categories as $c) {
            $image = $this->resolveImage($c['slug'], $c['label'], $c['hex'], 'categories', 1200, 900);
            Category::updateOrCreate(
                ['slug' => $c['slug']],
                ['name' => $c['name'], 'sort_order' => $c['sort_order'], 'image' => $image]
            );
        }

        $brands = [
            ['name' => '440', 'slug' => '440', 'is_featured' => true, 'description' => 'ماركة أحذية وإكسسوارات شبابية عصرية.'],
            ['name' => 'ديادورة', 'slug' => 'diadora', 'is_featured' => true, 'description' => 'ماركة إيطالية عريقة في الأحذية والملابس الرياضية.'],
            ['name' => 'لوميير', 'slug' => 'lumiere', 'is_featured' => true, 'description' => 'دار أزياء راقية لفساتين السهرة والعبايات الفاخرة.'],
            ['name' => 'نوار', 'slug' => 'nawar', 'is_featured' => true, 'description' => 'تصاميم نسائية أنيقة تجمع بين الأصالة والحداثة.'],
            ['name' => 'إيلا', 'slug' => 'ella', 'is_featured' => false, 'description' => 'أزياء نسائية يومية بخامات مريحة.'],
            ['name' => 'أورورا', 'slug' => 'aurora', 'is_featured' => false, 'description' => 'إكسسوارات وأطقم كاجوال أنيقة.'],
            ['name' => 'كاسا', 'slug' => 'casa', 'is_featured' => false, 'description' => 'حقائب وأحذية وإكسسوارات جلدية فاخرة.'],
        ];
        foreach ($brands as $b) {
            Brand::updateOrCreate(['slug' => $b['slug']], $b);
        }
    }
}
