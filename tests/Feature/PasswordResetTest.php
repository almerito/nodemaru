<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    private function getValues(User $user, string $token, array $values = []): array
    {
        return $values + ['token' => $token, 'email' => $user->email, 'password' => 'new-password', 'password_confirmation' => 'new-password'];
    }

    public function test_the_link_is_sent_and_the_answer_does_not_reveal_accounts(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $known = $this->postJson('/password/email', ['email' => $user->email])->assertOk();
        $unknown = $this->postJson('/password/email', ['email' => 'nobody@example.com'])->assertOk();

        $this->assertSame($known->getContent(), $unknown->getContent());
        Notification::assertSentTimes(ResetPassword::class, 1);
        Notification::assertSentTo($user, ResetPassword::class);
    }

    public function test_the_link_uses_the_address_of_the_app_and_not_the_one_of_the_request(): void
    {
        Notification::fake();
        config(['app.url' => 'https://nodemaru.test']);
        $user = User::factory()->create();

        $this->postJson('http://attacker.test/password/email', ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $mail) use ($user) {
            $url = $mail->toMail($user)->actionUrl;
            $this->assertStringStartsWith('https://nodemaru.test/password/reset/', $url);
            $this->get(substr($url, strlen('https://nodemaru.test')))->assertOk()
                ->assertViewHas('boot', fn (array $boot) => $boot['reset'] === ['token' => $mail->token, 'email' => $user->email]);

            return true;
        });
    }

    public function test_the_password_changes_once_and_the_user_is_signed_in(): void
    {
        config(['session.driver' => 'array']);
        $user = User::factory()->create();
        $token = Password::broker('users')->createToken($user);

        $this->postJson('/password/reset', $this->getValues($user, $token))->assertOk();
        $this->assertAuthenticatedAs($user);
        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));

        $this->postJson('/password/reset', $this->getValues($user, $token))->assertJsonValidationErrors('email');
    }

    public function test_other_sessions_are_closed(): void
    {
        [$user, $other] = User::factory(2)->create();
        foreach ([$user, $other] as $owner) {
            DB::table('sessions')->insert(['id' => "session-$owner->id", 'user_id' => $owner->id, 'payload' => '', 'last_activity' => time()]);
        }
        config(['session.driver' => 'database']);

        $this->postJson('/password/reset', $this->getValues($user, Password::broker('users')->createToken($user)))->assertOk();

        $this->assertDatabaseMissing('sessions', ['id' => "session-$user->id"]);
        $this->assertDatabaseHas('sessions', ['id' => "session-$other->id"]);
    }

    public function test_wrong_or_old_links_and_short_passwords_are_refused(): void
    {
        $user = User::factory()->create();
        $token = Password::broker('users')->createToken($user);

        $this->postJson('/password/reset', $this->getValues($user, 'wrong'))->assertJsonValidationErrors('email');
        $this->postJson('/password/reset', $this->getValues($user, $token, ['password' => 'short', 'password_confirmation' => 'short']))->assertJsonValidationErrors('password');
        $this->travel(61)->minutes();
        $this->postJson('/password/reset', $this->getValues($user, $token))->assertJsonValidationErrors('email');
        $this->assertGuest();
    }
}
