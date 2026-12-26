// @label Spectrum Waterfall
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The sound which flows on the screen and leaves its story
// @help Connect to it the port "history" of an Audio node: it has the last four seconds of the sound.
// @help The background is transparent. With a higher Contrast only the strong notes are left.

uniform sampler2D history;
uniform int direction;   // up | down | left | right = up; Where the sound goes
uniform float seconds;   // 0.5..4 = 4; How much time is on the screen: less is faster
uniform bool mirror;     // = false; Low notes in the center
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float contrast;  // 0.5..5 = 2
uniform vec3 low;        // = #3b1f8f
uniform vec3 high;       // = #f0447a
uniform vec3 peak;       // = #ffe9a0

float level(float x, float age) {
    if (mirror) x = abs(x * 2.0 - 1.0);
    return clamp(texture(history, (vec2(x * 127.0, age / 4.0 * 255.0) + 0.5) / vec2(128.0, 256.0)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 p = direction == 0 ? uv : direction == 1 ? vec2(uv.x, 1.0 - uv.y) : direction == 2 ? vec2(uv.y, 1.0 - uv.x) : uv.yx;
    float l = pow(level(p.x, p.y * seconds), contrast);
    vec3 color = l < 0.5 ? mix(low, high, l * 2.0) : mix(high, peak, l * 2.0 - 1.0);
    return vec4(color, smoothstep(0.0, 0.3, l));
}
