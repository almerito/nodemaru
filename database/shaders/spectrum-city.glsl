// @label Spectrum City
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Skyline at night: the windows light up with the sound
// @help Connect to it the port "spectrum" of an Audio node.
// @help Each building is a group of notes, the low ones on the left. The sky is transparent: put a Gradient under it, with Layers.
// @help Another Seed, another city.

uniform sampler2D spectrum;
uniform int buildings;   // 4..40 = 16
uniform float height;    // 0.2..1 = 0.8
uniform float windows;   // 10..80 = 38; How many floors in the height of the screen
uniform float seed;      // 0..50 = 7
uniform bool mirror;     // = false; Low notes in the center
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float idle;      // 0..0.5 = 0.08; Windows which are on without a sound
uniform vec3 wall;       // = #11132b
uniform vec3 low;        // = #ffb84d
uniform vec3 high;       // = #ff4f79

float level(float x) {
    if (mirror) x = abs(x * 2.0 - 1.0);
    return clamp(texture(spectrum, vec2((x * 127.0 + 0.5) / 128.0, 0.5)).r * boost, 0.0, 1.0);
}
float hash(vec2 p) { return fract(sin(dot(p + seed, vec2(12.9898, 78.233))) * 43758.5453); }

vec4 render(vec2 uv) {
    float n = float(max(buildings, 1));
    // Behind: only the outline
    float back = 0.0, bi = floor(uv.x * n * 0.8 + 0.4);
    back = step(uv.y, height * (0.45 + 0.5 * hash(vec2(bi, 5.0))));

    float i = floor(uv.x * n), f = fract(uv.x * n);
    float margin = 0.03 + 0.09 * hash(vec2(i, 2.0));
    float top = height * (0.35 + 0.65 * hash(vec2(i, 1.0)));
    float isWall = step(margin, f) * step(f, 1.0 - margin) * step(uv.y, top);
    // Squares as large as they are high
    float columns = max(floor((1.0 - 2.0 * margin) * aspect / n * windows), 2.0);
    vec2 cell = vec2((f - margin) / (1.0 - 2.0 * margin) * columns, uv.y * windows);
    vec2 id = floor(cell), q = abs(fract(cell) - 0.5);
    float isWindow = step(q.x, 0.28) * step(q.y, 0.32) * step(1.0, id.y) * step(id.y + 1.5, top * windows);
    float l = level((i + 0.5) / n);
    float floors = l * top * windows;
    float on = smoothstep(id.y - 0.5, id.y + 0.5, floors) * step(0.12, hash(id + i * 17.0));
    // Somebody is always awake
    float awake = step(1.0 - idle, hash(id + i * 31.0 + floor(time * 0.25 + hash(id.yx + i))));
    vec3 lamp = mix(low, high, uv.y / height);
    vec3 color = mix(wall, wall * 1.9, isWindow);
    color = mix(color, lamp, isWindow * max(on, awake * 0.6));
    color += lamp * l * 0.07;
    return isWall > 0.5 ? vec4(color, 1.0) : vec4(wall * 0.55, back);
}
