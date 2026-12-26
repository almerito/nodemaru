<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('shaders', function (Blueprint $table) {
            // How to use the node: one tip for each line
            $table->text('help')->nullable()->after('description');
        });
    }

    public function down(): void
    {
        Schema::table('shaders', function (Blueprint $table) {
            $table->dropColumn('help');
        });
    }
};
