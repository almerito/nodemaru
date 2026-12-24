<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/** Recovery of the password from the editor. The administration has its own pages. */
class PasswordResetController extends Controller
{
    /** Sends the link. The answer is the same whether the account exists or not. */
    public function send(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'string', 'email']]);

        try {
            Password::broker('users')->sendResetLink($data);
        } catch (TransportExceptionInterface $error) {
            report($error);

            return response()->json(['message' => 'The email cannot be sent now: try again later.'], 503);
        }

        return response()->json(['success' => true]);
    }

    /** Saves the new password, closes the other sessions of the user and signs in */
    public function reset(Request $request)
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = Password::broker('users')->reset($data, function (User $user, string $password) {
            $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
            if (config('session.driver') === 'database') {
                DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $user->id)->delete();
            }
            event(new PasswordReset($user));
            Auth::login($user);
        });

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json(['errors' => ['email' => ['This link is not valid any more: ask for a new one.']]], 422);
        }
        $request->session()->regenerate();

        return response()->json(['success' => true]);
    }
}
