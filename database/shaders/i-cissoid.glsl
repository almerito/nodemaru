// @label Cissoid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform float freq; // 0..3 = 1
uniform float a;    // 0..3 = 1
uniform float wrap; // 0..30 = 10

vec4 render(vec2 st) {
    st = st*10.0 - 5.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r - 2.0*a*tan(theta)*sin(theta);
    u = mod(u, wrap*sin(freq*time-x)+wrap+1.0);
    return vec4(u, u, u, 1.0);
}
