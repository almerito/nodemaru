// @label Nodemaru
// @category scenes
// @author Maximilian Ascari
// @url https://midi.maximilianascari.it
// @description The Nodemaru logo in ink, over white

uniform float scale;        // 0..3 = 1
uniform float grainDensity; // 0..36 = 12
uniform float flowSpeed;    // 0..1 = 0.1
uniform float roughness;    // 0..1.5 = 0.5

vec4 render(vec2 _st) {
    // 1. Gestione coordinate
    vec2 st = _st - 0.5;
    st.y = -st.y; // Y positivo = ALTO (Sistema cartesiano classico)
    st *= 2.0 / scale;
    float t = time * flowSpeed;
    vec2 d;

    // Fattore di inclinazione (tan(30°) ≈ 0.58)
    float slant = 0.58;

    // --- COSTRUZIONE DEL TORII ---

    // a. Gambe (Legs) - Piedi inclinati a 40°
    vec2 pLegs = st;
    pLegs.x = abs(pLegs.x) - 0.38;
    pLegs.y += 0.2;
    float wLegs = 0.07 - (st.y * 0.03);

    // Forma base
    d = abs(pLegs) - vec2(wLegs, 0.52);
    float legsBase = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // Taglio piedi (40°)
    vec2 pCut = st;
    float angle = radians(40.0);
    vec2 cutNormal = normalize(vec2(-sin(angle), -cos(angle)));
    float cutPlane = dot(vec2(abs(pCut.x) - 0.45, pCut.y + 0.72), cutNormal);
    float legs = max(legsBase, cutPlane);

    // --- TRAVI ORIZZONTALI (Correzione Inclinazione) ---
    // Logica invertita: width = base + (y * slant)
    // Dato che Y punta in alto, più saliamo (Y positivo), più la trave si allarga.

    // b. Trave Superiore (Kasagi)
    vec2 pTop = st;
    pTop.y -= 0.45;
    pTop.y += cos(pTop.x * 2.8) * 0.15 - 0.12;
    // CORREZIONE: Segno + per allargare in alto
    float wTop = 0.66 + (pTop.y * slant);
    d = abs(pTop) - vec2(wTop, 0.08);
    float topBar = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // c. Seconda Trave (Shimaki)
    vec2 pShimaki = st;
    pShimaki.y -= 0.36;
    // CORREZIONE: Segno +
    float wShimaki = 0.55 + (pShimaki.y * slant);
    d = abs(pShimaki) - vec2(wShimaki, 0.047);
    float shimakiBar = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // d. Trave Media (Nuki)
    vec2 pMid = st;
    pMid.y -= 0.15;
    // CORREZIONE: Segno +
    float wMid = 0.50 + (pMid.y * slant);
    d = abs(pMid) - vec2(wMid, 0.045);
    float midBar = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // e. Supporto Centrale (Gakuzuka)
    vec2 pCenter = st;
    pCenter.y -= 0.23;
    d = abs(pCenter) - vec2(0.025, 0.09);
    float centerTag = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // --- ELEMENTI IN BASSO ---

    // f. Pallino
    vec2 pCircle = st;
    pCircle.y += 0.25;
    float circle = length(pCircle) - 0.080;

    // g. Stanghetta
    vec2 pStick = st;
    pStick.y += 0.35;
    d = abs(pStick) - vec2(0.020, 0.15);
    float stick = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);

    // --- RENDER ---
    float toriiStructure = min(min(min(min(legs, topBar), shimakiBar), midBar), centerTag);
    float fullShape = min(min(toriiStructure, circle), stick);

    float n = sin(st.x * 10.0 + t) * cos(st.y * 20.0 + t * 0.5);
    vec2 grainSt = st * vec2(1.0, 4.0);
    float grain = sin((grainSt.x + n * roughness * 0.2) * grainDensity);
    grain = smoothstep(0.4, 0.6, grain);

    float mask = smoothstep(0.01, -0.005, fullShape);
    vec3 bgColor = vec3(1.0);
    vec3 woodInk = mix(vec3(0.0), vec3(0.25), grain);

    return vec4(mix(bgColor, woodInk, mask), 1.0);
}
