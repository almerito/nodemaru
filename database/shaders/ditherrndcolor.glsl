// @label Dither (Random Color)
// @category stylize
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Eight colors with a random grain

uniform sampler2D image;

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
      float lum = 0.299 * color.r + 0.587 * color.g + 0.114 * color.b;
    // see: http://byteblacksmith.com/improvements-to-the-canonical-one-liner-glsl-rand-for-opengl-es-2-0/
    const highp float a = 12.9898;
    const highp float b = 78.233;
    const highp float c = 43758.5453;
      highp float dt = dot(frag.xy, vec2(a, b));
      highp float sn = mod(dt, 3.141592653589793);
      highp float tresh = fract(sin(sn) * c);
    return vec4(
      step(tresh, color.r),
      step(tresh, color.g),
      step(tresh, color.b),
      color.a);
}
