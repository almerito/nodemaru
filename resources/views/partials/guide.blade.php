{{-- Shown by resources/js/editor/dialogs.ts --}}
<template id="guide">
    <section title="Start">
        <p>An image starts from a <b>Source</b>, goes through as many <b>Effects</b> as you like and ends in an <b>Output</b>. Only what reaches an output is computed.</p>
        <ol>
            <li>Click a source on the left, for example <b>Oscillator</b>.</li>
            <li>Leave it selected and click an effect: it is added after it, already connected.</li>
            <li>Click <b>Output</b>, in the last section of the list.</li>
        </ol>
        <p>The preview is always live. Drag a cable to an empty place to choose what comes next. Keep the mouse on a node of the list to see what it does. Select a node and open "How to use", in its properties, for some advice.</p>
        <dl>
            <dt>Sources</dt><dd>They create an image: patterns, shapes, 3D scenes, files, camera, screen.</dd>
            <dt>Effects</dt><dd>They change the image they receive.</dd>
            <dt>Mix and route</dt><dd>They join images, or choose where an image goes.</dd>
            <dt>Data</dt><dd>Numbers which move the parameters: LFO, audio, MIDI, math.</dd>
            <dt>Output</dt><dd>What you see on the screen. There can be many.</dd>
        </dl>
        <p>Round ports carry images, square ports carry data. A <b>dashed cable</b> closes a loop: it carries the previous frame, so trails and feedback only need a cable which goes back.</p>
    </section>
    <section title="Parameters">
        <p>Select a node to see its parameters on the right. A double click on a name goes back to the default value. In the number you can write more than the slider allows.</p>
        <h3>Move a parameter</h3>
        <p>Drag a cable from a data node to the body of another node and choose the parameter. Or click the small square next to the parameter: its input appears on the node.</p>
        <p>In place of the slider you will see what drives it, with <b>×</b> and <b>+</b> to change the range. For example an LFO between 0 and 1, <b>× 10 + 5</b>, goes from 5 to 15.</p>
        <p>An <b>image</b> can drive a parameter too: each point of the screen has its own value, taken from the brightness of the image.</p>
        <h3>Data nodes</h3>
        <dl>
            <dt>LFO, Sequence</dt><dd>Values which move by themselves, in seconds or in beats.</dd>
            <dt>Math</dt><dd>Any number of values: connect them to "add". The order can be changed.</dd>
            <dt>If Then Else</dt><dd>One of two values. Tolerance and minimum time avoid quick changes.</dd>
            <dt>Smooth</dt><dd>Follows a value without jumps.</dd>
            <dt>Audio</dt><dd>Level, bass, mid, high, kick and brightness of a microphone or of a file. Its last three ports are images, for the nodes of "Audio spectrum": the notes of this moment (spectrum), those of the last four seconds (history) and the wave (waveform).</dd>
            <dt>MIDI</dt><dd>Press "Learn" and move a control of your device.</dd>
            <dt>Mouse</dt><dd>Position on the preview.</dd>
        </dl>
    </section>
    <section title="Layers and outputs">
        <h3>Layers</h3>
        <p>Each cable connected to "add" is a layer. Drag the rows to change the order: the first one is on top. Each one has its own opacity and blend mode, which act on everything below. Click its name for position, size and mask. The result is an image: put your effects after it.</p>
        <h3>Route and Switch</h3>
        <p><b>Route</b> receives an image from the left and a value from the top, and sends the image to the "true" or to the "false" chain. The closed chain is not computed. <b>Switch</b> does the opposite: it takes one of many images.</p>
        <h3>Outputs</h3>
        <p>Position and size are in % of the screen, and can be driven as the other parameters. Outputs can overlap: "Level" decides which one is over the others, with its opacity and blend mode.</p>
    </section>
    <section title="Scenes">
        <p>A patch can have many scenes, in the strip at the bottom. Click an empty part of the canvas to see the properties of the current one: how long it lasts, how many times it is repeated, what comes next and how it enters.</p>
        <p>Play them all with the button on the left of the strip. While they are playing you can go on editing. A double click on a scene, or its number on the keyboard, goes there with its transition. The next scene is prepared in advance, so that nothing stops.</p>
        <h3>Recording</h3>
        <p>The red button records the scene, or all the scenes if there are more. Format, quality and sound are in the settings, the size in the properties of the patch. Keep the page visible: browsers slow down the hidden ones.</p>
        <h3>Files</h3>
        <p>Images, videos and sounds you choose stay in this browser. To share a patch which uses them, put them on a website and use their link.</p>
    </section>
    <section title="Shaders">
        <p>Every node of the library is a small shader, and you can change it: select it and press <kbd>E</kbd>. The change only belongs to your patch. Add a <b>Custom source</b> or a <b>Custom effect</b> to start a new one.</p>
        <pre>uniform sampler2D image;       // an input: with it the node is an effect
