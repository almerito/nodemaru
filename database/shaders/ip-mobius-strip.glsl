// @label Mobius Strip Map (Inverse)
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of a Möbius strip, backwards, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float r = color.r;
    float g = color.g;
    float b = color.b;

    float x = atan(g/r);
    float y = b/sin(x/2.0);

    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
