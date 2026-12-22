<?php

use App\Http\Controllers\Api\V1\Hellom\InvitationController as Catalog;
use App\Http\Controllers\Api\V1\Hellom\InviteProjectController as Project;
use App\Http\Middleware\Api\AuthenticateApiToken;
use Illuminate\Support\Facades\Route;

Route::prefix('public/wedding')->name('invitation.')->group(function () {
    Route::get('/', [Catalog::class, 'catalog'])->name('catalog');
    Route::get('{design}/{file}', [Catalog::class, 'motion'])
        ->whereIn('design', ['langit-asmara', 'pendopo-senja', 'puspa-jawi', 'piknik-berdua'])
        ->where('file', 'journey\.mp4|scene-[0-6]\.webp')->name('motion');
    Route::get('media/{key}', [Catalog::class, 'media'])->name('media');
    Route::post('events/{slug}', [Project::class, 'view'])->middleware('throttle:100,1,inviteViews')->name('event');
    Route::post('events/{slug}/rsvp', [Project::class, 'respond'])->middleware('throttle:12,1,inviteRsvp')->name('respond');
});

$common = function () {
    Route::get('orders', [Catalog::class, 'orders'])->name('orders');
    Route::post('orders', [Catalog::class, 'order'])->middleware('throttle:12,1,inviteOrders')->name('create');
    Route::post('orders/{id}/payment', [Catalog::class, 'payment'])->whereNumber('id')->name('payment');
    Route::get('projects/{id}', [Project::class, 'show'])->whereNumber('id')->name('show');
    Route::put('projects/{id}', [Project::class, 'update'])->whereNumber('id')->name('update');
    Route::post('upload', [Catalog::class, 'upload'])->middleware('throttle:180,1,inviteMedia')->name('upload');
};
Route::middleware(AuthenticateApiToken::class)->group(function () use ($common) {
    Route::prefix('invitations')->name('invitations.')->group(function () use ($common) {
        $common();
        Route::get('orders/{id}/qr', [Catalog::class, 'qr'])->whereNumber('id')->name('qr');
        Route::post('projects/{id}/guests', [Project::class, 'guest'])->whereNumber('id')->name('guests');
        Route::post('projects/{id}/moderate', [Project::class, 'moderate'])->whereNumber('id')->name('moderate');
    });
    Route::prefix('admin/invitations')->name('admin.invitations.')->middleware('superAdmin')->group(function () use ($common) {
        $common();
        Route::get('/', [Catalog::class, 'catalog'])->name('catalog');
        Route::post('themes', [Catalog::class, 'theme'])->name('theme');
        Route::post('references/{id}', [Catalog::class, 'notes'])->whereNumber('id')->name('notes');
    });
});
