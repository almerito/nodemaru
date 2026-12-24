<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            ShadersSeeder::class,
            UsersSeeder::class,
            RolesAndPermissionsSeeder::class, // The first user is the administrator
            PatchesSeeder::class,
            ChangelogSeeder::class,
        ]);
    }
}
