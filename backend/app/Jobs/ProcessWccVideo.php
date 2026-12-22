<?php

namespace App\Jobs;

use App\Models\WccVideo;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Symfony\Component\Process\Process;
use Throwable;

class ProcessWccVideo implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 1080;

    public function __construct(public int $videoId)
    {
        $this->onConnection('wcc')->onQueue('wcc');
    }

    private function run(array $args, int $timeout = 300): string
    {
        $process = new Process([config('wcc.ffmpeg'), '-nostdin', '-hide_banner', '-loglevel', 'error',
            '-y', '-protocol_whitelist', 'file', '-threads', '2', ...$args]);
        $process->setTimeout($timeout);
        $process->mustRun();

        return $process->getOutput();
    }

    public function handle(): void
    {
        $video = WccVideo::find($this->videoId);
        if (! $video || $video->status !== 'processing') {
            return;
        }
        $source = $video->path('original');
        $format = match (mime_content_type($source)) {
            'video/mp4', 'video/quicktime', 'application/mp4' => 'mov',
            'video/webm', 'video/x-matroska' => 'matroska',
            default => null,
        };
        if (! $format) {
            $video->update(['status' => 'failed', 'error' => 'Gunakan berkas video MP4, MOV atau WebM yang valid.']);

            return;
        }
        $limit = config('wcc.max_seconds');
        // Force the input demuxer and only export re-encoded streams, never source attachments.
        $progress = $this->run(['-f', $format, '-i', $source, '-progress', 'pipe:1',
            '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1',
            '-t', (string) ($limit + 1), '-vf', "scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,fps=30",
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-threads', '2', '-pix_fmt', 'yuv420p',
            '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', $video->path('play.mp4')], 600);
        preg_match_all('/out_time_ms=(\d+)/', $progress, $matches);
        // FFmpeg's progress field is expressed in microseconds, including on older builds.
        $duration = (int) round((int) end($matches[1]) / 1000);
        if ($duration < 1000 || $duration > $limit * 1000 + 100) {
            $video->update(['status' => 'failed', 'error' => 'Durasi video harus antara 1 detik dan 5 menit.']);

            return;
        }
        $this->run(['-i', $video->path('play.mp4'), '-vf',
            "scale='min(540,iw)':-2,fps=24", '-threads', '2', '-c:v', 'libx264', '-crf', '27',
            '-preset', 'veryfast', '-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart', $video->path('lite.mp4')]);
        $this->run(['-i', $video->path('lite.mp4'), '-vf', "scale='min(270,iw)':-2,fps=15",
            '-t', '4', '-an', '-threads', '2', '-c:v', 'libx264', '-crf', '28', '-movflags', '+faststart', $video->path('preview.mp4')], 40);
        $cover = $video->cover_ms ?? min(1000, (int) ($duration / 3));
        $this->cover($video, $cover);
        $video->update(['status' => 'ready', 'duration_ms' => $duration, 'cover_ms' => $cover, 'error' => null]);
    }

    public function cover(WccVideo $video, int $milliseconds): void
    {
        $tmp = $video->path('poster-new.webp');
        $this->run(['-ss', (string) ($milliseconds / 1000), '-i', $video->path('play.mp4'),
            '-vf', "scale='min(520,iw)':-2", '-frames:v', '1', '-quality', '86', $tmp], 30);
        if (! is_file($tmp) || ! filesize($tmp) || ! rename($tmp, $video->path('poster.webp'))) {
            throw new RuntimeException('Poster tidak dapat dibuat.');
        }
    }

    public function failed(?Throwable $exception): void
    {
        Log::warning('WCC media processing failed', ['id' => $this->videoId, 'reason' => $exception?->getMessage()]);
        WccVideo::whereKey($this->videoId)->where('status', 'processing')->update([
            'status' => 'failed', 'error' => 'Pemrosesan gagal. Periksa file atau konfigurasi FFmpeg lalu proses ulang.',
        ]);
    }
}
