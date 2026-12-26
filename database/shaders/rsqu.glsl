// @label Radial Square
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Rings, black or white

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1

vec4 render(vec2 st) {
      float d = floor(0.5 + fract((distance(st, vec2(0.5, 0.5)) + time * speed) * frequency));
    return vec4(d, d, d, 1.0);
}
