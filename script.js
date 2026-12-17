
/* =====================================================
   DAMA OFFLINE
   Motor do jogo, inteligência artificial e navegação
===================================================== */

/* =====================================================
   1. CONFIGURAÇÕES GERAIS
===================================================== */

const $ = id => document.getElementById(id);

const SIZE = 8;
const HUMAN = 1;
const AI = 2;

let board = [];
let turn = HUMAN;
let selected = null;
let legal = [];
let history = [];
let busy = false;
let ended = false;
let forcedPiece = null;
let quiet = 0;
let minLevel = 4;
let aiTimer = null;
let gameInitialized = false;

const names = {
    1: "Fácil",
    2: "Médio",
    3: "Difícil",
    4: "Mestre"
};

const dirs = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1]
];

/* =====================================================
   2. DADOS DO JOGADOR
===================================================== */

const DEFAULT_PLAYER_DATA = {
    coins: 0,
    skin: "classic",
    owned: ["classic"],
    wins: 0,
    losses: 0,
    draws: 0,
    points: 0
};

function readPlayerData() {
    try {
        const saved = JSON.parse(localStorage.getItem("damaPlayer") || "null");
        return saved && typeof saved === "object"
            ? { ...DEFAULT_PLAYER_DATA, ...saved,
                owned: Array.isArray(saved.owned) ? saved.owned : ["classic"] }
            : { ...DEFAULT_PLAYER_DATA };
    } catch (error) {
        console.warn("Dados do jogador inválidos; usando valores padrão.", error);
        return { ...DEFAULT_PLAYER_DATA };
    }
}

let playerData = readPlayerData();

const skins = [
    {
        id: "classic",
        name: "Clássica",
        cost: 0,
        paint: "linear-gradient(135deg,#fb7185,#991b1b)"
    },
    {
        id: "silver",
        name: "Prata",
        cost: 40,
        paint: "linear-gradient(135deg,#fff,#64748b)"
    },
    {
        id: "gold",
        name: "Ouro",
        cost: 80,
        paint: "linear-gradient(135deg,#fff2a8,#b7791f)"
    },
    {
        id: "neon",
        name: "Neon",
        cost: 120,
        paint: "linear-gradient(135deg,#a5f3fc,#0891b2)"
    },
    {
        id: "ice",
        name: "Gelo",
        cost: 160,
        paint: "linear-gradient(135deg,#fff,#7dd3fc)"
    }
];

/* =====================================================
   3. ÁUDIO
===================================================== */

let audioCtx = null;
let musicTimer = null;
let musicOn = false;
let soundOn = true;
let musicStep = 0;

let musicTrack =
    localStorage.getItem("damaMusicTrack") || "fantasy";

/* =====================================================
   4. TABULEIRO
===================================================== */

function initial() {

    const b = Array.from(
        { length: SIZE },
        () => Array(SIZE).fill(0)
    );

    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < SIZE; c++) {
            if ((r + c) % 2 === 1) {
                b[r][c] = 2;
            }
        }
    }

    for (let r = 5; r < 8; r++) {
        for (let c = 0; c < SIZE; c++) {
            if ((r + c) % 2 === 1) {
                b[r][c] = 1;
            }
        }
    }

    return b;
}

function clone(b) {
    return b.map(row => row.slice());
}

function side(p) {

    const v = Math.abs(p);

    return v > 2 ? v - 2 : v;
}

function isKing(p) {
    return Math.abs(p) > 2;
}

function inside(r, c) {

    return (
        r >= 0 &&
        r < SIZE &&
        c >= 0 &&
        c < SIZE
    );
}

/* =====================================================
   5. MOVIMENTAÇÃO DAS PEÇAS
===================================================== */

