<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    /**
     * سيدر كامل مقسّم: يمكن تشغيله كاملاً أو تشغيل كل سيدر وحده.
     *
     * أمثلة:
     *  php artisan db:seed --force
     *  php artisan db:seed --class=Database\\Seeders\\ProductSeeder --force
     */
    public function run(): void
    {
        $this->truncateAll();

        $this->call([
            SettingsSeeder::class,
            UserStoreSeeder::class,
            TaxonomySeeder::class,
            CouponSeeder::class,
            ProductSeeder::class,
            CustomerSeeder::class,
            DemoOrderSeeder::class,
        ]);
    }

    private function truncateAll(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        foreach ([
            'notifications',
            'device_tokens',
            'return_requests',
            'coupon_usages',
            'commissions',
            'payments',
            'order_status_histories',
            'order_items',
            'orders',
            'favorites',
            'addresses',
            'carts',
            'coupons',
            'product_variants',
            'products',
            'brands',
            'categories',
            'personal_access_tokens',
            'stores',
            'users',
            'settings',
        ] as $table) {
            if (DB::getSchemaBuilder()->hasTable($table)) {
                DB::table($table)->truncate();
            }
        }
        DB::statement('SET FOREIGN_KEY_CHECKS=1');
    }
}
