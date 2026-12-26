// @label Shape Morph
// @category shapes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Circle, square, star and triangle, one into the other, with copies inside
// @help It moves by itself. To choose the moment set Speed to 0 and connect to Shape a Sequence with the values 0, 1, 2, 3 and some Glide.
// @help Echoes at 1 and Thickness at 1 give a single full shape.
// @help The background is transparent: put something under it with Layers, or a Trails after it.

uniform float speed;     // 0..2 = 0.4; Shapes per second. Set it to 0 when a cable moves the shape.
uniform float shape;     // 0..4 = 0; 0 circle, 1 square, 2 star, 3 triangle, 4 circle again. The values between are half way.
uniform float turn;      // 0..360 = 0; Rotation in degrees
uniform float size;      // 0.1..3 = 1
uniform float echoes;    // 1..12 = 7; How many copies, one inside the other
uniform float thickness; // 0..1 = 0.62; 1: no space between the copies
uniform vec2 center;     // 0..1 = 0.5, 0.5
uniform vec3 inner;      // = #ffcc66
uniform vec3 middle;     // = #ff5c6b
uniform vec3 outer;      // = #5c47d9

/** In polar form: between two outlines there is always another one */
float outline(int i, float a) {
    if (i == 1) return 0.29 / max(abs(cos(a)), abs(sin(a)));
    if (i == 2) return 0.26 + 0.12 * cos(a * 5.0);
    if (i == 3) return 0.3 / cos(mod(a + 1.5707963, 2.0943951) - 1.0471976) * 0.72;
    return 0.33;
}

vec4 render(vec2 uv) {
    vec2 p = (uv - center) * vec2(aspect, 1.0) / max(size, 1e-3);
    float a = atan(p.y, p.x) + radians(turn);
    // By itself it stops for a moment on each shape
    float now = time * speed;
    float s = mod(shape + floor(now) + smoothstep(0.3, 1.0, fract(now)), 4.0);
    int from = int(s);
    float r = mix(outline(from, a), outline((from + 1) % 4, a), fract(s));
    float n = max(floor(echoes), 1.0);
    float level = length(p) / r * n / 1.25;
    float ring = floor(level), f = fract(level);
    float edge = fwidth(level);
    float line = (ring < 0.5 ? 1.0 : smoothstep(0.0, edge, f)) * (1.0 - smoothstep(thickness, thickness + edge, f));
    float h = ring / n;
    vec3 color = mix(inner, mix(middle, outer, clamp(h * 2.0 - 1.0, 0.0, 1.0)), clamp(h * 2.0, 0.0, 1.0));
    return vec4(color, line * step(ring, n - 0.5));
}
