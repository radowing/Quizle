import re
import os

with open('c:/Radow/Coding Practice/Quizle/assets/packs/2-tone.txt', 'r', encoding='utf-8') as f:
    content = f.read()

# The streak icon pasted earlier
streak_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"/><path d="M136,192c20-3.37,36.61-20,40-40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/><path d="M112,96l26.27-72C159.86,41.92,208,88.15,208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80Z" opacity="0.2"/><path d="M112,96l26.27-72C159.86,41.92,208,88.15,208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/></svg>'

icons = {'streak': streak_svg}

# Simple parser
lines = content.split('\n')
current_key = None
for line in lines:
    line = line.strip()
    if not line:
        continue
    
    # Check if it's a key
    if ':' in line and '<svg' not in line:
        current_key = line.split(':')[0].strip()
    elif '<svg' in line:
        # Sometimes key is on the same line: "cat_geography: '🌍',<svg..."
        if ':' in line:
            parts = line.split(':', 1)
            current_key = parts[0].strip()
            svg = parts[1]
            svg = re.sub(r"^.*?<svg", "<svg", svg)
        else:
            svg = line
        
        icons[current_key] = svg

# Process the medals
if 'medals' in icons:
    medal_svg = icons['medals']
    
    # We want to replace 'currentColor' with specific colors, AND for the opacity="0.2" path, we need to ensure it's colored
    # Actually, if we just replace stroke="currentColor" with stroke="#...", and add fill="#..." to the opacity path
    
    def colorize_medal(color_hex):
        # Add fill="color" to any element with opacity="0.2"
        s = re.sub(r'opacity="0.2"', f'fill="{color_hex}" opacity="0.2"', medal_svg)
        # Replace currentColor with the hex
        s = s.replace('currentColor', color_hex)
        return s

    icons['medal_gold'] = colorize_medal('#eab308')
    icons['medal_silver'] = colorize_medal('#94a3b8')
    icons['medal_bronze'] = colorize_medal('#b45309')
    del icons['medals']

# We still need a wand icon. If wand is empty or missing, I'll just skip it so it renders blank, but we will ask the user.
if 'wand' not in icons or not icons['wand'].startswith('<svg'):
    icons['wand'] = ''

# Build the spritesheet
out = ['<svg xmlns="http://www.w3.org/2000/svg" style="display: none;">']

# Helper to process an SVG into a symbol
def process_svg(key, svg_str):
    if not svg_str:
        return f'  <symbol id="icon-{key}" viewBox="0 0 256 256"></symbol>'
    
    # Extract inner content
    inner = re.search(r'<svg[^>]*>(.*)</svg>', svg_str)
    if inner:
        content = inner.group(1)
        # Fix 2-tone Phosphor SVGs: the element with opacity="0.2" needs `fill="currentColor"` so it shows up
        # because the outer SVG wrapper in js/icons.js has fill="none".
        # But skip medals since they are already colored.
        if not key.startswith('medal_'):
            content = re.sub(r'opacity="0.2"', 'fill="currentColor" opacity="0.2"', content)
        
        return f'  <symbol id="icon-{key}" viewBox="0 0 256 256">\n    {content}\n  </symbol>'
    return ''

for key in icons:
    out.append(process_svg(key, icons[key]))

out.append('</svg>')

with open('c:/Radow/Coding Practice/Quizle/assets/packs/2-tone.svg', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))

# Remove the old phosphor.svg if it exists
if os.path.exists('c:/Radow/Coding Practice/Quizle/assets/packs/phosphor.svg'):
    os.remove('c:/Radow/Coding Practice/Quizle/assets/packs/phosphor.svg')

print("Built 2-tone.svg successfully.")
