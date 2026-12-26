// @label Spectrum Mandala
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Flower with mirrored petals drawn by the sound
// @help Connect to it the port "spectrum" of an Audio node.
// @help Each ring of petals follows another group of notes: the low ones are inside.
// @help To turn in time set Speed to 0 and connect to Rotation an LFO "saw" from 0 to 360, in beats.

uniform sampler2D spectrum;
uniform int petals;      // 2..24 = 8
uniform int rings;       // 1..6 = 4
uniform float size;      // 0.2..1.5 = 0.9
uniform float speed;     // -1..1 = 0.05; Turns per second
uniform float rotation;  // 0..360 = 0
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float thickness; // 0.5..8 = 2; Of the outlines, in pixels
uniform float fill;      // 0..1 = 0.35; Color inside the petals
uniform vec3 inner;      // = #ffd76a
uniform vec3 outer;      // = #8a4dff

float band(float x) {
    return clamp(texture(spectrum, vec2((clamp(x, 0.0, 1.0) * 127.0 + 0.5) / 128.0, 0.5)).r * boost, 0.0, 1.0);
}

vec4 render(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0 / size;
    float r = length(p), n = float(max(petals, 1)), count = float(max(rings, 1));
    float px = 2.0 / (resolution.y * size);
    float turn = radians(rotation) + time * speed * 6.2831853;
    vec4 result = vec4(0.0);
    // From the inner ring, which is over the others
    for (int i = 0; i < 6; i++) {
        if (i >= rings) break;
        float k = float(i) / count;
        // One ring turns to the left, the next one to the right, half a petal later
        float a = atan(p.y, p.x) + turn * (i % 2 == 0 ? 1.0 : -1.0) + float(i % 2) * 3.14159265 / n;
        float x = abs(fract(a / 6.2831853 * n) - 0.5) * 2.0; // 0 tip of the petal, 1 border
        float l = band((k + x * 0.9 / count) * 0.85);
        float petal = pow(max(1.0 - x * x, 0.0), 0.7);
        float edge = (0.16 + 0.68 * k) + petal * (0.08 + 0.38 * l * l) / sqrt(count * 0.35);
        float d = r - edge;
        float w = px * (1.0 + 2.0 * l);
        float stroke = 1.0 - smoothstep(thickness * 0.5 * w, (thickness * 0.5 + 1.0) * w, abs(d) * 0.75);
        float body = (1.0 - smoothstep(-px, px, d)) * fill * (0.3 + 0.7 * r / edge);
        vec3 tint = mix(inner, outer, count > 1.0 ? float(i) / (count - 1.0) : 0.0);
        vec3 color = mix(tint * (0.55 + 0.45 * l), mix(tint, vec3(1.0), 0.35), stroke);
        float alpha = max(stroke, body);
        result.rgb += color * alpha * (1.0 - result.a);
        result.a += alpha * (1.0 - result.a);
    }
    return result.a > 0.0 ? vec4(result.rgb / result.a, result.a) : vec4(0.0);
}
