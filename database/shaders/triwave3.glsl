// @label TriWave 3
// @category patterns
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Wavy rings, black and white, which move

uniform float speed;    // 0..3 = 1
uniform float depth;    // 0.5..3 = 1
uniform float contrast; // 0.1..3 = 1

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    vec2 p = uv * depth;

    // Wavy distortion
    p += vec2(sin(p.y * 5.0 + t), cos(p.x * 5.0 + t)) * 0.3;

    // Create pattern
    float d = length(p);
    float wave = sin(d * 12.0 - t * 2.0);
    wave = abs(fract(wave) - 0.5) * 2.0;

    float pattern = smoothstep(0.3, 0.7, wave);
    pattern *= contrast;

    return vec4(vec3(pattern), 1.0);
}
