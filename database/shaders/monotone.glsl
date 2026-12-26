// @label Monotone
// @category color
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Poster with a few tones of a single hue

uniform sampler2D image;
uniform float levels; // 1..20 = 3
uniform float hue;    // 0..1 = 0.6
uniform float amount; // 0..1 = 1

vec3 hsvToRgb(vec3 c) {
    vec3 ramp = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z * mix(vec3(1.0), ramp, c.y);
}

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
      float grey = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      grey = clamp(grey * 1.1, 0.0, 1.0);
      float poster = floor(grey * levels + 0.5) / levels;
      float contrast = clamp(1.4 * (poster - 0.5) + 0.5, 0.0, 1.0);
      vec3 rgb = hsvToRgb(vec3(hue, 0.4, contrast));
    return vec4(amount * rgb + (1.0 - amount) * color.rgb, color.a);
}
