import { describe, expect, it } from 'vitest';
import { compile, SCREEN } from '../compiler';
import { DataGraph } from '../data';
import { buildGraph, findLoops } from '../graph';
import { parseShader } from '../shader';
import type { Cable, PatchGraph, PatchNode } from '../types';

const LIBRARY = new Map([
    ['osc', 'uniform float frequency; // 0..100 = 10\nvec4 render(vec2 uv) { return vec4(sin(uv.x * frequency)); }'],
    ['hue', 'uniform sampler2D image;\nuniform float amount; // 0..1 = 0.5\nvec4 render(vec2 uv) { return texture(image, uv) * amount; }'],
    ['rotate', 'uniform sampler2D image;\nuniform float angle;\nvec4 render(vec2 uv) { return texture(image, uv.yx * angle); }'],
    ['blur', 'uniform sampler2D image;\nvec4 render(vec2 uv) { return texture(image, uv) + texture(image, uv + 0.1); }'],
    ['trail', 'uniform sampler2D image;\nuniform sampler2D previous;\nvec4 render(vec2 uv) { return max(texture(image, uv), texture(previous, uv)); }']
]);

let count = 0;
const cable = (from: string, to: string, extra: Partial<Cable> = {}): Cable => {
    const [fromNode, fromPort = 'out'] = from.split('/');
    const [toNode, toPort = 'image'] = to.split('/');
    return { id: `c${count++}`, from: { node: fromNode, port: fromPort }, to: { node: toNode, port: toPort }, ...extra };
};
const node = (id: string, type = id, extra: Partial<PatchNode> = {}): PatchNode => ({ id, type, ...extra });
const plan = (nodes: PatchNode[], cables: Cable[]) => compile(buildGraph({ nodes, cables } as PatchGraph, LIBRARY));
const passes = (result: ReturnType<typeof compile>) => [...result.programs.keys()].filter(id => id !== SCREEN).sort();

describe('shader', () => {
    it('reads inputs and controls from the code', () => {
        const { images, params, usesPrevious } = parseShader(`
            uniform sampler2D image;
            uniform sampler2D previous;
            uniform float amount; // -1..2.5 = 0.3
            uniform vec3 tint; // = #ff8000; Color = of the light
            uniform vec2 center; // 0..1 = 0.5
            uniform int mode; // soft | hard = hard
            uniform bool on; // = true
            uniform float time;
            vec4 render(vec2 p) { return texture(image, p); }`);
        expect(images).toEqual([{ name: 'image', key: 'image', sampling: 'same' }]);
        expect(usesPrevious).toBe(true);
        expect(params.map(p => p.hint)).toEqual([undefined, 'Color = of the light', undefined, undefined, undefined]);
        expect(params.map(p => [p.name, p.default])).toEqual([
            ['amount', 0.3], ['tint', [1, 128 / 255, 0]], ['center', [0.5, 0.5]], ['mode', 1], ['on', true]
        ]);
        expect(params[0]).toMatchObject({ min: -1, max: 2.5 });
    });

    it('knows how an image is read', () => {
        const sampling = (body: string) => parseShader(`uniform sampler2D image;\nvec4 render(vec2 uv) { ${body} }`).images[0].sampling;
        expect(sampling('return texture(image, uv);')).toBe('same');
        expect(sampling('uv.x += 0.1; return texture(image, uv);')).toBe('moved');
        expect(sampling('return texture(image, uv * 2.0);')).toBe('moved');
        expect(sampling('vec4 c; for (int i = 0; i < 3; i++) c += texture(image, uv); return c;')).toBe('many');
        expect(sampling('return texture(image, uv) + texture(image, uv);')).toBe('many');
        expect(sampling('return textureLod(image, uv, 0.0);')).toBe('many');
        expect(sampling('if (uv == vec2(0.0)) return vec4(0.0); return texture(image, uv);')).toBe('same');
    });

    it('renames only its own names', () => {
        const { emit } = parseShader(`#define TAU 6.28
struct Ray { vec3 pos; float size; };
const float size = 2.0;
uniform float pos;
float wave(float x) { return sin(x * TAU); } // image
vec4 render(vec2 uv) { Ray r; r.pos = vec3(pos); r.size = size; return vec4(wave(r.size)); }`);
        const { body, declarations } = emit({ prefix: 'n1x', images: {} });
        expect(declarations).toBe('uniform float n1xpos;\n');
        expect(body).toContain('#define n1xTAU 6.28');
        expect(body).toContain('n1xRay r; r.pos = vec3(n1xpos); r.size = n1xsize; return vec4(n1xwave(r.size));');
        expect(body).toContain('vec3 pos; float size;');
        expect(body.split('\n')).toHaveLength(6);
    });

    it('reports errors with their line', () => {
        expect(() => parseShader('vec3 render(vec2 uv) { return vec3(0); }')).toThrow('vec4 render(vec2 uv)');
        expect(() => parseShader('float a;')).toThrow('Missing function');
        try {
            parseShader('\n\nuniform mat4 m;');
        } catch (error) {
            expect((error as { line: number }).line).toBe(3);
        }
    });
});

