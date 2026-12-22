<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class WccVideo extends Model
{
    protected $guarded = ['id'];

    protected $casts = ['is_featured' => 'boolean', 'is_demo' => 'boolean', 'consent' => 'boolean', 'bytes' => 'integer', 'received' => 'integer'];

    protected static function booted(): void
    {
        static::creating(function (self $video) {
            $video->asset = (string) Str::uuid();
            // The initial title can contain a private client filename. Keep it out of shared URLs.
            $video->slug = 'film-'.Str::lower(Str::random(18));
        });
    }

    public function scopeVisible(Builder $query): Builder
    {
        $query->where('status', 'published')->where('consent', true);
        if (! app()->environment('local')) {
            return $query->where('is_demo', false);
        }

        // Local samples only fill the empty gallery. They never mix with real work.
        return $query->where(fn ($q) => $q->where('is_demo', false)->orWhereNotExists(
            fn ($real) => $real->selectRaw('1')->from('wcc_videos as real_work')
                ->where('real_work.status', 'published')->where('real_work.consent', true)->where('real_work.is_demo', false)
        ));
    }

    public function directory(): string
    {
        return 'wcc/'.$this->asset;
    }

    public function path(string $filename): string
    {
        return Storage::disk('local')->path($this->directory().'/'.$filename);
    }
}
