// @label Cone Oblique Map (Height)
// @category maps
// @author Yoni Maltsman
// @description Bends the image following the formula of an oblique cone, with the colors of a second image
// @help Connect the image to bend to "image", and the one which bends it to "map". A Gradient gives wide curves, Noise a liquid.

uniform sampler2D image;
uniform sampler2D map;
uniform float c;  // 0..10 = 1
uniform float vx; // 0..10 = 1
uniform float vy; // 0..10 = 1
uniform float vz; // 0..10 = 1

vec2 move(vec2 st, vec4 color) {
    float r = color.r;
    float g = color.g;
    float b = color.b;

    float x11 = vx*b + b*c*cos(r)*cos(g);
    float x12 = vy*b + b*c*cos(r)*sin(g);
    float x21 = b*vz + b*c*sin(r);
    float x22 = b;
    vec2 s = st*mat2(x11, x12, x21, x22);
    return s;
}

vec4 render(vec2 uv) {
    return texture(image, move(uv, texture(map, uv)));
}
