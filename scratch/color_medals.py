import os
import re

svg_path = 'c:/Radow/Coding Practice/Quizle/assets/packs/2-tone-color.svg'

with open(svg_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Gold
content = content.replace('fill="#eab308" opacity="0.2"', 'fill="#fef08a"')
# Silver
content = content.replace('fill="#94a3b8" opacity="0.2"', 'fill="#e2e8f0"')
# Bronze
content = content.replace('fill="#b45309" opacity="0.2"', 'fill="#fed7aa"')

with open(svg_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("Medals colored.")
