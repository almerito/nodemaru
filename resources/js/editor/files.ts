/** Files chosen by the user. They stay in this browser: a patch only has their id and name. */
const open = () => new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('nodemaru', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const database = await open();
    try {
        return await new Promise<T>((resolve, reject) => {
            const request = action(database.transaction('files', mode).objectStore('files'));
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        database.close();
    }
}

export const saveFile = (id: string, file: File) => run('readwrite', store => store.put(file, id));
export const loadFile = (id: string) => run<File | undefined>('readonly', store => store.get(id));
