declare module 'nodegraph-js' {
    export interface Slot {
        id: string;
        type: 'input' | 'output';
        group: string | null;
        node: GraphNode;
        connections: Set<Connection>;
    }
    export interface GraphNode {
        id: string;
        position: { x: number; y: number };
        element: HTMLElement;
        bodyElement: HTMLElement;
        getInput(id: string): Slot | undefined;
        getOutput(id: string): Slot | undefined;
        getBounds(): { x: number; y: number; width: number; height: number };
        moveTo(x: number, y: number): void;
        _updateConnections(): void;
    }
    export interface Connection {
        id: string;
        outputSlot: Slot;
        inputSlot: Slot;
        pathElement: SVGPathElement;
    }
    export class NodeGraph {
        constructor(container: HTMLElement, options?: Record<string, unknown>);
        nodes: Map<string, GraphNode>;
        connections: Map<string, Connection>;
        container: HTMLElement;
        lastMousePos?: { x: number; y: number };
        clipboard: { copy(): boolean; cut(): boolean; paste(): boolean; duplicate(): boolean; hasData(): boolean };
        selection: {
            selectedNodes: Set<GraphNode>;
            clearSelection(): void;
            addToSelection(node: GraphNode): void;
            deleteSelected(): void;
            selectAll(): void;
        };
        contextMenu: { addItem(menu: string, item: Record<string, unknown>): void; removeItem(menu: string, id: string): void };
        viewport: {
            scale: number;
            panX: number;
            panY: number;
            setPan(x: number, y: number): void;
            screenToGraph(x: number, y: number): { x: number; y: number };
        };
        addNode(config: Record<string, unknown>): GraphNode;
        removeNode(id: string): void;
        connect(output: Slot, input: Slot, style?: Record<string, unknown>, id?: string): Connection | null;
        disconnect(id: string): void;
        clear(): void;
        arrange(): void;
        fitView(): void;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        on(event: string, listener: (detail: any) => void): void;
    }
}
declare module 'nodegraph-js/style.css';
