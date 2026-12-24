import BaseNode from './BaseNode.js';

export default class ShaderNode extends BaseNode {
    compile(compiler, connections, nodes, globalSettings) {
        const nodeType = this.node.data.shaderData.name;
        const shaderData = this.node.data.shaderData || {};
        const path = globalSettings?.path || new Set();

        // 1. Resolve Parameters
        const args = compiler._compileParams(this.node, path, nodes, connections);

        // 2. Check for Inputs
        const hasInput = shaderData.has_input ?? false;

        // 3. Param input (e.g. the texture used by modulate/blend, or the buffer read by src)
        if (shaderData.has_param_input) {
            const paramCode = compiler._compileParamInput(this.node, path, nodes, connections)
                ?? (hasInput ? 'solid(0,0,0,0)' : (compiler._needsTexture(this.node) ? 'o0' : null));
            if (paramCode !== null) args.unshift(paramCode);
        }

        // 4. Source: osc(args)
        if (!hasInput) {
            return `${nodeType}(${args.join(', ')})`;
        }

        // 5. Chain: prev.effect(args), or effect(prev, args) for functions of type 'src'
        const inputSource = compiler._findInputSource(this.node.id, 'main', connections, nodes);
        const prevCode = inputSource
            ? compiler._compileNode(inputSource, path, nodes, connections)
            : 'solid(0,0,0)';

        return shaderData.type === 'src'
            ? `${nodeType}(${[prevCode, ...args].join(', ')})`
            : `${prevCode}.${nodeType}(${args.join(', ')})`;
    }
}
