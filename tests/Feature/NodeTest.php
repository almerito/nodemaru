<?php

namespace Tests\Feature;

use App\Models\Shader;
use App\Models\User;
use Database\Seeders\ShadersSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class NodeTest extends TestCase
{
    use RefreshDatabase;

    public function test_library_is_seeded_once(): void
    {
        $this->seed(ShadersSeeder::class);
        $count = Shader::count();
        $this->seed(ShadersSeeder::class);

        $this->assertGreaterThan(10, $count);
        $this->assertSame($count, Shader::count());
        $this->assertStringNotContainsString('@label', Shader::firstWhere('slug', 'blur')->code);
        $this->assertSame(0, Shader::whereNull('description')->count());
        // Each @help line is a tip
        $this->assertCount(3, explode("\n", Shader::firstWhere('slug', 'dot-wave')->help));
    }

    public function test_private_nodes_are_only_listed_to_their_owner(): void
    {
        $this->seed(ShadersSeeder::class);
        [$owner, $other] = User::factory()->count(2)->create();
        $mine = Shader::firstWhere('slug', 'blur')->replicate()->fill(['slug' => 'mine', 'user_id' => $owner->id, 'status' => 'private']);
        $mine->save();

        $slugs = fn () => collect($this->getJson('/nodes')->assertOk()->json('shaders'))->pluck('slug');
        $this->assertNotContains('mine', $slugs());
        $this->actingAs($other);
        $this->assertNotContains('mine', $slugs());
        $this->actingAs($owner);
        $this->assertContains('mine', $slugs());
    }

    #[TestWith(['shader']), TestWith(['shader/create']), TestWith(['shader-category/create']), TestWith(['shader-author/create'])]
    public function test_admin_can_open_and_save_nodes(string $page): void
    {
        $this->seed(ShadersSeeder::class);
        Role::create(['name' => 'admin']);
        $this->actingAs(User::factory()->create()->assignRole('admin'));
        $this->actingAs(auth()->user(), backpack_guard_name());

        $this->get("/admin/$page")->assertOk();
        if ($page !== 'shader/create') {
            return;
        }

        $fields = [
            'slug' => 'new-node', 'label' => 'New', 'status' => 'published', 'order' => 0,
            'shader_category_id' => Shader::first()->shader_category_id, 'code' => 'vec4 render(vec2 uv) { return vec4(1.0); }',
        ];
        $this->post('/admin/shader', ['code' => 'nothing'] + $fields)->assertSessionHasErrors('code');
        $this->post('/admin/shader', $fields)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('shaders', ['slug' => 'new-node']);
    }

    public function test_users_manage_their_own_nodes(): void
    {
        $this->seed(ShadersSeeder::class);
        Role::create(['name' => 'admin']);
        [$owner, $other] = User::factory()->count(2)->create();
        $node = ['label' => 'Blur', 'category' => 'filters', 'status' => 'pending', 'code' => 'vec4 render(vec2 uv) { return vec4(1.0); }'];

        $this->postJson('/nodes', $node)->assertUnauthorized();
        $this->actingAs($owner);
        $this->postJson('/nodes', ['code' => 'nothing'] + $node)->assertJsonValidationErrors('code');
        $this->postJson('/nodes', ['status' => 'published'] + $node)->assertJsonValidationErrors('status');
        $slug = $this->postJson('/nodes', $node)->assertCreated()->json('node.slug');
        $this->assertSame('blur-2', $slug); // The name of a public node cannot be taken
        $this->assertSame('layers-2', $this->postJson('/nodes', ['label' => 'Layers'] + $node)->json('node.slug'));

        $this->putJson("/nodes/$slug", ['label' => 'Soft', 'help' => 'Try it'] + $node)->assertOk()->assertJsonPath('node.label', 'Soft')->assertJsonPath('node.help', 'Try it');
        $this->putJson('/nodes/blur', $node)->assertForbidden();
        $this->actingAs($other)->deleteJson("/nodes/$slug")->assertForbidden();

        // Once published it belongs to everyone
        $this->actingAs(User::factory()->create()->assignRole('admin'));
        $this->putJson("/nodes/$slug", ['status' => 'published'] + $node)->assertOk();
        $this->actingAs($owner)->deleteJson("/nodes/$slug")->assertForbidden();
    }
}
