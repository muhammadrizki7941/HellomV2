<?php

namespace App\Console\Commands;

use App\Services\Invitation;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class InviteReconcile extends Command
{
    protected $signature = 'invites:reconcile';

    protected $description = 'Activate paid invitation orders that were interrupted';

    public function handle(): int
    {
        foreach (DB::table('invite_orders')->where('state', 'paid')->limit(100)->pluck('id') as $id) {
            try {
                Invitation::provision($id);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return self::SUCCESS;
    }
}
