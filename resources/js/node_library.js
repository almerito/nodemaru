let request = null;

/** Categories with their nodes, as shown in the node selector. Loaded once. */
export function fetchNodeCategories() {
    request ??= fetch('/nodes', { headers: { 'Accept': 'application/json' } })
        .then(response => {
            if (!response.ok) throw new Error(`Failed to load the node library (${response.status})`);
            return response.json();
        })
        .catch(error => {
            request = null; // Try again next time
            throw error;
        });
    return request;
}

/** Map: name of the node => { shader, color } */
export async function fetchNodeDefinitions() {
    const definitions = new Map();
    for (const category of await fetchNodeCategories()) {
        const shaders = [
            ...(category.orphan_shaders || []),
            ...(category.subcategories || []).flatMap(subcategory => subcategory.shaders || [])
        ];
        shaders.forEach(shader => definitions.set(shader.name, { shader, color: category.color }));
    }
    return definitions;
}
