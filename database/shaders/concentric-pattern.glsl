// @label Concentric (Pattern)
// @category patterns
// @author Thomas Jourdan
// @url https://gitlab.com/metagrowing/
// @description Soft rings which move towards the center, with finer rings over them

uniform float base;     // 1..50 = 5
uniform float octaves;  // 1..10 = 2
uniform float ampscale; // 0..1 = 0.5
uniform float speed;    // 0..5 = 1

vec4 render(vec2 st) {
    float octavesValue = octaves;
    float ampscaleValue = ampscale;
      float r = base * length(st - vec2(0.5));
      float d = 0.5 * sin(r + speed * time) + 0.5;
    d += ampscaleValue * (0.5 * sin(r * octavesValue + speed * time) + 0.5);
    octavesValue *= octavesValue;
    ampscaleValue *= ampscaleValue;
    d += ampscaleValue * (0.5 * sin(r * octavesValue) + 0.5);
    octavesValue *= octavesValue;
    ampscaleValue *= ampscaleValue;
    d += ampscaleValue * (0.5 * sin(r * octavesValue + speed * time) + 0.5);
    return vec4(d, d, d, 1);
}
