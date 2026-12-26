// @label Cassini Oval
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the ovals of Cassini, which open and close

uniform float freq; // 0..3 = 1; Speed
uniform float mult; // 0..3 = 1
uniform float a;    // 0..3 = 1
uniform float c;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float u = pow(x*x + y*y, 2.0) - sin(freq*time- mult*y*x)*2.0*a*a*(x*x - y*y) - pow(a, 4.0) + pow(c, 4.0);

    return vec4(u, u, u, 1.0);
}
