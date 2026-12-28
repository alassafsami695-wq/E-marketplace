<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderDispute extends Model
{
    protected $fillable = ['order_id', 'reason', 'seller_response', 'resolution_note', 'status'];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
