// @label Torus Surface
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Formula of a torus painted as moving colors: rows of bricks and bubbles

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1
uniform float c;    // 0..1.5 = 0.5

vec4 render(vec2 st) {
    st = st * 2.0 - 1.0;
    float u = (st.x*2.0*3.14);
    float v = (st.y*2.0*3.14);
    float r = (c + a*cos(v))*cos(u);
    r = fract(r-freq*time);
    float g = (c + a*cos(v))*sin(u);
    g = fract(g-freq*time);
    float b = sin(v);
    b = fract(b + freq*time);
    return vec4(r, g, b, 1.0);
}
