// @label Hypotrochoid Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of the hypotrochoid, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.
// @help Only the brightness of the map matters.

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1
uniform float b; // 0..10 = 2
uniform float d; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float k = length(color);
    float u = (a - d) * cos(k) + d * cos((a / b + 1.0) * k);
    float v = (a - d) * sin(k) + d * sin((a / b + 1.0) * k);
    return vec2(u*st.x, v*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
