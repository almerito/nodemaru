// @label Glitch CRT
// @category stylize
// @author piyushslayer
// @url https://www.shadertoy.com/user/piyushslayer
// @description Old television: lines, split colors and dark corners

uniform sampler2D image;
uniform float amount;    // 0..1 = 0.5
uniform float scanlines; // 0..1 = 0.5
uniform float rgbShift;  // 0..0.1 = 0.01

float hash22(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

vec4 render(vec2 st) {
    vec4 color = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    vec2 uv = frag.xy / resolution.xy;
    float t = time;

    // Glitch timing
    float duration = 5.0;
    float glitchPulse = smoothstep(0.0, duration * amount, mod(t, duration)) *
                        smoothstep(duration * amount, 0.0, mod(t, duration));

    // Chromatic aberration
    float offset = rgbShift * (1.0 + glitchPulse * 2.0);

    // Sample with RGB shift
    vec3 col;
    col.r = texture(image, uv + vec2(offset, 0.0)).r;
    col.g = texture(image, uv).g;
    col.b = texture(image, uv - vec2(offset, 0.0)).b;

    // Scanlines
    float scanline = sin(uv.y * resolution.y * 1.5) * 0.5 + 0.5;
    scanline = pow(scanline, 1.5);
    col = mix(col, col * scanline, scanlines * 0.5);

    // White noise using helper
    float n = hash22(uv + t);
    col += (n - 0.5) * amount * 0.15 * glitchPulse;

    // Vignette
    vec2 vigUV = uv * 2.0 - 1.0;
    float vig = 1.0 - dot(vigUV * 0.5, vigUV * 0.5);
    col *= vig;

    return vec4(col, color.a);
}
