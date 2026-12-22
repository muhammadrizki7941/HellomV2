<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class InvitationSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }
        foreach ([
            ['langit-asmara', 'Langit Asmara', 'sky', '#314e62', 'script', 189000, 'Gerbang bunga, pulau di atas awan, dan kincir angin.', 'quote,couple,events,story,gallery,gift,rsvp'],
            ['pendopo-senja', 'Pendopo Senja', 'palace', '#573021', 'script', 219000, 'Tirai panggung terbuka menuju pendopo Jawa bercahaya.', 'quote,couple,events,story,gallery,gift,rsvp'],
            ['surat-mawar', 'Surat Mawar', 'seal', '#6f2031', 'script', 129000, 'Amplop marun, segel lilin emas, dan surat dengan hiasan mawar.', 'couple,events,story,gallery,gift,rsvp,quote'],
            ['piknik-berdua', 'Piknik Berdua', 'meadow', '#46542c', 'script', 159000, 'Merpati pembawa surat dan kisah piknik dengan ilustrasi pastel.', 'couple,events,quote,story,gallery,gift,rsvp'],
            ['puspa-jawi', 'Puspa Jawi', 'heritage', '#681f29', 'serif', 179000, 'Joglo, wayang, dan rangkaian bunga di atas kertas gading.', 'quote,couple,events,story,gallery,gift,rsvp'],
        ] as [$slug,$name,$design,$color,$font,$price,$description,$sections]) {
            DB::connection('invites')->table('themes')->insertOrIgnore(compact('slug', 'name', 'design', 'color', 'font', 'price', 'description', 'sections') + [
                'assistance' => 50000, 'days' => 365, 'active' => true, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }
}
