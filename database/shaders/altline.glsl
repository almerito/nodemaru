// @label Alt Line
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/

uniform sampler2D image;
uniform float width; // 0..20 = 1

vec4 render(vec2 st) {
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    if (int(mod(frag.y / max(width, 1.0), 2.0)) == 0)
      return texture(image, frag.xy / resolution.xy);
      vec2 p = vec2(resolution.x - frag.x, frag.y);
    return texture(image, p / resolution.xy);
}
