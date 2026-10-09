with open("c:/Radow/Coding Practice/Quizle/css/style.css", "r") as f:
    content = f.read()

content = content.replace("filter: drop-shadow(0 3px 8px rgba(0,0,0,0.6));", "filter: none;\n  background-color: rgba(0, 0, 0, 0.25);\n  border-radius: 50%;\n  padding: 6px;\n  box-sizing: content-box;\n  margin-left: -4px;")

with open("c:/Radow/Coding Practice/Quizle/css/style.css", "w") as f:
    f.write(content)