function movesFor(b, r, c, capturesOnly = false) {

    const p = b[r][c];
    const s = side(p);
    const king = isKing(p);

    const out = [];

    if (!p || p === 9) {
        return out;
    }

    /* MOVIMENTAÇÃO DA DAMA */

    if (king) {

        for (const [dr, dc] of dirs) {

            let rr = r + dr;
            let cc = c + dc;
            let enemy = null;

            while (inside(rr, cc)) {

                const q = b[rr][cc];

                if (!q) {

                    if (!capturesOnly) {

                        if (!enemy) {

                            out.push({
                                from: [r, c],
                                to: [rr, cc],
                                captures: []
                            });

                        } else {

                            out.push({
                                from: [r, c],
                                to: [rr, cc],
                                captures: [enemy]
                            });

                        }

                    } else if (enemy) {

                        out.push({
                            from: [r, c],
                            to: [rr, cc],
                            captures: [enemy]
                        });

                    }

                } else if (
                    q === 9 ||
                    side(q) === s ||
                    enemy
                ) {

                    break;

                } else {

                    enemy = [rr, cc];

                }

                rr += dr;
                cc += dc;
            }
        }

    } else {

        /* MOVIMENTAÇÃO DA PEÇA COMUM */

        const forward = s === 1 ? -1 : 1;

        for (const [dr, dc] of dirs) {

            const rr = r + dr;
            const cc = c + dc;

            if (!inside(rr, cc)) {
                continue;
            }

            if (
                b[rr][cc] &&
                b[rr][cc] !== 9 &&
                side(b[rr][cc]) !== s
            ) {

                const tr = rr + dr;
                const tc = cc + dc;

                if (
                    inside(tr, tc) &&
                    !b[tr][tc]
                ) {

                    out.push({
                        from: [r, c],
                        to: [tr, tc],
                        captures: [[rr, cc]]
                    });

                }

            } else if (
                !b[rr][cc] &&
                !capturesOnly &&
                dr === forward
            ) {

                out.push({
                    from: [r, c],
                    to: [rr, cc],
                    captures: []
                });

            }
        }
    }

    return out;
}

/* =====================================================
   6. CAPTURAS EM SEQUÊNCIA
===================================================== */

function apply(b, m) {

    const n = clone(b);

    const [r, c] = m.from;
    const [tr, tc] = m.to;

    const p = n[r][c];

    n[r][c] = 0;

    for (const [cr, cc] of m.captures) {
        n[cr][cc] = 9;
    }

    n[tr][tc] = p;

    return n;
}

function capturePaths(b, r, c) {

    const options = movesFor(b, r, c, true);

    if (!options.length) {
        return [[]];
    }

    const paths = [];

    for (const m of options) {

        const next = apply(b, m);

        const tails = capturePaths(
            next,
            m.to[0],
            m.to[1]
        );

        for (const tail of tails) {
            paths.push([m, ...tail]);
        }
    }

    return paths;
}

/* =====================================================
   7. MOVIMENTOS LEGAIS
===================================================== */

function allMoves(b, s, forced = null) {

    const candidates = [];

    if (forced) {

        const [r, c] = forced;

        if (
            b[r] &&
            b[r][c] &&
            side(b[r][c]) === s
        ) {

            candidates.push(
                ...capturePaths(b, r, c)
                    .filter(path => path.length)
            );

        }

    } else {

        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {

                if (
                    b[r][c] &&
                    side(b[r][c]) === s
                ) {

                    candidates.push(
                        ...capturePaths(b, r, c)
                            .filter(path => path.length)
                    );

                }
            }
        }
    }

    /* CAPTURA OBRIGATÓRIA E MAIOR SEQUÊNCIA */

    if (candidates.length) {

        const max = Math.max(
            ...candidates.map(path => path.length)
        );

        const first = [];
        const seen = new Set();

        for (const path of candidates) {

            if (path.length !== max) {
                continue;
            }

            const m = path[0];

            const key = JSON.stringify([
                m.from,
                m.to,
                m.captures
            ]);

            if (!seen.has(key)) {

                seen.add(key);
                first.push(m);

            }
        }

        return first;
    }

    if (forced) {
        return [];
    }

    const out = [];

    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {

            if (
                b[r][c] &&
                side(b[r][c]) === s
            ) {

                out.push(
                    ...movesFor(b, r, c, false)
                        .filter(m => !m.captures.length)
                );

            }
        }
    }

    return out;
}

/* =====================================================
   8. EXECUÇÃO DE UMA JOGADA
===================================================== */

