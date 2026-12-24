/**
 * Reusable Infinite Scroll Helper
 * @param {HTMLElement} listContainer - The element containing the list items
 * @param {HTMLElement} scrollContainer - The element that is scrollable (often the modal body)
 * @param {HTMLElement} loadingElement - The loader element to show/hide
 * @param {string} apiUrl - The URL to fetch data from (Laravel pagination)
 * @param {function} renderItem - Callback to render a single item (returns HTML string)
 * @param {object} options - { params: extra query params, emptyHtml: shown when there are no items }
 * @returns {function} Cleanup: stops listening and loading. Call it before setting up the same list again.
 */
export function setupInfiniteScroll(listContainer, scrollContainer, loadingElement, apiUrl, renderItem, options = {}) {
    const controller = new AbortController();
    const { signal } = controller;
    let currentPage = 1;
    let isLoading = false;
    let hasMore = true;

    const isNearBottom = () =>
        scrollContainer.scrollTop + scrollContainer.clientHeight >= scrollContainer.scrollHeight - 50;

    const append = (html) => {
        const template = document.createElement('template');
        template.innerHTML = html;
        // Keep the loader last, if it is inside the list
        const before = loadingElement?.parentNode === listContainer ? loadingElement : null;
        listContainer.insertBefore(template.content, before);
    };

    const loadData = async () => {
        if (isLoading || !hasMore || signal.aborted) return;
        isLoading = true;
        if (loadingElement) loadingElement.style.display = 'block';

        try {
            const url = new URL(apiUrl, window.location.origin);
            url.searchParams.set('page', currentPage);
            Object.entries(options.params || {}).forEach(([key, value]) => url.searchParams.set(key, value));

            const response = await fetch(url, {
                headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' },
                signal
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const page = await response.json();

            page.data.forEach(item => append(renderItem(item)));
            if (currentPage === 1 && page.data.length === 0 && options.emptyHtml) append(options.emptyHtml);
            hasMore = page.data.length > 0 && page.next_page_url !== null;
            currentPage++;
        } catch (error) {
            if (signal.aborted) return;
            console.error('Error loading data:', error);
            hasMore = false;
        } finally {
            isLoading = false;
            if (loadingElement && !signal.aborted) loadingElement.style.display = 'none';
        }

        // The first pages may not fill the container: without a scrollbar there is no scroll event
        if (scrollContainer.clientHeight > 0 && isNearBottom()) loadData();
    };

    scrollContainer.addEventListener('scroll', () => {
        if (isNearBottom()) loadData();
    }, { signal });

    loadData();

    return () => controller.abort();
}
