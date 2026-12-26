// @label Emboss
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description The edges get a light and a shadow, like a relief

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      vec3 outputColor;
    outputColor = -2.0 * texture(image, (frag.xy + vec2(-1, 1)) / resolution.xy).rgb;
    outputColor += -1.0 * texture(image, (frag.xy + vec2(0, 1)) / resolution.xy).rgb;
    outputColor += -1.0 * texture(image, (frag.xy + vec2(-1, 0)) / resolution.xy).rgb;
    outputColor += 1.0 * texture(image, (frag.xy) / resolution.xy).rgb;
    outputColor += 1.0 * texture(image, (frag.xy + vec2(1, 0)) / resolution.xy).rgb;
    outputColor += 1.0 * texture(image, (frag.xy + vec2(0, -1)) / resolution.xy).rgb;
    outputColor += 2.0 * texture(image, (frag.xy + vec2(1, -1)) / resolution.xy).rgb;
    return vec4(outputColor, color.a);
}
