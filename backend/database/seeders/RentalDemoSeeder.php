<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RentalDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }
        foreach ([
            ['Neon', 'TV 01', 2, 8000, 65000, 50000, 'PS3 Slim · HDMI dan kabel daya'],
            ['Pulse', 'TV 02', 4, 12000, 85000, 50000, 'PS3 Super Slim · HDMI dan kabel daya'],
            ['Arcade', 'TV 03', 2, 10000, 0, 0, 'PS3 Slim · layar 43 inci dan sofa'],
        ] as [$name,$station,$pads,$hourly,$daily,$deposit,$equipment]) {
            DB::table('rental_units')->insertOrIgnore(compact('station', 'pads', 'hourly', 'daily', 'deposit', 'equipment') +
                ['name' => 'PS3 '.$name, 'code' => 'DEMO-'.strtoupper($name), 'demo' => true]);
        }
    }
}
