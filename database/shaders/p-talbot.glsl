// @label Talbot Map
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 _c0) {
    float colorLength = length(_c0);  // Use color length as control parameter
    float angle = colorLength;        // No scaling needed, use color length directly

    // Talbot's curve equation with angle and scale
    float x = a * pow(2.0 * cos(angle), 2.0) - 2.0 * a * cos(2.0 * angle) + 1.0;
    float y = a * 2.0 * sin(angle) * cos(angle);

    return vec2(x*st.x, y*st.y);
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
