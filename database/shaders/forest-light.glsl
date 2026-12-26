// @label Forest Light
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Rays of sun through the leaves
// @help Pos X and Pos Y are the place of the sun: connect them to the mouse or to a slow LFO.
// @help Put it over another image with Layers and the blend mode "screen".

uniform float posX;        // 0..1 = 0.5
uniform float posY;        // 0..1 = 1
uniform float density;     // 0..5 = 1.5
uniform float speed;       // 0..5 = 0.2
uniform float rayStrength; // 0..5 = 0.6
uniform float softness;    // 0..5 = 0.4

vec3 noiseGradient(vec3 cell) {
    vec3 p = fract(cell * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return normalize(fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0 + 1e-4);
}

/** Gradient noise, about -1..1 */
float noise3(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = p - cell;
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float result = 0.0;
    for (int i = 0; i < 8; i++) {
        vec3 corner = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1);
        vec3 w = mix(1.0 - u, u, corner);
        result += w.x * w.y * w.z * dot(noiseGradient(cell + corner), f - corner);
    }
    return result * 1.6;
}

vec4 render(vec2 _st) {
    vec2 st = _st;
    float t = time * speed;

    // 1. Light source
    vec2 lightPos = vec2(posX, posY);
    vec2 rayDir = st - lightPos;
    float dist = length(rayDir);
    float angle = atan(rayDir.y, rayDir.x);

    // 2. Shadows of the leaves
    float n = noise3(vec3(_st * 8.0 * density, t * 0.4));
    n += 0.4 * noise3(vec3(_st * 16.0 * density, t * 0.8));
    float mask = smoothstep(0.0, softness, n);

    // 3. Rays: their number changes with time
    float rayFreq = 15.0 + sin(t * 0.5) * 5.0;

    // First set: main oscillation
    float rays1 = sin(angle * rayFreq + (t * 1.2)) * 0.5 + 0.5;

    // Second set: noise makes the rays appear and disappear
    float rayMutation = noise3(vec3(angle * 2.0, t, 0.0));
    float rays2 = sin(angle * (10.0 + rayMutation * 10.0) - t) * 0.5 + 0.5;

    // Multiplied, so that the beams split and merge
    float combinedRays = pow(rays1 * rays2, 1.5);

    // 4. Falloff
    float falloff = rayStrength / (dist + 0.3);
    float finalLight = combinedRays * mask * falloff;

    // Ambient glow
    finalLight += mask * 0.12 * (1.0 - dist);

    // Warm light
    vec3 sunColor = vec3(1.0, 0.92, 0.82);
    return vec4(sunColor * finalLight, 1.0);
}
