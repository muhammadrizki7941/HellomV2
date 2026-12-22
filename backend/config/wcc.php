<?php

return [
    'ffmpeg' => env('WCC_FFMPEG', 'ffmpeg'),
    'max_bytes' => 512 * 1024 * 1024,
    'chunk_bytes' => 1024 * 1024,
    'max_seconds' => 300,
];
