// @label Glitch Colors
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Areas with the same brightness change color all of a sudden

uniform sampler2D image;
uniform float intensity; // 0..1 = 0.5
uniform float speed;     // 0..5 = 1
uniform float blockSize; // 0.01..0.5 = 0.1
uniform float rgbShift;  // 0..0.2 = 0.02

vec4 render(vec2 st) {
    vec4 _c0 = texture(image, st);
    // Time-based animation
    float t = time * speed;

    // Use _c0 position info - derive pseudo-UV from color gradients
    // For color shaders, create procedural position from pixel color
    float pseudoY = _c0.r * 0.3 + _c0.g * 0.59 + _c0.b * 0.11;
    float pseudoX = fract(t * 0.1 + pseudoY * 10.0);

    // Pseudo-random based on time
    float seed = fract(sin(dot(vec2(floor(t * 10.0), floor(pseudoY / blockSize)), vec2(12.9898, 78.233))) * 43758.5453);
    float seed2 = fract(sin(dot(vec2(floor(t * 15.0), floor(pseudoY / blockSize * 2.0)), vec2(93.9898, 67.345))) * 24634.6345);

    // Glitch trigger - creates random blocks of glitch
    float glitchTrigger = step(1.0 - intensity * 0.3, seed);

    // Displacement amount
    float displacement = (seed2 - 0.5) * 2.0 * intensity * glitchTrigger;

    // Scanline effect
    float scanlineNoise = fract(sin(floor(pseudoY * 100.0) + t * 50.0) * 43758.5453);
    float scanlineGlitch = step(0.98, scanlineNoise) * intensity * 0.5;

    // RGB channel separation (chromatic aberration)
    float rgbAmount = rgbShift * (1.0 + glitchTrigger * 3.0);

    // Work with color directly
    vec3 col = _c0.rgb;

    // Create RGB shift effect
    float shiftR = sin(pseudoX * 50.0 + t * 20.0) * rgbAmount * glitchTrigger;
    float shiftB = cos(pseudoX * 50.0 - t * 20.0) * rgbAmount * glitchTrigger;

    // Apply RGB shift
    col.r = col.r + shiftR + displacement * 0.2;
    col.b = col.b + shiftB - displacement * 0.2;

    // Add digital noise
    float noise = fract(sin(dot(vec2(pseudoX, pseudoY) + fract(t), vec2(12.9898, 78.233))) * 43758.5453);
    float noiseIntensity = intensity * 0.15 * step(0.95, seed);
    col = col + (noise - 0.5) * noiseIntensity * 2.0;

    // Occasional color inversion on glitch blocks
    float invertTrigger = step(0.92, seed2) * glitchTrigger;
    col = mix(col, 1.0 - col, invertTrigger * 0.5);

    // Add scanline darkening effect
    float scanline = sin(pseudoY * 200.0) * 0.5 + 0.5;
    col = col * (1.0 - scanlineGlitch * 0.3 * scanline);

    // Block corruption - occasionally show solid color blocks
    float blockCorrupt = step(0.97, seed) * glitchTrigger;
    vec3 corruptColor = vec3(
      step(0.5, fract(seed * 2.0)),
      step(0.5, fract(seed * 3.0)),
      step(0.5, fract(seed * 5.0))
    );
    col = mix(col, corruptColor, blockCorrupt * 0.7);

    // Clamp output to valid range
    col = clamp(col, 0.0, 1.0);

    return vec4(col, _c0.a);
}
