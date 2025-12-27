document.addEventListener('DOMContentLoaded', async () => {
    const startBtn = document.getElementById('startBtn');
    const extractBtn = document.getElementById('extractBtn');
    const statusMsg = document.getElementById('statusMsg');
    const output = document.getElementById('output');

    let isSelecting = false;

    // Check current status when popup opens
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
        chrome.tabs.sendMessage(tab.id, { action: 'getStatus' }, (response) => {
            if (chrome.runtime.lastError) return;
            if (response) {
                isSelecting = response.isSelecting;
                if (response.hasSelection) {
                    extractBtn.disabled = false;
                    statusMsg.textContent = "Element selected! Click Extract.";
                }
                updateUI();
            }
        });
    }

    startBtn.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        chrome.tabs.sendMessage(tab.id, { action: 'toggleSelection' }, (response) => {
            if (chrome.runtime.lastError) {
                statusMsg.textContent = "Error: Please refresh the page.";
                return;
            }

            isSelecting = response.isSelecting;
            updateUI();
        });
    });

    extractBtn.addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        chrome.tabs.sendMessage(tab.id, { action: 'extract' }, (response) => {
            if (response && response.data) {
                const yamlStr = toYaml(response.data);
                output.textContent = yamlStr;
                Prism.highlightElement(output);
                statusMsg.textContent = "Extraction complete!";
            } else if (response && response.error) {
                statusMsg.textContent = response.error;
            }
        });
    });

    // Listen for messages from content script
    chrome.runtime.onMessage.addListener((message) => {
        if (message.action === 'elementSelected') {
            extractBtn.disabled = false;
            statusMsg.textContent = "Element selected! Click Extract.";
        } else if (message.action === 'selectionCanceled') {
            isSelecting = false;
            updateUI();
        }
    });

    function toYaml(obj, indent = 0, isArrayItem = false) {
        const spaces = '  '.repeat(indent);
        if (Array.isArray(obj)) {
            if (obj.length === 0) return '[]';
            const arraySpaces = '  '.repeat(Math.max(0, indent - 1));
            return obj.map(item => {
                const itemYaml = toYaml(item, indent, true);
                return `\n${arraySpaces}- ${itemYaml}`;
            }).join('');
        } else if (typeof obj === 'object' && obj !== null) {
            const entries = Object.entries(obj);
            if (entries.length === 0) return '{}';
            return entries.map(([key, value], index) => {
                const isComplexValue = (typeof value === 'object' && value !== null && Object.keys(value).length > 0) ||
                    (Array.isArray(value) && value.length > 0) ||
                    (typeof value === 'string' && value.includes('\n'));
                const formattedValue = toYaml(value, indent + 1);
                const line = `${key}:${isComplexValue ? '' : ' '}${formattedValue}`;
                if (index === 0 && isArrayItem) {
                    return line;
                }
                return `\n${spaces}${line}`;
            }).join('');
        } else if (typeof obj === 'string') {
            if (obj.includes('\n')) {
                return '|' + obj.split('\n').map(line => `\n${'  '.repeat(indent + 1)}${line}`).join('');
            }
            if (obj.length === 0) return '""';
            return `"${obj.replace(/"/g, '\\"')}"`;
        }
        return String(obj);
    }

    function updateUI() {
        if (isSelecting) {
            startBtn.textContent = "Cancel Selection";
            startBtn.classList.add('active');
            statusMsg.textContent = "Hover and click an element on the page.";
        } else {
            startBtn.textContent = "Start Selection";
            startBtn.classList.remove('active');
            statusMsg.textContent = "Click Start to begin selection.";
            extractBtn.disabled = true;
        }
    }
});
