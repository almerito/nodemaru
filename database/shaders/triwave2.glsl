// @label TriWave 2
// @category patterns
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Thin bright lines folded like silk

uniform float speed;     // 0..3 = 1
uniform float depth;     // 0.5..3 = 1
uniform float intensity; // 0.1..3 = 1

vec4 render(vec2 st) {
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    vec2 p = uv * depth;
    p.x += sin(p.y * 8.0 + t) * 0.4 + cos(t * 0.2 + p.y) * 0.2;
    p.y += cos(p.x * 8.0 - t) * 0.4 + sin(t * 0.2 + p.x) * 0.2;

    float wave = fract(p.x + p.y + sin(t) * 0.5);
    wave = abs(wave * 2.0 - 1.0);
    float pattern = pow(wave, 3.0);

    pattern *= intensity;

    return vec4(vec3(pattern), 1.0);
}
