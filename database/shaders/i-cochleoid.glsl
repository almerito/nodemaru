// @label Cochleoid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform float freq1; // 0..3 = 1
uniform float freq2; // 0..3 = 1
uniform float a;     // 0..3 = 1

vec4 render(vec2 st) {
    st = st*3.0 - 1.5;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r - a*(sin(theta-freq1*time)/(theta));
    u = mod(u, 10.0*cos(time*freq2-y) + 10.0*sin(time*freq2-x));
    return vec4(u, u, u, 1.0);
}
