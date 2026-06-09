const URL = "./my_model/";

let model, webcam, labelContainer, maxPredictions, selectedMode = null;
let uploadedPreviewImage = null;
let classificationHistory = [];

function loadHistory() {
    const stored = localStorage.getItem('bikeCarClassificationHistory');
    classificationHistory = stored ? JSON.parse(stored) : [];
    displayHistory();
}

function saveResult(predictions, imageData = null) {
    // Find the prediction with highest confidence
    let topPrediction = predictions[0];
    for (let i = 1; i < predictions.length; i++) {
        if (predictions[i].probability > topPrediction.probability) {
            topPrediction = predictions[i];
        }
    }
    
    const result = {
        className: topPrediction.className,
        confidence: Math.round(topPrediction.probability * 100),
        timestamp: new Date().toLocaleString(),
        imageData: imageData,
        allPredictions: predictions.map(p => ({
            className: p.className,
            confidence: Math.round(p.probability * 100)
        }))
    };
    
    classificationHistory.unshift(result);
    if (classificationHistory.length > 50) {
        classificationHistory.pop();
    }
    localStorage.setItem('bikeCarClassificationHistory', JSON.stringify(classificationHistory));
    displayHistory();
}

function displayHistory() {
    const historyList = document.getElementById('history-list');
    const historyEmpty = document.getElementById('history-empty');
    
    if (classificationHistory.length === 0) {
        historyList.innerHTML = '';
        historyEmpty.style.display = 'block';
    } else {
        historyEmpty.style.display = 'none';
        historyList.innerHTML = classificationHistory.map((item, idx) => `
            <div class="history-item">
                ${item.imageData ? `<img src="${item.imageData}" alt="Scanned image" class="history-thumbnail" />` : ''}
                <div class="history-content">
                    <div class="history-top">
                        <div class="history-class">${item.className}</div>
                        <div class="history-confidence">${item.confidence}%</div>
                    </div>
                    <div class="history-time">${item.timestamp}</div>
                </div>
            </div>
        `).join('');
    }
    
    // Update analytics
    updateAnalytics();
}

function updateAnalytics() {
    if (classificationHistory.length === 0) {
        document.getElementById('totalProcessed').innerText = '0';
        document.getElementById('avgConfidence').innerText = '0%';
        document.getElementById('topClass').innerText = '—';
        document.getElementById('distribution-bars').innerHTML = '';
        return;
    }

    // Total processed
    document.getElementById('totalProcessed').innerText = classificationHistory.length;

    // Average confidence
    const avgConf = Math.round(
        classificationHistory.reduce((sum, item) => sum + item.confidence, 0) / classificationHistory.length
    );
    document.getElementById('avgConfidence').innerText = `${avgConf}%`;

    // Class distribution
    const classCount = {};
    classificationHistory.forEach(item => {
        classCount[item.className] = (classCount[item.className] || 0) + 1;
    });

    // Top class (most frequent)
    const topClass = Object.keys(classCount).reduce((a, b) =>
        classCount[a] > classCount[b] ? a : b
    );
    document.getElementById('topClass').innerText = topClass;

    // Distribution bars
    const distributionBars = document.getElementById('distribution-bars');
    const totalCount = classificationHistory.length;
    
    distributionBars.innerHTML = Object.entries(classCount)
        .sort((a, b) => b[1] - a[1])
        .map(([className, count]) => {
            const percentage = Math.round((count / totalCount) * 100);
            return `
                <div class="distribution-item">
                    <div class="distribution-label-row">
                        <span class="dist-class">${className}</span>
                        <span class="dist-count">${count}</span>
                    </div>
                    <div class="distribution-bar">
                        <div class="distribution-fill" style="width: ${percentage}%"></div>
                    </div>
                    <div class="distribution-percent">${percentage}%</div>
                </div>
            `;
        })
        .join('');
}

function clearHistory() {
    if (confirm('Clear all classification history?')) {
        classificationHistory = [];
        localStorage.removeItem('bikeCarClassificationHistory');
        displayHistory();
    }
}

function chooseMode(mode) {
    selectedMode = mode;
    document.getElementById('selection-card').classList.add('hidden');
    document.getElementById('app-card').classList.remove('hidden');
    document.getElementById('webcam-ui').classList.toggle('hidden', mode !== 'webcam');
    document.getElementById('image-ui').classList.toggle('hidden', mode !== 'image');
    document.getElementById('status').innerText = mode === 'webcam'
        ? 'Webcam selected. Click Start webcam to begin.'
        : 'Image upload selected. Pick a file to classify.';
    
    if (mode === 'image') {
        setupDropZone();
    }
}

function goBackToSelection() {
    if (webcam) {
        webcam.stop();
        webcam = null;
    }
    document.getElementById('selection-card').classList.remove('hidden');
    document.getElementById('app-card').classList.add('hidden');
    document.getElementById('webcam-container').innerHTML = '';
    document.getElementById('status').innerText = 'Choose a classification mode to begin.';
    document.getElementById('startButton').disabled = false;
    document.getElementById('stopButton').disabled = true;
    selectedMode = null;
    removeDropZoneListeners();
}

function setupDropZone() {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('imageUpload');

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropZone.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            fileInput.files = files;
            handleImageUpload({ target: { files } });
        }
    });
}

function removeDropZoneListeners() {
    const dropZone = document.getElementById('dropZone');
    const clone = dropZone.cloneNode(true);
    dropZone.parentNode.replaceChild(clone, dropZone);
}

