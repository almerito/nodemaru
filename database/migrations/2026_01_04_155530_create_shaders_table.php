<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('shaders', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 100)->unique(); // Used by the patches
            $table->string('label', 100);
            $table->string('description', 255)->nullable();
            $table->foreignId('shader_category_id')->constrained('shader_categories')->restrictOnDelete();
            $table->foreignId('shader_author_id')->nullable()->constrained('shader_authors')->nullOnDelete();

            // Owner of a custom node. Null: node of the library.
            $table->foreignId('user_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->enum('status', ['private', 'pending', 'published'])->default('private')->index();

            // Inputs and controls are read from the code: see resources/js/engine/shader.ts
            $table->mediumText('code');

            $table->unsignedSmallInteger('order')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('shaders');
    }
};
