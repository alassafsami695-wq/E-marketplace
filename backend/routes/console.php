<?php

use App\Services\EscrowService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote')->hourly();

Artisan::command('marketplace:release-escrow', function (EscrowService $escrow) {
    $escrow->process();
})->purpose('Release marketplace holds and award eligible cashback');

Schedule::command('marketplace:release-escrow')->everyFiveMinutes()->withoutOverlapping();
