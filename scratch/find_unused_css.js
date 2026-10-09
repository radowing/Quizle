const fs = require('fs');

const css = fs.readFileSync('c:/Radow/Coding Practice/Quizle/css/style.css', 'utf8');
const html = fs.readFileSync('c:/Radow/Coding Practice/Quizle/index.html', 'utf8');
const js = fs.readFileSync('c:/Radow/Coding Practice/Quizle/js/app.js', 'utf8');

const classMatches = css.match(/\.([a-zA-Z0-9_-]+)/g);
if (classMatches) {
    const classes = [...new Set(classMatches.map(c => c.substring(1)))];
    const unused = [];
    for (const c of classes) {
        if (!html.includes(c) && !js.includes(c)) {
            unused.push(c);
        }
    }
    console.log("Unused classes:");
    console.log(unused.join('\n'));
} else {
    console.log("No classes found");
}
