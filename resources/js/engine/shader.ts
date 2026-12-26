/**
 * Reads the GLSL of a node. The code is the only source of truth: inputs and controls come from its uniforms.
 *
 *     uniform sampler2D image;              image input: the node is an effect
 *     uniform sampler2D previous;           last frame of this node
 *     uniform float amount;  // 0..1 = 0.3  slider
 *     uniform vec3 tint;     // = #ff8800   color
 *     uniform int mode;      // soft | hard = hard
 *     uniform float speed;   // 0..5 = 1; Turns per second    after ";" what it does
 *
 *     vec4 render(vec2 uv) { ... }          uv: 0..1 from the bottom left, result: straight alpha
 *
 * Always available: time, delta (seconds since the last frame), resolution, aspect, bpm.
 */
import type { ImageDef, ParamDef, ParamType, Sampling, Value } from './types';

export const GLOBALS = ['time', 'delta', 'resolution', 'aspect', 'bpm'];
const PARAM_TYPES = ['float', 'int', 'bool', 'vec2', 'vec3', 'vec4'];
const QUALIFIERS = ['const', 'highp', 'mediump', 'lowp', 'precision', 'in', 'out', 'inout', 'flat'];

interface Token {
    type: 'id' | 'number' | 'symbol' | 'space';
    text: string;
}

export interface ShaderDefinition {
    images: ImageDef[];
    params: ParamDef[];
    usesPrevious: boolean;
    /** Code of the node, with its own names, to be put in a program with other nodes */
    emit(options: EmitOptions): { declarations: string; body: string };
}

export interface EmitOptions {
    prefix: string;
    /** For each image: the function of the node which produces it, or a sampler */
    images: Record<string, { call: string } | { sampler: string }>;
    /** Parameters set by the program at every pixel, not uniforms */
    variables?: Set<string>;
    /** Parameters written in the code (GLSL value by name), so that the compiler removes what is not used */
    constants?: Map<string, string>;
}

export class ShaderError extends Error {
    constructor(message: string, public line?: number) {
        super(message);
    }
}

