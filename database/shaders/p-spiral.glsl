// @label Spiral Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;

vec2 move(vec2 st, vec4 color) {
    float u = length(color);
    float x = u*cos(u);
    float y = u*sin(u);
    return vec2(st.x*x, st.y*y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
