// @label Spectrum LED
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Columns of small lights, like the ones of a mixer
// @help Connect to it the port "spectrum" of an Audio node.
// @help Unlit at 0 hides the lights which are off.

uniform sampler2D spectrum;
uniform int columns;     // 4..64 = 24
uniform int rows;        // 5..48 = 20
uniform float gap;       // 0..0.8 = 0.25; Space between the lights
uniform float roundness; // 0..1 = 0.3; 1: round lights
uniform bool mirror;     // = false; Low notes in the center
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float unlit;     // 0..1 = 0.12; Brightness of the lights which are off
uniform vec3 low;        // = #38d66b
uniform vec3 middle;     // = #ffd23f
uniform vec3 high;       // = #ff3b4e

float level(float x) {
    if (mirror) x = abs(x * 2.0 - 1.0);
    return clamp(texture(spectrum, vec2((x * 127.0 + 0.5) / 128.0, 0.5)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 grid = vec2(max(columns, 1), max(rows, 1));
    vec2 id = floor(uv * grid), p = fract(uv * grid) - 0.5;
    float on = step((id.y + 0.5) / grid.y, level((id.x + 0.5) / grid.x));
    // Rectangle with round corners, in units of the height of the screen
    vec2 cell = vec2(aspect, 1.0) / grid;
    float space = min(cell.x, cell.y) * gap * 0.5;
    vec2 size = cell * 0.5 - space;
    float r = min(size.x, size.y) * roundness;
    vec2 d = abs(p * cell) - size + r;
    float distance = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
    float px = 1.0 / resolution.y;
    float mask = 1.0 - smoothstep(-px, px, distance);
    float k = (id.y + 0.5) / grid.y;
    vec3 color = k < 0.6 ? low : k < 0.85 ? middle : high;
    return vec4(color * mix(unlit, 1.0, on), mask * (unlit > 0.0 ? 1.0 : on));
}
