<?php

namespace Database\Seeders;

use App\Models\Store;
use App\Models\User;
use Illuminate\Database\Seeder;

class UserStoreSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@fashionsouk.sy'],
            [
                'name' => 'إدارة المنصة',
                'phone' => '0112223344',
                'password' => 'Admin@1234',
                'role' => User::ROLE_ADMIN,
                'is_active' => true,
            ]
        );

        $storesData = [
            ['name' => 'وكالة 440 دمشق', 'slug' => 'agency-440', 'owner' => 'خالد الشامي', 'email' => 'agency1@fashionsouk.sy', 'phone' => '0933100001', 'city' => 'دمشق', 'address' => 'أبو رمانة، شارع الجلاء', 'commission_rate' => 12, 'description' => 'الموزع المعتمد لأحذية وماركة 440 وإكسسوارات كاسا في دمشق، تشكيلات أصلية ومضمونة.'],
            ['name' => 'بيت ديادورة', 'slug' => 'bait-diadora', 'owner' => 'فادي العلي', 'email' => 'agency2@fashionsouk.sy', 'phone' => '0933100002', 'city' => 'دمشق', 'address' => 'الشعلان، شارع 29 أيار', 'commission_rate' => 10, 'description' => 'وكالة متخصصة في تشكيلات ديادورة الرياضية للأحذية والملابس للرجال والنساء.'],
            ['name' => 'أتيليه لوميير', 'slug' => 'atelier-lumiere', 'owner' => 'ريم الحموي', 'email' => 'agency3@fashionsouk.sy', 'phone' => '0933100003', 'city' => 'دمشق', 'address' => 'المزة، الأوتوستراد', 'commission_rate' => 15, 'description' => 'أتيليه فاخر لفساتين السهرة والعبايات المطرزة من ماركات لوميير، نوار، وأورورا.'],
            ['name' => 'دار الأناقة', 'slug' => 'dar-alanaqa', 'owner' => 'منى الخطيب', 'email' => 'agency4@fashionsouk.sy', 'phone' => '0933100004', 'city' => 'دمشق', 'address' => 'كفرسوسة، ساحة كفرسوسة', 'commission_rate' => 10, 'description' => 'تشكيلات مختارة من العبايات والإكسسوارات والحقائب النسائية الأنيقة.'],
        ];

        foreach ($storesData as $d) {
            $user = User::updateOrCreate(
                ['email' => $d['email']],
                [
                    'name' => $d['owner'],
                    'phone' => $d['phone'],
                    'password' => 'Agency@1234',
                    'role' => User::ROLE_AGENCY,
                    'is_active' => true,
                ]
            );

            Store::updateOrCreate(
                ['slug' => $d['slug']],
                [
                    'user_id' => $user->id,
                    'name' => $d['name'],
                    'description' => $d['description'],
                    'contact_name' => $d['owner'],
                    'phone' => $d['phone'],
                    'email' => $d['email'],
                    'city' => $d['city'],
                    'address' => $d['address'],
                    'commission_rate' => $d['commission_rate'],
                    'status' => Store::STATUS_ACTIVE,
                ]
            );
        }
    }
}
