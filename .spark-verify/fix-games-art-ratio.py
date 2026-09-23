from pathlib import Path

paths = [
    Path(r"piano-pogo-game\public\games.html"),
    Path(r"piano-pogo-game\piano-pogo\games.html"),
]
for p in paths:
    t = p.read_text(encoding="utf-8")
    t2 = t.replace('width="480" height="330"', 'width="480" height="270"')
    t2 = t2.replace("assets/games.css?v=4", "assets/games.css?v=5")
    p.write_text(t2, encoding="utf-8")
    print(p, "changed" if t != t2 else "unchanged")