describe('compiler', () => {
    const out = node('output');

    it('joins a chain in one program', () => {
        const result = plan([node('osc'), node('hue'), node('rotate'), out], [cable('osc', 'hue'), cable('hue', 'rotate'), cable('rotate', 'output')]);
        expect(passes(result)).toEqual([]);
        expect(result.programs.get(SCREEN)!.instances.map(i => i.node)).toEqual(['osc', 'hue', 'rotate', 'output', SCREEN]);
    });

    it('shares the result of a node used twice', () => {
        const nodes = [node('osc'), node('a', 'hue'), node('b', 'hue'), node('mix', 'layers', { layers: [{ id: '1' }, { id: '2' }] }), out];
        const result = plan(nodes, [cable('osc', 'a'), cable('osc', 'b'), cable('a', 'mix/layer.1'), cable('b', 'mix/layer.2'), cable('mix', 'output')]);
        expect(passes(result)).toEqual(['osc']);
    });

    it('evaluates generated images outside of the frame, even if they are shared', () => {
        const nodes = [node('osc'), node('rotate'), node('mix', 'layers', { layers: [{ id: '1' }, { id: '2' }] }), out];
        const result = plan(nodes, [cable('osc', 'rotate'), cable('osc', 'mix/layer.1'), cable('rotate', 'mix/layer.2'), cable('mix', 'output')]);
        const rotated = result.programs.get(SCREEN)!.instances.find(i => i.node === 'rotate')!;
        expect(rotated.inputs[0].ref.kind).toBe('inline');
    });

    it('writes a texture before a node which reads many pixels', () => {
        expect(passes(plan([node('osc'), node('blur'), out], [cable('osc', 'blur'), cable('blur', 'output')]))).toEqual(['osc']);
    });

    it('gives a texture to outputs which take a part of the screen, and to cached nodes', () => {
        const cables = [cable('osc', 'rotate'), cable('rotate', 'output')];
        expect(passes(plan([node('osc'), node('rotate'), node('output', 'output', { params: { width: 50 } })], cables))).toEqual(['output']);
        expect(passes(plan([node('osc', 'osc', { cache: true }), node('rotate'), out], cables))).toEqual(['osc']);
    });

    it('writes choices in the code, and numbers too if everything is fixed', () => {
        const nodes = [node('osc', 'osc', { params: { frequency: 20 } }), node('mix', 'layers', { layers: [{ id: 'a', blend: 'multiply' }] }), out];
        const graph = () => buildGraph({ nodes, cables: [{ id: 'x', from: { node: 'osc', port: 'out' }, to: { node: 'mix', port: 'layer.a' } }, cable('mix', 'output')] } as PatchGraph, LIBRARY);
        const live = compile(graph());
        expect(live.programs.get(SCREEN)!.source).toMatch(/const int n\d+xblend0 = 3;/);
        expect(live.programs.get(SCREEN)!.source).toMatch(/uniform float n\d+xfrequency;/);
        expect(live.fixed.has('mix|layer.a.blend')).toBe(true);
        expect(live.fixed.has('osc|frequency')).toBe(false);

        const fixed = compile(graph(), { direct: true, transparent: false, fixed: 'all' });
        expect(fixed.programs.get(SCREEN)!.source).toMatch(/const float n\d+xfrequency = 20\.0;/);
        expect(fixed.programs.get(SCREEN)!.uniforms.map(u => u.param.name)).toEqual(['background']);
    });

    it('reads the previous frame in loops', () => {
        const nodes = [node('osc'), node('mix', 'layers', { layers: [{ id: '1' }, { id: '2' }] }), node('rotate'), out];
        const result = plan(nodes, [cable('osc', 'mix/layer.2'), cable('mix', 'output'), cable('mix', 'rotate'), cable('rotate', 'mix/layer.1')]);
        expect([...result.history]).toEqual(['rotate']);
        expect(result.errors).toEqual([]);
        expect(findLoops([cable('a', 'b'), cable('b', 'c'), cable('c', 'a')]).map(c => !!c.feedback)).toEqual([false, false, true]);
    });

    it('drives a parameter with an image', () => {
        const nodes = [node('osc'), node('noise', 'osc'), node('rotate'), out];
        const result = plan(nodes, [cable('osc', 'rotate'), cable('noise', 'rotate/angle'), cable('rotate', 'output')]);
        const program = result.programs.get(SCREEN)!;
        expect(program.modulations).toHaveLength(1);
        expect(program.uniforms.some(u => u.param.name === 'angle')).toBe(false);
        expect(program.source).toContain('n2xangle = nm_level(n1(uv))');
    });

    it('marks what depends on a route', () => {
        const nodes = [node('osc'), node('lfo'), node('way', 'route'), node('hue'), node('mix', 'layers', { layers: [{ id: '1' }, { id: '2' }] }), out];
        const result = plan(nodes, [
            cable('osc', 'way'), cable('lfo', 'way/value'), cable('way/true', 'hue'), cable('hue', 'mix/layer.1'), cable('way/false', 'mix/layer.2'), cable('mix', 'output')
        ]);
        expect([...result.switchable].sort()).toEqual(['hue', 'way:false', 'way:true']);
    });

    it('keeps the programs small enough', () => {
        // Each step reads the previous one twice: 2^12 evaluations without textures
        const nodes = [node('s0', 'osc'), out];
        const cables = [cable('s12', 'output')];
        for (let i = 1; i <= 12; i++) {
            nodes.push(node(`s${i}`, 'rotate'));
            cables.push(cable(`s${i - 1}`, `s${i}`), cable(`s${i - 1}`, `s${i}/angle`));
        }
        const result = plan(nodes, cables);
        expect(result.errors).toEqual([]);
        for (const { instances } of result.programs.values()) expect(instances.length).toBeLessThanOrEqual(48);

        const layers = Array.from({ length: 30 }, (_, i) => ({ id: `${i}` }));
        const many = plan(
            [node('mix', 'layers', { layers }), out, ...layers.map(l => node(`b${l.id}`, 'blur')), ...layers.map(l => node(`o${l.id}`, 'osc'))],
            [cable('mix', 'output'), ...layers.flatMap(l => [cable(`o${l.id}`, `b${l.id}`), cable(`b${l.id}`, `mix/layer.${l.id}`)])]
        );
        expect(many.errors).toEqual([]);
        for (const program of many.programs.values()) expect(program.samplers.length).toBeLessThanOrEqual(16);
    });

    it('reads audio as numbers and as an image', () => {
        const nodes = [node('sound', 'audio'), node('hue'), out];
        const result = plan(nodes, [cable('sound/spectrum', 'hue'), cable('sound/bass', 'hue/amount'), cable('hue', 'output')]);
        expect(result.errors).toEqual([]);
        expect(result.graph.dataCables.has('hue|amount')).toBe(true);
        expect(result.programs.get(SCREEN)!.samplers.map(s => s.ref)).toEqual([{ kind: 'media', node: 'sound:spectrum' }]);
        // The other images only if they are connected
        expect(result.graph.images.has('sound:history')).toBe(false);
        const story = plan(nodes, [cable('sound/history', 'hue'), cable('hue', 'output')]);
        expect(story.programs.get(SCREEN)!.samplers.map(s => s.ref)).toEqual([{ kind: 'media', node: 'sound:history' }]);
    });

    it('reports unknown nodes without stopping', () => {
        const result = plan([node('x', 'nothing'), out], [cable('x', 'output')]);
        expect(result.errors).toMatchObject([{ node: 'x' }]);
        expect(passes(result)).toEqual([]);
    });
});

