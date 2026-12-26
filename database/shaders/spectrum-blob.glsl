// @label Spectrum Blob
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description A soft drop: the low notes swell it, the high ones ripple its border
// @help Connect to it the port "spectrum" of an Audio node.
// @help The background is transparent. Glow at 0 leaves only the drop.
// @help Try it before Kaleidoscope, or with a Trails after it.

uniform sampler2D spectrum;
uniform float size;      // 0.05..0.5 = 0.22; Radius without a sound
uniform float swell;     // 0..0.5 = 0.16; How much the low notes swell it
uniform float waves;     // 0..0.5 = 0.12; Waves of the middle notes
uniform float ripple;    // 0..0.2 = 0.05; Ripples of the high notes
uniform float speed;     // 0..2 = 0.3; Rotation of the waves
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float glow;      // 0..1 = 0.45
uniform vec2 center;     // 0..1 = 0.5, 0.5
uniform vec3 inner;      // = #ffd36e
uniform vec3 outer;      // = #f0386b

/** Average of a part of the spectrum */
float part(float from, float to) {
    float sum = 0.0;
    for (int i = 0; i < 8; i++) sum += texture(spectrum, vec2(mix(from, to, (float(i) + 0.5) / 8.0), 0.5)).r;
    return clamp(sum / 8.0 * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 p = (uv - center) * vec2(aspect, 1.0);
    float a = atan(p.y, p.x), t = time * speed;
    float bass = part(0.0, 0.25), mid = part(0.3, 0.55), voice = part(0.5, 0.7), high = part(0.7, 0.95);
    float r = size + swell * bass * bass;
    r += waves * mid * 0.5 * (sin(a * 3.0 + t * 2.0) + 0.6 * sin(a * 5.0 - t * 3.1));
    r += waves * voice * 0.3 * sin(a * 8.0 + t * 4.3);
    r += ripple * high * sin(a * 28.0 - t * 9.0);
    r = max(r, 0.01);
    float d = length(p);
    float edge = 1.5 / resolution.y * (1.0 + 28.0 * ripple * high / r);
    float mask = 1.0 - smoothstep(r - edge, r + edge, d);
    float halo = glow * (0.35 + 0.65 * bass) * exp(-max(d - r, 0.0) * 9.0);
    // Round in the center, like the border outside
    float k = d / mix(size + swell * bass * bass, r, smoothstep(0.2, 1.0, d / r));
    vec3 color = mix(inner, outer, smoothstep(0.1, 1.0, k));
    return vec4(color, max(mask, halo));
}
