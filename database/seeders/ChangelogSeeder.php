<?php

namespace Database\Seeders;

use App\Models\Changelog;
use Illuminate\Database\Seeder;

/**
 * Release notes shown in the app (Help > Changelog).
 * Safe to run more than once: existing versions are updated, others are left alone.
 *
 * php artisan db:seed --class=ChangelogSeeder --force
 */
class ChangelogSeeder extends Seeder
{
    public function run(): void
    {
        foreach ($this->releases() as $version => $content) {
            Changelog::updateOrCreate(['version' => $version], ['content' => trim($content)]);
        }
    }

    private function releases(): array
    {
        return [
            '2.3.0' => <<<'HTML'
<h6>New</h6>
<ul>
    <li>Undo and redo are now separate for each scene.</li>
    <li>Scenes have a <strong>Repetitions</strong> setting.</li>
    <li>"Sync MIDI Clock" now sets the BPM from the clock of your device.</li>
    <li>Recordings mix all audio sources in one track, including the audio of the following scenes.</li>
    <li>Data Math nodes work with arrays, and their parameters can be driven by other data nodes.</li>
    <li>Audio Data: the <strong>Dynamic</strong> and <strong>Rhythm</strong> tracks are now available.</li>
    <li>New shortcuts: Ctrl+S to save, Home to reset the view, Ctrl+Shift+Z to redo. The Edit menu works too.</li>
    <li>Copied nodes stay linked to the data nodes copied with them.</li>
    <li><strong>Patches and files of the first version can be opened again</strong>, with their preview. Local images, videos and audio files have to be selected again.</li>
</ul>
<h6>Changed</h6>
<ul>
    <li><strong>Animations run at their real speed.</strong> They used to run about twice as fast: if an old patch looks slow, set Speed to 2 in the Settings.</li>
    <li>Every playback starts from time 0, and nothing keeps running after closing the output.</li>
    <li>BPM, speed and number of buffers are saved with the patch.</li>
    <li>The number of outputs and sources can be changed without reloading the page.</li>
</ul>
<h6>Fixed</h6>
<ul>
    <li>Array nodes, external sources and Audio Data nodes did not work in many cases.</li>
    <li>Saving after "New" could overwrite the patch that was open before.</li>
    <li>Redo was often lost, and undo could mix nodes of different scenes.</li>
    <li>Microphone and webcam stayed on after closing the output.</li>
    <li>Closing the output during the countdown could start a recording anyway.</li>
    <li>Clicking the current scene could discard the latest changes.</li>
    <li>If the saved audio device is not available, the default one is used.</li>
    <li>Parameters changed in a patch loaded from the cloud could be lost.</li>
</ul>
HTML,
        ];
    }
}
