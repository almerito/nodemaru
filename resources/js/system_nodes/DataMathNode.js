import BaseNode from './BaseNode.js';
import { attachLiveValue } from './liveValue.js';

const COMPARISON_OPERATORS = ['>', '<', '>=', '<=', '==', '==='];

/**
 * Applies a math operation to the value of the data node connected to its input.
 * Array values (e.g. an audio spectrum) are processed element by element.
 */
export default class DataMathNode extends BaseNode {
    renderNodeBody(container) {
        attachLiveValue(this.node, container);
    }

    compile(compiler, connections) {
        const varName = this.getVarName(compiler);

        const source = compiler._findInputSource(this.node.id, 'param', connections, compiler.graph.nodes);
        if (!source) {
            return `window.${varName} = () => 0;\n`;
        }

        // Parameters are addressed by position (sorted by their 'order' field)
        const params = this.node.data.shaderData?.params || {};
        const sortedKeys = Object.keys(params).sort((a, b) => (params[a].order ?? 999) - (params[b].order ?? 999));
        const param = (index, defaultVal) =>
            sortedKeys[index] ? this.getParamExpr(compiler, sortedKeys[index], defaultVal) : defaultVal;

        const read = `window._readValue("${compiler._getVarName(source.id)}")`;
        const type = this.node.data.shaderData?.name;

        if (type === 'smooth') {
            return `window.${varName} = (() => { const state = {}; return () => window._smoothValue(state, () => ${read}, ${param(0, 1)}); })();\n`;
        }

        let expr;
        switch (type) {
            case 'multiply': expr = `val * (${param(0, 1)})`; break;
            case 'add': expr = `val + (${param(0, 0)})`; break;
            case 'subtract': expr = `val - (${param(0, 0)})`; break;
            case 'divide': expr = `val / ((${param(0, 1)}) || 1)`; break;
            case 'abs': expr = 'Math.abs(val)'; break;
            case 'invert': expr = '1 - val'; break;
            case 'clamp': expr = `Math.max(${param(0, 0)}, Math.min(${param(1, 1)}, val))`; break;
            case 'pow':
            case 'exp':
            case 'exponential': expr = `Math.pow(val, ${param(0, 1)})`; break;
            case 'root':
            case 'sqrt': // Signed root, so negative values do not become NaN
                expr = `Math.sign(val) * Math.pow(Math.abs(val), 1 / ((${param(0, 1)}) || 2))`; break;
            case 'round': expr = `((f) => Math.round(val * f) / f)(Math.pow(10, Math.max(0, Math.floor(${param(0, 1)}))))`; break;
            case 'ceil': expr = 'Math.ceil(val)'; break;
            case 'floor': expr = 'Math.floor(val)'; break;
            case 'if_then_else': {
                const operator = this.getParamVal(sortedKeys[1], '>');
                const op = COMPARISON_OPERATORS.includes(operator) ? operator : '>';
                expr = `(val ${op} (${param(0, 0)})) ? (${param(2, 1)}) : (${param(3, 0)})`;
                break;
            }
            default: expr = 'val';
        }

        return `window.${varName} = () => { const calc = (val) => ${expr}; const v = ${read}; return Array.isArray(v) ? v.map(calc) : calc(v); };\n`;
    }
}
