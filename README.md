# 🏎️ Hill Gesture Racing

![Game Screenshot](https://via.placeholder.com/800x400?text=Hill+Gesture+Racing+Gameplay)

**Hill Gesture Racing** is a web-based, cartoon-style hill climb racing game controlled entirely by **Hand Gestures**.

Run on **Flask** and powered by **Google MediaPipe**, this game uses your webcam to track your hand in real-time. Open your palm to floor the gas, or close your fist to hit the brakes!

## 🌟 Features

*   **Hand Control**: Control the car throttle with your fingers (0-5).
*   **Physics Engine**: Custom 2D physics with suspension, friction, and gravity.
*   **Endless Terrain**: Procedurally generated hills that get harder as you level up.
*   **immersive Visuals**: Parallax scrolling backgrounds, sprite-based vehicles, and dynamic day/night skies.
*   **Responsive UI**: Optimized for full-screen gameplay.

## 🕹️ How to Play

1.  **Start the Camera**: Click the "Enable Gensture Cam" button in the bottom-left corner.
2.  **Wait for AI**: Once your hand is detected (Status: **TRACKING**), you can drive.
3.  **Controls**:

| Gesture | Action | In-Game Speed |
| :--- | :--- | :--- |
| **✋ Open Hand (5 Fingers)** | **Full Gas** | Max Speed |
| **🖖 4 Fingers** | **Fast** | 80% Power |
| **🖐️ 3 Fingers** | **Cruise** | 60% Power |
| **✌️ 2 Fingers** | **Slow** | 40% Power |
| **☝️ 1 Finger** | **Crawl** | 20% Power |
| **✊ Fist (0 Fingers)** | **Brake** | Stop / Slow Down |

## 🚀 Installation & Setup

### Prerequisites
*   Python 3.8+
*   Webcam

### 1. Clone the Repository
```bash
git clone https://github.com/yourusername/hill-gesture-racing.git
cd hill-gesture-racing
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the Game
```bash
python app.py
```

### 4. Play!
Open your browser to: `http://localhost:5000`

## 🛠️ Technology Stack

*   **Frontend**: HTML5 Canvas, JavaScript (Game Loop), CSS3 (UI Overlay)
*   **AI/CV**: Google MediaPipe Hands (Client-side JS)
*   **Backend**: Flask (Python) - Serves static assets
*   **Visuals**: Custom Vector Assets

## 📂 Project Structure

```
hill-gesture-racing/
├── app.py              # Flask Entry Point
├── requirements.txt    # Python Dependencies
├── static/
│   ├── game.js         # Core Game Engine & AI Logic
│   ├── style.css       # UI Styling
│   └── assets/         # Sprites (Car, Wheel, Sky, Hills)
└── templates/
    └── game.html       # Main Game View
```

## 🤝 Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## 📄 License

[MIT](https://choosealicense.com/licenses/mit/)