function play(b, m) {

    const n = apply(b, m);

    const [tr, tc] = m.to;

    if (
        m.captures.length &&
        movesFor(n, tr, tc, true).length
    ) {

        return {
            board: n,
            forced: [tr, tc]
        };

    }

    /* RETIRA AS PEÇAS CAPTURADAS */

    for (const row of n) {
        for (let c = 0; c < SIZE; c++) {

            if (row[c] === 9) {
                row[c] = 0;
            }

        }
    }

    /* PROMOÇÃO A DAMA */

    if (n[tr][tc] === 1 && tr === 0) {
        n[tr][tc] = 3;
    }

    if (n[tr][tc] === 2 && tr === 7) {
        n[tr][tc] = 4;
    }

    return {
        board: n,
        forced: null
    };
}

function legalForPiece(r, c) {

    const all = allMoves(
        board,
        turn,
        forcedPiece
    );

    return all.filter(
        m =>
            m.from[0] === r &&
            m.from[1] === c
    );
}

/* =====================================================
   9. DESENHO DO TABULEIRO
===================================================== */

function render() {

    const el = $("board");

    el.innerHTML = "";

    for (let r = 0; r < SIZE; r++) {

        for (let c = 0; c < SIZE; c++) {

            const cell = document.createElement("div");

            cell.className =
                "cell " +
                ((r + c) % 2 ? "dark" : "light");

            cell.setAttribute("role", "gridcell");

            if (
                selected &&
                selected[0] === r &&
                selected[1] === c
            ) {

                cell.classList.add("selected");

            }

            if (
                legal.some(
                    m =>
                        m.to[0] === r &&
                        m.to[1] === c
                )
            ) {

                cell.classList.add("hint");

            }

            const p = board[r][c];

            if (p) {

                const piece = document.createElement("div");

                piece.className =
                    p === 9
                        ? "piece taken " +
                          (turn === HUMAN ? "black" : "red")
                        : "piece " +
                          (side(p) === HUMAN ? "red" : "black") +
                          (isKing(p) ? " king" : "") +
                          (
                              side(p) === HUMAN &&
                              playerData.skin !== "classic"
                                  ? " skin-" + playerData.skin
                                  : ""
                          );

                cell.appendChild(piece);
            }

            cell.addEventListener("click", () => {
                tap(r, c);
            });

            el.appendChild(cell);
        }
    }

    $("turnLabel").textContent =
        ended
            ? "Partida encerrada"
            : turn === HUMAN
                ? "Sua vez • Vermelhas"
                : "IA pensando • Pretas";

    $("levelLabel").textContent =
        "Nível: " + names[+$("difficulty").value];

    $("undo").disabled =
        history.length === 0 ||
        busy ||
        ended;

    saveGame();
}

/* =====================================================
   10. INTERAÇÃO DO JOGADOR
===================================================== */

function tap(r, c) {

    if (
        busy ||
        ended ||
        turn !== HUMAN
    ) {
        return;
    }

    const p = board[r][c];

    if (selected) {

        const chosen = legal.find(
            m =>
                m.to[0] === r &&
                m.to[1] === c
        );

        if (chosen) {

            makeMove(chosen);
            return;

        }
    }

    if (
        forcedPiece &&
        (
            r !== forcedPiece[0] ||
            c !== forcedPiece[1]
        )
    ) {

        setMsg(
            "Você precisa continuar capturando com a mesma peça."
        );

        return;
    }

    if (p && side(p) === HUMAN) {

        selected = [r, c];

        legal = legalForPiece(r, c);

        if (!legal.length) {

            selected = null;

            setMsg(
                "Essa peça não tem movimentos disponíveis."
            );

        } else {

            setMsg(
                legal.some(m => m.captures.length)
                    ? (
                        forcedPiece
                            ? "Continue a captura: escolha a próxima casa destacada."
                            : "Captura obrigatória: escolha uma casa destacada."
                    )
                    : "Escolha o destino da peça."
            );

        }

    } else {

        selected = null;
        legal = [];

    }

    render();
}

/* =====================================================
   11. MENSAGENS
===================================================== */

function setMsg(t) {
    $("message").textContent = t;
}

/* =====================================================
   12. SALVAMENTO DA PARTIDA
===================================================== */

function saveGame() {

    if (ended) {

        localStorage.removeItem("damaGame");

        return;
    }

    if (!board.length) {
        return;
    }

    localStorage.setItem(
        "damaGame",
        JSON.stringify({
            board,
            turn,
            forcedPiece,
            history,
            quiet,
            minLevel,
            level: $("difficulty").value
        })
    );
}

