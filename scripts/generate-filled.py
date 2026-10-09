import re

with open('assets/packs/filled.txt', 'r', encoding='utf-8') as f:
    lines = f.readlines()

symbols = []

for line in lines:
    line = line.strip()
    if not line:
        continue
    # Expected format: key: 'emoji',<svg ...>
    # Note: some lines might just be key: 'emoji', without <svg>
    match = re.match(r"^([a-z0-9_]+):\s*'[^']+',(.*)$", line)
    if not match:
        continue
    
    key = match.group(1)
    svg_data = match.group(2).strip()
    if not svg_data:
        continue
    
    # Strip <svg ...> and </svg> to get the inner content
    inner_match = re.search(r"<svg[^>]*>(.*?)</svg>", svg_data)
    if not inner_match:
        continue
    
    inner = inner_match.group(1)
    
    # Golden rule: Append fill="currentColor" to any shape missing a fill
    # Shapes: path, circle, rect, polygon, ellipse, line, polyline
    def inject_fill(m):
        tag = m.group(1)
        attrs = m.group(2)
        is_self_closing = attrs.endswith('/')
        if is_self_closing:
            attrs = attrs[:-1]
            
        color = "currentColor"
        if key == "medal_gold":
            color = "#eab308"
        elif key == "medal_silver":
            color = "#94a3b8"
        elif key == "medal_bronze":
            color = "#b45309"
            
        if 'fill=' not in attrs:
            return f"<{tag} {attrs} fill=\"{color}\"{ '/' if is_self_closing else '' }>"
        return m.group(0)
    
    # regex to match tags and their attributes before the closing > or />
    inner = re.sub(r"<(path|circle|rect|polygon|ellipse|line|polyline)\b([^>]*?)>", inject_fill, inner)
    
    # Golden rule: Append fill="currentColor" to elements with opacity="0.2"
    def inject_opacity(m):
        tag = m.group(1)
        attrs = m.group(2)
        is_self_closing = attrs.endswith('/')
        if is_self_closing:
            attrs = attrs[:-1]
        if 'opacity="0.2"' in attrs and 'fill=' not in attrs:
            return f"<{tag} {attrs} fill=\"currentColor\"{ '/' if is_self_closing else '' }>"
        return m.group(0)
        
    inner = re.sub(r"<(path|circle|rect|polygon|ellipse|line|polyline)\b([^>]*?)>", inject_opacity, inner)

    symbol = f'  <symbol id="icon-{key}" viewBox="0 0 256 256">\n    {inner}\n  </symbol>'
    symbols.append(symbol)

svg_output = '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" style="display: none;">\n' + '\n'.join(symbols) + '\n</svg>\n'

with open('assets/packs/filled.svg', 'w', encoding='utf-8') as f:
    f.write(svg_output)

print(f"Generated filled.svg with {len(symbols)} icons.")
