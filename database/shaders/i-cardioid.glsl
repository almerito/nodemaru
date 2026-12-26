// @label Cardioid
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the cardioid, a curve like a heart, which moves

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float u = pow(x*x + y*y - 2.0*a*x, 2.0) - 4.0*sin(freq*time)*a*a*(x*x - y*y);
    return vec4(u, u, u, 1.0);
}
