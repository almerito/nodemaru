<?php

use Illuminate\Support\Facades\Route;

Route::get('/', App\Http\Controllers\EditorController::class)->name('editor');

// Google SSO
Route::get('/auth/google', [App\Http\Controllers\Auth\SocialiteController::class, 'redirectToGoogle'])->name('auth.google');
Route::get('/auth/google/callback', [App\Http\Controllers\Auth\SocialiteController::class, 'handleGoogleCallback']);

// Custom Registration (to assign role)
Route::post('/register', [App\Http\Controllers\Auth\CustomRegisterController::class, 'register'])->name('custom.register');
Route::post('/login', [App\Http\Controllers\Auth\CustomLoginController::class, 'login'])->name('custom.login'); 
// Recovery of the password: the email has a link to password.reset, which is the editor with a window
Route::get('/password/reset/{token}', App\Http\Controllers\EditorController::class)->name('password.reset');
Route::middleware('throttle:6,1')->group(function () {
    Route::post('/password/email', [App\Http\Controllers\Auth\PasswordResetController::class, 'send']);
    Route::post('/password/reset', [App\Http\Controllers\Auth\PasswordResetController::class, 'reset']);
});

Route::get('/changelogs', [App\Http\Controllers\ChangelogController::class, 'index'])->name('changelogs.index');
Route::get('/nodes', [App\Http\Controllers\NodeController::class, 'index'])->name('nodes.index');
Route::post('/logout', function () {
    Auth::logout();
    request()->session()->invalidate();
    request()->session()->regenerateToken();
    return response()->json(['success' => true, 'redirect' => '/']);
})->name('custom.logout');

Route::middleware('auth')->group(function () {
    Route::post('/profile/update', [App\Http\Controllers\ProfileController::class, 'update'])->name('profile.update');
    
    // Admin Messages / Notifications
    Route::get('/notifications/unread', [App\Http\Controllers\AdminMessageController::class, 'index']);
    Route::post('/notifications/{id}/read', [App\Http\Controllers\AdminMessageController::class, 'markRead']);
    Route::post('/notifications/read-all', [App\Http\Controllers\AdminMessageController::class, 'markAllRead']);

    // Patch Management (Write)
    Route::post('/patches', [App\Http\Controllers\PatchController::class, 'store']);
    Route::put('/patches/{id}', [App\Http\Controllers\PatchController::class, 'update']);
    Route::delete('/patches/{id}', [App\Http\Controllers\PatchController::class, 'destroy']);

    Route::match(['put', 'delete'], '/patches/{id}/favorite', [App\Http\Controllers\PatchController::class, 'favorite']);

    // Own nodes
    Route::post('/nodes', [App\Http\Controllers\NodeController::class, 'store']);
    Route::put('/nodes/{slug}', [App\Http\Controllers\NodeController::class, 'update']);
    Route::delete('/nodes/{slug}', [App\Http\Controllers\NodeController::class, 'destroy']);
});

// Patch Management (Read) - Publicly accessible for listing/loading
Route::get('/patches', [App\Http\Controllers\PatchController::class, 'index']);
Route::get('/patches/{id}', [App\Http\Controllers\PatchController::class, 'show']);

