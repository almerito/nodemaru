// @label Lissajous Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of the Lissajous curves, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.
// @help Only the brightness of the map matters.

uniform sampler2D image;
uniform sampler2D map;
uniform float a;     // 0..20 = 5
uniform float n;     // 0..20 = 1
uniform float b;     // 0..20 = 1
uniform float phase; // 0..3.14 = 0

vec2 move(vec2 st, vec4 _c0) {
    float colorLength = length(_c0); // Use color length as control parameter
    float angle = colorLength; // Treat color length as the angle

    float x = a * sin(n * angle + phase);  // Use 'n' for frequency and 'a' for amplitude
    float y = b * sin(angle);                // Use 'b' for amplitude
    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
