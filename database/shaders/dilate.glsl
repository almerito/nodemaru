// @label Dilate
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Bright parts grow by one pixel

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      vec3 outputColor = vec3(0.0);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(-1, 1)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(0, 1)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(1, 1)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(-1, 0)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(1, 0)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(-1, -1)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(0, -1)) / resolution.xy).rgb);
    outputColor = max(outputColor, texture(image, (frag.xy + vec2(1, -1)) / resolution.xy).rgb);
    return vec4(outputColor, color.a);
}
