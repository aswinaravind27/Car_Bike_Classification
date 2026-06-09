# 🚴‍♂️ Bike Car Classifier

An instant browser app that identifies bikes and cars using machine learning. It runs completely on your device using TensorFlow.js with your webcam or uploaded photos.

## ✨ Features
* **Webcam & Uploads**: Classify items live or drop in a photo.
* **Progress Bars**: Visual confidence tracking for each object.
* **History Log**: Keeps a list of your recent scans on your device.
* **Voice Alerts**: Optional audio voice output for matches.

## 📁 Project Folder Structure
Make sure your files match this exact setup:
```text
├── index.html        # Web page structure
├── style.css         # Visual styling & layout
├── script.js         # Machine learning logic
└── my_model/         # Teachable Machine folder
    ├── model.json    # Model weights config
    └── metadata.json # Class labels
```

## 🚀 How to Run Locally

Because of browser security rules, you must run this project through a local web server to read the model files.

1. Create a folder named `my_model` and put your exported Teachable Machine files inside it.
2. Open the project folder in **VS Code**.
3. Install the **Live Server** extension and click **Go Live** at the bottom right.
4. Grant the browser camera permissions when prompted.
