// @label Geo Distortion
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Black and orange pattern pulled towards the center, with blue lines

uniform float speed;     // 0..5 = 1
uniform float intensity; // 0..3 = 1
uniform float scale;     // 1..10 = 4

vec4 render(vec2 st) {
    // Convert st to centered UV
    vec2 uv = (st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    float t = time * speed;

    float a = atan(uv.y, uv.x);
    vec2 p = cos(a + t) * vec2(cos(0.5 * t), sin(0.3 * t));
    vec2 q = cos(t) * vec2(cos(t), sin(t));

    float d1 = length(uv - p);
    float d2 = length(uv);

    vec2 uv2 = 2.0 * cos(log(length(uv) + 0.001) * 0.25 - 0.5 * t + log(vec2(d1, d2) / (d1 + d2 + 0.001)));

    vec2 fpos = fract(scale * uv2) - 0.5;
    float d = max(abs(fpos.x), abs(fpos.y));
    float k = 5.0 / resolution.y;
    float s = smoothstep(-k, k, 0.25 - d);

    vec3 col = vec3(s, 0.5 * s, 0.1 - 0.1 * s) * intensity;

    // Replace 1/cosh(x) with 2/(exp(x) + exp(-x))
    float x = -2.5 * (length(uv - p) + length(uv));
    float sech = 2.0 / (exp(x) + exp(-x));
    col += sech * vec3(1.0, 0.5, 0.1) * intensity;

    float c = cos(10.0 * length(uv2) + 4.0 * t);
    col += (0.5 + 0.5 * c) * vec3(0.5, 1.0, 1.0) *
           exp(-9.0 * abs(cos(9.0 * a + t) * uv.x +
                          sin(9.0 * a + t) * uv.y +
                          0.1 * c)) * intensity;

    return vec4(col, 1.0);
}
