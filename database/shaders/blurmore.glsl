// @label Blur More
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Light blur, two pixels wide

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      vec3 outputColor;
    outputColor = 0.003765 * texture(image, (frag.xy + vec2(-2, -2)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(-2, -1)) / resolution.xy).rgb;
    outputColor += 0.023792 * texture(image, (frag.xy + vec2(-2, 0)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(-2, 1)) / resolution.xy).rgb;
    outputColor += 0.003765 * texture(image, (frag.xy + vec2(-2, 2)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(-1, -2)) / resolution.xy).rgb;
    outputColor += 0.059912 * texture(image, (frag.xy + vec2(-1, -1)) / resolution.xy).rgb;
    outputColor += 0.094907 * texture(image, (frag.xy + vec2(-1, 0)) / resolution.xy).rgb;
    outputColor += 0.059912 * texture(image, (frag.xy + vec2(-1, 1)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(-1, 2)) / resolution.xy).rgb;
    outputColor += 0.023792 * texture(image, (frag.xy + vec2(0, -2)) / resolution.xy).rgb;
    outputColor += 0.094907 * texture(image, (frag.xy + vec2(0, -1)) / resolution.xy).rgb;
    outputColor += 0.150342 * texture(image, frag.xy / resolution.xy).rgb;
    outputColor += 0.094907 * texture(image, (frag.xy + vec2(0, 1)) / resolution.xy).rgb;
    outputColor += 0.023792 * texture(image, (frag.xy + vec2(0, 2)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(1, -2)) / resolution.xy).rgb;
    outputColor += 0.059912 * texture(image, (frag.xy + vec2(1, -1)) / resolution.xy).rgb;
    outputColor += 0.094907 * texture(image, (frag.xy + vec2(1, 0)) / resolution.xy).rgb;
    outputColor += 0.059912 * texture(image, (frag.xy + vec2(1, 1)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(1, 2)) / resolution.xy).rgb;
    outputColor += 0.003765 * texture(image, (frag.xy + vec2(2, -2)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(2, -1)) / resolution.xy).rgb;
    outputColor += 0.023792 * texture(image, (frag.xy + vec2(2, 0)) / resolution.xy).rgb;
    outputColor += 0.015019 * texture(image, (frag.xy + vec2(2, 1)) / resolution.xy).rgb;
    outputColor += 0.003765 * texture(image, (frag.xy + vec2(2, 2)) / resolution.xy).rgb;
    return vec4(outputColor, color.a);
}
