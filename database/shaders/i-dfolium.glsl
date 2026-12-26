// @label Descartes Folium
// @category curves
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Field of the folium of Descartes, a leaf which moves

uniform float freq; // 0..3 = 1; Speed
uniform float a;    // 0..9 = 3

vec4 render(vec2 st) {
    st = st*2.0 - 1.0;
    float x = st.x;
    float y = st.y;
    float r = length(st);
    float theta = atan(y/x);
    float u = r - 4.0*a*cos(theta)*pow(sin(theta+freq*time), 2.0);
        return vec4(u, u, u, 1.0);
}
