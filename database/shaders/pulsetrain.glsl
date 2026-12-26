// @label Pulse Train
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Vertical lines with sharp edges, at the same distance

uniform float train;   // 1..20 = 3; How many lines
uniform float edge;    // 0..1 = 0.5; Position
uniform float width;   // 0..0.5 = 0.05
uniform float epsilon; // 0.0001..0.01 = 0.001; Softness of the edges

vec4 render(vec2 st) {
    float ea = abs(epsilon);
    float wa = abs(width);
    float xp = st.x;
    float d = 0.0;
    int itr = int(train);
    for(int ii = 0; ii < 10; ii++) {
      float d0 = smoothstep(edge-ea, edge+ea, xp);
      float d1 = smoothstep(edge+wa-ea, edge+wa+ea, xp);
      if(ii >= itr) break;
      d += d0-d1;
      xp += 1.0 / float(itr);
    }
    return vec4(d, d, d, 1);
}
