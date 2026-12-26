// @label Sphere Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a sphere painted as moving colors: rows of bubbles

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float x = (st.x*2.0*3.14);
    float y = (st.y*2.0*3.14);
    float r = a*cos(x)*sin(y);
    r = fract(r-freq*time);
    float g = a*sin(x)*sin(y);
    g = fract(g+freq*time);
    float b = a*cos(y);
    b = fract(b+freq*time);
    return vec4(r, g, b, 1.0);
}
