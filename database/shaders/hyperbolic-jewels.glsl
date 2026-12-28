// @label Hyperbolic Jewels
// @category scenes
// @author metaglsl
// @url https://www.shadertoy.com/user/metaglsl
// @description An endless mosaic of cut diamonds set in metal, on a hyperbolic plane. Adapted from "1020 A" (shadertoy.com/view/N3tSWB), CC BY-NC-SA 4.0.
// @help Colored is the share of colored stones: at 1 they all are. Gem Color tints every stone.
// @help Sides and Meeting choose the mosaic: polygons with that many sides, that many around each corner. If a pair can't exist, Sides is raised to the first good value.
// @help If it is slow, set Quality to 1: about four times faster than 2, with rougher edges.

// "1020 A" by metaglsl, 2026-10-20, https://www.shadertoy.com/view/N3tSWB
// Licence: CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/ (this file too)
// Changes: ported to a Nodemaru node, controls added, other mosaics, repeated code moved to functions.

uniform float speed;      // 0..4 = 1
uniform float travel;     // 0..1 = 0.6; How far the view moves on the plane
uniform float spin;       // -5..5 = 1; Rotation of the mosaic
uniform float zoom;       // 0.3..3 = 1
uniform int sides;        // 4..12 = 7
uniform int meeting;      // 3..6 = 3; Polygons around each corner
uniform float setting;    // 0..0.2 = 0.02; Width of the metal
uniform vec3 metalColor;  // = #e6e0d6
uniform vec3 gemColor;    // = #ffffff
uniform float colored;    // 0..1 = 0.07; Share of colored stones
uniform float dispersion; // 0..3 = 1; Rainbow in the stones
uniform float lamps;      // 0..3 = 1; Strength of the reflected lights
uniform float exposure;   // 0.2..3 = 1
uniform int quality;      // 1..3 = 2; Samples for each side of a pixel: 1 is faster

#define PI 3.14159265

// Triangle which repeats in the mosaic: two straight mirrors and a circle
vec2 mirror, circle;
float radius, clock;
vec3 keyLight;

struct Tile {
    float border; // Distance from the polygon border
    vec2 p;       // Position in the triangle
    vec2 id;      // Of the polygon
    float lost;   // 1: too far, not found
    float scale;
};

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}

vec2 mul(vec2 a, vec2 b) {
    return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
}

vec2 conj(vec2 a) {
    return vec2(a.x, -a.y);
}

// Adds a reflection to the movement (al, be) made so far
void compose(inout vec2 al, inout vec2 be, inout bool flipped, vec2 a, vec2 b) {
    if (flipped) { a = conj(a); b = conj(b); }
    vec2 next = mul(al, a) + mul(be, conj(b));
    be = mul(al, b) + mul(be, conj(a));
    al = next;
    flipped = !flipped;
}

Tile findTile(vec2 q) {
    float len = sqrt(1.0 + dot(q, q));
    vec2 p = q / (1.0 + len);
    // Movement of the view
    vec2 c = vec2(cos(clock * 0.3), sin(clock * 0.41)) * travel;
    vec2 w = vec2(1.0, 0.0) - mul(conj(c), p);
    p = mul(p - c, conj(w)) / dot(w, w);
    float f = clock * 0.1 * spin;
    p *= mat2(cos(f), -sin(f), sin(f), cos(f));

    // Reflections until the point is in the triangle
    vec2 al = vec2(1.0, 0.0), be = vec2(0.0), rot = vec2(-mirror.y, mirror.x);
    bool flipped = false, moved = true;
    for (int i = 0; i < 30 && moved; i++) {
        moved = false;
        if (p.y < 0.0) {
            compose(al, be, flipped, vec2(1.0, 0.0), vec2(0.0));
            p.y = -p.y;
            moved = true;
        }
        float d = dot(p, mirror);
        if (d < 0.0) {
            compose(al, be, flipped, rot, vec2(0.0));
            p -= 2.0 * d * mirror;
            moved = true;
        }
        vec2 e = p - circle;
        float l = dot(e, e);
        if (l < radius * radius) {
            compose(al, be, flipped, vec2(0.0, -circle.x / radius), vec2(0.0, 1.0 / radius));
            p = circle + e * radius * radius / l;
            moved = true;
        }
    }

    Tile tile;
    tile.p = p;
    tile.scale = 2.0 * len / 3.0 / max(1.0 - dot(p, p), 0.03);
    tile.border = (length(p - circle) - radius) * tile.scale;
    tile.id = mul(al, conj(be)) / max(dot(al, al), 1e-6);
    tile.lost = moved ? 1.0 : 0.0;
    return tile;
}

// Heights of the two faces of a stone: x the front (crown), y the back (pavilion)
vec2 faces(Tile tile) {
    float edge = max(length(tile.p - circle) - radius, 0.0);
    float side = max(dot(tile.p, mirror), 0.0);
    return vec2(min(min(edge * 1.05, 0.20 - 1.3 * side), 0.13), min(edge * 1.7, 0.17 - 1.8 * abs(tile.p.y)));
}

