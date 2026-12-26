// @label Spectrum Ridges
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Lines one behind the other, like mountains seen from far away
// @help Connect to it the port "history" of an Audio node: it has the last four seconds of the sound.
// @help With white lines over black it looks like a famous record cover. Put a Trails or a Color Cycle after it to go further.

uniform sampler2D history;
uniform int rows;        // 5..70 = 36
uniform float seconds;   // 0.2..4 = 2.5; Time between the first line and the last one
uniform float height;    // 0..0.6 = 0.22
uniform float width;     // 0.2..1 = 0.62; Part of the screen with the lines
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float thickness; // 0.5..6 = 1.6; Pixels
uniform vec3 near;       // = #ffffff
uniform vec3 far;        // = #ffffff
uniform vec4 fill;       // = #07070c; Under each line. Transparent: you see the lines behind.

/** Low notes in the center, still at the borders */
float line(float x, float age) {
    float side = abs(x - 0.5) * 2.0 / width;
    float l = clamp(texture(history, (vec2(min(side, 1.0) * 90.0, age / 4.0 * 255.0) + 0.5) / vec2(128.0, 256.0)).r * boost, 0.0, 1.0);
    // Small differences between left and right
    float skew = 0.8 + 0.2 * sin(x * 37.0 + age * 9.0);
    return l * l * skew * height * (1.0 - smoothstep(0.35, 0.95, side));
}

vec4 render(vec2 uv) {
    float n = float(max(rows, 2));
    float px = 1.0 / resolution.y;
    vec4 result = vec4(0.0);
    if (abs(uv.x - 0.5) * 2.0 > width) return result;
    // From the front to the back: what is already covered is not seen
    for (int i = 0; i < 70; i++) {
        if (i >= rows || result.a > 0.99) break;
        float k = float(i) / (n - 1.0);
        float base = mix(0.1, 0.78, k);
        if (uv.y < base - 0.02 || uv.y > base + height + 0.02) continue;
        float age = k * seconds;
        float y = base + line(uv.x, age);
        float slope = (line(uv.x + 0.002, age) - line(uv.x - 0.002, age)) / (0.004 * aspect);
        float d = (uv.y - y) / sqrt(1.0 + slope * slope);
        float stroke = 1.0 - smoothstep(thickness * 0.5 * px - 0.5 * px, thickness * 0.5 * px + 0.7 * px, abs(d));
        float under = uv.y < y ? fill.a : 0.0;
        float alpha = max(stroke, under);
        vec3 color = mix(fill.rgb, mix(near, far, k), stroke);
        result.rgb += color * alpha * (1.0 - result.a);
        result.a += alpha * (1.0 - result.a);
    }
    return result.a > 0.0 ? vec4(result.rgb / result.a, result.a) : vec4(0.0);
}
