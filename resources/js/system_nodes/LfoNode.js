import BaseNode from './BaseNode.js';
import { attachLiveValue } from './liveValue.js';

export default class LfoNode extends BaseNode {

    /**
     * Render the node body with a live value display
     */
    renderNodeBody(container) {
        delete this.node.data.valueLabel; // Left in patches saved by older versions
        attachLiveValue(this.node, container, { range: false });
    }

    // LFO relies on standard inspector, no custom UI body needed usually

    compile(compiler, connections, nodes, globalSettings) {
        const freq = this.getParamVal('frequency', 1);
        const measure = this.getParamVal('measure', 'hz');
        let rangeArr = this.getParamVal('range', [-1, 1]);

        // Robust range parsing: handle strings, comma-separated, etc.
        if (typeof rangeArr === 'string') {
            try {
                rangeArr = JSON.parse(rangeArr);
            } catch (e) {
                // Try comma-separated
                rangeArr = rangeArr.split(',').map(v => parseFloat(v.trim()));
            }
        }
        if (!Array.isArray(rangeArr) || rangeArr.length < 2) {
            rangeArr = [-1, 1];
        }
        const min = parseFloat(rangeArr[0]);
        const max = parseFloat(rangeArr[1]);
        const curve = this.getParamVal('curve', 'sine');
        const width = this.getParamVal('pulse_width', 0.5);

        // Phase calculation
        let phaseCalc = `time * ${freq}`; // hz
        if (measure === 'seconds') phaseCalc = `time / ${freq}`;
        else if (measure === 'frames') phaseCalc = `time * (bpm / 60) * ${freq}`;
        else if (measure === 'beats') phaseCalc = `time * (bpm / 60) / ${freq}`;

        // Waveform
        let waveFunc;
        if (curve === 'square') waveFunc = `(Math.sin(${phaseCalc} * Math.PI * 2) > 0 ? 1 : -1)`;
        else if (curve === 'sawtooth') waveFunc = `(2 * ((${phaseCalc}) - Math.floor(${phaseCalc} + 0.5)))`;
        else if (curve === 'triangle') waveFunc = `(2 * Math.abs(2 * ((${phaseCalc}) - Math.floor(${phaseCalc} + 0.5))) - 1)`;
        else if (curve === 'pulse') waveFunc = `((Math.sin(${phaseCalc} * Math.PI * 2) > Math.cos(${width} * Math.PI)) ? 1 : -1)`;
        else if (curve === 's&h') waveFunc = `(function(t) { const i = Math.floor(t); const h = Math.sin(i) * 43758.5453; return (h - Math.floor(h)) * 2 - 1; })(${phaseCalc})`;
        else if (curve === 'random') waveFunc = `(function(t) { const i = Math.floor(t); const f = t - i; let h = Math.sin(i) * 43758.5453; let r1 = h - Math.floor(h); h = Math.sin(i + 1) * 43758.5453; let r2 = h - Math.floor(h); const u = f * f * (3 - 2 * f); return (r1 + (r2 - r1) * u) * 2 - 1; })(${phaseCalc})`;
        else if (curve === 'sync') waveFunc = `(function(t) { const beatPos = t - Math.floor(t); return beatPos * 2 - 1; })(${phaseCalc})`;
        else waveFunc = `Math.sin(${phaseCalc} * Math.PI * 2)`; // sine

        const funcBody = `
            const wave = ${waveFunc};
            const norm = (wave + 1) / 2;
            return ${min} + norm * (${max} - ${min});
        `;

        return `window.${this.getVarName(compiler)} = () => { ${funcBody} };\n`;
    }
}
