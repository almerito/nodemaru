// @label ASCII Simple
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The image drawn with a few signs, with its colors

uniform sampler2D image;
uniform float cellSize; // 4..32 = 10
uniform float contrast; // 0.5..3 = 1.5

float luminance(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec4 render(vec2 st) {
    vec4 _c0 = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    // Cell coordinates
    vec2 cellCoord = floor(frag.xy / cellSize);
    vec2 cellPos = fract(frag.xy / cellSize);

    // Get color from input
    vec4 cellColor = _c0;

    // Calculate luminance with contrast
    float luma = dot(cellColor.rgb, vec3(0.299, 0.587, 0.114));
    luma = pow(luma, 1.0 / contrast);

    // Quantize to 5 levels
    int level = int(luma * 5.0);

    // Simple geometric patterns
    float pattern = 0.0;
    vec2 c = cellPos - 0.5;

    if (level == 0) {
      // Empty
      pattern = 0.0;
    } else if (level == 1) {
      // Small dot
      pattern = 1.0 - smoothstep(0.0, 0.2, length(c));
    } else if (level == 2) {
      // Cross
      float h = abs(c.y) < 0.1 ? 1.0 : 0.0;
      float v = abs(c.x) < 0.1 ? 1.0 : 0.0;
      pattern = max(h, v) * step(length(c), 0.35);
    } else if (level == 3) {
      // Diamond
      pattern = 1.0 - smoothstep(0.25, 0.35, abs(c.x) + abs(c.y));
    } else {
      // Filled square
      pattern = step(abs(c.x), 0.4) * step(abs(c.y), 0.4);
    }

    // Apply pattern to color
    vec3 finalColor = cellColor.rgb * (0.2 + 0.8 * pattern);

    return vec4(finalColor, cellColor.a);
}
