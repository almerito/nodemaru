// @label Nephroid Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of the nephroid, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.
// @help Only the brightness of the map matters.

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 _c0) {
    float radius = a; // Use the input parameter 'a' for radius
    float angle = length(_c0);  // Use color length as the angle

    // Nephroid equation using sine and cosine with angle from color length
    float x = radius * (3.0 * cos(angle) - cos(3.0 * angle));
    float y = radius * (3.0 * sin(angle) - sin(3.0 * angle));

    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
