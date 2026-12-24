// @label Epicycloid Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1
uniform float b; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float u = length(color);
    float x = st.x;
    float y = st.y;
    float v = (a + b)*cos(u) - b*cos((a/b + 1.0)*u);
    float w = (a + b)*sin(u) - b*sin((a/b + 1.0)*u);
    return vec2(v*x,w*y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
