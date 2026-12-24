// @label Astroid Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float u = length(color);
    float x = a*pow(cos(u), 3.0);
    float y = a*pow(sin(u), 3.0);
    return vec2(st.x*x, st.y*y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
