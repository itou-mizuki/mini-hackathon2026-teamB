<?php

use App\Http\Controllers\TaskController;
use App\Http\Middleware\Workspace;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->middleware([Workspace::class, 'throttle:120,1'])->group(function () {
    Route::get('bootstrap', [TaskController::class, 'bootstrap']);
    Route::get('recommendation', [TaskController::class, 'recommend']);
    Route::post('demo', [TaskController::class, 'demo']);
    Route::get('tasks', [TaskController::class, 'index']);
    Route::post('tasks', [TaskController::class, 'store']);
    Route::get('tasks/{id}', [TaskController::class, 'show'])->whereNumber('id');
    Route::patch('tasks/{id}', [TaskController::class, 'update'])->whereNumber('id');
    Route::delete('tasks/{id}', [TaskController::class, 'destroy'])->whereNumber('id');
});
Route::get('/{path?}', function () {
    $path = public_path('app/index.html');

    return file_exists($path) ? response()->file($path) : response('フロントエンドをビルドしてください: npm --prefix frontend run build', 503);
})->where('path', '^(?!api(?:/|$)).*');
