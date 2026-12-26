// @label Circle Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of the circle, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.
// @help Only the brightness of the map matters.

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 _c0) {
    float radius = a;
    float angle = length(_c0); // Use color length as the angle
    float x = radius * cos(angle);
    float y = radius * sin(angle);
    return vec2(st.x*x, st.y*y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
