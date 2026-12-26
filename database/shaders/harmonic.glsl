// @label Harmonic
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Vertical bands made of three sine waves

uniform float frequency; // 1..100 = 10
uniform float speed;     // 0..2 = 0.1
uniform float phase1;    // 0..1 = 0; Moves the second wave
uniform float phase2;    // 0..1 = 0; Moves the third wave

vec4 render(vec2 st) {
      float d0 = sin((st.x + time * speed) * frequency);
      float d1 = sin((st.x + phase1 + time * speed) * 2.0 * frequency);
      float d2 = sin((st.x + phase2 + time * speed) * 4.0 * frequency);
      float d = 0.5 * (0.5714285714285714 * d0 + 0.2857142857142857 * d1 + 0.2857142857142857 * d2) + 0.5;
    return vec4(d, d, d, 1.0);
}
