// @label Copper Cruise
// @category scenes
// @author diatribes
// @url https://www.shadertoy.com/user/diatribes
// @description Flight through a copper lattice above a shiny blue floor. Adapted from "Tri Path Copper Cruise" (shadertoy.com/view/73l3W4), CC BY-NC-SA 4.0.
// @help Bends at 0 flies straight on, higher values make the path wind more.
// @help Lattice Angle and Bars change the structure around you: a slow LFO on them reshapes it during the flight.
// @help If it is slow, set Reflections to 0: a part of the work is skipped.

// "Tri Path Copper Cruise" by diatribes, 2026-11-08, https://www.shadertoy.com/view/73l3W4 (forked from "Blue Red Shiny 2")
// Licence: CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/ (this file too)
// Changes: ported to a Nodemaru node, controls added, code made more readable.

uniform float speed;        // 0..5 = 1
uniform float bends;        // 0..2 = 1; How much the path winds
uniform float zoom;         // 0.4..3 = 1
uniform float roll;         // -180..180 = 0; Tilts the camera, in degrees
uniform float bars;         // 0.05..0.45 = 0.2; Thickness of the lattice
uniform float latticeAngle; // 0..1.57 = 0.75; In radians
uniform float bumps;        // 0..4 = 1; Roughness of the surfaces
uniform vec3 lightColor;    // = #ff8040
uniform vec3 floorColor;    // = #4080ff
uniform float floorGlow;    // 0..20 = 1; Strength of the floor color
uniform float reflections;  // 0..2 = 1; 0 is faster
uniform float fog;          // 0..3 = 1; Darkness in the distance
uniform float exposure;     // 0.1..5 = 1

vec3 lights;

vec2 triangleWave(vec2 v) {
    return abs(mod(v, 2.0) - 1.0) * 4.0;
}

// Center of the path
vec3 path(float z) {
    return vec3((triangleWave(z * 0.1 + vec2(0.0, 11.0)) + tanh(3.0 * cos(z * 0.2 + vec2(0.0, 1.0)))) * bends, z);
}

float lattice(vec3 p) {
    p.yz *= 0.65;
    p.xy *= mat2(cos(latticeAngle + vec4(0.0, 33.0, 11.0, 0.0)));
    p = abs(fract(p / 1.5) * 1.5 - 0.75);
    return min(max(p.x, p.y), min(max(p.y, p.z), max(p.x, p.z))) - bars;
}

// Distance from the scene. It also adds to "lights" the glow met on the way
float map(vec3 p) {
    p.xy -= path(p.z).xy;
    float tube = 0.001 + 0.7 * length(p.xy + vec2(0.0, 1.0));
    float ground = 0.35 - p.y;
    float bump = 0.001 * bumps * abs(dot(sin(p * 64.0), sin(p.yzx * 64.0)));
    lights += 4.0 * lightColor / tube + 0.2 * floorGlow * floorColor / (0.05 + ground * ground);
    return min(ground, min(tube, lattice(p))) + bump;
}

vec4 render(vec2 uv) {
    lights = vec3(0.0);
    vec2 u = (uv * 2.0 - 1.0) * vec2(aspect, 1.0) / zoom;
    float a = radians(roll);
    u = mat2(cos(a), sin(a), -sin(a), cos(a)) * u;

    // Camera which looks ahead on the path
    float t = time * speed * 2.0;
    vec3 p = path(t);
    vec3 front = normalize(path(t + 1.0) - p);
    vec3 side = normalize(vec3(front.z, 0.0, -front.x));
    vec3 ray = normalize(vec3(u, 1.0) * mat3(-side, cross(side, front), front));

    vec3 color = vec3(0.0);
    float s = 0.0, d = 0.0;
    for (int i = 0; i < 100; i++) {
        p += ray * s;
        s = map(p);
        d += s;
        color += lights + 1.0 / max(s, 0.005);
    }

    // Normal, tetrahedron technique: https://iquilezles.org/articles/normalsSDF/
    const float h = 0.005;
    const vec2 k = vec2(1.0, -1.0);
    vec3 n = normalize(k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h)
        + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h));

    color *= 0.1 + max(dot(n, -ray), 0.0);
    // Faux ambient occlusion (thanks to Shane)
    color *= smoothstep(-0.15, 0.1, map(p + n * 0.05));

    vec3 mirrored = 2500.0 * (lightColor + 0.2); // Flat light, without reflections
    if (reflections > 0.0) {
        vec3 flatLight = mirrored;
        mirrored = vec3(0.0);
        lights = vec3(0.0);
        p += n * 0.015;
        ray = reflect(ray, n);
        s = 0.0;
        for (int i = 0; i < 30; i++) {
            p += ray * s;
            s = map(p);
            mirrored += lights * d + 1.0 / max(s, 0.01);
        }
        mirrored = max(mix(flatLight, mirrored, reflections), 0.0);
    }
    color += color * mirrored;

    return vec4(tanh(color * exposure / 1e8 / exp(d * 0.5 * fog)), 1.0);
}