describe('data', () => {
    const run = (nodes: PatchNode[], cables: Cable[]) => {
        const data = new DataGraph();
        data.update(new Map(nodes.map(n => [n.id, n])), new Map(cables.map(c => [`${c.to.node}|${c.to.port}`, c])));
        return (id: string, time = 0) => {
            data.clock = { time, delta: 0.1, beats: time, frame: data.clock.frame + 1 };
            return data.readPort('test', id);
        };
    };

    it('combines any number of sources, in order', () => {
        const nodes = [node('a', 'number', { params: { value: [1, 2, 3, 4] } }), node('b', 'number', { params: { value: 10 } }),
            node('m', 'math', { params: { operation: 'subtract', 'in.z': 1 }, inputs: ['y', 'x', 'z'] })];
        const read = run(nodes, [cable('a', 'm/in.x'), cable('b', 'm/in.y'), cable('m', 'test/v', { gain: 2, offset: 1 })]);
        expect(read('v')).toEqual([17, 15, 13, 11]);
    });

    it('does not flicker around the threshold', () => {
        const nodes = [node('v', 'external'), node('if', 'condition', { params: { threshold: 0.5, tolerance: 0.1, hold: 1, ifTrue: 7, ifFalse: 3 } })];
        const data = new DataGraph();
        data.update(new Map(nodes.map(n => [n.id, n])), new Map([['if|value', cable('v', 'if/value')], ['t|v', cable('if', 't/v')]]));
        const read = (value: number, time: number) => {
            data.setExternal('v', 'out', value);
            data.clock = { time, delta: 0.1, beats: time, frame: data.clock.frame + 1 };
            return data.readPort('t', 'v');
        };
        expect(read(0.6, 0)).toBe(7);
        expect(read(0.45, 2)).toBe(7); // Within the tolerance
        expect(read(0.3, 3)).toBe(3);
        expect(read(0.9, 3.5)).toBe(3); // Too early
        expect(read(0.9, 4.5)).toBe(7);
    });

    it('has periodic oscillators and survives loops', () => {
        const read = run([node('l', 'lfo', { params: { unit: 'beats', period: 2, min: -1, max: 1 } })], [cable('l', 'test/v')]);
        expect(read('v', 0)).toBeCloseTo(-1);
        expect(read('v', 1)).toBeCloseTo(1);
        const steps = run([node('s', 'sequence', { params: { values: [1, 5, 9], period: 2, glide: 0.5 } })], [cable('s', 'test/v')]);
        expect([0, 1, 1.5, 2, 4, 6].map(t => steps('v', t))).toEqual([1, 1, 3, 5, 9, 1]);
        const loop = run([node('m', 'math', { inputs: ['a', 'b'], params: { 'in.b': 1 } })], [cable('m', 'm/in.a'), cable('m', 'test/v')]);
        expect([loop('v'), loop('v'), loop('v')]).toEqual([1, 2, 3]);
    });
});
