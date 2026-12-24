// @label Involute Circle Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 _c0) {
    float r = 1.0; // Radius of the circle (can be adjusted)

    float u = length(_c0); // Use color length as control parameter

    float x = a*(cos(u) + u*sin(u));
    float y = a*(sin(u) - u*cos(u));

    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
