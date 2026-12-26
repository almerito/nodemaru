// @label Fermat Spiral
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the spiral of Fermat, in four parts

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..3 = 1
uniform float b;    // 0..3 = 1

vec4 render(vec2 st) {
    st = st*3.0 - 1.5;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r*r*cos(freq*time-theta) - a*a*theta;
    return vec4(u, u, u, 1.0);
}
