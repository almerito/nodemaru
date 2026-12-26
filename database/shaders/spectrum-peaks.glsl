// @label Spectrum Peaks
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Bars with a cap which stays on top for a moment, then falls
// @help Connect to it the port "history" of an Audio node: it has the last four seconds of the sound.
// @help Hold and Fall decide how long the caps stay up.

uniform sampler2D history;
uniform int bars;        // 4..96 = 32
uniform float gap;       // 0..0.9 = 0.25; Space between the bars
uniform float height;    // 0.1..1 = 0.9; Height of the loudest sound
uniform bool mirror;     // = false; Low notes in the center
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float hold;      // 0..1 = 0.25; Seconds before a cap falls
uniform float fall;      // 0.5..3 = 0.7; Speed of the caps, in screens per second
uniform float thickness; // 0..0.05 = 0.012; Of the caps
uniform vec3 low;        // = #2bb8a5
uniform vec3 high;       // = #f2d05c
uniform vec3 cap;        // = #ffffff

float level(float x, float age) {
    if (mirror) x = abs(x * 2.0 - 1.0);
    return clamp(texture(history, (vec2(x * 127.0, age / 4.0 * 255.0) + 0.5) / vec2(128.0, 256.0)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    float n = float(max(bars, 1));
    float x = (floor(uv.x * n) + 0.5) / n;
    float now = level(x, 0.0) * height;
    // The highest cap which has not fallen yet
    float top = now;
    for (int i = 1; i < 110; i++) {
        float age = float(i) * 0.02;
        top = max(top, level(x, age) * height - max(age - hold, 0.0) * fall);
    }
    float px = 1.0 / resolution.y;
    float side = abs(fract(uv.x * n) - 0.5) * 2.0;
    float edge = 2.0 * n / resolution.x;
    float column = 1.0 - smoothstep(1.0 - gap - edge, 1.0 - gap + edge, side);
    float bar = 1.0 - smoothstep(now - px, now + px, uv.y);
    float y = top + thickness;
    float line = smoothstep(y - px, y + px, uv.y) * (1.0 - smoothstep(y + thickness - px, y + thickness + px, uv.y));
    vec3 color = mix(mix(low, high, uv.y / height), cap, line);
    return vec4(color, column * max(bar, line));
}
