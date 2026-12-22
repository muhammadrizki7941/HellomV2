<?php

namespace App\Console\Commands;

use App\Services\RentalSchedule as S;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class RentalMail extends Command
{
    protected $signature = 'rental:mail';

    protected $description = 'Process rental payment reports, reminders and guest receipts';

    public function handle(): int
    {
        $s = S::settings();
        $admin = DB::table('users')->where('id', $s->recipient)->where('role', 'super_admin')->whereNotNull('email_verified_at')->value('email');
        $table = DB::table('rental_notices');
        $rows = (clone $table)->whereIn('status', ['pending', 'retry', 'sending', 'no_recipient'])
            ->where('due', '<=', S::now())->orderBy('due')->limit(100)->get();
        foreach ($rows as $row) {
            $notice = (clone $table)->where('id', $row->id);
            if (! (clone $notice)->where('status', $row->status)->where('due', $row->due)
                ->update(['status' => 'sending', 'due' => S::now()->addMinutes(10), 'updated_at' => now()])) {
                continue;
            }
            $b = DB::table('rental_bookings')->find($row->booking_id);
            $guest = str_starts_with($row->event, 'customer_');
            $to = $guest ? $b->email : $admin;
            $attempts = $row->attempts;
            try {
                if (in_array($row->event, ['reported', 'reminder']) && ! in_array($b->payment, ['reported', 'clarify'])) {
                    $status = 'resolved';
                } elseif (app()->environment('local', 'testing') || $b->demo) {
                    // Never contact real customers or merchants from a local preview.
                    $status = 'simulated';
                } elseif (! $to) {
                    $status = 'no_recipient';
                } else {
                    $topic = match ($row->event) {
                        'reported' => 'Periksa laporan QRIS','reminder' => 'Laporan QRIS masih menunggu',
                        'customer_created' => 'Pesanan diterima','customer_verified' => 'Pembayaran diperiksa',
                        default => 'Booking baru',
                    };
                    $message = "Rental PS · {$b->number}\n{$b->starts} – {$b->ends} WIB\nRp ".number_format($b->total, 0, ',', '.')."\n";
                    $message .= $guest ? 'Gunakan tautan privat yang disimpan saat booking untuk memeriksa status terbaru.' :
                        rtrim(config('app.frontend_url'), '/').'/admin/rental?order='.$b->number;
                    Mail::raw($message, fn ($mail) => $mail->to($to)->subject($topic.' · '.$b->number));
                    $status = 'sent';
                    $attempts++;
                }
            } catch (\Throwable $e) {
                $status = ++$attempts >= 5 ? 'failed' : 'retry';
                report($e);
            }
            $notice->update(['status' => $status, 'attempts' => $attempts, 'due' => S::now()->addMinutes(2 ** $attempts), 'updated_at' => now()]);
        }

        return self::SUCCESS;
    }
}
