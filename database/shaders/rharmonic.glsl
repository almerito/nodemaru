// @label Radial Harmonic
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Rings made of three sine waves

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1
uniform float phase1;    // 0..1 = 0; Moves the second wave
uniform float phase2;    // 0..1 = 0; Moves the third wave

vec4 render(vec2 st) {
      float di = distance(st, vec2(0.5, 0.5));
      float d0 = sin((di + time * speed) * frequency);
      float d1 = sin((di + phase1 + time * speed) * 2.0 * frequency);
      float d2 = sin((di + phase2 + time * speed) * 4.0 * frequency);
      float d = 0.5 * (0.5714285714285714 * d0 + 0.2857142857142857 * d1 + 0.2857142857142857 * d2) + 0.5;
    return vec4(d, d, d, 1.0);
}
