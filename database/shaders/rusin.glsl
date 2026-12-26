// @label Radial U-Sine
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Soft rings, from black to white and back

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1

vec4 render(vec2 st) {
      float d = 0.5 + 0.5 * sin((distance(st, vec2(0.5, 0.5)) + time * speed) * frequency * 6.283185307179586);
    return vec4(d, d, d, 1.0);
}
