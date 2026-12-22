<?php

/*
| Product purchase settings, promo validation, member invoices, locale switch.
| Loaded from routes/api.php inside the v1/hellom prefix group.
*/

use App\Http\Controllers\Api\V1\Hellom\InvoiceController;
use App\Http\Controllers\Api\V1\Hellom\ProductPurchaseSettingController;
use App\Http\Controllers\Api\V1\Hellom\PromoCampaignController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\V1\Hellom\RentalController;
use App\Http\Controllers\Api\V1\Hellom\RentalEventController;
use App\Http\Controllers\Api\V1\Hellom\RentalMemberController;

Route::prefix('rental')->name('member.rental.')->group(function () {
    Route::get('events', [RentalEventController::class, 'mine'])->name('event.mine');
    Route::post('events/{event}/join', [RentalEventController::class, 'joinMember'])->whereNumber('event')->middleware('throttle:10,1,psjoinMember')->name('event.joinMember');
    Route::get('entries/{entry}', [RentalEventController::class, 'ticket'])->whereNumber('entry')->name('event.ticket');
    Route::post('entries/{entry}/report', [RentalEventController::class, 'reportEvent'])->whereNumber('entry')->middleware('throttle:10,1,psreportEvent')->name('event.reportEvent');
    Route::get('/', [RentalMemberController::class,'index'])->name('index');
    Route::post('claim',[RentalMemberController::class,'claim'])->middleware('throttle:15,1,rentalClaim')->name('claim');
    Route::get('availability',[RentalController::class,'availability'])->middleware('throttle:100,1,rentalSlots')->name('slots');
    Route::post('book',[RentalController::class,'member'])->middleware('throttle:8,1,rentalBook')->name('book');
    Route::get('bookings/{booking}',[RentalController::class,'status'])->whereNumber('booking')->name('receipt');
    Route::post('bookings/{booking}/report',[RentalController::class,'report'])->whereNumber('booking')->middleware('throttle:8,1,rentalReport')->name('report');
});

// ─── Product Purchase Settings ───
Route::prefix('purchase-settings')->name('purchase_settings.')->middleware('canUseApp:pos')->group(function () {
    Route::get('/', [ProductPurchaseSettingController::class, 'index'])->name('index');
    Route::get('/active', [ProductPurchaseSettingController::class, 'getActive'])->name('active');
    Route::post('/', [ProductPurchaseSettingController::class, 'store'])->name('store');
    Route::put('/{id}', [ProductPurchaseSettingController::class, 'update'])->name('update');
    Route::delete('/{id}', [ProductPurchaseSettingController::class, 'destroy'])->name('destroy');
});

// ─── Promo: Validate ───
Route::post('/promo/validate', [PromoCampaignController::class, 'validateCode'])->name('promo.validate');

// ─── Invoices: Member ───
Route::get('/invoices', [InvoiceController::class, 'index'])->name('invoices.index');
Route::get('/invoices/{id}', [InvoiceController::class, 'show'])->name('invoices.show');

// ─── Locale ───
Route::post('/locale/switch', function (\Illuminate\Http\Request $request) {
    $validated = $request->validate(['locale' => ['required', 'in:id,en']]);
    $user = $request->user();
    if ($user instanceof \App\Models\User) {
        $user->forceFill(['locale' => $validated['locale']])->save();
    }
    session(['locale' => $validated['locale']]);
    return response()->json([
        'success' => true,
        'message' => 'Locale switched',
        'data' => ['locale' => $validated['locale']],
        'error' => null,
    ]);
})->name('locale.switch');
