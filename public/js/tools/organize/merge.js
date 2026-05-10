// js/tools/organize/merge.js

let originalDropZoneHTML = ""; 

export function processMerge(files, container) {
    const validFiles = Array.from(files).filter(f => f.type === 'application/pdf');
    if (validFiles.length < 2) {
        alert("Please upload at least 2 PDF files to merge.");
        document.querySelector('.hero-section').classList.remove('workspace-active');
        return;
    }

    if (!originalDropZoneHTML) {
        originalDropZoneHTML = container.innerHTML;
    }

    // Master file storage
    let fileMap = new Map();
    validFiles.forEach((file, index) => {
        const id = `pdf-${Date.now()}-${index}`;
        fileMap.set(id, file);
    });

    // Inject Full-Page Workspace
    container.innerHTML = `
        <div class="workspace-container">
            <div class="workspace-header">
                <h3>Merge PDF</h3>
                <div class="action-bar">
                    <button class="btn-secondary" id="cancel-merge">Cancel</button>
                    <button class="btn-primary" id="confirm-merge">Merge Files</button>
                </div>
            </div>
            
            <div style="position: relative; min-height: 400px;">
                <div class="file-grid" id="sortable-grid">
                    ${generateCardsHTML(fileMap)}
                </div>
                
                <div class="floating-actions">
                    <button class="fab danger" id="add-more-btn" title="Add more files">
                        <i data-lucide="plus"></i>
                    </button>
                    <button class="fab light" id="sort-az-btn" title="Sort A-Z">
                        <i data-lucide="arrow-down-a-z"></i>
                    </button>
                </div>
            </div>
        </div>
        <input type="file" id="add-more-input" multiple accept="application/pdf" hidden>
    `;

    lucide.createIcons();
    renderThumbnails(fileMap);
    setupDragAndDropGrid();

    // 1. CANCEL LOGIC
    document.getElementById('cancel-merge').addEventListener('click', () => {
        resetToMainUI(container);
    });

    // 2. MERGE LOGIC
    document.getElementById('confirm-merge').addEventListener('click', async () => {
        await executeMerge(fileMap, container);
    });

    // 3. ADD MORE FILES LOGIC (Fixed)
    const addMoreInput = document.getElementById('add-more-input');
    document.getElementById('add-more-btn').addEventListener('click', () => addMoreInput.click());

    addMoreInput.addEventListener('change', async (e) => {
        const newFiles = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
        if (newFiles.length === 0) return;

        const grid = document.getElementById('sortable-grid');
        const newMap = new Map();

        newFiles.forEach((file, index) => {
            const id = `pdf-added-${Date.now()}-${index}`;
            fileMap.set(id, file); 
            newMap.set(id, file);  
        });

        grid.insertAdjacentHTML('beforeend', generateCardsHTML(newMap));
        lucide.createIcons();
        setupDragAndDropGrid(); // Re-init physics for new elements
        await renderThumbnails(newMap);
        
        e.target.value = ''; 
    });

    // A-Z Sort
    document.getElementById('sort-az-btn').addEventListener('click', () => {
        const grid = document.getElementById('sortable-grid');
        const cards = Array.from(grid.querySelectorAll('.file-card'));
        cards.sort((a, b) => {
            const nameA = a.querySelector('h5').innerText.toLowerCase();
            const nameB = b.querySelector('h5').innerText.toLowerCase();
            return nameA.localeCompare(nameB);
        });
        cards.forEach(card => grid.appendChild(card));
    });
}

// Helper: Reset UI to Home
function resetToMainUI(container) {
    container.innerHTML = originalDropZoneHTML;
    document.querySelector('.hero-section').classList.remove('workspace-active');
    lucide.createIcons();
    // Dispatch custom event to app.js to re-attach drag/drop listeners
    window.dispatchEvent(new Event('reinit-app'));
}

