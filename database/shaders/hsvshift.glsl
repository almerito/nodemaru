// @label HSV Shift
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Turns the hue, and multiplies saturation and brightness

uniform sampler2D image;
uniform float hue;        // 0..1 = 0
uniform float saturation; // 0..2 = 1
uniform float value;      // 0..2 = 1

vec3 rgbToHsv(vec3 c) {
    float high = max(c.r, max(c.g, c.b));
    float range = high - min(c.r, min(c.g, c.b));
    float h = 0.0;
    if (range > 1e-6) {
        if (high == c.r) h = (c.g - c.b) / range;
        else if (high == c.g) h = (c.b - c.r) / range + 2.0;
        else h = (c.r - c.g) / range + 4.0;
    }
    return vec3(fract(h / 6.0), high > 1e-6 ? range / high : 0.0, high);
}

vec3 hsvToRgb(vec3 c) {
    vec3 ramp = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z * mix(vec3(1.0), ramp, c.y);
}

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec3 hsv = rgbToHsv(color.rgb);
    hsv.x += hue;
    hsv.y *= saturation;
    hsv.z *= value;
    return vec4(hsvToRgb(hsv), color.a);
}
