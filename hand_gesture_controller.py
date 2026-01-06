"""
Hand Gesture Controller Module
===============================
Uses MediaPipe Hands for real-time hand landmark detection and finger counting.

MediaPipe Hands Landmarks (21 points per hand):
- 0: WRIST
- 1-4: THUMB (CMC, MCP, IP, TIP)
- 5-8: INDEX FINGER (MCP, PIP, DIP, TIP)
- 9-12: MIDDLE FINGER (MCP, PIP, DIP, TIP)
- 13-16: RING FINGER (MCP, PIP, DIP, TIP)
- 17-20: PINKY (MCP, PIP, DIP, TIP)

Finger Counting Algorithm:
- For fingers (index, middle, ring, pinky): Compare TIP.y with PIP.y
  - If TIP.y < PIP.y (image coordinates), finger is EXTENDED
- For thumb: Compare TIP.x with IP.x, accounting for hand orientation
"""

import cv2
import mediapipe as mp
import numpy as np


class HandGestureController:
    """
    Real-time hand gesture detection using MediaPipe Hands.
    Detects finger states and counts open fingers for game control.
    """
    
    # Landmark indices for fingertips
    FINGER_TIPS = [4, 8, 12, 16, 20]  # Thumb, Index, Middle, Ring, Pinky
    
    # Landmark indices for finger PIPs (second joint from tip)
    FINGER_PIPS = [2, 6, 10, 14, 18]  # Used for comparison
    
    def __init__(self, 
                 max_num_hands: int = 1,
                 min_detection_confidence: float = 0.7,
                 min_tracking_confidence: float = 0.5):
        """
        Initialize the hand gesture controller.
        
        Args:
            max_num_hands: Maximum number of hands to detect
            min_detection_confidence: Minimum confidence for hand detection
            min_tracking_confidence: Minimum confidence for hand tracking
        """
        self.mp_hands = mp.solutions.hands
        self.mp_drawing = mp.solutions.drawing_utils
        self.mp_drawing_styles = mp.solutions.drawing_styles
        
        self.hands = self.mp_hands.Hands(
            static_image_mode=False,
            max_num_hands=max_num_hands,
            min_detection_confidence=min_detection_confidence,
            min_tracking_confidence=min_tracking_confidence
        )
        
        self.finger_count = 0
        self.hand_detected = False
        self.landmarks = None
        self.handedness = None  # 'Left' or 'Right'
        
        # Smoothing buffer for stability
        self.finger_history = []
        self.history_size = 5
        
    def process_frame(self, frame: np.ndarray) -> tuple:
        """
        Process a video frame and detect hand gestures.
        
        Args:
            frame: BGR image from OpenCV
            
        Returns:
            tuple: (processed_frame, finger_count, hand_detected)
        """
        # Convert BGR to RGB for MediaPipe
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        rgb_frame.flags.writeable = False
        
        # Process the frame
        results = self.hands.process(rgb_frame)
        
        rgb_frame.flags.writeable = True
        frame = cv2.cvtColor(rgb_frame, cv2.COLOR_RGB2BGR)
        
        self.hand_detected = False
        self.finger_count = 0
        
        if results.multi_hand_landmarks and results.multi_handedness:
            self.hand_detected = True
            
            # Get first detected hand
            hand_landmarks = results.multi_hand_landmarks[0]
            self.handedness = results.multi_handedness[0].classification[0].label
            self.landmarks = hand_landmarks.landmark
            
            # Count fingers
            self.finger_count = self._count_fingers()
            
            # Apply temporal smoothing
            self.finger_count = self._smooth_finger_count(self.finger_count)
            
            # Draw landmarks on frame
            self.mp_drawing.draw_landmarks(
                frame,
                hand_landmarks,
                self.mp_hands.HAND_CONNECTIONS,
                self.mp_drawing_styles.get_default_hand_landmarks_style(),
                self.mp_drawing_styles.get_default_hand_connections_style()
            )
            
            # Draw finger count on frame
            self._draw_info(frame)
            
        else:
            # No hand detected - clear history for fresh start
            self.finger_history.clear()
            self._draw_no_hand(frame)
            
        return frame, self.finger_count, self.hand_detected
    
    def _count_fingers(self) -> int:
        """
        Count the number of extended fingers using landmark positions.
        
        Returns:
            int: Number of fingers extended (0-5)
        """
        if self.landmarks is None:
            return 0
            
        fingers_up = 0
        
        # Thumb detection (special case - horizontal comparison)
        # For right hand: thumb tip should be to the RIGHT of IP joint
        # For left hand: thumb tip should be to the LEFT of IP joint
        thumb_tip = self.landmarks[4]
        thumb_ip = self.landmarks[3]
        
        if self.handedness == 'Right':
            # In mirrored view, right hand thumb extends left
            if thumb_tip.x < thumb_ip.x:
                fingers_up += 1
        else:
            # Left hand thumb extends right
            if thumb_tip.x > thumb_ip.x:
                fingers_up += 1
        
        # Other fingers (index, middle, ring, pinky)
        # Compare TIP.y with PIP.y (in image coords, lower y = higher position)
        for tip_idx, pip_idx in zip([8, 12, 16, 20], [6, 10, 14, 18]):
            tip = self.landmarks[tip_idx]
            pip = self.landmarks[pip_idx]
            
            if tip.y < pip.y:
                fingers_up += 1
                
        return fingers_up
    
    def _smooth_finger_count(self, current_count: int) -> int:
        """
        Apply temporal smoothing to reduce jitter in finger detection.
        
        Args:
            current_count: Current frame's finger count
            
        Returns:
            int: Smoothed finger count
        """
        self.finger_history.append(current_count)
        
        if len(self.finger_history) > self.history_size:
            self.finger_history.pop(0)
            
        # Return the mode (most frequent value) for stability
        if self.finger_history:
            return max(set(self.finger_history), key=self.finger_history.count)
        return current_count
    
    def _draw_info(self, frame: np.ndarray) -> None:
        """Draw gesture information overlay on frame."""
        h, w = frame.shape[:2]
        
        # Gesture text
        gesture_text = self._get_gesture_name()
        
        # Draw background rectangle
        cv2.rectangle(frame, (10, 10), (300, 90), (0, 0, 0), -1)
        cv2.rectangle(frame, (10, 10), (300, 90), (0, 255, 0), 2)
        
        # Draw text
        cv2.putText(frame, f"Fingers: {self.finger_count}", 
                    (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 0), 2)
        cv2.putText(frame, f"Gesture: {gesture_text}", 
                    (20, 75), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
                    
    def _draw_no_hand(self, frame: np.ndarray) -> None:
        """Draw 'no hand detected' overlay."""
        cv2.rectangle(frame, (10, 10), (300, 60), (0, 0, 0), -1)
        cv2.rectangle(frame, (10, 10), (300, 60), (0, 0, 255), 2)
        cv2.putText(frame, "No hand detected", 
                    (20, 45), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2)
    
    def _get_gesture_name(self) -> str:
        """Get human-readable gesture name based on finger count."""
        gestures = {
            0: "FIST (Brake)",
            1: "ONE (Slow)",
            2: "TWO (Slow)",
            3: "THREE (Medium)",
            4: "FOUR (Medium)",
            5: "OPEN PALM (Max Speed)"
        }
        return gestures.get(self.finger_count, "Unknown")
    
    def get_gesture_data(self) -> dict:
        """
        Get current gesture data as dictionary.
        
        Returns:
            dict: Gesture information including finger count, detection status, etc.
        """
        return {
            'finger_count': self.finger_count,
            'hand_detected': self.hand_detected,
            'gesture': self._get_gesture_name(),
            'handedness': self.handedness if self.hand_detected else None
        }
    
    def release(self) -> None:
        """Release MediaPipe resources."""
        self.hands.close()


# Test the module standalone
if __name__ == "__main__":
    cap = cv2.VideoCapture(0)
    controller = HandGestureController()
    
    print("Hand Gesture Controller Test")
    print("Press 'q' to quit")
    
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break
            
        # Flip for mirror effect
        frame = cv2.flip(frame, 1)
        
        # Process frame
        frame, finger_count, hand_detected = controller.process_frame(frame)
        
        cv2.imshow('Hand Gesture Test', frame)
        
        if cv2.waitKey(1) & 0xFF == ord('q'):
            break
            
    cap.release()
    cv2.destroyAllWindows()
    controller.release()