function generateCardsHTML(mapObj) {
    return Array.from(mapObj.entries()).map(([id, file]) => `
        <div class="file-card hover-lift" draggable="true" data-id="${id}">
            <div class="thumbnail-container" id="thumb-container-${id}">
                <div class="thumbnail-skeleton"></div> 
            </div>
            <h5 title="${file.name}">${file.name}</h5>
        </div>
    `).join('');
}

async function renderThumbnails(mapObj) {
    for (const [id, file] of mapObj.entries()) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({data: arrayBuffer}).promise;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({scale: 0.4}); 
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({ canvasContext: context, viewport: viewport }).promise;
            
            const thumbContainer = document.getElementById(`thumb-container-${id}`);
            if (thumbContainer) {
                thumbContainer.innerHTML = ''; 
                thumbContainer.appendChild(canvas);
            }
        } catch (e) {
            console.error("Thumb error", e);
        }
    }
}

function setupDragAndDropGrid() {
    const grid = document.getElementById('sortable-grid');
    let draggedItem = null;

    grid.addEventListener('dragstart', (e) => {
        draggedItem = e.target.closest('.file-card');
        if(draggedItem) setTimeout(() => draggedItem.classList.add('dragging'), 0);
    });

    grid.addEventListener('dragend', (e) => {
        if(draggedItem) {
            draggedItem.classList.remove('dragging');
            draggedItem = null;
        }
    });

    grid.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (!draggedItem) return;
        const afterElement = getDragAfterElement(grid, e.clientX, e.clientY);
        if (afterElement == null) {
            grid.appendChild(draggedItem);
        } else {
            grid.insertBefore(draggedItem, afterElement);
        }
    });
}

function getDragAfterElement(container, x, y) {
    const draggableElements = [...container.querySelectorAll('.file-card:not(.dragging)')];
    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const centerX = box.left + box.width / 2;
        const centerY = box.top + box.height / 2;
        const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
        if (distance < closest.distance) return { offset: distance, element: child };
        else return closest;
    }, { distance: Number.POSITIVE_INFINITY }).element;
}

async function executeMerge(fileMap, container) {
    if (!document.getElementById('portalflow-overlay')) {
        document.body.insertAdjacentHTML('beforeend', `
            <div class="portalflow-loader-overlay" id="portalflow-overlay">
                <div class="loader-content">
                    <h2 class="loader-logo">Portal<span>Flow</span></h2>
                    <div class="progress-track"><div class="progress-fill" id="loader-progress"></div></div>
                    <p class="loader-text" id="loader-status">Initializing...</p>
                </div>
            </div>
        `);
    }

    const overlay = document.getElementById('portalflow-overlay');
    const progressBar = document.getElementById('loader-progress');
    const statusText = document.getElementById('loader-status');
    
    progressBar.style.width = '0%';
    overlay.classList.add('active');

    let currentProgress = 0;
    const progressInterval = setInterval(() => {
        if (currentProgress < 90) {
            currentProgress += 5;
            progressBar.style.width = `${currentProgress}%`;
        }
    }, 400);

    try {
        const { PDFDocument } = window.PDFLib;
        const mergedPdf = await PDFDocument.create();
        const finalOrderIds = Array.from(document.querySelectorAll('.file-card')).map(card => card.getAttribute('data-id'));

        statusText.innerText = "Processing order...";
        for (const id of finalOrderIds) {
            const file = fileMap.get(id);
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await PDFDocument.load(arrayBuffer);
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach(p => mergedPdf.addPage(p));
        }

        statusText.innerText = "Finalizing PDF...";
        const mergedPdfBytes = await mergedPdf.save();
        
        clearInterval(progressInterval);
        progressBar.style.width = '100%';
        statusText.innerText = "Download Ready!";

        setTimeout(() => {
            const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'Merged_PortalFlow.pdf';
            a.click();
            
            setTimeout(() => {
                resetToMainUI(container);
                overlay.classList.remove('active');
            }, 1000);
        }, 800);

    } catch (error) {
        console.error(error);
        overlay.classList.remove('active');
        alert("Merge failed. Please try again.");
    }
}