import os
import re

svg_path = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone-color.svg'

with open(svg_path, 'r', encoding='utf-8') as f:
    content = f.read()

colors = {
    'cat_mythology': {'dark': '#ca8a04', 'light': '#fef08a'},
    'cat_famous': {'dark': '#b45309', 'light': '#fde047'},
    'cat_knowledge': {'dark': '#db2777', 'light': '#fbcfe8'},
    'cat_animals': {'dark': '#9a3412', 'light': '#fed7aa'},
    'cat_games': {'dark': '#7e22ce', 'light': '#e9d5ff'}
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

print("Colored the final 5 icons.")
