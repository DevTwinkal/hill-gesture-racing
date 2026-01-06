"""
Speed Logic Module
==================
Converts hand gesture finger count to game speed with smooth transitions.

Gesture-to-Speed Mapping:
- 5 fingers (open palm) → 100% speed (maximum acceleration)
- 4 fingers → 80% speed
- 3 fingers → 60% speed  
- 2 fingers → 40% speed
- 1 finger → 20% speed
- 0 fingers (fist) → 0% speed (brake)
- No hand → Idle state (gradual deceleration)

Smoothing Algorithm:
Uses exponential moving average (EMA) to prevent abrupt speed changes.
smoothed_speed = alpha * target_speed + (1 - alpha) * previous_speed
"""

import time
from typing import Optional


class SpeedController:
    """
    Manages speed calculation from gesture input with smooth transitions.
    """
    
    # Speed mapping: finger_count -> target_speed (0-100)
    SPEED_MAP = {
        0: 0,    # Fist - Brake
        1: 20,   # Slow
        2: 40,   # Slow
        3: 60,   # Medium
        4: 80,   # Medium-Fast
        5: 100   # Maximum
    }
    
    def __init__(self, 
                 smoothing_factor: float = 0.15,
                 idle_decay_rate: float = 0.02,
                 brake_decay_rate: float = 0.25):
        """
        Initialize speed controller.
        
        Args:
            smoothing_factor: EMA alpha for smooth transitions (0-1, higher = faster response)
            idle_decay_rate: Speed decay rate when no hand detected
            brake_decay_rate: Speed decay rate when brake gesture (fist) detected
        """
        self.smoothing_factor = smoothing_factor
        self.idle_decay_rate = idle_decay_rate
        self.brake_decay_rate = brake_decay_rate
        
        self.current_speed = 0.0
        self.target_speed = 0.0
        self.is_idle = True
        self.is_braking = False
        
        self.last_update_time = time.time()
        
        # Stats for debugging/display
        self.acceleration_state = "IDLE"
        
    def update(self, finger_count: int, hand_detected: bool) -> float:
        """
        Update speed based on gesture input.
        
        Args:
            finger_count: Number of fingers detected (0-5)
            hand_detected: Whether a hand is currently detected
            
        Returns:
            float: Current smoothed speed (0-100)
        """
        current_time = time.time()
        delta_time = current_time - self.last_update_time
        self.last_update_time = current_time
        
        if not hand_detected:
            # No hand - gradual deceleration (idle state)
            self.is_idle = True
            self.is_braking = False
            self.target_speed = 0
            self.acceleration_state = "IDLE"
            
            # Slow decay when idle
            self.current_speed = max(0, self.current_speed - (self.idle_decay_rate * 100 * delta_time))
            
        elif finger_count == 0:
            # Fist detected - apply brake
            self.is_idle = False
            self.is_braking = True
            self.target_speed = 0
            self.acceleration_state = "BRAKING"
            
            # Fast decay when braking
            self.current_speed = max(0, self.current_speed * (1 - self.brake_decay_rate))
            
        else:
            # Active gesture - accelerate/maintain speed
            self.is_idle = False
            self.is_braking = False
            self.target_speed = self.SPEED_MAP.get(finger_count, 0)
            
            # Determine acceleration state
            if self.target_speed > self.current_speed:
                self.acceleration_state = "ACCELERATING"
            elif self.target_speed < self.current_speed:
                self.acceleration_state = "DECELERATING"
            else:
                self.acceleration_state = "CRUISING"
            
            # Smooth transition using EMA
            self.current_speed = (
                self.smoothing_factor * self.target_speed + 
                (1 - self.smoothing_factor) * self.current_speed
            )
        
        # Clamp speed to valid range
        self.current_speed = max(0, min(100, self.current_speed))
        
        return self.current_speed
    
    def get_speed_data(self) -> dict:
        """
        Get current speed data as dictionary.
        
        Returns:
            dict: Speed information for API response
        """
        return {
            'speed': round(self.current_speed, 2),
            'target_speed': self.target_speed,
            'state': self.acceleration_state,
            'is_idle': self.is_idle,
            'is_braking': self.is_braking,
            'speed_percentage': round(self.current_speed),
            'speed_normalized': round(self.current_speed / 100, 3)
        }
    
    def reset(self) -> None:
        """Reset speed to zero."""
        self.current_speed = 0.0
        self.target_speed = 0.0
        self.is_idle = True
        self.is_braking = False
        self.acceleration_state = "IDLE"


class GestureSpeedMapper:
    """
    Utility class for direct gesture-to-speed mapping without smoothing.
    Useful for debugging and testing.
    """
    
    @staticmethod
    def get_raw_speed(finger_count: int) -> int:
        """Get raw speed value without smoothing."""
        return SpeedController.SPEED_MAP.get(finger_count, 0)
    
    @staticmethod
    def get_speed_description(finger_count: int) -> str:
        """Get human-readable speed description."""
        descriptions = {
            0: "Brake Applied",
            1: "Very Slow",
            2: "Slow",
            3: "Medium",
            4: "Fast",
            5: "Maximum Speed"
        }
        return descriptions.get(finger_count, "Unknown")
    
    @staticmethod
    def get_throttle_percentage(finger_count: int) -> str:
        """Get throttle percentage as string."""
        speed = SpeedController.SPEED_MAP.get(finger_count, 0)
        return f"{speed}%"


# Test the module standalone
if __name__ == "__main__":
    import random
    
    controller = SpeedController()
    
    print("Speed Logic Test")
    print("=" * 50)
    
    # Simulate gesture sequence
    test_sequence = [
        (5, True, "Open palm - max speed"),
        (5, True, "Maintaining..."),
        (4, True, "Reducing to 4 fingers"),
        (3, True, "Medium speed"),
        (0, True, "BRAKE! (fist)"),
        (0, True, "Still braking..."),
        (2, True, "Slow acceleration"),
        (None, False, "Hand removed (idle)"),
        (None, False, "Still idle..."),
        (5, True, "Back to max!"),
    ]
    
    for finger_count, hand_detected, description in test_sequence:
        if hand_detected:
            speed = controller.update(finger_count, hand_detected)
        else:
            speed = controller.update(0, hand_detected)
            
        data = controller.get_speed_data()
        print(f"{description:30} | Speed: {data['speed']:6.2f}% | State: {data['state']}")
        
        # Small delay for realistic timing
        time.sleep(0.1)