/* =====================================================
   13. INTELIGÊNCIA ARTIFICIAL
===================================================== */

function scheduleAI() {

    busy = true;

    render();

    aiTimer = setTimeout(() => {

        busy = false;

        const m = chooseAI();

        if (m) {

            makeMove(m);

        } else {

            checkEnd();

        }

    }, 180);
}

/* =====================================================
   14. MOVIMENTAÇÃO E TURNOS
===================================================== */

function makeMove(m) {

    if (
        soundOn &&
        typeof playTone === "function"
    ) {

        playTone(
            m.captures.length ? 190 : 330,
            m.captures.length ? 0.13 : 0.07
        );

    }

    history.push({

        board: clone(board),

        turn,

        forcedPiece: forcedPiece
            ? forcedPiece.slice()
            : null,

        quiet

    });

    minLevel = Math.min(
        minLevel,
        +$("difficulty").value
    );

    quiet =
        !m.captures.length &&
        isKing(board[m.from[0]][m.from[1]])
            ? quiet + 1
            : 0;

    const res = play(board, m);

    board = res.board;
    forcedPiece = res.forced;

    if (forcedPiece) {

        selected =
            turn === HUMAN
                ? forcedPiece.slice()
                : null;

        legal =
            turn === HUMAN
                ? allMoves(board, turn, forcedPiece)
                : [];

        setMsg(
            turn === HUMAN
                ? "Continue a captura com a mesma peça."
                : "A IA está continuando a captura..."
        );

        if (turn === AI) {

            scheduleAI();

        } else {

            render();

        }

        return;
    }

    selected = null;
    legal = [];

    turn = turn === HUMAN ? AI : HUMAN;

    render();

    if (checkEnd()) {
        return;
    }

    if (turn === AI) {

        setMsg("A IA está calculando...");

        scheduleAI();

    }
}

/* =====================================================
   15. FIM DA PARTIDA
===================================================== */

function checkEnd() {

    if (!allMoves(board, turn).length) {

        ended = true;

        render();

        recordResult(
            turn === HUMAN ? "losses" : "wins"
        );

        return true;
    }

    if (quiet >= 40) {

        ended = true;

        render();

        recordResult("draws");

        return true;
    }

    return false;
}

/* =====================================================
   16. AVALIAÇÃO DA IA
===================================================== */

function evaluate(b) {

    let score = 0;

    for (let r = 0; r < SIZE; r++) {

        for (let c = 0; c < SIZE; c++) {

            const p = b[r][c];

            if (!p || p === 9) {
                continue;
            }

            let v = isKing(p)
                ? 185
                : 100 + (
                    side(p) === AI
                        ? r * 2
                        : (7 - r) * 2
                );

            if (
                !isKing(p) &&
                c > 1 &&
                c < 6
            ) {

                v += 4;

            }

            score +=
                side(p) === AI
                    ? v
                    : -v;
        }
    }

    return score;
}

/* =====================================================
   17. MINIMAX COM PODA ALFA-BETA
===================================================== */

function minimax(
    b,
    depth,
    alpha,
    beta,
    maximizing,
    forced = null
) {

    const s = maximizing ? AI : HUMAN;

    const moves = allMoves(b, s, forced);

    if (!moves.length) {

        return {
            score: maximizing
                ? -10000 - depth
                : 10000 + depth
        };

    }

    if (depth <= 0 && !forced) {

        return {
            score: evaluate(b)
        };

    }

    let best = maximizing
        ? -Infinity
        : Infinity;

    for (const m of moves) {

        const {
            board: next,
            forced: nf
        } = play(b, m);

        const val = minimax(
            next,
            nf ? depth : depth - 1,
            alpha,
            beta,
            nf ? maximizing : !maximizing,
            nf
        ).score;

        if (maximizing) {

            best = Math.max(best, val);

            alpha = Math.max(alpha, best);

        } else {

            best = Math.min(best, val);

            beta = Math.min(beta, best);

        }

        if (beta <= alpha) {
            break;
        }
    }

    return {
        score: best
    };
}

/* =====================================================
   18. ESCOLHA DA JOGADA DA IA
===================================================== */

