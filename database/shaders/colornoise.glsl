// @label Color Noise
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Squares with random colors

uniform float size;    // 1..100 = 10; Pixels
uniform float dynamic; // 0..1 = 0; Over 0 the colors change

vec4 render(vec2 st) {
    highp float rr;
    highp float gg;
    highp float bb;
    // see: http://byteblacksmith.com/improvements-to-the-canonical-one-liner-glsl-rand-for-opengl-es-2-0/
    {
    const highp float a = 12.9898;
    const highp float b = 78.233;
    const highp float c = 43758.5453;
    highp float dt = dot(floor((st * resolution) / size), vec2(dynamic*time) + vec2(a ,b));
    highp float sn= mod(dt, 3.141592653589793);
    rr = fract(sin(sn) * c);
    }
    {
    const highp float a = 12.9898;
    const highp float b = 78.233;
    const highp float c = 43758.5453;
    highp float dt = dot(floor((st * resolution) / size) + vec2(0.123, 0.567), vec2(dynamic*time) + vec2(a ,b));
    highp float sn = mod(dt, 3.141592653589793);
    gg = fract(sin(sn) * c);
    }
    {
    const highp float a = 12.9898;
    const highp float b = 78.233;
    const highp float c = 43758.5453;
    highp float dt = dot(floor((st * resolution) / size) + vec2(0.543, 0.905), vec2(dynamic*time) + vec2(a ,b));
    highp float sn = mod(dt, 3.141592653589793);
    bb = fract(sin(sn) * c);
    }
    return vec4(rr, gg, bb, 1);
}
