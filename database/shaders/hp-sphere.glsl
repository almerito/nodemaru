// @label Sphere Map (Height)
// @category maps
// @author Yoni Maltsman
// @url https://github.com/ymaltsman/Hydra-FCS
// @description Bends the image following the formula of a sphere, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.

uniform sampler2D image;
uniform sampler2D map;
uniform float a; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float r = color.r;
    float g = color.g;
    float b = color.b;

    float x11 = a*cos(r);
    float x12 = a*sin(r)*cos(g);
    float x21 = a*sin(g)*cos(b);
    float x22 = a*sin(r)*sin(g)*sin(b);
    vec2 s = st*mat2(x11, x12, x21, x22);

    return s;
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