function chooseAI() {

    const moves = allMoves(
        board,
        AI,
        forcedPiece
    );

    if (!moves.length) {
        return null;
    }

    const level = +$("difficulty").value;

    if (level === 1) {

        return moves[
            Math.floor(Math.random() * moves.length)
        ];

    }

    const depth =
        level === 2 ? 2 :
        level === 3 ? 4 : 5;

    const scored = moves.map(m => {

        const {
            board: next,
            forced
        } = play(board, m);

        return {

            m,

            s: minimax(
                next,
                forced ? depth : depth - 1,
                -Infinity,
                Infinity,
                !!forced,
                forced
            ).score

        };
    });

    scored.sort((a, b) => b.s - a.s);

    if (
        level === 2 &&
        Math.random() < 0.22
    ) {

        return scored[
            Math.floor(
                Math.random() *
                Math.min(4, scored.length)
            )
        ].m;

    }

    if (
        level === 3 &&
        Math.random() < 0.07
    ) {

        return scored[
            Math.floor(
                Math.random() *
                Math.min(3, scored.length)
            )
        ].m;

    }

    return scored[0].m;
}

/* =====================================================
   19. ESTATÍSTICAS E RECOMPENSAS
===================================================== */

function recordResult(key) {

    let stats = JSON.parse(
        localStorage.getItem("damaStats") ||
        '{"wins":0,"losses":0,"draws":0}'
    );

    stats[key]++;

    localStorage.setItem(
        "damaStats",
        JSON.stringify(stats)
    );

    updateStats();

    playerData[key] =
        (playerData[key] || 0) + 1;

    const earned =
        key === "wins" ? 30 :
        key === "draws" ? 12 : 5;

    playerData.coins += earned;

    const gained =
        (
            key === "wins" ? 100 :
            key === "draws" ? 40 : 15
        ) * minLevel;

    playerData.points += gained;

    savePlayer();

    setMsg(
        (
            key === "wins" ? "Vitória!" :
            key === "draws" ? "Empate!" :
            "Derrota."
        ) +
        " Você ganhou " +
        earned +
        " moedas."
    );

    let rank = JSON.parse(
        localStorage.getItem("damaRanking2") || "[]"
    );

    rank.push({

        result:
            key === "wins" ? "Vitória" :
            key === "losses" ? "Derrota" : "Empate",

        level: names[minLevel],

        points: gained,

        date: new Date().toLocaleDateString("pt-BR")

    });

    rank = rank
        .sort((x, y) => y.points - x.points)
        .slice(0, 10);

    localStorage.setItem(
        "damaRanking2",
        JSON.stringify(rank)
    );

    updateRanking();
    renderShop();
}

/* =====================================================
   20. SALVAR DADOS DO JOGADOR
===================================================== */

function savePlayer() {

    localStorage.setItem(
        "damaPlayer",
        JSON.stringify(playerData)
    );
}

/* =====================================================
   21. ATUALIZAR ESTATÍSTICAS
===================================================== */

function updateStats() {

    const s = JSON.parse(
        localStorage.getItem("damaStats") ||
        '{"wins":0,"losses":0,"draws":0}'
    );

    $("wins").textContent = s.wins;
    $("losses").textContent = s.losses;
    $("draws").textContent = s.draws;
}

/* =====================================================
   22. RANKING
===================================================== */

function updateRanking() {

    const a = JSON.parse(
        localStorage.getItem("damaRanking2") || "[]"
    );

    const el = $("ranking");

    el.innerHTML = "";

    if (!a.length) {

        el.innerHTML =
            "<li>Jogue uma partida para entrar.</li>";

        return;
    }

    a.sort(
        (x, y) => (y.points || 0) - (x.points || 0)
    );

    a.slice(0, 10).forEach(x => {

        const li = document.createElement("li");

        li.textContent =
            (x.result || "Partida") +
            " • " +
            (x.level || "") +
            " • " +
            (x.points || 0) +
            " pts";

        el.appendChild(li);

    });
}

/* =====================================================
   23. LOJA DE SKINS
===================================================== */

