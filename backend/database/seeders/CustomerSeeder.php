<?php

namespace Database\Seeders;

use App\Models\Address;
use App\Models\Favorite;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class CustomerSeeder extends Seeder
{
    public function run(): void
    {
        $customer1 = User::updateOrCreate(
            ['email' => 'customer@fashionsouk.sy'],
            ['name' => 'نورا العبدالله', 'phone' => '0934555001', 'password' => 'Customer@1234', 'role' => User::ROLE_CUSTOMER, 'is_active' => true]
        );
        $customer2 = User::updateOrCreate(
            ['email' => 'sara@fashionsouk.sy'],
            ['name' => 'سارة المصري', 'phone' => '0934555002', 'password' => 'Customer@1234', 'role' => User::ROLE_CUSTOMER, 'is_active' => true]
        );

        Address::query()->whereIn('user_id', [$customer1->id, $customer2->id])->delete();

        Address::create([
            'user_id' => $customer1->id, 'label' => 'المنزل', 'recipient_name' => 'نورا العبدالله', 'phone' => '0934555001',
            'city' => 'دمشق', 'district' => 'المزة', 'street_address' => 'شارع الفارابي', 'building_details' => 'بناء 12، الطابق الثاني', 'is_default' => true,
        ]);
        Address::create([
            'user_id' => $customer1->id, 'label' => 'العمل', 'recipient_name' => 'نورا العبدالله', 'phone' => '0934555001',
            'city' => 'دمشق', 'district' => 'أبو رمانة', 'street_address' => 'شارع الجلاء، بناء التجارة', 'building_details' => 'الطابق 4، مكتب 402', 'is_default' => false,
        ]);
        Address::create([
            'user_id' => $customer2->id, 'label' => 'المنزل', 'recipient_name' => 'سارة المصري', 'phone' => '0934555002',
            'city' => 'دمشق', 'district' => 'الشعلان', 'street_address' => 'شارع 29 أيار', 'building_details' => 'بناء 8، شقة 15', 'is_default' => true,
        ]);

        Favorite::query()->whereIn('user_id', [$customer1->id, $customer2->id])->delete();

        foreach (['sneaker-440-white', 'gown-lumiere-black', 'bag-casa-camel', 'dress-nawar-rose', 'necklace-aurora-gold'] as $key) {
            $product = Product::where('slug', $key)->first();
            if ($product) {
                Favorite::create(['user_id' => $customer1->id, 'product_id' => $product->id]);
            }
        }
        foreach (['sneaker-diado-pink', 'abaya-lumiere-black', 'heel-casa-black'] as $key) {
            $product = Product::where('slug', $key)->first();
            if ($product) {
                Favorite::create(['user_id' => $customer2->id, 'product_id' => $product->id]);
            }
        }
    }
}
