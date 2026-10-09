import os
import re

svg_path = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone-color.svg'

with open(svg_path, 'r', encoding='utf-8') as f:
    content = f.read()

colors = {
    'cat_science': {'dark': '#9333ea', 'light': '#d8b4fe'},
    'cat_movies': {'dark': '#1f2937', 'light': '#9ca3af'},
    'cat_history': {'dark': '#b45309', 'light': '#fde68a'},
    'cat_music': {'dark': '#e11d48', 'light': '#fecdd3'},
    'cat_technology': {'dark': '#374151', 'light': '#93c5fd'},
    'cat_sports': {'dark': '#111827', 'light': '#e5e7eb'},
    'cat_nature': {'dark': '#15803d', 'light': '#86efac'},
    'cat_food': {'dark': '#c2410c', 'light': '#fdba74'},
    'cat_art': {'dark': '#a16207', 'light': '#fef08a'},
    'cat_tv': {'dark': '#374151', 'light': '#93c5fd'}
}

def colorize(symbol_content, key):
    c = colors[key]
    
    # 1. replace fill="currentColor" opacity="0.2" -> fill="light"
    symbol_content = re.sub(r'fill="currentColor"\s+opacity="0.2"', f'fill="{c["light"]}"', symbol_content)
    symbol_content = re.sub(r'opacity="0.2"\s+fill="currentColor"', f'fill="{c["light"]}"', symbol_content)
    
    # 2. replace stroke="currentColor" -> stroke="dark"
    symbol_content = symbol_content.replace('stroke="currentColor"', f'stroke="{c["dark"]}"')
    
    # 3. replace fill="currentColor" (that don't have opacity anymore since we replaced them above)
    symbol_content = symbol_content.replace('fill="currentColor"', f'fill="{c["dark"]}"')
    
    return symbol_content

# Loop through each symbol and colorize if in our list
new_content = ""
for block in re.split(r'(<symbol id="icon-[^>]+>.*?</symbol>)', content, flags=re.DOTALL):
    if block.startswith('<symbol id="icon-'):
        match = re.search(r'<symbol id="icon-([^"]+)"', block)
        if match:
            key = match.group(1)
            if key in colors:
                block = colorize(block, key)
    new_content += block

with open(svg_path, 'w', encoding='utf-8') as f:
    f.write(new_content)

print("Colored the next 10 icons.")
