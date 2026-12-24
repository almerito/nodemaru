<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class EditorController extends Controller
{
    /** What the page needs to start: see resources/js/editor/api.ts */
    public function __invoke(Request $request)
    {
        $user = $request->user();

        return view('editor', ['boot' => [
            'user' => $user ? [...$user->only('id', 'name', 'email'), 'isAdmin' => $user->hasRole('admin')] : null,
            'reset' => $request->route('token') ? ['token' => $request->route('token'), 'email' => $request->string('email')->toString()] : null,
            'config' => [
                'fixed' => config('nodemaru.fixed_parameters'),
                'google' => filled(config('services.google.client_id')),
            ],
            'assets' => asset('assets/defaults'),
        ]]);
    }
}