function renderShop() {

    if (!$("shop")) {
        return;
    }

    $("coins").textContent =
        playerData.coins + " moedas";

    const el = $("shop");

    el.innerHTML = "";

    skins.forEach(sk => {

        const owned =
            playerData.owned.includes(sk.id);

        const active =
            playerData.skin === sk.id;

        const card = document.createElement("div");

        card.className = "skin-card";

        const preview = document.createElement("div");

        preview.className = "skin-preview";

        preview.style.background = sk.paint;

        const title = document.createElement("b");

        title.textContent = sk.name;

        const price = document.createElement("div");

        price.textContent =
            owned
                ? "Desbloqueada"
                : sk.cost + " moedas";

        const btn = document.createElement("button");

        btn.textContent =
            active
                ? "Em uso"
                : owned
                    ? "Equipar"
                    : "Comprar";

        btn.disabled =
            active ||
            (!owned && playerData.coins < sk.cost);

        btn.onclick = () => {

            if (!owned) {

                playerData.coins -= sk.cost;

                playerData.owned.push(sk.id);

            }

            playerData.skin = sk.id;

            savePlayer();

            renderShop();
            render();

        };

        card.append(
            preview,
            title,
            price,
            btn
        );

        el.appendChild(card);

    });
}

/* =====================================================
   24. SISTEMA DE ÁUDIO
===================================================== */

function ensureAudio() {

    if (!audioCtx) {

        audioCtx = new (
            window.AudioContext ||
            window.webkitAudioContext
        )();

    }

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }
}

function playTone(freq, duration = 0.12) {

    if (!soundOn) {
        return;
    }

    try {

        ensureAudio();

        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();

        o.type = "sine";

        o.frequency.value = freq;

        g.gain.setValueAtTime(
            0.0001,
            audioCtx.currentTime
        );

        g.gain.exponentialRampToValueAtTime(
            0.07,
            audioCtx.currentTime + 0.015
        );

        g.gain.exponentialRampToValueAtTime(
            0.0001,
            audioCtx.currentTime + duration
        );

        o.connect(g);
        g.connect(audioCtx.destination);

        o.start();

        o.stop(
            audioCtx.currentTime + duration
        );

    } catch (e) {

        console.warn("Erro no áudio:", e);

    }
}

/* =====================================================
   25. NOTAS MUSICAIS
===================================================== */

function playMusicNote(
    freq,
    duration,
    volume,
    wave = "triangle",
    when = 0
) {

    const o = audioCtx.createOscillator();

    const g = audioCtx.createGain();

    const t = audioCtx.currentTime + when;

    o.type = wave;

    o.frequency.setValueAtTime(freq, t);

    g.gain.setValueAtTime(0.0001, t);

    g.gain.exponentialRampToValueAtTime(
        volume,
        t + 0.025
    );

    g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + duration
    );

    o.connect(g);

    g.connect(audioCtx.destination);

    o.start(t);

    o.stop(t + duration + 0.03);
}

/* =====================================================
   26. TRILHAS MUSICAIS ORIGINAIS
===================================================== */

function musicTick() {

    if (!musicOn) {
        return;
    }

    try {

        ensureAudio();

        const tracks = {

            fantasy: {

                notes: [
                    146.83, 174.61, 196, 220,
                    196, 174.61, 164.81, 196,
                    130.81, 164.81, 196, 220,
                    246.94, 220, 196, 174.61
                ],

                wave: "triangle",
                speed: 390,
                vol: 0.026,

                bass: [
                    73.42, 65.41, 87.31, 73.42
                ]

            },

            synth: {

                notes: [
                    220, 277.18, 329.63, 440,
                    392, 329.63, 277.18, 246.94,
                    196, 246.94, 293.66, 392,
                    440, 392, 329.63, 293.66
                ],

                wave: "sawtooth",
                speed: 260,
                vol: 0.012,

                bass: [
                    55, 73.42, 65.41, 82.41
                ]

            },

            calm: {

                notes: [
                    261.63, 329.63, 392, 329.63,
                    293.66, 349.23, 440, 349.23
                ],

                wave: "sine",
                speed: 620,
                vol: 0.021,

                bass: [
                    130.81, 110, 146.83, 130.81
                ]

            }

        };

        const t = tracks[musicTrack] || tracks.fantasy;

        const step = musicStep++;

        playMusicNote(
            t.notes[step % t.notes.length],
            musicTrack === "synth" ? 0.24 : 0.48,
            t.vol,
            t.wave
        );

        if (step % 4 === 0) {

            playMusicNote(
                t.bass[
                    Math.floor(step / 4) % t.bass.length
                ],
                musicTrack === "synth" ? 0.7 : 1.1,
                t.vol * 0.75,
                "sine",
                0.015
            );

        }

        if (
            musicTrack === "fantasy" &&
            step % 8 === 0
        ) {

            playMusicNote(
                t.notes[(step + 4) % t.notes.length] * 2,
                0.8,
                t.vol * 0.35,
                "sine",
                0.04
            );

        }

    } catch (e) {

        console.warn("Erro na trilha:", e);

    }
}

