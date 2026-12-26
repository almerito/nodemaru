// @label Oscilloscope
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The wave of the sound as it is, in a line or in a circle
// @help Connect to it the port "waveform" of an Audio node.
// @help The background is transparent. A Trails after it gives the slow light of the old screens.

uniform sampler2D waveform;
uniform int shape;       // line | circle = line
uniform float height;    // 0..1 = 0.45; Height of the wave
uniform float radius;    // 0.05..0.5 = 0.25; Only for the circle
uniform float zoom;      // 1..10 = 1; Less waves, larger
uniform float thickness; // 0.5..20 = 3; Pixels
uniform float glow;      // 0..1 = 0.4
uniform vec3 tint;       // = #6dffb0

/** -1..1. Still at the borders, so that the circle has no cut. */
float wave(float x) {
    x = clamp(x, 0.0, 1.0);
    float value = texture(waveform, vec2((0.5 + (x - 0.5) / max(zoom, 1.0)) * 511.0 / 512.0 + 0.5 / 512.0, 0.5)).r * 2.0 - 1.0;
    return value * smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x);
}

float toSegment(vec2 p, vec2 a, vec2 b) {
    vec2 d = b - a;
    return length(p - a - d * clamp(dot(p - a, d) / max(dot(d, d), 1e-8), 0.0, 1.0));
}

vec4 render(vec2 uv) {
    vec2 p = vec2(uv.x * aspect, uv.y - 0.5);
    float around = aspect;
    if (shape == 1) {
        vec2 q = (uv - 0.5) * vec2(aspect, 1.0);
        around = 6.2831853 * radius;
        p = vec2(fract(atan(q.x, q.y) / 6.2831853 + 0.5) * around, length(q) - radius);
    }
    // Distance from the pieces of the line which are close
    float amount = height * (shape == 1 ? 0.5 : 1.0), unit = around / 360.0, d = 1.0;
    float x = floor(p.x / unit) * unit;
    vec2 a = vec2(x - 8.0 * unit, wave((x - 8.0 * unit) / around) * amount);
    for (int i = -7; i <= 9; i++) {
        float next = x + float(i) * unit;
        vec2 b = vec2(next, wave(next / around) * amount);
        d = min(d, toSegment(p, a, b));
        a = b;
    }
    float px = 1.0 / resolution.y;
    float line = 1.0 - smoothstep(thickness * 0.5 * px, (thickness * 0.5 + 1.0) * px, d);
    float halo = glow * exp(-d * 60.0) * 0.8;
    return vec4(mix(tint, vec3(1.0), line * 0.35), max(line, halo));
}
