// @label Lissajous
// @category shapes
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description A line which waves around a circle

uniform float time;  // 0..10 = 0
uniform float frequ; // 1..100 = 10; How many waves
uniform float loops; // 1..10 = 3; How many waves are added, each one smaller
uniform float thick; // 0.001..0.2 = 0.025; Thickness of the line

vec4 render(vec2 st) {
    float frequValue = frequ;
    const float eps = 0.001;
    st -= 0.5;
      vec2 pol = vec2(
      atan(st.y, st.x),
      2.0 * length(st)
    );
      float x = pol.x - time;
      float y = pol.y - 0.5;
      float scale = 0.25;
      float l = 0.0;
    for (int i = 0; i < 6; ++i) {
      y += scale * sin(frequValue * x);
      if (l >= loops) break;
      scale *= 0.5;
      frequValue *= 2.0;
      l += 1.0;
    }
      float d = smoothstep(0.0, eps, y) - smoothstep(thick, thick + eps, y);
    return vec4(d, d, d, 1);
}
