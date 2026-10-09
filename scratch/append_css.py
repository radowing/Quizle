css_path = 'c:/Radow/Coding Practice/Quizle/css/style.css'
css_to_append = """

/* Add a distinct outline to icons inside colored primary buttons so they don't get lost */
/* Excludes emojis automatically because they render as text, not <svg> tags */
.btn--primary .icon-slot svg {
  filter: drop-shadow(1px 0 0 rgba(0,0,0,0.8)) 
          drop-shadow(-1px 0 0 rgba(0,0,0,0.8)) 
          drop-shadow(0 1px 0 rgba(0,0,0,0.8)) 
          drop-shadow(0 -1px 0 rgba(0,0,0,0.8));
}
"""

with open(css_path, 'a', encoding='utf-8') as f:
    f.write(css_to_append)

print("Appended CSS outline rule.")
