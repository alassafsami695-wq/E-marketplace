<?php

namespace Database\Seeders;

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\Store;
use Database\Seeders\Concerns\SeedsImages;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class ProductSeeder extends Seeder
{
    use SeedsImages;

    public function run(): void
    {
        $clothingSizes = ['S', 'M', 'L', 'XL'];
        $shoeSizes = ['38', '39', '40', '41', '42', '43', '44'];
        $oneSize = ['مقاس واحد'];

        $store = fn (string $slug) => Store::where('slug', $slug)->firstOrFail();
        $cat = fn (string $slug) => Category::where('slug', $slug)->firstOrFail()->id;
        $brand = fn (string $slug) => Brand::where('slug', $slug)->firstOrFail()->id;

        $stores = [
            0 => $store('agency-440'),
            1 => $store('bait-diadora'),
            2 => $store('atelier-lumiere'),
            3 => $store('dar-alanaqa'),
        ];

        $products = [
            ['key' => 'sneaker-440-white', 'store' => 0, 'category' => 'shoes', 'brand' => '440', 'name' => 'حذاء رياضي 440 كلاسيك أبيض', 'price' => 10500, 'compare_at_price' => 12000, 'images' => ['sneaker-440-white-1', 'sneaker-440-white-2'], 'featured' => true, 'description' => 'حذاء رياضي كلاسيكي من ماركة 440 بتصميم أنيق يناسب الإطلالات اليومية والرياضية. جلد صناعي فاخر بنعل مريح مضاد للانزلاق، متوفر بعدة مقاسات وألوان.', 'sizes' => $shoeSizes, 'colors' => [['أبيض', '#f4f1ec'], ['رمادي', '#8d8d8d'], ['أسود', '#1c1c1c']]],
            ['key' => 'sneaker-440-black', 'store' => 0, 'category' => 'shoes', 'brand' => '440', 'name' => 'حذاء رياضي 440 إصدار محدود أسود', 'price' => 13000, 'images' => ['sneaker-440-black-1', 'sneaker-440-black-2'], 'featured' => true, 'description' => 'الإصدار المحدود من 440 بتصميم أسود مطفأ وتفاصيل لامعة. خامات بريميوم ونعل مرن يوفر ثباتاً طوال اليوم.', 'sizes' => ['40', '41', '42', '43', '44'], 'colors' => [['أسود', '#151515'], ['فحمي', '#3a3a3a']], 'out' => ['44|أسود', '40|فحمي']],
            ['key' => 'sneaker-440-grey', 'store' => 0, 'category' => 'shoes', 'brand' => '440', 'name' => 'حذاء جري 440 إيرو رمادي', 'price' => 11500, 'images' => ['sneaker-440-grey-1', 'sneaker-440-grey-2'], 'featured' => false, 'description' => 'حذاء جري خفيف الوزن بتقنية تهوية متقدمة ونعل ممتص للصدمات، مثالي للجري والتمارين اليومية.', 'sizes' => ['39', '40', '41', '42', '43', '44'], 'colors' => [['رمادي', '#7e8287'], ['أزرق', '#27476e']]],
            ['key' => 'bag-casa-camel', 'store' => 0, 'category' => 'bags', 'brand' => 'casa', 'name' => 'حقيبة كتف كاسا جلد طبيعي', 'price' => 15500, 'compare_at_price' => 17500, 'images' => ['bag-casa-camel-1'], 'featured' => true, 'description' => 'حقيبة كتف من الجلد الطبيعي بلون الجملي مع إكسسوارات ذهبية وحزام قابل للتعديل. مساحة داخلية عملية مع جيوب متعددة.', 'sizes' => $oneSize, 'colors' => [['جملي', '#b98a5e'], ['أسود', '#1f1f1f'], ['عاجي', '#efe6d8']]],
            ['key' => 'dress-ella-emerald', 'store' => 0, 'category' => 'dresses', 'brand' => 'ella', 'name' => 'فستان إيلا ميدي حريري أخضر زمردي', 'price' => 20500, 'images' => ['dress-ella-emerald-1'], 'featured' => true, 'description' => 'فستان ميدي من الحرير الطبيعي بقصة انسيابية أنيقة ولون زمردي جذاب، مناسب للمناسبات واللقاءات المسائية.', 'sizes' => $clothingSizes, 'colors' => [['أخضر زمردي', '#1f5c4a'], ['أسود', '#1b1b1b']], 'paused' => ['XL|أسود']],
            ['key' => 'set-ella-linen', 'store' => 0, 'category' => 'sets', 'brand' => 'ella', 'name' => 'طقم إيلا الكتان الصيفي', 'price' => 16000, 'images' => ['set-ella-linen-1'], 'featured' => false, 'description' => 'طقم صيفي من الكتان الطبيعي يضم قميصاً واسعاً وبنطالاً بقصة مستقيمة، خفيف ومريح لإطلالات النهار.', 'sizes' => $clothingSizes, 'colors' => [['بيج', '#d9c7b0'], ['أبيض', '#f6f3ee']]],

            ['key' => 'sneaker-diado-white', 'store' => 1, 'category' => 'shoes', 'brand' => 'diadora', 'name' => 'حذاء ديادورة رياضي رجالي أبيض أزرق', 'price' => 9000, 'compare_at_price' => 10500, 'images' => ['sneaker-diado-white-1', 'sneaker-diado-white-2'], 'featured' => true, 'description' => 'حذاء ديادورة الأصلي بتصميم رياضي كلاسيكي يجمع الأبيض والأزرق، نعل مطاطي متين وخامة قابلة للتهوية.', 'sizes' => ['40', '41', '42', '43', '44'], 'colors' => [['أبيض/أزرق', '#e8ecf2'], ['أبيض/أحمر', '#f3e6e6']]],
            ['key' => 'sneaker-diado-pink', 'store' => 1, 'category' => 'shoes', 'brand' => 'diadora', 'name' => 'حذاء ديادورة كاجوال نسائي وردي', 'price' => 10000, 'images' => ['sneaker-diado-pink-1', 'sneaker-diado-pink-2'], 'featured' => true, 'description' => 'حذاء كاجوال نسائي من ديادورة بلون وردي هادئ وتفاصيل ذهبية، خفيف ومريح للاستخدام اليومي.', 'sizes' => ['36', '37', '38', '39', '40'], 'colors' => [['وردي', '#e8b4bc'], ['كريمي', '#f1e8dd']]],
            ['key' => 'sneaker-diado-black', 'store' => 1, 'category' => 'shoes', 'brand' => 'diadora', 'name' => 'حذاء ديادورة تريننج أسود', 'price' => 11500, 'images' => ['sneaker-diado-black-1'], 'featured' => false, 'description' => 'حذاء تدريب أسود من ديادورة بنعل مرن مضاد للانزلاق وتقنية امتصاص الصدمات للتمارين المكثفة.', 'sizes' => ['40', '41', '42', '43', '44', '45'], 'colors' => [['أسود', '#161616'], ['أسود/رمادي', '#4b4b4b']]],
            ['key' => 'bag-diado-sport', 'store' => 1, 'category' => 'bags', 'brand' => 'diadora', 'name' => 'حقيبة رياضية ديادورة', 'price' => 7800, 'images' => ['bag-diado-sport-1'], 'featured' => false, 'description' => 'حقيبة رياضية عملية من ديادورة بحجم مناسب للجيم والسفر القصير، بخامة مقاومة للماء وحمالات مبطنة.', 'sizes' => $oneSize, 'colors' => [['أسود', '#1c1c1c'], ['كحلي', '#23324a']]],
            ['key' => 'set-diado-tracksuit', 'store' => 1, 'category' => 'sets', 'brand' => 'diadora', 'name' => 'طقم رياضي ديادورة كحلي', 'price' => 14000, 'images' => ['set-diado-tracksuit-1'], 'featured' => false, 'description' => 'طقم رياضي كامل من ديادورة (جاكيت + بنطال) بخامة قطنية مريحة وتصميم عصري يناسب النشاطات اليومية.', 'sizes' => ['S', 'M', 'L', 'XL', 'XXL'], 'colors' => [['كحلي', '#1f2d45'], ['أسود', '#181818'], ['رمادي', '#8a8a8a']]],
            ['key' => 'jacket-diado-black', 'store' => 1, 'category' => 'sets', 'brand' => 'diadora', 'name' => 'جاكيت رياضي ديادورة أسود', 'price' => 9500, 'images' => ['jacket-diado-black-1'], 'featured' => false, 'description' => 'جاكيت رياضي خفيف بسحاب كامل من ديادورة، مثالي للطبقات في الأجواء المعتدلة.', 'sizes' => ['S', 'M', 'L', 'XL'], 'colors' => [['أسود', '#151515'], ['أبيض', '#f1f1f1']]],

            ['key' => 'gown-lumiere-black', 'store' => 2, 'category' => 'dresses', 'brand' => 'lumiere', 'name' => 'فستان سهرة لوميير أسود مطرز', 'price' => 37500, 'compare_at_price' => 43500, 'images' => ['gown-lumiere-black-1', 'gown-lumiere-black-2'], 'featured' => true, 'description' => 'فستان سهرة طويل من دار لوميير بتطريز ذهبي يدوي على الصدر والأكمام، بقصة هادئة تمنح إطلالة ملكية. يُشحن في علبة هدايا فاخرة.', 'sizes' => ['XS', 'S', 'M', 'L'], 'colors' => [['أسود', '#121212'], ['عنابي', '#5a1622']]],
            ['key' => 'abaya-lumiere-black', 'store' => 2, 'category' => 'abayas', 'brand' => 'lumiere', 'name' => 'عباية لوميير كلاسيك بتطريز ذهبي', 'price' => 23500, 'images' => ['abaya-lumiere-black-1'], 'featured' => true, 'description' => 'عباية كلاسيكية سوداء من قماش الكريب الفاخر بتطريز ذهبي ناعم على الأكمام والحاشية، قصّة واسعة مريحة.', 'sizes' => ['52', '54', '56', '58', '60'], 'colors' => [['أسود', '#111111'], ['كحلي داكن', '#1c2333']]],
            ['key' => 'bag-lumiere-lux', 'store' => 2, 'category' => 'bags', 'brand' => 'lumiere', 'name' => 'حقيبة يد لوميير فاخرة', 'price' => 27000, 'images' => ['bag-lumiere-lux-1', 'bag-lumiere-lux-2'], 'featured' => false, 'description' => 'حقيبة يد فاخرة بتصميم كلاسيكي مفعم بالأنوثة، جلد طبيعي وسلسلة ذهبية قابلة للتعديل.', 'sizes' => $oneSize, 'colors' => [['جملي', '#b58a63'], ['أسود', '#191919'], ['عنابي', '#6a1b2a']]],
            ['key' => 'dress-nawar-rose', 'store' => 2, 'category' => 'dresses', 'brand' => 'nawar', 'name' => 'فستان نوار روز الساتان', 'price' => 18500, 'images' => ['dress-nawar-rose-1'], 'featured' => true, 'description' => 'فستان ساتان بقصة ملفوفة تبرز جمال القوام، بلون وردي هادئ وتفاصيل أنيقة تناسب المناسبات النهارية والمسائية.', 'sizes' => ['S', 'M', 'L'], 'colors' => [['وردي', '#dcb5b8'], ['زيتي', '#5b6247'], ['أسود', '#1a1a1a']]],
            ['key' => 'set-aurora-casual', 'store' => 2, 'category' => 'sets', 'brand' => 'aurora', 'name' => 'طقم أورورا الكاجوال الأنيق', 'price' => 14500, 'images' => ['set-aurora-casual-1', 'set-aurora-casual-2'], 'featured' => false, 'description' => 'طقم كاجوال راقٍ يضم بلوزة وتنورة بقصة عصرية بخامة ناعمة لا تحتاج للكي، مناسب للدوام والخروج اليومي.', 'sizes' => ['S', 'M', 'L', 'XL'], 'colors' => [['بيج', '#d8c5ad'], ['أخضر فاتح', '#a9bfa4'], ['أسود', '#1b1b1b']]],
            ['key' => 'necklace-aurora-gold', 'store' => 2, 'category' => 'accessories', 'brand' => 'aurora', 'name' => 'عقد أورورا الذهبي باللؤلؤ', 'price' => 7200, 'images' => ['necklace-aurora-gold-1', 'necklace-aurora-gold-2'], 'featured' => true, 'description' => 'عقد أنيق مطلي بالذهب عيار 18 مع حجر لؤلؤ طبيعي صغير، يضيف لمسة راقية لإطلالتك اليومية.', 'sizes' => $oneSize, 'colors' => [['ذهبي', '#c9a55b'], ['فضي', '#c0c0c0']]],

            ['key' => 'abaya-nawar-embroidered', 'store' => 3, 'category' => 'abayas', 'brand' => 'nawar', 'name' => 'عباية نوار مطرزة عملية', 'price' => 19500, 'images' => ['abaya-nawar-embroidered-1'], 'featured' => false, 'description' => 'عباية يومية عملية بتطريز خفيف أنيق على الحواف، قماش سادة مريح لا يحتاج للكي.', 'sizes' => ['52', '54', '56', '58'], 'colors' => [['أسود', '#141414'], ['بني داكن', '#3a2b22']]],
            ['key' => 'heel-casa-black', 'store' => 3, 'category' => 'shoes', 'brand' => 'casa', 'name' => 'حذاء كعب كاسا أنيق', 'price' => 14000, 'images' => ['heel-casa-black-1', 'heel-casa-black-2'], 'featured' => true, 'description' => 'حذاء بكعب متوسط أنيق من كاسا بخامة سويد ناعمة، مثالي للمناسبات والمناسبات المسائية.', 'sizes' => ['36', '37', '38', '39', '40'], 'colors' => [['أسود', '#151515'], ['جملي', '#b58a63']]],
            ['key' => 'bag-casa-cross', 'store' => 3, 'category' => 'bags', 'brand' => 'casa', 'name' => 'حقيبة كروس كاسا عملية', 'price' => 11500, 'images' => ['bag-casa-cross-1'], 'featured' => false, 'description' => 'حقيبة كروس صغيرة عملية بحزام طويل قابل للتعديل، تتسع للجوال والمحفظة والأساسيات اليومية.', 'sizes' => $oneSize, 'colors' => [['جملي', '#b98a5e'], ['أسود', '#1d1d1d'], ['أخضر زيتي', '#5c6247']]],
            ['key' => 'dress-ella-floral', 'store' => 3, 'category' => 'dresses', 'brand' => 'ella', 'name' => 'فستان إيلا الصيفي المزهر', 'price' => 14000, 'images' => ['dress-ella-floral-1', 'dress-ella-floral-2'], 'featured' => false, 'description' => 'فستان صيفي خفيف بنقشة مزهرة راقية وقصة واسعة مريحة، مثالي للإجازات والرحلات.', 'sizes' => ['S', 'M', 'L', 'XL'], 'colors' => [['أبيض مزهر', '#efe9df'], ['أزرق مزهر', '#8ea6c0']]],
            ['key' => 'watch-casa-leather', 'store' => 3, 'category' => 'accessories', 'brand' => 'casa', 'name' => 'ساعة كاسا بسوار جلدي', 'price' => 10000, 'images' => ['watch-casa-leather-1', 'watch-casa-leather-2'], 'featured' => false, 'description' => 'ساعة كلاسيكية بميناء بسيط وسوار جلد طبيعي، مقاومة للماء ومناسبة للاستخدام اليومي والرسمي.', 'sizes' => $oneSize, 'colors' => [['بني', '#6b4a2f'], ['أسود', '#1b1b1b']]],
            ['key' => 'scarf-ella-silk', 'store' => 3, 'category' => 'accessories', 'brand' => 'ella', 'name' => 'وشاح إيلا الحريري', 'price' => 4500, 'images' => ['scarf-ella-silk-1', 'scarf-ella-silk-2'], 'featured' => false, 'description' => 'وشاح من الحرير الطبيعي بألوان هادئة وتشطيب يدوي أنيق، يضيف لمسة راقية لأي إطلالة.', 'sizes' => $oneSize, 'colors' => [['زيتي', '#6a7050'], ['بيج', '#d9c7b0'], ['عنابي', '#6a1b2a']]],
        ];

        foreach ($products as $order => $p) {
            $images = array_map(fn (string $prefix) => $this->resolveImage($prefix, 'FASHION SOUK', '#6d1f2c'), $p['images']);

            $product = Product::updateOrCreate(
                ['slug' => Str::slug($p['key'])],
                [
                    'store_id' => $stores[$p['store']]->id,
                    'category_id' => $cat($p['category']),
                    'brand_id' => $brand($p['brand']),
                    'name' => $p['name'],
                    'description' => $p['description'],
                    'price' => $p['price'],
                    'compare_at_price' => $p['compare_at_price'] ?? null,
                    'images' => $images,
                    'approval_status' => 'approved',
                    'is_active' => true,
                    'is_featured' => $p['featured'] ?? false,
                    'views_count' => random_int(40, 900),
                    'created_at' => now()->subDays(30 - $order),
                    'updated_at' => now()->subDays(30 - $order),
                ]
            );

            $out = $p['out'] ?? [];
            $paused = $p['paused'] ?? [];
            if ($p['key'] === 'sneaker-440-white') {
                $out = ['44|رمادي', '38|أسود'];
            }
            if ($p['key'] === 'gown-lumiere-black') {
                $out = ['XS|عنابي'];
            }

            $product->variants()->delete();
            foreach ($p['sizes'] as $size) {
                foreach ($p['colors'] as [$colorName, $hex]) {
                    $key = $size . '|' . $colorName;
                    $isOut = in_array($key, $out, true);
                    $isPaused = in_array($key, $paused, true);
                    $product->variants()->create([
                        'size' => $size,
                        'color' => $colorName,
                        'color_hex' => $hex,
                        'sku' => strtoupper(Str::random(3)) . '-' . random_int(1000, 9999),
                        'stock_quantity' => $isOut ? 0 : random_int(4, 15),
                        'is_available' => ! $isPaused,
                    ]);
                }
            }
        }
    }
}
