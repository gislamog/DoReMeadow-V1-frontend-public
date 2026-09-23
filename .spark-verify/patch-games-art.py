from pathlib import Path

p = Path(r"piano-pogo-game\public\games.html")
t = p.read_text(encoding="utf-8")
start = t.index('      <section class="games-grid"')
end = t.index("      </section>", start) + len("      </section>")
grid = r'''      <section class="games-grid" aria-label="All games">
        <article class="game-card">
          <img class="game-card-art" src="assets/games/seal-chase.png" alt="" width="480" height="330">
          <div class="game-card-body">
            <h3>Seal Chase</h3>
            <p>Play the note so the seal can catch the fish!</p>
            <div class="game-card-foot">
              <span class="game-best">
                <img class="game-best-star" src="assets/Star_Full.png" alt="" width="18" height="18">
                Best: 1,240
              </span>
              <button type="button" class="game-play"><span class="game-play-icon" aria-hidden="true"></span> Play</button>
            </div>
          </div>
        </article>

        <article class="game-card">
          <img class="game-card-art" src="assets/games/step-skip-jump.png" alt="" width="480" height="330">
          <div class="game-card-body">
            <h3>Step, Skip, or Jump?</h3>
            <p>Identify if the notes move by step, skip, or jump!</p>
            <div class="game-card-foot">
              <span class="game-best">
                <img class="game-best-star" src="assets/Star_Full.png" alt="" width="18" height="18">
                Best: 980
              </span>
              <button type="button" class="game-play"><span class="game-play-icon" aria-hidden="true"></span> Play</button>
            </div>
          </div>
        </article>

        <article class="game-card">
          <img class="game-card-art" src="assets/games/balloon-pop.png" alt="" width="480" height="330">
          <div class="game-card-body">
            <h3>Balloon Pop</h3>
            <p>Play the note to pop the balloon!</p>
            <div class="game-card-foot">
              <span class="game-best">
                <img class="game-best-star" src="assets/Star_Full.png" alt="" width="18" height="18">
                Best: 1,560
              </span>
              <button type="button" class="game-play"><span class="game-play-icon" aria-hidden="true"></span> Play</button>
            </div>
          </div>
        </article>

        <article class="game-card">
          <img class="game-card-art" src="assets/games/lily-hopper.png" alt="" width="480" height="330">
          <div class="game-card-body">
            <h3>Lily Hopper</h3>
            <p>Help the frog hop to the correct notes!</p>
            <div class="game-card-foot">
              <span class="game-best">
                <img class="game-best-star" src="assets/Star_Full.png" alt="" width="18" height="18">
                Best: 1,320
              </span>
              <button type="button" class="game-play"><span class="game-play-icon" aria-hidden="true"></span> Play</button>
            </div>
          </div>
        </article>

        <article class="game-card">
          <img class="game-card-art" src="assets/games/spell-caster.png" alt="" width="480" height="330">
          <div class="game-card-body">
            <h3>Spell Caster</h3>
            <p>Spell words using note letters!</p>
            <div class="game-card-foot">
              <span class="game-best">
                <img class="game-best-star" src="assets/Star_Full.png" alt="" width="18" height="18">
                Best: 2,050
              </span>
              <button type="button" class="game-play"><span class="game-play-icon" aria-hidden="true"></span> Play</button>
            </div>
          </div>
        </article>
      </section>'''
p.write_text(t[:start] + grid + t[end:], encoding="utf-8")
print("updated")
