#!/usr/bin/env python3
"""
Generate a phone-ratio splash screen with the horizontal logo at a good size.
Uses a tall rectangular canvas to match phone screens.
"""
from PIL import Image
import os

# Paths
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_PATH = os.path.join(REPO_ROOT, "src", "assets", "brand", "logo-full-dark.png")
OUTPUT_PATH = os.path.join(REPO_ROOT, "src", "assets", "images", "splash.png")

# Phone-ratio canvas (iPhone 14 Pro Max dimensions work well for all phones)
CANVAS_WIDTH = 1290
CANVAS_HEIGHT = 2796

# Background color (dark theme)
BG_COLOR = (13, 17, 23)  # #0D1117

# Logo width as percentage of canvas WIDTH (not height!)
# 90% of width will make the logo nice and large
LOGO_WIDTH_PERCENT = 0.85

def create_splash():
    # Load the logo
    logo = Image.open(LOGO_PATH)

    # Ensure logo has alpha channel
    if logo.mode != 'RGBA':
        logo = logo.convert('RGBA')

    # Calculate new logo size (maintain aspect ratio)
    target_logo_width = int(CANVAS_WIDTH * LOGO_WIDTH_PERCENT)
    aspect_ratio = logo.height / logo.width
    target_logo_height = int(target_logo_width * aspect_ratio)

    # Resize logo with high-quality resampling
    logo_resized = logo.resize((target_logo_width, target_logo_height), Image.Resampling.LANCZOS)

    # Create canvas with dark background
    canvas = Image.new('RGBA', (CANVAS_WIDTH, CANVAS_HEIGHT), BG_COLOR + (255,))

    # Calculate position to center logo
    x = (CANVAS_WIDTH - target_logo_width) // 2
    y = (CANVAS_HEIGHT - target_logo_height) // 2

    # Paste logo onto canvas (using alpha channel for transparency)
    canvas.paste(logo_resized, (x, y), logo_resized)

    # Convert to RGB for PNG output
    canvas_rgb = Image.new('RGB', (CANVAS_WIDTH, CANVAS_HEIGHT), BG_COLOR)
    canvas_rgb.paste(canvas, mask=canvas.split()[3])

    # Save
    canvas_rgb.save(OUTPUT_PATH, 'PNG', quality=100)
    print(f"✓ Created splash screen: {OUTPUT_PATH}")
    print(f"  Canvas: {CANVAS_WIDTH}x{CANVAS_HEIGHT} (phone ratio)")
    print(f"  Logo: {target_logo_width}x{target_logo_height}")

if __name__ == "__main__":
    create_splash()
