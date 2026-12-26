// @label Spectrum Terrain
// @category audio
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Neon mountains made of music, up to the horizon
// @help Connect to it the port "history" of an Audio node: it has the last four seconds of the sound.
// @help The sky is transparent: put a Gradient or a sun made with Shape under it, with Layers.
// @help With Direction at "away" the present is in front of you, with "closer" it is born at the horizon.

uniform sampler2D history;
uniform int direction;   // away | closer = away
uniform float seconds;   // 0.5..4 = 3; Time between here and the horizon: less is faster
uniform float height;    // 0..3 = 1.1; Height of the mountains
uniform float road;      // 0..1 = 0.18; Flat part in the center
uniform float camera;    // 0.3..3 = 1; Height of the eye
uniform float horizon;   // 0..1 = 0.62; Position of the horizon
uniform float boost;     // 0.2..4 = 1; For weak sounds
uniform float lines;     // 4..60 = 26; How many lines
uniform float thickness; // 0.2..5 = 1.4; Of the lines
uniform vec3 near;       // = #ff4fa3
uniform vec3 far;        // = #45d9ff
uniform vec3 ground;     // = #0d0824

const float DEPTH = 12.0;
const float HALF = 7.0;

float getAge(float z) {
    float k = clamp(z / DEPTH, 0.0, 1.0);
    return (direction == 0 ? k : 1.0 - k) * seconds;
}

float hill(vec2 p) {
    float x = min(abs(p.x) / HALF, 1.0);
    // Three notes together: softer slopes
    vec2 at = (vec2(x * 127.0, getAge(p.y) / 4.0 * 255.0) + 0.5) / vec2(128.0, 256.0), side = vec2(2.0 / 128.0, 0.0);
    float sum = texture(history, at).r * 2.0 + texture(history, at - side).r + texture(history, at + side).r;
    float l = clamp(sum * 0.25 * boost, 0.0, 1.0);
    return l * l * height * smoothstep(road * 0.6, road + 0.12, x) * 2.0;
}

vec4 render(vec2 uv) {
    vec3 ray = vec3((uv.x - 0.5) * aspect * 1.3, (uv.y - horizon) * 1.3, 1.0);
    // Steps which grow with the distance, then closer and closer to the ground
    float z = 0.7, last = z;
    bool isHit = false;
    for (int i = 0; i < 90; i++) {
        vec3 p = vec3(0.0, camera, 0.0) + ray * z;
        if (p.y < hill(p.xz)) { isHit = true; break; }
        last = z;
        z *= 1.034;
        if (z > DEPTH) break;
    }
    if (!isHit) return vec4(far, 0.0);
    for (int i = 0; i < 6; i++) {
        float middle = (last + z) * 0.5;
        vec3 p = vec3(0.0, camera, 0.0) + ray * middle;
        if (p.y < hill(p.xz)) z = middle; else last = middle;
    }
    vec3 p = vec3(0.0, camera, 0.0) + ray * z;
    // The lines across move with the sound they belong to
    vec2 cell = vec2(p.x / HALF * lines, (time - getAge(p.z)) / seconds * lines);
    vec2 d = abs(fract(cell) - 0.5);
    vec2 size = lines / vec2(HALF, DEPTH) * z * 1.3 / resolution.y * thickness;
    size.y *= 1.0 + 1.5 * z / camera * 0.4;
    vec2 mark = smoothstep(0.5 - size * 1.5, 0.5 - size * 0.5, d) / (1.0 + size * 2.0);
    float line = max(mark.x, mark.y);
    float k = z / DEPTH;
    float fog = 1.0 - smoothstep(0.65, 1.0, k);
    vec3 color = mix(near, far, k);
    float top = clamp(p.y / max(height * 1.4, 0.01), 0.0, 1.0);
    return vec4(mix(ground + color * top * 0.25, color, line), fog);
}
