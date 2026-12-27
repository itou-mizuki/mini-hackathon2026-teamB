<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class Workspace
{
    public function handle(Request $request, Closure $next)
    {
        // Anonymous workspace lives in a signed/encrypted HttpOnly session cookie.
        if (! $request->session()->has('workspace')) {
            $request->session()->put('workspace', (string) Str::uuid());
        }

        return $next($request);
    }
}
