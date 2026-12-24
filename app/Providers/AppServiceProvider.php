<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // The host of a request can be forged: outside of development the link in the email uses APP_URL
        ResetPassword::createUrlUsing(function ($user, string $token) {
            $path = route('password.reset', ['token' => $token, 'email' => $user->getEmailForPasswordReset()], false);

            return $this->app->isLocal() ? url($path) : rtrim(config('app.url'), '/') . $path;
        });
    }
}
