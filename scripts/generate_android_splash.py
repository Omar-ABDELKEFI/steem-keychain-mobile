#!/usr/bin/env python3
"""
Generate Android splash screen assets with the logo at maximum size.
Expo limits logo size, so we directly generate larger assets.
"""
from PIL import Image
import os

# Paths
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_PATH = os.path.join(REPO_ROOT, "src", "assets", "brand", "logo-full-dark.png")
ANDROID_RES_PATH = os.path.join(REPO_ROOT, "android", "app", "src", "main", "res")

# Background color (dark theme)
BG_COLOR = (13, 17, 23)  # #0D1117

# Android drawable densities and their sizes
# For splash screen icon, we use larger sizes to maximize logo visibility
DENSITIES = {
    'drawable-mdpi': 288,      # 1x
    'drawable-hdpi': 432,      # 1.5x
    'drawable-xhdpi': 576,     # 2x
    'drawable-xxhdpi': 864,    # 3x
    'drawable-xxxhdpi': 1152,  # 4x
}

def create_splash_assets():
    # Load the logo
    logo = Image.open(LOGO_PATH)

    # Ensure logo has alpha channel
    if logo.mode != 'RGBA':
        logo = logo.convert('RGBA')

    for density, size in DENSITIES.items():
        # Create square canvas
        canvas = Image.new('RGBA', (size, size), BG_COLOR + (255,))

        # Scale logo to 70% of canvas width - optimal balance (no cropping, good size)
        target_width = int(size * 0.70)
        aspect_ratio = logo.height / logo.width
        target_height = int(target_width * aspect_ratio)

        # Resize logo with high-quality
        logo_resized = logo.resize((target_width, target_height), Image.Resampling.LANCZOS)

        # Center logo
        x = (size - target_width) // 2
        y = (size - target_height) // 2

        # Paste logo onto canvas
        canvas.paste(logo_resized, (x, y), logo_resized)

        # Convert to RGB (Android doesn't need alpha for solid bg)
        canvas_rgb = Image.new('RGB', (size, size), BG_COLOR)
        canvas_rgb.paste(canvas, mask=canvas.split()[3])

        # Save to the correct drawable folder
        output_path = os.path.join(ANDROID_RES_PATH, density, 'splashscreen_logo.png')
        canvas_rgb.save(output_path, 'PNG')
        print(f"✓ {density}: {size}x{size} (logo: {target_width}x{target_height})")

if __name__ == "__main__":
    print("Generating Android splash assets with larger logo...")
    create_splash_assets()
    print("\n✓ Done! Run 'npx expo run:android --device' to test.")
