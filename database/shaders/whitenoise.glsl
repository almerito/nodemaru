// @label White Noise
// @category textures
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Squares with random grays

uniform float size;    // 1..100 = 10; Pixels
uniform float dynamic; // 0..1 = 0; Over 0 the grays change

vec4 render(vec2 st) {
    // see: http://byteblacksmith.com/improvements-to-the-canonical-one-liner-glsl-rand-for-opengl-es-2-0/
    const highp float a = 12.9898;
    const highp float b = 78.233;
    const highp float c = 43758.5453;
    highp float dt = dot(floor((st * resolution) / size), vec2(dynamic*time) + vec2(a ,b));
    highp float sn = mod(dt, 3.141592653589793);
    highp float d = fract(sin(sn) * c);
    return vec4(d, d, d, 1);
}
