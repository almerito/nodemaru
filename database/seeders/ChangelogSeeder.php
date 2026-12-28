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
            '3.0.0' => <<<'HTML'
<p><strong>Nodemaru has been written again from the beginning.</strong> It has its own engine, faster and without the limits of the previous one. Patches of the older versions cannot be opened.</p>
<h6>New</h6>
<ul>
    <li><strong>Fewer nodes</strong>: a source, its effects, an output. Initialize, render and source nodes are not needed any more.</li>
    <li>Clear families: <strong>sources, effects, mix and route, data, output</strong>, with a live preview of each node of the library.</li>
    <li>The preview is always on, and goes on while you work.</li>
    <li><strong>Layers</strong>: any number of images, each one with its blend mode, opacity, position and mask, in the order you like.</li>
    <li><strong>Outputs</strong> can have any position and size, overlap, blend and move.</li>
    <li><strong>Route</strong> and <strong>Switch</strong> send images where you want, following a value. What is closed is not computed.</li>
    <li><strong>If Then Else, Sequence, Smooth</strong>, and <strong>Math</strong> with any number of sources.</li>
    <li>Every parameter can be moved by a value, and most of them by an image too.</li>
    <li>Feedback is just a cable which goes back.</li>
    <li><strong>Write your own shaders</strong> in the patch: controls appear by themselves. Save them in your library, or ask to publish them.</li>
    <li>Cameras, screens, videos and images in one Media node. MIDI has a "Learn" button.</li>
    <li>Scenes have ten transitions, and can be edited while they are playing.</li>
    <li>Patches have a link to share them, and a heart to add them to your favorites. The list can show only yours or your favorites, by name or date.</li>
    <li>New demo patch, <strong>Animation techniques</strong>: twelve ideas to make a picture move, one for each scene.</li>
    <li>Five new nodes, born in that patch: <strong>Dot Wave, Turning Tiles, Endless Rings, Shape Morph and Hills</strong>.</li>
    <li>Every node says what it does. <strong>How to use</strong>, in its properties, tells what to connect and which values to try, and the guide has a list of all the nodes. You can write these texts for your own nodes too.</li>
    <li>Eleven new nodes for the sound: <strong>Waterfall, Peaks, Tunnel, Terrain, Ridges, City, LED, Blob, Dots, Mandala and Oscilloscope</strong>. The Audio node has two more ports for them, the last four seconds of the sound and its wave. See them in the demo patch <strong>Spectrum</strong>.</li>
    <li>Three new scenes from Shadertoy, with many controls: <strong>Copper Cruise</strong> by diatribes, <strong>Neon Funnel</strong> and <strong>Hyperbolic Jewels</strong> by metaglsl.</li>
    <li>Forgot your password? The sign in window sends you a link to choose a new one.</li>
    <li>The left and the right column can be closed, to leave more space to the canvas.</li>
</ul>
<h6>Changed</h6>
<ul>
    <li>Audio: level, bass, mid, high, kick and brightness replace the previous descriptors. The spectrum is an image.</li>
    <li>Work in progress is kept in the browser after each change.</li>
    <li>The zoom of Trails has the same speed at any frame rate.</li>
    <li>Dither (Bayer), Dither 2 and Dither 4 have the right shades: some points were always black or white, or too bright.</li>
    <li>Color Boost only needs one image, and is among the nodes for the color.</li>
    <li>Nodes with the same name have a new one: Glitch Colors, Spectrum Ring, Logarithmic Spiral. Your patches keep working.</li>
</ul>
HTML,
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
