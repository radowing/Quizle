import os
import re

twotone_txt = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone.txt'
twotone_svg = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone.svg'

with open(twotone_txt, 'r', encoding='utf-8') as f:
    txt_lines = f.readlines()

streak_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none"/><path d="M136,192c20-3.37,36.61-20,40-40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/><path d="M112,96l26.27-72C159.86,41.92,208,88.15,208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80Z" opacity="0.2"/><path d="M112,96l26.27-72C159.86,41.92,208,88.15,208,144a80,80,0,0,1-160,0c0-30.57,14.42-58.26,31-80Z" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="16"/></svg>'

icons = {'streak': streak_svg}

current_key = None
for line in txt_lines:
    line = line.strip()
    if not line:
        continue
    
    # If the line starts with <svg
    if line.startswith('<svg'):
        if current_key:
            icons[current_key] = line
    # If the line contains a key and an svg on the same line
    elif ':' in line and '<svg' in line:
        parts = line.split(':', 1)
        current_key = parts[0].strip()
        svg_part = parts[1]
        svg_part = re.sub(r"^.*?<svg", "<svg", svg_part)
        icons[current_key] = svg_part
    # If it's just a key
    elif ':' in line:
        current_key = line.split(':')[0].strip()

# Apply the user request: sparkle should become sparkles
if 'sparkle' in icons:
    icons['sparkles'] = icons['sparkle']
    del icons['sparkle']
elif 'sparkles' not in icons:
    # Just in case we already renamed it or something
    pass

if 'medals' in icons:
    medal_svg = icons['medals']
    def colorize_medal(color_hex):
        s = re.sub(r'opacity="0.2"', f'fill="{color_hex}" opacity="0.2"', medal_svg)
        s = s.replace('currentColor', color_hex)
        return s
    icons['medal_gold'] = colorize_medal('#eab308')
    icons['medal_silver'] = colorize_medal('#94a3b8')
    icons['medal_bronze'] = colorize_medal('#b45309')
    del icons['medals']

out = ['<svg xmlns="http://www.w3.org/2000/svg" style="display: none;">']

def process_svg(key, svg_str):
    if not svg_str or not svg_str.startswith('<svg'):
        return f'  <symbol id="icon-{key}" viewBox="0 0 256 256"></symbol>'
    inner = re.search(r'<svg[^>]*>(.*?)</svg>', svg_str, re.DOTALL)
    if inner:
        content = inner.group(1)
        if not key.startswith('medal_'):
            content = re.sub(r'opacity="0.2"', 'fill="currentColor" opacity="0.2"', content)
        return f'  <symbol id="icon-{key}" viewBox="0 0 256 256">\n    {content}\n  </symbol>'
    return ''

for key in icons:
    out.append(process_svg(key, icons[key]))

out.append('</svg>')

with open(twotone_svg, 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))

print("Fixed icons successfully. Total icons generated:", len(icons))
