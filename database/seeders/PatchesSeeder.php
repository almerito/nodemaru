<?php

namespace Database\Seeders;

use App\Models\Patch;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\File;

/** Demo patches: one JSON file for each patch in database/patches */
class PatchesSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::orderBy('id')->first();
        if (! $owner) {
            $this->command?->warn('No users: demo patches skipped.');

            return;
        }

        foreach (File::glob(database_path('patches/*.json')) as $file) {
            $patch = json_decode(File::get($file), true, flags: JSON_THROW_ON_ERROR);
            Patch::updateOrCreate(
                ['label' => $patch['label'], 'user_id' => $owner->id],
                ['description' => $patch['description'] ?? null, 'is_public' => true, 'data' => $patch['data']]
            );
        }
    }
}
