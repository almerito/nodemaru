<?php

namespace Tests\Feature;

use App\Models\Patch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PatchTest extends TestCase
{
    use RefreshDatabase;

    private const DATA = [
        'format' => 3,
        'settings' => ['bpm' => 90],
        'scenes' => [['id' => 'scene_1', 'name' => 'Scene 1', 'graph' => ['nodes' => [['id' => 'a', 'type' => 'output']], 'cables' => []]]],
    ];

    private function createPatch(User $owner, array $attributes = []): Patch
    {
        return Patch::create($attributes + [
            'user_id' => $owner->id,
            'label' => 'Test',
            'is_public' => true,
            'data' => self::DATA,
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
        $data = self::DATA;

        $id = $this->actingAs($owner)->postJson('/patches', ['label' => 'Mine', 'data' => $data])
            ->assertOk()->json('patch_id');

        $this->actingAs($other)->putJson("/patches/{$id}", ['data' => $data])->assertForbidden();
        $this->actingAs($other)->deleteJson("/patches/{$id}")->assertForbidden();

        $this->actingAs($owner)->putJson("/patches/{$id}", ['data' => ['settings' => ['bpm' => 120]] + $data])->assertOk();
        $this->assertSame(120, Patch::find($id)->data['settings']['bpm']);
        $this->assertSame([], Patch::find($id)->data['scenes'][0]['graph']['cables']);
        $this->assertSame('Mine', Patch::find($id)->label);
    }

    public function test_invalid_patches_are_rejected(): void
    {
        $owner = User::factory()->create();
        $patch = $this->createPatch($owner);

        $this->actingAs($owner)->postJson('/patches', ['data' => ['a' => 1]])->assertUnprocessable();
        $this->actingAs($owner)->putJson("/patches/{$patch->id}", ['data' => 'text'])->assertUnprocessable();
        $this->actingAs($owner)->postJson('/patches', ['label' => 'Old', 'data' => ['scenes' => self::DATA['scenes']]])->assertUnprocessable();
        $this->actingAs($owner)->putJson("/patches/{$patch->id}", ['data' => ['scenes' => []] + self::DATA])->assertUnprocessable();
        $this->actingAs($owner)->putJson("/patches/{$patch->id}", ['label' => ''])->assertUnprocessable();
    }

    public function test_guests_cannot_save(): void
    {
        $this->postJson('/patches', ['label' => 'x', 'data' => ['a' => 1]])->assertUnauthorized();
    }

    public function test_favorites_filters_and_order(): void
    {
        [$owner, $fan] = User::factory()->count(2)->create();
        $b = $this->createPatch($owner, ['label' => 'B']);
        $a = $this->createPatch($owner, ['label' => 'A']);
        $c = $this->createPatch($fan, ['label' => 'C']);
        $private = $this->createPatch($owner, ['label' => 'D', 'is_public' => false]);
        Patch::whereKey($a->id)->update(['updated_at' => now()->subDay()]);
        $list = fn (string $query) => collect($this->getJson("/patches?$query")->assertOk()->json('data'))->pluck('label')->join('');

        $this->putJson("/patches/{$b->id}/favorite")->assertUnauthorized();
        $this->assertSame('', $list('filter=favorites'));
        $this->assertSame('', $list('filter=mine'));

        $this->actingAs($fan);
        $this->putJson("/patches/{$b->id}/favorite")->assertOk();
        $this->putJson("/patches/{$b->id}/favorite")->assertOk(); // Twice is the same as once
        $this->putJson("/patches/{$private->id}/favorite")->assertForbidden();
        $this->assertSame('B', $list('filter=favorites'));
        $this->assertSame('C', $list('filter=mine'));
        $this->assertSame('ABC', $list('sort=label&direction=asc'));
        $this->assertSame('CBA', $list('sort=label&direction=desc'));
        $this->assertSame('A', $list('sort=updated_at&direction=asc')[0]);
        $this->getJson('/patches?sort=label&direction=asc')->assertJsonPath('data.1.is_favorite', true)->assertJsonPath('data.0.is_favorite', false);
        $this->getJson('/patches?sort=password')->assertJsonValidationErrors('sort');

        // Not listed any more if it becomes private, but it can be removed
        $b->update(['is_public' => false]);
        $this->assertSame('', $list('filter=favorites'));
        $this->deleteJson("/patches/{$b->id}/favorite")->assertOk();
        $this->assertDatabaseEmpty('patch_favorites');
    }
}
