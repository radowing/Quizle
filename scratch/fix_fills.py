import os
import re

svg_path = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone.svg'

with open(svg_path, 'r', encoding='utf-8') as f:
    content = f.read()

# We want to find all SVG drawing tags: <path, <circle, <rect, <polygon, <line, <ellipse, <polyline
# And if they DO NOT contain the word 'fill=', we append fill="currentColor" before the closing > or />.

def add_fill(match):
    tag_content = match.group(0)
    
    # We ignore <svg> and <symbol> tags themselves
    if tag_content.startswith('<svg') or tag_content.startswith('<symbol'):
        return tag_content
        
    if 'fill=' not in tag_content:
        # It lacks a fill attribute. Add fill="currentColor"
        if tag_content.endswith('/>'):
            return tag_content[:-2] + ' fill="currentColor"/>'
        elif tag_content.endswith('>'):
            return tag_content[:-1] + ' fill="currentColor">'
            
    return tag_content

# Match any tag starting with <path, <circle, <rect, <line, <polyline, <polygon, <ellipse
pattern = r'<(path|circle|rect|line|polyline|polygon|ellipse)\b[^>]*>'

new_content = re.sub(pattern, add_fill, content)

with open(svg_path, 'w', encoding='utf-8') as f:
    f.write(new_content)

print("Checked and fixed all missing fills.")
