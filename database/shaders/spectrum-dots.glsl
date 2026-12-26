// @label Spectrum Dots
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Grid of dots which grow with the sound, from the middle row outwards
// @help Connect to it the port "spectrum" of an Audio node.
// @help The columns are the notes, the size of the dots is their volume. The background is transparent.

uniform sampler2D spectrum;
uniform int columns;     // 4..80 = 32
uniform int rows;        // 1..45 = 18
uniform float smallest;  // 0..0.5 = 0.06; Radius without a sound
uniform float largest;   // 0..0.7 = 0.46; Radius of the loudest sound
uniform float spread;    // 0..2 = 1; 0: the whole column is equal
uniform bool mirror;     // = true; Low notes in the center
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform vec3 low;        // = #4a4e8f
uniform vec3 high;       // = #57e6c8

float level(float x) {
    if (mirror) x = abs(x * 2.0 - 1.0);
    return clamp(texture(spectrum, vec2((x * 127.0 + 0.5) / 128.0, 0.5)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 grid = vec2(max(columns, 1), max(rows, 1));
    vec2 id = floor(uv * grid) + 0.5;
    vec2 cell = vec2(aspect, 1.0) / grid;
    float unit = min(cell.x, cell.y);
    vec2 p = (fract(uv * grid) - 0.5) * cell / unit;
    float row = abs(id.y / grid.y - 0.5) * 2.0;
    float l = level(id.x / grid.x);
    float k = clamp(l * (1.0 + 0.4 * spread) - row * spread * 0.9, 0.0, 1.0);
    float r = mix(smallest, largest, k);
    float px = 1.0 / (unit * resolution.y);
    return vec4(mix(low, high, k), 1.0 - smoothstep(r - px, r + px, length(p)));
}