// Lights of the room
vec3 room(vec3 d) {
    float key = smoothstep(0.96, 0.99, dot(d, keyLight));
    float t = clock * 0.12, c = cos(t), s = sin(t);
    d.xz = mat2(c, -s, s, c) * d.xz;
    vec3 light = vec3(1.0, 0.93, 0.82) * 16.0 * key;
    light += vec3(0.55, 0.72, 1.0) * 9.0 * smoothstep(0.93, 0.97, dot(d, normalize(vec3(-0.7, 0.35, 0.6))));
    light += vec3(1.0, 0.65, 0.45) * 7.0 * smoothstep(0.94, 0.975, dot(d, normalize(vec3(0.8, -0.15, 0.55))));
    light += 6.0 * (1.0 - smoothstep(0.02, 0.06, abs(d.x + 0.4))) * smoothstep(-0.1, 0.15, d.z) * (1.0 - smoothstep(0.6, 0.95, abs(d.y)));
    light += vec3(0.9, 0.95, 1.0) * 5.0 * smoothstep(0.88, 0.96, d.y);
    return mix(vec3(0.006, 0.008, 0.014), vec3(0.30, 0.36, 0.48), smoothstep(-0.7, 1.0, d.y)) * 0.55 + light * lamps;
}

// Light which enters the stone, bounces on the back and comes out
vec3 throughStone(vec3 front, vec3 back, float ior) {
    const vec3 dark = vec3(0.015, 0.018, 0.026);
    vec3 front2 = vec3(-front.xy, front.z);
    vec3 ray = refract(vec3(0.0, 0.0, -1.0), front, 1.0 / ior);
    ray = reflect(reflect(ray, back), vec3(-back.xy, back.z));
    float strength = 1.0;
    vec3 wall = front2;
    if (ray.z <= 0.02) {
        // One more turn
        ray = reflect(reflect(ray, front2), vec3(back.y, -back.x, back.z));
        if (ray.z <= 0.02) return dark;
        strength = 0.55;
        wall = front;
    }
    vec3 d = refract(ray, -wall, ior);
    return dot(d, d) > 0.5 ? room(d) * strength : dark;
}

vec3 jewels(vec2 q, float pixel) {
    Tile tile = findTile(q), right = findTile(q + vec2(pixel, 0.0)), above = findTile(q + vec2(0.0, pixel));

    float width = fwidth(tile.border) + 0.004;
    float isMetal = max(1.0 - smoothstep(setting - width, setting + width, tile.border), tile.lost);

    vec2 h0 = faces(tile) * tile.scale, hx = faces(right) * tile.scale, hy = faces(above) * tile.scale;
    vec3 front = normalize(vec3(h0.x - hx.x, h0.x - hy.x, pixel));
    vec3 back = normalize(vec3(h0.y - hx.y, h0.y - hy.y, pixel));

    vec2 id = floor(tile.id * 64.0 + 0.5);
    float h1 = hash21(id), h2 = hash21(id + 17.31), h3 = hash21(id + 53.77);

    // Each stone turns a little, to sparkle
    float a = 0.9 * sin(clock * (0.35 + 0.4 * h2) + 6.2832 * h1);
    back.xy = mul(back.xy, vec2(cos(a), sin(a)));

    vec3 through = vec3(
        throughStone(front, back, 2.42 - 0.135 * dispersion).r,
        throughStone(front, back, 2.42).g,
        throughStone(front, back, 2.42 + 0.18 * dispersion).b
    );

    vec3 tint = mix(vec3(1.0), 0.5 + 0.5 * cos(6.2832 * (h1 + vec3(0.0, 0.33, 0.67))), 0.06 + 0.55 * step(1.0 - colored, h3));
    float fresnel = 0.172 + 0.828 * pow(1.0 - max(front.z, 0.0), 5.0);
    float shade = mix(0.3, 1.0, smoothstep(0.0, 0.07, tile.border));
    vec3 stone = room(reflect(vec3(0.0, 0.0, -1.0), front)) * fresnel + through * (1.0 - fresnel) * tint * tint * gemColor * shade;

    vec3 metal = room(reflect(vec3(0.0, 0.0, -1.0), normalize(vec3(front.xy * 0.3, 1.0)))) * metalColor * 0.45 + 0.01;
    metal *= mix(1.0, 0.25, tile.lost);

    vec3 color = mix(stone, metal, isMetal) * exposure * 1.1 / (1.0 + 0.015 * dot(q, q));
    color = color * (2.51 * color + 0.03) / (color * (2.43 * color + 0.59) + 0.14);
    return pow(clamp(color, 0.0, 1.0), vec3(0.4545));
}

vec4 render(vec2 uv) {
    clock = time * speed;
    keyLight = normalize(vec3(cos(clock * 0.5) * 0.6, 0.5, 0.7));

    // The mosaic exists only if the corners are narrow enough
    int least = meeting == 3 ? 7 : meeting == 4 ? 5 : 4;
    float a = PI / float(max(sides, least)), b = PI / float(meeting);
    float x = sqrt(cos(b) * cos(b) - sin(a) * sin(a));
    circle = vec2(cos(b) / x, 0.0);
    radius = sin(a) / x;
    mirror = vec2(sin(a), -cos(a));

    vec3 color = vec3(0.0);
    vec2 point = uv * resolution;
    for (int j = 0; j < quality; j++) {
        for (int i = 0; i < quality; i++) {
            vec2 u = point + (vec2(i, j) + 0.5) / float(quality) - 0.5;
            color += jewels((2.0 * u - resolution) / resolution.y * 3.0 / zoom, 9.0 / resolution.y / zoom);
        }
    }
    color /= float(quality * quality);
    return vec4(color + (hash21(point + fract(time)) - 0.5) / 255.0, 1.0);
}
