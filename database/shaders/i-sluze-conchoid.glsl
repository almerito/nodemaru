// @label Sluze Conchoid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bands around the conchoid of Sluze, which move

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..9 = 3
uniform float k;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = a*(r*cos(theta)-a) - k*pow(cos(theta), 2.0);
    u = fract(u-freq*time);
    return vec4(u, u, u, 1.0);
}