uniform float amount;          // 0..1 = 0.2; How strong the tint is
uniform int copies;            // 1..12 = 4
uniform bool invert;           // = false
uniform vec2 center;           // 0..1 = 0.5, 0.5
uniform vec3 tint;             // = #ff8844
uniform int mode;              // soft | hard = soft

vec4 render(vec2 uv) {
    vec4 color = texture(image, uv);
    return vec4(mix(color.rgb, tint, amount), color.a);
}</pre>
        <ul>
            <li>Each <code>uniform</code> is a control. The comment gives its range, its default or its options, and after a <code>;</code> what it does.</li>
            <li><code>uv</code> goes from 0 to 1, from the bottom left corner.</li>
            <li>Always available: <code>time</code>, <code>delta</code>, <code>bpm</code>, <code>resolution</code>, <code>aspect</code>.</li>
            <li><code>uniform sampler2D previous;</code> is the last frame of the same node.</li>
            <li>More images: add other <code>sampler2D</code> with the name you like.</li>
        </ul>
        <p>It is compiled while you write. If there is an error, the last working version stays on the screen. "Save in the library" keeps it among your nodes, and from there you can ask to publish it.</p>
        <h3>Speed</h3>
        <p>Chains of nodes become one program, so many small nodes are not a problem. If a heavy node goes to many nodes which move it, try "Compute once". The number of passes is under the preview.</p>
    </section>
    <section title="Shortcuts">
        <table>
            <tr><td><kbd>A</kbd> or double click</td><td>Add a node</td></tr>
            <tr><td><kbd>/</kbd></td><td>Search in the list</td></tr>
            <tr><td><kbd>Del</kbd></td><td>Delete</td></tr>
            <tr><td><kbd>Ctrl</kbd> <kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd> / <kbd>D</kbd></td><td>Copy, cut, paste, duplicate (also between scenes and patches)</td></tr>
            <tr><td><kbd>Ctrl</kbd> <kbd>Z</kbd> / <kbd>Y</kbd></td><td>Undo, redo</td></tr>
            <tr><td><kbd>C</kbd> / <kbd>X</kbd></td><td>Connect the node to the closest one, disconnect it</td></tr>
            <tr><td><kbd>L</kbd></td><td>See only the selected node in the preview, or go back to the output</td></tr>
            <tr><td><kbd>E</kbd></td><td>Code of the node</td></tr>
            <tr><td><kbd>F2</kbd></td><td>Rename</td></tr>
            <tr><td><kbd>[</kbd> / <kbd>]</kbd></td><td>Close or open the left and the right column</td></tr>
            <tr><td><kbd>Home</kbd></td><td>See all the nodes</td></tr>
            <tr><td><kbd>Space</kbd> and drag, or middle button</td><td>Move the canvas</td></tr>
            <tr><td><kbd>P</kbd></td><td>Play, pause</td></tr>
            <tr><td><kbd>Shift</kbd> <kbd>P</kbd></td><td>Play all the scenes</td></tr>
            <tr><td><kbd>1</kbd> ... <kbd>9</kbd></td><td>Go to a scene</td></tr>
            <tr><td><kbd>R</kbd></td><td>Restart from the beginning</td></tr>
            <tr><td><kbd>F</kbd></td><td>Full screen</td></tr>
            <tr><td><kbd>Ctrl</kbd> <kbd>S</kbd> / <kbd>O</kbd></td><td>Save, open</td></tr>
        </table>
    </section>
</template>

<template id="credits">
    <h3>Open source libraries</h3>
    <ul>
        <li><a href="https://github.com/almerito/NodeGraph" target="_blank" rel="noopener">NodeGraph.js</a>, AGPL-3.0</li>
        <li><a href="https://codemirror.net/" target="_blank" rel="noopener">CodeMirror</a>, MIT</li>
        <li><a href="https://github.com/yusitnikov/fix-webm-duration" target="_blank" rel="noopener">fix-webm-duration</a>, MIT</li>
    </ul>
    <p>The first two versions of Nodemaru were based on <a href="https://hydra.ojack.xyz/" target="_blank" rel="noopener">Hydra</a> by Olivia Jack, which is still its inspiration.</p>
    <h3>GNU Affero General Public License v3.0</h3>
    <p>Copyright (C) 2025 Maximilian Ascari</p>
    <p>This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License.</p>
    <p>This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener">GNU Affero General Public License</a> for more details.</p>
    <p><strong>Exception:</strong> some nodes have a licence of their own, stated in their description and in the first lines of their code. For those nodes that licence applies instead of the AGPL, and it may forbid commercial use. At the moment: Bismuth Crystal, Copper Cruise, Hyperbolic Jewels, Neon Funnel (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener">CC BY-NC-SA 4.0</a>).</p>
</template>
