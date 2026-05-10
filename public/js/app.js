// js/app.js

document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();

    // --- 1. Menu Interactions ---
    const toolsTrigger = document.getElementById('tools-trigger');
    const megaMenu = document.getElementById('mega-menu');
    const chevron = toolsTrigger.querySelector('[data-lucide="chevron-down"]');
    let hoverTimeout;

    const openMenu = () => {
        clearTimeout(hoverTimeout);
        megaMenu.classList.remove('hidden');
        chevron.style.transform = 'rotate(180deg)';
        toolsTrigger.classList.add('active-hover');
    };

    const closeMenu = () => {
        hoverTimeout = setTimeout(() => {
            megaMenu.classList.add('hidden');
            chevron.style.transform = 'rotate(0deg)';
            toolsTrigger.classList.remove('active-hover');
        }, 200); 
    };

    toolsTrigger.addEventListener('mouseenter', openMenu);
    toolsTrigger.addEventListener('mouseleave', closeMenu);
    megaMenu.addEventListener('mouseenter', openMenu);
    megaMenu.addEventListener('mouseleave', closeMenu);

    // --- 2. TOOL DISPATCHER (The Modular Magic) ---
    let activeTool = null; 
    const menuItems = document.querySelectorAll('.menu-column li[data-tool]');
    const headerTitle = document.querySelector('.hero-section h1');
    const headerSub = document.querySelector('.hero-section p');

    menuItems.forEach(item => {
        item.addEventListener('click', () => {
            const selectedTool = item.getAttribute('data-tool');
            const toolName = item.textContent.trim();
            
            // Close the menu when a tool is clicked
            closeMenu();

            // Update the UI to reflect the chosen tool
            activeTool = selectedTool;
            headerTitle.innerHTML = `${toolName} <br><span>Ready.</span>`;
            headerSub.textContent = `Drop your files below to begin processing.`;
            
            console.log(`Tool Loaded: ${activeTool}`);
        });
    });

    // --- 3. DROP ZONE HANDLER ---
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', async (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        
        const files = e.dataTransfer.files || fileInput.files;
        if (files.length === 0) return;

        if (!activeTool) {
            alert("Please select a tool from the menu first!");
            return;
        }

        try {
            // Grab the main card container so the module can inject its UI
            const workflowContainer = document.getElementById('main-workflow');
            // Grab the hero section to trigger the full-screen expansion
            const heroSection = document.querySelector('.hero-section');

            if (activeTool === 'merge-pdf') {
                const mergeModule = await import('./tools/organize/merge.js');
                
                // Expand the screen!
                heroSection.classList.add('workspace-active');
                
                // Pass both the files AND the container
                mergeModule.processMerge(files, workflowContainer); 
            } 
            else if (activeTool === 'compress-pdf') {
                const compressModule = await import('./tools/optimize/compress-pdf.js');
                
                // Expand the screen!
                heroSection.classList.add('workspace-active');

                compressModule.processCompress(files, workflowContainer);
            }
        } catch (error) {
            console.error("Error loading tool module:", error);
        }
    });

    // Handle standard click uploads identically to drops
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            const dropEvent = new Event('drop');
            // We mock the dataTransfer object so the drop listener can read it
            dropEvent.dataTransfer = { files: e.target.files };
            dropZone.dispatchEvent(dropEvent);
        }
    });
});

// Listen for the reset signal from tools to re-attach main listeners
window.addEventListener('reinit-app', () => {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    
    // Re-attach the click listener
    dropZone.addEventListener('click', () => fileInput.click());
    
    // Lucide needs to check the new HTML for icons
    lucide.createIcons();
});