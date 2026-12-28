<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\BrandResource;
use App\Http\Resources\CategoryResource;
use App\Models\Brand;
use App\Models\Category;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AdminTaxonomyController extends Controller
{
    /* ---------------------------- التصنيفات ---------------------------- */

    public function categories()
    {
        $categories = Category::withCount('products')->orderBy('sort_order')->get();
        return $this->ok(CategoryResource::collection($categories));
    }

    public function storeCategory(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'image' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);
        $data['slug'] = Slug::unique(Category::class, $data['name'], null, 'category');
        $data['sort_order'] = $data['sort_order'] ?? 0;

        $category = Category::create($data);
        return $this->ok(new CategoryResource($category->loadCount('products')), 'تم إضافة التصنيف بنجاح', 201);
    }

    public function updateCategory(Request $request, int $id)
    {
        $category = Category::findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'image' => ['nullable', 'string', 'max:500'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);
        if ($category->name !== $data['name']) {
            $data['slug'] = Slug::unique(Category::class, $data['name'], $category->id, 'category');
        }
        $data['sort_order'] = $data['sort_order'] ?? $category->sort_order;
        $category->update($data);

        return $this->ok(new CategoryResource($category->fresh()->loadCount('products')), 'تم تحديث التصنيف');
    }

    public function destroyCategory(int $id)
    {
        $category = Category::withCount('products')->findOrFail($id);
        if ($category->products_count > 0) {
            throw ValidationException::withMessages(['category' => 'لا يمكن حذف تصنيف يحتوي على منتجات. قم بنقل المنتجات إلى تصنيف آخر أولاً.']);
        }
        $category->delete();
        return $this->ok(null, 'تم حذف التصنيف');
    }

    /* ----------------------------- الماركات ----------------------------- */

    public function brands()
    {
        $brands = Brand::withCount('products')->orderBy('name')->get();
        return $this->ok(BrandResource::collection($brands));
    }

    public function storeBrand(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'string', 'max:500'],
            'is_featured' => ['nullable', 'boolean'],
        ]);
        $data['slug'] = Slug::unique(Brand::class, $data['name'], null, 'brand');
        $data['is_featured'] = $data['is_featured'] ?? false;

        $brand = Brand::create($data);
        return $this->ok(new BrandResource($brand->loadCount('products')), 'تم إضافة الماركة بنجاح', 201);
    }

    public function updateBrand(Request $request, int $id)
    {
        $brand = Brand::findOrFail($id);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo' => ['nullable', 'string', 'max:500'],
            'is_featured' => ['nullable', 'boolean'],
        ]);
        if ($brand->name !== $data['name']) {
            $data['slug'] = Slug::unique(Brand::class, $data['name'], $brand->id, 'brand');
        }
        $data['is_featured'] = $data['is_featured'] ?? false;
        $brand->update($data);

        return $this->ok(new BrandResource($brand->fresh()->loadCount('products')), 'تم تحديث الماركة');
    }

    public function destroyBrand(int $id)
    {
        $brand = Brand::findOrFail($id);
        $brand->delete();
        return $this->ok(null, 'تم حذف الماركة');
    }
}