function stopMusic() {

    if (musicTimer) {
        clearInterval(musicTimer);
    }

    musicTimer = null;

    musicOn = false;

    $("musicToggle").textContent =
        "▶ Música: desligada";
}

function startMusic() {

    ensureAudio();

    musicOn = true;

    musicStep = 0;

    musicTick();

    musicTimer = setInterval(
        musicTick,
        ({
            fantasy: 390,
            synth: 260,
            calm: 620
        }[musicTrack] || 390)
    );

    $("musicToggle").textContent =
        "Ⅱ Música: ligada";
}

function toggleMusic() {

    if (musicOn) {

        stopMusic();

    } else {

        startMusic();

    }
}

/* =====================================================
   27. CONTROLES DE MÚSICA E EFEITOS
===================================================== */

$("musicTrack").value = musicTrack;

$("musicTrack").onchange = e => {

    musicTrack = e.target.value;

    localStorage.setItem(
        "damaMusicTrack",
        musicTrack
    );

    if (musicOn) {

        stopMusic();

        startMusic();

    }
};

$("musicToggle").onclick = toggleMusic;

$("soundToggle").onclick = () => {

    soundOn = !soundOn;

    $("soundToggle").textContent =
        soundOn
            ? "🔔 Efeitos: ligados"
            : "🔕 Efeitos: desligados";

};

/* =====================================================
   28. NOVA PARTIDA
===================================================== */

function newGame() {

    clearTimeout(aiTimer);

    board = initial();

    turn = HUMAN;

    selected = null;

    legal = [];

    history = [];

    busy = false;

    ended = false;

    forcedPiece = null;

    quiet = 0;

    minLevel = 4;

    gameInitialized = true;

    setMsg(
        "Escolha uma peça vermelha para começar."
    );

    render();
}

/* =====================================================
   29. RESTAURAR PARTIDA
===================================================== */

function loadGame() {

    try {

        const saved = localStorage.getItem("damaGame");

        if (!saved) {

            newGame();

            return;

        }

        const g = JSON.parse(saved);

        if (
            !g.board ||
            g.board.length !== SIZE ||
            g.board.some(row => !Array.isArray(row) || row.length !== SIZE)
        ) {

            throw new Error("Partida salva inválida.");

        }

        board = g.board;

        turn = g.turn;

        forcedPiece = g.forcedPiece || null;

        history = g.history || [];

        quiet = g.quiet || 0;

        minLevel = g.minLevel || 4;

        $("difficulty").value = g.level || "2";

        selected = null;

        legal = [];

        ended = false;

        busy = false;

        gameInitialized = true;

        if (
            turn === HUMAN &&
            forcedPiece
        ) {

            selected = forcedPiece.slice();

            legal = allMoves(
                board,
                turn,
                forcedPiece
            );

        }

        setMsg("Partida anterior restaurada.");

        render();

        if (turn === AI) {

            setMsg("A IA está calculando...");

            scheduleAI();

        }

    } catch (e) {

        console.error("Erro ao restaurar partida:", e);

        localStorage.removeItem("damaGame");

        newGame();

    }
}

/* =====================================================
   30. DESFAZER JOGADA
===================================================== */

$("undo").onclick = () => {

    if (
        !history.length ||
        busy ||
        ended
    ) {
        return;
    }

    let prev;

    do {

        prev = history.pop();

    } while (
        history.length &&
        !(
            prev.turn === HUMAN &&
            !prev.forcedPiece
        )
    );

    if (!prev) {
        return;
    }

    board = prev.board;

    turn = prev.turn;

    forcedPiece = prev.forcedPiece || null;

    quiet = prev.quiet;

    ended = false;

    selected = null;

    legal = [];

    render();

    setMsg(
        "Jogada desfeita, incluindo toda a sequência de capturas."
    );

};

