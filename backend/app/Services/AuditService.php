<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class AuditService
{
    public static function record(?int $actorId, string $action, int $subjectId, array $details = []): void
    {
        DB::table('audit_events')->insert([
            'actor_id' => $actorId,
            'action' => $action,
            'subject_id' => $subjectId,
            'details' => json_encode($details, JSON_THROW_ON_ERROR),
            'created_at' => now(),
        ]);
    }
}
