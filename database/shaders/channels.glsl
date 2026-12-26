// @label Channels
// @category color
// @author Nodemaru
// @description Gain and offset of red, green and blue, or a single channel
// @help With a single channel you get a gray image: useful as a mask or as a map.

uniform sampler2D image;
uniform int show;     // all | red | green | blue | alpha = all
uniform float red;    // 0..3 = 1
uniform float green;  // 0..3 = 1
uniform float blue;   // 0..3 = 1
uniform float shiftRed;   // -1..1 = 0
uniform float shiftGreen; // -1..1 = 0
uniform float shiftBlue;  // -1..1 = 0
uniform bool wrap;    // = false

vec4 render(vec2 uv) {
    vec4 c = texture(image, uv);
    if (show == 1) c.rgb = c.rrr;
    else if (show == 2) c.rgb = c.ggg;
    else if (show == 3) c.rgb = c.bbb;
    else if (show == 4) c = vec4(c.aaa, 1.0);
    c.rgb = c.rgb * vec3(red, green, blue) + vec3(shiftRed, shiftGreen, shiftBlue);
    if (wrap) c.rgb = fract(c.rgb);
    return c;
}
