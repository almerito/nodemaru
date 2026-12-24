// @label Cardioid Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1
uniform float p; // 0..10 = 2

vec2 move(vec2 st, vec4 color) {
    float u = length(color);
    float x = a*(p*cos(u) - cos(p*u));
    float y = a*(p*sin(u) - sin(p*u));
    return vec2(st.x*x, st.y*y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
