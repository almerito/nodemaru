// @label ASCII Matrix
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description Green signs which keep changing, where the image is bright

uniform sampler2D image;
uniform float cellSize;  // 4..32 = 8
uniform float speed;     // 0..5 = 1
uniform float greenTint; // 0..1 = 0.8

float luminance(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec4 render(vec2 st) {
    vec4 _c0 = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    // Cell coordinates
    vec2 cellCoord = floor(frag.xy / cellSize);
    vec2 cellPos = fract(frag.xy / cellSize);

    // Add falling effect based on column
    float fall = fract(cellCoord.y * 0.1 + time * speed + sin(cellCoord.x * 0.5) * 2.0);

    // Get color from input
    vec4 cellColor = _c0;
    float luma = dot(cellColor.rgb, vec3(0.299, 0.587, 0.114));

    // Pseudo-random character selection based on position and time
    float charSeed = fract(sin(dot(cellCoord, vec2(12.9898, 78.233)) + floor(time * speed * 5.0)) * 43758.5453);
    int charType = int(charSeed * 6.0);

    // Draw character patterns
    float pattern = 0.0;
    vec2 c = cellPos - 0.5;

    if (luma < 0.1) {
      pattern = 0.0;
    } else if (charType == 0) {
      // Vertical lines
      pattern = step(abs(c.x), 0.1);
    } else if (charType == 1) {
      // Horizontal lines
      pattern = step(abs(c.y), 0.1);
    } else if (charType == 2) {
      // Dots
      pattern = 1.0 - smoothstep(0.0, 0.2, length(c));
    } else if (charType == 3) {
      // Cross
      pattern = max(step(abs(c.x), 0.08), step(abs(c.y), 0.08));
      pattern *= step(max(abs(c.x), abs(c.y)), 0.35);
    } else if (charType == 4) {
      // Slash
      pattern = 1.0 - smoothstep(0.0, 0.15, abs(c.x - c.y));
    } else {
      // Box
      float box = step(abs(c.x), 0.35) * step(abs(c.y), 0.35);
      float inner = step(abs(c.x), 0.2) * step(abs(c.y), 0.2);
      pattern = box - inner * 0.5;
    }

    // Apply luminance threshold
    pattern *= smoothstep(0.05, 0.2, luma);

    // Matrix green color with glow
    vec3 matrixGreen = vec3(0.2, 1.0, 0.3);
    vec3 finalColor = mix(cellColor.rgb, matrixGreen, greenTint) * pattern;

    // Add falling glow effect
    finalColor += matrixGreen * 0.1 * (1.0 - fall) * pattern;

    return vec4(finalColor, cellColor.a);
}