function tokenize(code: string): Token[] {
    const tokens: Token[] = [];
    const pattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|\s+|\\\n)|([A-Za-z_]\w*)|(0[xX][\da-fA-F]+[uU]?|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[uUfF]?)|([\s\S])/g;
    for (const [text, space, id, number] of code.matchAll(pattern)) {
        // Comments become spaces, but lines keep their number
        if (space !== undefined) tokens.push({ type: 'space', text: /^\/[/*]/.test(text) ? ' ' + text.replace(/[^\n]/g, '') : text });
        else tokens.push({ type: id !== undefined ? 'id' : number !== undefined ? 'number' : 'symbol', text });
    }
    return tokens;
}

function parseColor(text: string): number[] | null {
    const hex = /^#([\da-f]{6})([\da-f]{2})?$/i.exec(text);
    if (!hex) return null;
    return (hex[1] + (hex[2] ?? 'ff')).match(/../g)!.map(part => parseInt(part, 16) / 255);
}

const SIZE: Record<string, number> = { vec2: 2, vec3: 3, vec4: 4 };

/** "0..1 = 0.3", "= #ff8800", "soft | hard = hard", "= 0.5, 0.5", and after a ";" its explanation */
function parseParam(type: ParamType, name: string, comment: string, line: number): ParamDef {
    const [, note, hint] = /^([^;]*);?(.*)$/.exec(comment)!;
    const at = note.lastIndexOf('=');
    const definition = (at < 0 ? note : note.slice(0, at)).trim();
    const text = at < 0 ? '' : note.slice(at + 1).trim();
    const param: ParamDef = { name, key: name, type, default: 0 };
    if (hint.trim()) param.hint = hint.trim();

    const range = /(-?[\d.]+)\s*\.\.\s*(-?[\d.]+)/.exec(definition.replace(/(\d)\.\.(?=[\d-.])/g, '$1 .. '));
    if (range) [param.min, param.max] = [Number(range[1]), Number(range[2])];
    else if (type === 'int' && definition.includes('|')) param.options = definition.split('|').map(option => option.trim());

    const invalid = () => new ShaderError(`Invalid default value for "${name}": ${text}`, line);
    let value: Value;
    if (type === 'bool') value = text === 'true';
    else if (SIZE[type]) {
        const color = parseColor(text);
        const parts = color ?? (text ? text.split(',').map(Number) : [type === 'vec4' || type === 'vec3' ? 1 : 0]);
        if (parts.some(Number.isNaN)) throw invalid();
        param.color = !!color;
        value = Array.from({ length: SIZE[type] }, (_, i) => parts[i] ?? (parts.length === 1 ? parts[0] : 1));
    } else if (param.options) {
        value = text ? param.options.indexOf(text) : 0;
        if (value < 0) throw invalid();
    } else {
        value = text ? Number(text) : (param.min ?? 0);
        if (Number.isNaN(value)) throw invalid();
    }
    param.default = value;
    return param;
}

export function parseShader(code: string): ShaderDefinition {
    const tokens = tokenize(code.replace(/\r\n?/g, '\n'));
    const lines = code.replace(/\r\n?/g, '\n').split('\n');
    const names = new Set<string>();
    const params: ParamDef[] = [];
    const images: ImageDef[] = [];
    const uniforms = new Set<number>(); // Tokens of uniform declarations: written again by emit
    const structFields = new Set<number>();
    let usesPrevious = false;
    let body: { start: number; end: number; uv: string } | null = null;

    const lineOf = (index: number) => tokens.slice(0, index).reduce((n, t) => n + t.text.split('\n').length - 1, 1);
    const next = (index: number) => {
        do index++; while (tokens[index]?.type === 'space');
        return index;
    };
    /** Index of the closing bracket */
    const close = (index: number) => {
        const [open, shut] = [tokens[index].text, { '(': ')', '{': '}', '[': ']' }[tokens[index].text]!];
        for (let depth = 0; index < tokens.length; index++) {
            if (tokens[index].text === open) depth++;
            else if (tokens[index].text === shut && --depth === 0) return index;
        }
        throw new ShaderError(`Missing "${shut}"`, lines.length);
    };

    // Top level declarations
    let i = tokens[0]?.type === 'space' ? next(0) : 0;
    while (i < tokens.length) {
        const { text } = tokens[i];

        if (text === '#') {
            const directive = next(i);
            if (tokens[directive]?.text === 'define') names.add(tokens[next(directive)].text);
            if (tokens[directive]?.text === 'version') throw new ShaderError('#version is not needed', lineOf(i));
            while (i < tokens.length && !(tokens[i].type === 'space' && /\n/.test(tokens[i].text) && tokens[i].text !== '\\\n')) i++;
            i = next(i);
        } else if (text === 'uniform') {
            const line = lineOf(i);
            const start = i;
            let j = next(i);
            while (QUALIFIERS.includes(tokens[j]?.text)) j = next(j);
            const type = tokens[j]?.text;
            const nameIndex = next(j);
            const name = tokens[nameIndex]?.text;
            const end = next(nameIndex);
            if (tokens[end]?.text !== ';') throw new ShaderError('Declare one uniform for each line, without arrays', line);

            for (let k = start; k <= end; k++) if (tokens[k].type !== 'space') uniforms.add(k);
            if (type === 'sampler2D') {
                if (name === 'previous') usesPrevious = true;
                else images.push({ name, key: name, sampling: 'many' });
                names.add(name);
            } else if (PARAM_TYPES.includes(type)) {
                if (!GLOBALS.includes(name)) {
                    const note = /\/\/(.*)$/.exec(lines[line - 1])?.[1] ?? '';
                    params.push(parseParam(type as ParamType, name, note, line));
                    names.add(name);
                }
            } else throw new ShaderError(`Unsupported uniform type: ${type}`, line);
            i = next(end);
        } else if (text === 'struct') {
            const nameIndex = next(i);
            names.add(tokens[nameIndex].text);
            const open = next(nameIndex);
            const end = close(open);
            for (let k = open; k < end; k++) {
                // Fields are not renamed, their types are
                if (tokens[k].type === 'id' && tokens[next(k)]?.type !== 'id') structFields.add(k);
            }
            i = next(end);
            if (tokens[i]?.text === ';') i = next(i);
        } else {
            // Function, constant or global variable
            let j = i;
            let previousId = -1;
            let isDeclaration = true;
            while (j < tokens.length && tokens[j].text !== ';') {
                const token = tokens[j];
                if (token.type === 'id' && !QUALIFIERS.includes(token.text)) {
                    if (previousId >= 0 && isDeclaration) names.add(token.text);
                    if (previousId >= 0) isDeclaration = false;
                    previousId = j;
                } else if (token.text === ',') isDeclaration = true;
                else if (token.text === '(' && previousId >= 0) {
                    const end = close(j);
                    const after = next(end);
                    if (tokens[after]?.text === '{') {
                        const shut = close(after);
                        if (tokens[previousId].text === 'render') {
                            const args = tokens.slice(j + 1, end).filter(t => t.type === 'id' && !QUALIFIERS.includes(t.text));
                            if (tokens[i].text !== 'vec4' || args.length !== 2 || args[0].text !== 'vec2') {
                                throw new ShaderError('The main function must be: vec4 render(vec2 uv)', lineOf(i));
                            }
                            body = { start: after, end: shut, uv: args[1].text };
                        }
                        j = shut;
                        break;
                    }
                    j = end;
                } else if (token.text === '{' || token.text === '[') j = close(j);
                j = next(j);
            }
            i = next(j);
        }
    }

    if (!body) throw new ShaderError('Missing function: vec4 render(vec2 uv)');
    for (const image of images) image.sampling = getSampling(image.name, tokens, body, uniforms, next, close);

    return {
        images, params, usesPrevious,
        emit({ prefix, images: sources, variables = new Set(), constants = new Map() }) {
            let declarations = '';
            for (const { name, type } of params) {
                const constant = constants.get(name);
                if (constant !== undefined) declarations += `const ${type} ${prefix}${name} = ${constant};\n`;
                else declarations += `${variables.has(name) ? '' : 'uniform '}${type} ${prefix}${name};\n`;
            }

            let output = '';
            for (let k = 0; k < tokens.length; k++) {
                const token = tokens[k];
                if (uniforms.has(k)) continue;
                if (token.type !== 'id' || structFields.has(k)) {
                    output += token.text;
                    continue;
                }
                if (token.text === 'texture') {
                    // texture(image, coords) => function of the previous node
                    const open = next(k);
                    const nameIndex = next(open);
                    const source = sources[tokens[nameIndex]?.text];
                    if (source && 'call' in source) {
                        output += `${source.call}(`;
                        k = next(nameIndex);
                        continue;
                    }
                }
                const source = sources[token.text];
                const isField = tokens[k - 1]?.text === '.';
                if (source && 'sampler' in source && !isField) output += source.sampler;
                else output += names.has(token.text) && !isField ? prefix + token.text : token.text;
            }
            return { declarations, body: output };
        }
    };
}

/** GLSL of a value */
export function toGlsl(param: ParamDef, value: Value): string {
    const float = (number: unknown) => {
        const text = String(Number.isFinite(Number(number)) ? Number(number) : 0);
        return /[.e]/.test(text) ? text : `${text}.0`;
    };
    if (Array.isArray(param.default)) {
        const list = param.default.map((component, i) => (Array.isArray(value) ? value[i] ?? component : value));
        return `${param.type}(${list.map(float).join(', ')})`;
    }
    const single = Array.isArray(value) ? value[0] : value;
    const number = typeof single === 'string' && param.options ? Math.max(0, param.options.indexOf(single)) : Number(single) || 0;
    if (param.type === 'bool') return String(number > 0.5);
    return param.type === 'int' ? String(Math.round(number)) : float(number);
}

/**
 * A node can be evaluated inside the next one only if it is read once for each pixel.
 * "same": at the same position, "moved": somewhere else (e.g. rotate).
 */
function getSampling(
    image: string, tokens: Token[], body: { start: number; end: number; uv: string }, uniforms: Set<number>,
    next: (i: number) => number, close: (i: number) => number
): Sampling {
    const uses = tokens.flatMap((t, i) => (t.type === 'id' && t.text === image && tokens[i - 1]?.text !== '.' && !uniforms.has(i) ? [i] : []));
    if (uses.length !== 1) return uses.length === 0 ? 'same' : 'many';

    const [use] = uses;
    if (use < body.start || use > body.end) return 'many';

    let open = use;
    do open--; while (tokens[open].type === 'space');
    let call = open;
    do call--; while (tokens[call].type === 'space');
    if (tokens[open].text !== '(' || tokens[call].text !== 'texture') return 'many';

    let hasLoop = false;
    let movesUv = false;
    for (let i = body.start; i < body.end; i++) {
        const { type, text } = tokens[i];
        if (type !== 'id') continue;
        if (text === 'for' || text === 'while' || text === 'do') hasLoop = true;
        if (text === body.uv && tokens[i - 1]?.text !== '.') {
            // uv = ..., uv.x += ..., uv++
            let j = next(i);
            if (tokens[j].text === '.') j = next(next(j));
            const [a, b] = [tokens[j].text, tokens[j + 1]?.text];
            if ((a === '=' && b !== '=') || ('+-*/'.includes(a) && (b === '=' || a === b))) movesUv = true;
        }
    }
    if (hasLoop) return 'many';

    const args = tokens.slice(next(use) + 1, close(open)).filter(t => t.type !== 'space');
    let depth = 0;
    for (const { text } of args) {
        if (text === '(') depth++;
        else if (text === ')') depth--;
        else if (text === ',' && depth === 0) return 'many'; // Mipmap bias
    }
    return !movesUv && args.length === 1 && args[0].text === body.uv ? 'same' : 'moved';
}