/* =====================================================
   31. SISTEMA DE DICAS
===================================================== */

$("hint").onclick = () => {

    if (
        turn !== HUMAN ||
        ended ||
        busy
    ) {
        return;
    }

    const ms = allMoves(
        board,
        HUMAN,
        forcedPiece
    );

    if (!ms.length) {
        return;
    }

    const m = ms.sort(
        (a, b) =>
            b.captures.length -
            a.captures.length
    )[0];

    selected = m.from;

    legal = ms.filter(
        x =>
            x.from[0] === m.from[0] &&
            x.from[1] === m.from[1]
    );

    render();

    setMsg(
        "Dica: tente a peça destacada e uma das casas verdes."
    );

};

/* =====================================================
   32. DIFICULDADE
===================================================== */

$("difficulty").onchange = () => {

    $("levelLabel").textContent =
        "Nível: " +
        names[+$("difficulty").value];

    saveGame();

};

/* =====================================================
   33. PAPEL DE PAREDE
===================================================== */

$("wallpaper").onchange = e => {

    document.body.className =
        "wallpaper-" + e.target.value;

    localStorage.setItem(
        "damaWallpaper",
        e.target.value
    );

};

const savedWall =
    localStorage.getItem("damaWallpaper") ||
    "classic";

$("wallpaper").value = savedWall;

document.body.className =
    "wallpaper-" + savedWall;

/* =====================================================
   34. NAVEGAÇÃO - TELA INICIAL
===================================================== */

/* COMEÇAR NOVA PARTIDA */

function enterGame() {

    $("homeScreen").classList.add("hidden");

    $("gameScreen").classList.remove("hidden");

    newGame();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}

/* CONTINUAR PARTIDA SALVA */

function continueGame() {

    const savedGame =
        localStorage.getItem("damaGame");

    if (!savedGame) {

        alert(
            "Não existe nenhuma partida salva. Clique em JOGAR para começar."
        );

        return;

    }

    $("homeScreen").classList.add("hidden");

    $("gameScreen").classList.remove("hidden");

    loadGame();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}

/* VOLTAR AO MENU */

function backHome() {

    /*
       Não interrompe uma jogada da IA.
       A partida permanece salva e poderá
       ser retomada pelo menu.
    */

    if (busy) {

        clearTimeout(aiTimer);

        busy = false;

    }

    saveGame();

    $("gameScreen").classList.add("hidden");

    $("homeScreen").classList.remove("hidden");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}

/* =====================================================
   35. ABRIR SEÇÕES DO MENU
===================================================== */

function openSection(section) {

    if (!gameInitialized) {
        if (localStorage.getItem("damaGame")) {
            loadGame();
        } else {
            newGame();
        }
    }

    $("homeScreen").classList.add("hidden");

    $("gameScreen").classList.remove("hidden");

    const sections = {

        settings: $("musicTrack").closest(".group"),

        shop: $("shop").closest(".group"),

        ranking: $("ranking").closest(".ranking-wrap"),

        stats: $("wins").closest(".stats-wrap"),

        help: $("ranking").closest(".ranking-wrap").nextElementSibling

    };

    const target = sections[section];

    if (target) {

        target.scrollIntoView({

            behavior: "smooth",

            block: "center"

        });

    }

}

/* =====================================================
   36. INICIALIZAÇÃO DOS BOTÕES
===================================================== */

$("newGame").onclick = newGame;

/* =====================================================
   37. INICIALIZAÇÃO DO SISTEMA
===================================================== */

function initializeGame() {

    updateStats();

    updateRanking();

    renderShop();

    $("homeScreen").classList.remove("hidden");

    $("gameScreen").classList.add("hidden");

    /*
       O jogo só será carregado quando
       o usuário escolher JOGAR ou CONTINUAR.
    */

}

/* =====================================================
   38. SERVICE WORKER - FUNCIONAMENTO OFFLINE
===================================================== */

if (
    "serviceWorker" in navigator &&
    location.protocol !== "file:"
) {

    window.addEventListener("load", () => {

        navigator.serviceWorker
            .register("./sw.js")
            .catch(error => {

                console.warn(
                    "Não foi possível registrar o modo offline:",
                    error
                );

            });

    });

}

/* =====================================================
   39. INICIAR APLICAÇÃO
===================================================== */

initializeGame();