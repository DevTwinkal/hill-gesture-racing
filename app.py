"""
Hill Gesture Racing - Simple Flask Backend
==========================================
Serves the game UI. Camera and hand detection are handled in the browser.
"""

from flask import Flask, render_template, jsonify
from flask_cors import CORS


# Initialize Flask app
app = Flask(__name__)
CORS(app)


@app.route('/')
def index():
    """Serve the main game page."""
    return render_template('game.html')


@app.route('/health')
def health_check():
    """Health check endpoint."""
    return jsonify({
        'status': 'ok',
        'message': 'Camera is handled in browser'
    })


if __name__ == '__main__':
    print("\n" + "=" * 60)
    print("  HILL GESTURE RACING - Hand Controlled Racing Game")
    print("=" * 60)
    print("\n  Server started!")
    print("\n  Open your browser to: http://localhost:5000")
    print("\n  IMPORTANT: Click 'Enable' button to start camera")
    print("\n  Hand Gesture Controls:")
    print("    ✋ Open Palm (5 fingers) → Maximum Speed")
    print("    🖖 4 fingers → Fast Speed")
    print("    🖐️ 3 fingers → Medium Speed")
    print("    ✌️ 2 fingers → Slow Speed")
    print("    ☝️ 1 finger → Very Slow")
    print("    ✊ Fist (0 fingers) → BRAKE")
    print("\n  Press Ctrl+C to stop the server")
    print("=" * 60 + "\n")
    
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=False,
        threaded=True
    )