async function loadModel() {
    if (model) return;

    const modelURL = URL + "model.json";
    const metadataURL = URL + "metadata.json";
    model = await tmImage.load(modelURL, metadataURL);
    maxPredictions = model.getTotalClasses();
    labelContainer = document.getElementById("label-container");
    labelContainer.innerHTML = "";
    for (let i = 0; i < maxPredictions; i++) {
        const item = document.createElement("div");
        item.className = "prediction-item";

        const label = document.createElement("div");
        label.className = "prediction-label";
        label.innerText = "Loading...";

        const bar = document.createElement("div");
        bar.className = "prediction-bar";
        const fill = document.createElement("div");
        fill.className = "prediction-fill";
        fill.style.width = "0%";
        bar.appendChild(fill);

        const value = document.createElement("div");
        value.className = "prediction-value";
        value.innerText = "0%";

        item.appendChild(label);
        item.appendChild(bar);
        item.appendChild(value);
        labelContainer.appendChild(item);
    }
}

async function init() {
    document.getElementById('status').innerText = 'Loading model and starting webcam...';
    document.getElementById('startButton').disabled = true;
    document.getElementById('classifyButton').disabled = true;

    try {
        await loadModel();

        const flip = true;
        webcam = new tmImage.Webcam(320, 320, flip);
        await webcam.setup();
        await webcam.play();
        window.requestAnimationFrame(loop);

        const container = document.getElementById("webcam-container");
        container.innerHTML = "";
        container.appendChild(webcam.canvas);

        document.getElementById('stopButton').disabled = false;
        document.getElementById('status').innerText = 'Model loaded. Point the camera at your objects.';
    } catch (error) {
        console.error(error);
        document.getElementById('status').innerText = 'Failed to load model. Check that ./my_model/model.json exists and is reachable.';
        document.getElementById('startButton').disabled = false;
    }
}

async function loop() {
    if (!webcam) return;
    webcam.update();
    await predict(webcam.canvas);
    window.requestAnimationFrame(loop);
}

async function predict(source) {
    const prediction = await model.predict(source);
    updateLabelContainer(prediction);
}

function updateLabelContainer(prediction) {
    if (!labelContainer) return;
    for (let i = 0; i < maxPredictions; i++) {
        const item = labelContainer.childNodes[i];
        if (!item) continue;

        const label = item.querySelector('.prediction-label');
        const fill = item.querySelector('.prediction-fill');
        const value = item.querySelector('.prediction-value');

        const percent = Math.round(prediction[i].probability * 100);
        label.innerText = prediction[i].className;
        value.innerText = `${percent}%`;
        if (fill) {
            fill.style.width = `${percent}%`;
        }
    }
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    const preview = document.getElementById('upload-preview');
    preview.innerHTML = '';

    if (!file) {
        document.getElementById('classifyButton').disabled = true;
        return;
    }

    const img = document.createElement('img');
    img.alt = 'Uploaded preview';
    img.className = 'preview-image';

    const reader = new FileReader();
    reader.onload = () => {
        img.src = reader.result;
        preview.appendChild(img);
        document.getElementById('classifyButton').disabled = false;
        document.getElementById('clearUploadButton').disabled = false;
        document.getElementById('status').innerText = 'Image ready. Click Classify image to get results.';
    };
    reader.readAsDataURL(file);
}

function clearUpload() {
    const fileInput = document.getElementById('imageUpload');
    const preview = document.getElementById('upload-preview');
    fileInput.value = '';
    preview.innerHTML = '';
    document.getElementById('classifyButton').disabled = true;
    document.getElementById('clearUploadButton').disabled = true;
    document.getElementById('status').innerText = 'Upload cleared. Choose another image to classify.';
    
    // Reset classification bars
    if (labelContainer) {
        for (let i = 0; i < maxPredictions; i++) {
            const item = labelContainer.childNodes[i];
            if (item) {
                const label = item.querySelector('.prediction-label');
                const fill = item.querySelector('.prediction-fill');
                const value = item.querySelector('.prediction-value');
                if (label) label.innerText = 'Waiting...';
                if (fill) fill.style.width = '0%';
                if (value) value.innerText = '0%';
            }
        }
    }
}

async function classifyImage() {
    const fileInput = document.getElementById('imageUpload');
    const file = fileInput.files[0];
    const preview = document.querySelector('#upload-preview img');

    if (!file || !preview) {
        document.getElementById('status').innerText = 'Please choose an image before classification.';
        return;
    }

    document.getElementById('status').innerText = 'Classifying uploaded image...';
    document.getElementById('classifyButton').disabled = true;
    document.getElementById('startButton').disabled = true;

    try {
        await loadModel();
        const prediction = await model.predict(preview);
        updateLabelContainer(prediction);
        
        // Save with image data
        const imageData = preview.src;
        saveResult(prediction, imageData);
        
        document.getElementById('status').innerText = 'Upload classified. You can also use the webcam.';
    } catch (error) {
        console.error(error);
        document.getElementById('status').innerText = 'Classification failed. Make sure the model is accessible.';
    } finally {
        document.getElementById('classifyButton').disabled = false;
        if (!webcam) {
            document.getElementById('startButton').disabled = false;
        }
    }
}

function stopWebcam() {
    if (webcam) {
        webcam.stop();
        webcam = null;
    }
    const container = document.getElementById("webcam-container");
    container.innerHTML = '<div class="message">Webcam stopped.</div>';
    document.getElementById('status').innerText = 'Webcam stopped. Refresh or click Start to restart.';
    document.getElementById('stopButton').disabled = true;
    document.getElementById('startButton').disabled = false;
}

// Initialize history on page load
loadHistory();
