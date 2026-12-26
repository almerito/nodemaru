// @label Plateau Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of the Plateau curves, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.
// @help Only the brightness of the map matters.

uniform sampler2D image;
uniform sampler2D map;
uniform float m; // 0..20 = 2
uniform float n; // 0..20 = 1

vec2 move(vec2 st, vec4 _c0) {
    float mValue = m;
    float colorLength = length(_c0);  // Use color length as control parameter
    float angle = colorLength;  // Normalize and scale color length to angle

    // Ensure mValue and n are not equal (Plateau curve requirement)
    if (abs(mValue - n) < 1e-6) {
      mValue += 0.1; // Slightly alter mValue to avoid singularity
    }

    float x = (sin((mValue + n) * angle)) / (sin((mValue - n) * angle));
    float y = (2.0 * sin(mValue * angle) * sin(n * angle)) / (sin((mValue - n) * angle));

    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
