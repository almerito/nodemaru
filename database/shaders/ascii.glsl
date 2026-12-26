// @label ASCII Art
// @category stylize
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The image drawn with characters, from the dot to the full block

uniform sampler2D image;
uniform float cellSize;       // 4..32 = 8
uniform float sharpness;      // 0.1..3 = 1
uniform float colorIntensity; // 0..1 = 1

float luminance(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec4 render(vec2 st) {
    vec4 _c0 = texture(image, st);
    vec4 frag = vec4(st * resolution, 0.0, 1.0);
    // Cell coordinates
    vec2 cellCoord = floor(frag.xy / cellSize);
    vec2 cellCenter = (cellCoord + 0.5) * cellSize / resolution;

    // Get the average color of the cell (sample from input)
    vec4 cellColor = _c0;

    // Calculate luminance
    float luma = dot(cellColor.rgb, vec3(0.299, 0.587, 0.114));

    // Position within the cell (0-1)
    vec2 cellPos = fract(frag.xy / cellSize);

    // ASCII character patterns based on density
    // Characters from dark to bright: " .:-=+*#%@"
    float pattern = 0.0;

    // Level 0: space (darkest)
    if (luma < 0.1) {
      pattern = 0.0;
    }
    // Level 1: dot
    else if (luma < 0.2) {
      float d = length(cellPos - 0.5);
      pattern = 1.0 - smoothstep(0.05, 0.15, d);
    }
    // Level 2: colon (two dots)
    else if (luma < 0.3) {
      float d1 = length(cellPos - vec2(0.5, 0.3));
      float d2 = length(cellPos - vec2(0.5, 0.7));
      pattern = max(1.0 - smoothstep(0.05, 0.12, d1),
                    1.0 - smoothstep(0.05, 0.12, d2));
    }
    // Level 3: dash (horizontal line)
    else if (luma < 0.4) {
      pattern = 1.0 - smoothstep(0.0, 0.15, abs(cellPos.y - 0.5));
      pattern *= step(0.25, cellPos.x) * step(cellPos.x, 0.75);
    }
    // Level 4: equals (two horizontal lines)
    else if (luma < 0.5) {
      float line1 = 1.0 - smoothstep(0.0, 0.1, abs(cellPos.y - 0.35));
      float line2 = 1.0 - smoothstep(0.0, 0.1, abs(cellPos.y - 0.65));
      pattern = max(line1, line2);
      pattern *= step(0.2, cellPos.x) * step(cellPos.x, 0.8);
    }
    // Level 5: plus sign
    else if (luma < 0.6) {
      float h = 1.0 - smoothstep(0.0, 0.12, abs(cellPos.y - 0.5));
      h *= step(0.15, cellPos.x) * step(cellPos.x, 0.85);
      float v = 1.0 - smoothstep(0.0, 0.12, abs(cellPos.x - 0.5));
      v *= step(0.15, cellPos.y) * step(cellPos.y, 0.85);
      pattern = max(h, v);
    }
    // Level 6: asterisk
    else if (luma < 0.7) {
      vec2 c = cellPos - 0.5;
      float h = 1.0 - smoothstep(0.0, 0.1, abs(c.y));
      float v = 1.0 - smoothstep(0.0, 0.1, abs(c.x));
      float d1 = 1.0 - smoothstep(0.0, 0.1, abs(c.x - c.y) / 1.414);
      float d2 = 1.0 - smoothstep(0.0, 0.1, abs(c.x + c.y) / 1.414);
      pattern = max(max(h, v), max(d1, d2));
      pattern *= step(length(c), 0.4);
    }
    // Level 7: hash/number sign
    else if (luma < 0.8) {
      float h1 = 1.0 - smoothstep(0.0, 0.08, abs(cellPos.y - 0.35));
      float h2 = 1.0 - smoothstep(0.0, 0.08, abs(cellPos.y - 0.65));
      float v1 = 1.0 - smoothstep(0.0, 0.08, abs(cellPos.x - 0.35));
      float v2 = 1.0 - smoothstep(0.0, 0.08, abs(cellPos.x - 0.65));
      pattern = max(max(h1, h2), max(v1, v2));
    }
    // Level 8: percent sign
    else if (luma < 0.9) {
      float d1 = length(cellPos - vec2(0.3, 0.7));
      float d2 = length(cellPos - vec2(0.7, 0.3));
      float slash = 1.0 - smoothstep(0.0, 0.12, abs(cellPos.x + cellPos.y - 1.0) / 1.414);
      pattern = max(max(1.0 - smoothstep(0.08, 0.15, d1),
                        1.0 - smoothstep(0.08, 0.15, d2)), slash);
    }
    // Level 9: @ (brightest - almost filled)
    else {
      float d = length(cellPos - 0.5);
      float ring = 1.0 - smoothstep(0.25, 0.35, d);
      ring = max(ring, 1.0 - smoothstep(0.0, 0.15, d));
      float tail = 1.0 - smoothstep(0.0, 0.1, abs(cellPos.y - 0.5));
      tail *= step(0.5, cellPos.x) * step(cellPos.x, 0.9);
      pattern = max(ring, tail * 0.8);
    }

    // Apply sharpness
    pattern = pow(pattern, 1.0 / max(sharpness, 0.1));

    // Mix with original color
    vec3 finalColor = cellColor.rgb * mix(1.0, pattern, colorIntensity);

    return vec4(finalColor, cellColor.a);
}
