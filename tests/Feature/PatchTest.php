<?php

namespace Tests\Feature;

use App\Models\Patch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PatchTest extends TestCase
{
    use RefreshDatabase;

    private function createPatch(User $owner, array $attributes = []): Patch
    {
        return Patch::create($attributes + [
            'user_id' => $owner->id,
            'label' => 'Test',
            'is_public' => true,
            'data' => ['scenes' => [['id' => 'scene_1']]],
        ]);
    }

    public function test_guests_only_see_public_patches(): void
    {
        $owner = User::factory()->create();
        $public = $this->createPatch($owner);
        $private = $this->createPatch($owner, ['is_public' => false]);

        $this->getJson('/patches')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $public->id);
        $this->getJson("/patches/{$public->id}")->assertOk()->assertJsonPath('is_owner', false);
        $this->getJson("/patches/{$private->id}")->assertForbidden();
    }

    public function test_owner_sees_private_patches(): void
    {
        $owner = User::factory()->create();
        $private = $this->createPatch($owner, ['is_public' => false]);

        $this->actingAs($owner)->getJson('/patches')->assertOk()->assertJsonCount(1, 'data');
        $this->actingAs($owner)->getJson("/patches/{$private->id}")->assertOk()->assertJsonPath('is_owner', true);
    }

    public function test_patch_can_be_saved_and_updated_by_its_owner_only(): void
    {
        [$owner, $other] = User::factory()->count(2)->create();
        $data = ['globalSettings' => ['bpm' => 90], 'scenes' => [['id' => 'scene_1']]];

        $id = $this->actingAs($owner)->postJson('/patches', ['label' => 'Mine', 'data' => $data])
            ->assertOk()->json('patch_id');

        $this->actingAs($other)->putJson("/patches/{$id}", ['data' => $data])->assertForbidden();
        $this->actingAs($other)->deleteJson("/patches/{$id}")->assertForbidden();

        $this->actingAs($owner)->putJson("/patches/{$id}", ['data' => ['scenes' => []] + $data])->assertOk();
        $this->assertSame(90, Patch::find($id)->data['globalSettings']['bpm']);
        $this->assertSame('Mine', Patch::find($id)->label);
    }

    public function test_invalid_patches_are_rejected(): void
    {
        $owner = User::factory()->create();
        $patch = $this->createPatch($owner);

        $this->actingAs($owner)->postJson('/patches', ['data' => ['a' => 1]])->assertUnprocessable();
        $this->actingAs($owner)->putJson("/patches/{$patch->id}", ['data' => 'text'])->assertUnprocessable();
        $this->actingAs($owner)->putJson("/patches/{$patch->id}", ['label' => ''])->assertUnprocessable();
    }

    public function test_guests_cannot_save(): void
    {
        $this->postJson('/patches', ['label' => 'x', 'data' => ['a' => 1]])->assertUnauthorized();
    }
}
