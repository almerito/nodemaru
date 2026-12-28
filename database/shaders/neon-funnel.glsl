// @label Neon Funnel
// @category scenes
// @author metaglsl
// @url https://www.shadertoy.com/user/metaglsl
// @description Neon tiles which flow over a peak and down a funnel, crossed by a wave. Adapted from "1116 A" (shadertoy.com/view/sfscW7), CC BY-NC-SA 4.0.
// @help Shape at "alternate" turns the peak into a funnel and back, every Period seconds. A wave runs to the center each time.
// @help For tiles in one range of colors lower Variety, then choose the color with Hue.
// @help Flicker is the share of broken lamps: 0 for a steady light.
// @help Turn off Horizon to see what is behind the node where the surface ends (low Tilt and Zoom).

// "1116 A" by metaglsl, 2026-11-16, https://www.shadertoy.com/view/sfscW7 (forked from "1113 A")
// Licence: CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/ (this file too)
// Changes: ported to a Nodemaru node, controls added, code made more readable.

uniform float speed;      // 0..4 = 1
uniform float flow;       // -4..4 = 1; Movement of the tiles, negative goes outwards
uniform float orbit;      // -4..4 = 1; Camera around the center
uniform float tilt;       // 0.1..1.4 = 0.52; Height of the camera, in radians
uniform float zoom;       // 0.3..3 = 1
uniform int shape;        // alternate | peak | funnel = alternate
uniform float period;     // 1..20 = 5; Seconds between two waves
uniform float height;     // 0..2 = 1; Of the peak, or depth of the funnel
uniform float ripple;     // 0..3 = 1; Strength of the wave
uniform int tiles;        // 6..60 = 28; Around the center, in pairs
uniform float hue;        // 0..1 = 0
uniform float variety;    // 0..1 = 1; 0: one color for all the tiles
uniform float saturation; // 0..1 = 0.85
uniform float glow;       // 0..4 = 1; Light around the tiles
uniform float flicker;    // 0..1 = 0.05; Share of broken lamps
uniform bool horizon;     // = true

#define PI 3.14159265

float clock, bend, wave, waveX;

vec3 hueColor(float h, float s) {
    return 1.0 - s + s * clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
}

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

float hash11(float n) {
    return fract(sin(n * 127.1) * 43758.547);
}

// Height above the surface. It also sets the wave at that point
float surface(vec3 p) {
    float r = length(p.xz);
    float f = fract(clock / period);
    waveX = r - mix(10.0, 0.0, f);
    wave = exp(-waveX * waveX / 0.605) * smoothstep(0.0, 0.06, f) * smoothstep(1.0, 0.85, f) * smoothstep(0.0, 0.3, r) * ripple;
    return p.y - (0.55 + bend * 1.4 / (r * r + 0.45) + 0.22 * wave);
}

// Light of a lamp: the broken ones flash, buzz and fade
float neon(vec2 id) {
    if (hash21(id + 3.7) < 1.0 - flicker) return 1.0;
    float a = hash21(id + 11.1), b = hash21(id + 23.9);
    float cycle = 2.5 + 4.0 * a;
    float t = clock / cycle + b * 10.0;
    float n = floor(t);
    t = fract(t) * cycle - hash11(n + a * 91.0) * (cycle - 1.2);
    float light = 1.0;
    if (t > 0.0) {
        float k = floor(t * 24.0);
        float flash = hash11(k + n * 13.0 + b * 57.0) > 0.45 ? 1.0 : 0.06 + 0.25 * hash11(k * 3.1 + n * 7.0 + a * 31.0);
        light = mix(1.0, flash, smoothstep(1.2, 0.8, t));
    }
    light *= 0.94 + 0.06 * sin(clock * 100.0 + b * 6.28) * sin(clock * 37.0 + a * 9.0);
    light *= 0.92 + 0.08 * sin(clock * 0.7 + a * 20.0);
    return light * mix(1.0, 0.55 + 0.35 * hash11(floor(clock * 9.0 + a * 50.0)), step(0.7, b) * 0.6);
}

