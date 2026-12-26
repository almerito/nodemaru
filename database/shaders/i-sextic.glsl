// @label Sextic
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bands around two loops, like a butterfly

uniform float freq1; // 0..3 = 1; Speed of the first movement
uniform float freq2; // 0..3 = 1; Speed of the second movement
uniform float a;     // 0..3 = 1

vec4 render(vec2 st) {
    st = st*3.0 - 1.5;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r*sin(1.1*freq2*time) - 4.0*a*pow(cos(theta/3.0), 3.0);
    u = fract(u+1.2*freq1*time);
    return vec4(u, u, u, 1.0);
}