vec4 render(vec2 uv) {
    clock = time * speed;
    float turn = clock / period;
    bend = mod(floor(turn), 2.0) < 0.5 ? 1.0 : -1.0;
    if (turn >= 1.0) bend *= 2.0 * smoothstep(0.0, 0.3, fract(turn)) - 1.0;
    if (shape > 0) bend = shape == 1 ? 1.0 : -1.0;
    bend *= height;

    // Camera
    vec2 u = (uv * 2.0 - 1.0) * vec2(aspect, 1.0);
    float r = length(u);
    u /= r + 1e-30;
    r *= 0.3 / zoom;
    float a = clock * 0.22 * orbit;
    float e = tilt + 0.07 * sin(clock * 0.31);
    vec3 side = vec3(sin(a), 0.0, -cos(a));
    vec3 back = vec3(-side.z, tan(e), side.x) * cos(e);
    vec3 origin = back * (4.6 + 0.35 * sin(clock * 0.17));
    vec3 ray = normalize((cross(back, side) * u.y + side * u.x) * sin(r) - back * cos(r));

    // First point under the surface: the steps depend on how steep it can be there
    float t = 0.0, before = 0.0, hit = 60.0, gap = 0.0;
    for (int i = 0; i < 160 && t < 56.0; i++) {
        vec3 p = origin + ray * t;
        gap = surface(p);
        if (gap < 0.0) break;
        before = t;
        float q = length(p.xz) - 1.5;
        float den = q * q + 0.45;
        float slope = (q < 0.4 ? 3.1 : 2.8 * q / (den * den)) * height + 0.3 * max(ripple, 1.0);
        t += clamp(0.8 * gap / (abs(ray.y) + length(ray.xz) * slope), 0.01 + 0.003 * t, 1.5);
    }
    if (gap < 0.0) {
        for (int i = 0; i < 10; i++) {
            hit = 0.5 * (before + t);
            if (surface(origin + ray * hit) < 0.0) t = hit;
            else before = hit;
        }
        hit = 0.5 * (before + t);
    }

    vec3 p = origin + ray * hit;
    r = length(p.xz);
    surface(p);

    // Tiles: around the center, and towards it
    float count = float(tiles);
    vec2 q = count * vec2(atan(p.z, p.x), log(r + 0.04) - 0.42 / (r * r + 0.45) + 0.2915714 * clock * flow);
    vec2 s = sin(q);
    vec2 d = abs(s) / max(fwidth(s), 1e-4);
    float outline = smoothstep(0.15, 0.45, fwidth(hit) / max(hit, 1.0));
    float border = mix(min(d.x, d.y), 1e3, outline);
    float tiny = smoothstep(1.6, 3.2, max(fwidth(q.y), count * length(fwidth(p.xz)) / max(r, 0.1))) * (1.0 - outline);

    // An unlit tile takes the glow of the nearest lit one
    bool lit = s.x * s.y <= 0.0;
    q /= PI;
    vec2 id = floor(q);
    if (!lit) id += sign(fract(q) - 0.5) * step(d, d.yx);
    id.x = mod(id.x, 2.0 * count);

    float light = neon(id);
    vec3 base = hueColor(hash21(id) * variety + hue, saturation) * light;
    float inside = min(abs(s.x), abs(s.y));
    float halo = (0.22 * exp(-border * 240.0 / resolution.y) + 0.07 * exp(-border * 60.0 / resolution.y)) * glow;
    vec3 tile = mix(base * (0.88 + 0.12 * smoothstep(0.0, 0.6, inside)), vec3(1.0), inside * inside * inside * 0.18 * light);
    vec3 color = mix(base * halo, tile + base * 0.1 * halo, smoothstep(-1.0, 1.0, lit ? border : -border));

    color *= max(1.0 + 1.6 * 0.22 * wave * (-waveX / 0.3025), 0.0);
    color *= 1.0 + 0.35 * wave;
    color *= 0.3 + 0.7 * smoothstep(-2.8, 0.2, p.y);
    color = mix(min(color, 1.0), base * 0.32, tiny);

    float far = smoothstep(20.0, 55.0, hit);
    if (!horizon) return vec4(color, 1.0 - far);
    return vec4(mix(color, hueColor(clock * 0.15 * variety + hue, 0.75) * 0.5, far), 1.0);
}
