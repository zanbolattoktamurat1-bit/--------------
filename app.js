(function () {
  "use strict";

  const LEVELS = [
    { name: "Бастапқы білім", short: "Бастапқы", theme: "Негізгі ұғымдар, болмыс және оның түрлері" },
    { name: "Түсіну және салыстыру", short: "Салыстыру", theme: "Субстанция, философиялық бағыттар және ойшылдар" },
    { name: "Терең талдау", short: "Талдау", theme: "Материя, қозғалыс және болмыстың категориялары" },
    { name: "Эксперттік сынақ", short: "Эксперт", theme: "Философиялық теориялар және қолданбалы талдау" }
  ];
  const TOPICS = [
    [20, "Болмыс және онтология"],
    [40, "Метафизика және философиялық әдіс"],
    [59, "Субстанция және философиялық бағыттар"],
    [79, "Ежелгі философиядағы архэ және болмыс"],
    [99, "Материализм және идеализм"],
    [119, "Материя және сана"],
    [139, "Қозғалыс, кеңістік және уақыт"],
    [159, "Болмыс түрлері мен категориялары"],
    [179, "Философтар және теорияларды бағалау"],
    [200, "Қолданбалы сұрақтар және қорытынды"]
  ];
  const STORAGE_KEY = "bolmysQuiz.v1";
  const app = document.getElementById("app");
  const nav = document.getElementById("mainNav");
  let state = loadState();
  let page = "home";

  function emptyState() {
    return { attempts: [], mistakes: {}, mastered: [], unlocked: 1, session: null };
  }
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return emptyState();
      return {
        attempts: Array.isArray(saved.attempts) ? saved.attempts : [],
        mistakes: saved.mistakes && typeof saved.mistakes === "object" ? saved.mistakes : {},
        mastered: Array.isArray(saved.mastered) ? saved.mastered : [],
        unlocked: Math.min(4, Math.max(1, Number(saved.unlocked) || 1)),
        session: saved.session && Array.isArray(saved.session.questions) ? saved.session : null
      };
    } catch (error) {
      console.error("Сақталған прогресті оқу мүмкін болмады:", error);
      return emptyState();
    }
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Прогресті сақтау мүмкін болмады:", error);
      showToast("Прогресті сақтау мүмкін болмады. Браузер жадын тексеріңіз.");
    }
  }
  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }
  function topicFor(index) {
    return TOPICS.find(function (item) { return index <= item[0]; })[1];
  }
  function levelFor(index) {
    return Math.min(4, Math.floor((index - 1) / 50) + 1);
  }
  function questions() {
    return window.QUIZ_SOURCE.map(function (row, i) {
      return { id: i + 1, text: row[0], answer: row[1], topic: topicFor(i + 1), level: levelFor(i + 1) };
    });
  }
  const BANK = questions();
  function shuffle(list) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = result[i]; result[i] = result[j]; result[j] = tmp;
    }
    return result;
  }
  function buildChoices(question) {
    const candidates = BANK.filter(function (q) {
      return q.topic === question.topic && q.id !== question.id && q.answer.trim() !== question.answer.trim();
    });
    const unique = [];
    candidates.forEach(function (q) {
      if (!unique.some(function (answer) { return answer.toLowerCase() === q.answer.toLowerCase(); })) unique.push(q.answer);
    });
    const distractors = shuffle(unique).slice(0, 3);
    while (distractors.length < 3) {
      const fallback = BANK.find(function (q) {
        return q.id !== question.id && q.answer !== question.answer && !distractors.includes(q.answer);
      });
      if (!fallback) break;
      distractors.push(fallback.answer);
    }
    return shuffle([question.answer].concat(distractors));
  }
  function pct(score, total) { return total ? Math.round(score * 100 / total) : 0; }
  function grade(percent) {
    if (percent >= 90) return "Өте жақсы";
    if (percent >= 75) return "Жақсы";
    if (percent >= 50) return "Орташа";
    return "Қайталау қажет";
  }
  function bestByLevel(level) {
    const tries = state.attempts.filter(function (attempt) { return attempt.mode === "guided" && attempt.level === level; });
    return tries.reduce(function (best, item) { return Math.max(best, item.score); }, 0);
  }
  function topicStats() {
    const map = {};
    BANK.forEach(function (q) { map[q.topic] = map[q.topic] || { total: 0, correct: 0 }; });
    state.attempts.forEach(function (attempt) {
      (attempt.items || []).forEach(function (item) {
        if (map[item.topic]) {
          map[item.topic].total++;
          if (item.correct) map[item.topic].correct++;
        }
      });
    });
    return Object.keys(map).map(function (topic) {
      const counts = map[topic];
      return { topic: topic, total: counts.total, correct: counts.correct, rate: counts.correct / counts.total };
    }).filter(function (item) { return item.total > 0; });
  }
  function overallMetrics() {
    const bestTotal = [1, 2, 3, 4].reduce(function (sum, level) { return sum + bestByLevel(level); }, 0);
    const attemptsWithScores = state.attempts;
    const average = attemptsWithScores.length
      ? Math.round(attemptsWithScores.reduce(function (sum, a) { return sum + a.percent; }, 0) / attemptsWithScores.length)
      : 0;
    const answeredCorrect = new Set(state.mastered);
    state.attempts.forEach(function (attempt) {
      (attempt.items || []).forEach(function (item) { if (item.correct) answeredCorrect.add(item.id); });
    });
    return { bestTotal: bestTotal, average: average, progress: Math.round(answeredCorrect.size / 200 * 100), correctQuestions: answeredCorrect.size };
  }
  function levelCard(level, compact) {
    const score = bestByLevel(level);
    const unlocked = level <= state.unlocked;
    const title = LEVELS[level - 1].name;
    return '<article class="level-card ' + (unlocked ? "available" : "locked") + '" ' +
      (unlocked ? 'data-start-level="' + level + '" data-mode="guided"' : "") + '>' +
      '<div class="level-top"><span class="level-icon">' + (unlocked ? "0" + level : "🔒") + '</span>' +
      '<span class="pill ' + (unlocked ? "" : "locked") + '">' + (unlocked ? (score ? "Ашық · " + score + "/50" : "Ашық") : "Жабық") + '</span></div>' +
      '<h3>' + esc(title) + '</h3><p>' + esc(LEVELS[level - 1].theme) + '</p>' +
      '<div class="level-foot"><span>50 сұрақ</span><strong>' + (unlocked ? (score ? score + " балл" : "Бастау ›") : "70% қажет") + '</strong></div>' +
      '<div class="level-mini-track"><div class="level-mini-fill" style="width:' + score * 2 + '%"></div></div></article>';
  }
  function renderHome() {
    const m = overallMetrics();
    const last = state.session;
    const primaryLabel = last ? "Тестті жалғастыру" : "Тестті бастау";
    app.innerHTML =
      '<section class="hero"><div class="hero-copy"><span class="eyebrow">Практикалық сабақ 4 · Философия</span>' +
      '<h1>БОЛМЫС —<br>ФИЛОСОФИЯ QUIZ</h1>' +
      '<p>Онтология, метафизика және болмыстың субстанциялық концепциялары бойынша біліміңді тексер.</p>' +
      '<div class="hero-actions"><button class="button button-primary" data-action="' + (last ? "resume" : "start-first") + '">' + primaryLabel + ' <span aria-hidden="true">→</span></button>' +
      '<button class="button button-ghost" data-page="mistakes">Қателерімді қайталау</button>' +
      '<button class="button button-ghost" data-page="achievements">Жетістіктерім</button></div></div></section>' +
      '<section class="home-grid"><div class="stats-grid">' +
      statCard("Барлық сұрақ", "200", "4 деңгей · әрқайсысында 50 сұрақ") +
      statCard("Орындалған тест", String(state.attempts.length), "Қайта тапсырған тесттер де есептеледі") +
      statCard("Жалпы жинаған балл", m.bestTotal + " / 200", "Деңгейлердегі ең үздік нәтиже") +
      '<div class="card progress-card"><div class="progress-title"><span>Жалпы прогресс</span><strong>' + m.progress + '%</strong></div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + m.progress + '%"></div></div>' +
      '<div class="progress-sub">' + m.correctQuestions + ' / 200 сұраққа кемінде бір рет дұрыс жауап берілді</div></div>' +
      statCard("Орташа нәтиже", m.average + "%", state.attempts.length ? "Барлық тапсырылған тест бойынша" : "Тест тапсырған соң есептеледі") +
      statCard("Ашық деңгейлер", state.unlocked + " / 4", "Келесі деңгейге өту үшін 70% қажет") +
      '</div><div class="card progress-card"><div class="eyebrow">Сенің оқу жолың</div><h3 style="margin:12px 0 7px;font-size:17px">Білімді қадамдап бекіт</h3>' +
      '<p style="font-size:11px;line-height:1.7;color:#8390a3;margin:0 0 16px">Деңгейлерді ретімен тапсырып, әрқайсысынан кемінде 70% жина. Немесе еркін жаттығу режимінде кез келген деңгейді таңда.</p>' +
      '<button class="button button-blue" data-page="levels">Деңгейлерді көру →</button></div></section>' +
      '<div class="section-heading"><div><h2>Оқу деңгейлері</h2><p>Келесі кезең алдыңғы деңгейді меңгерген соң ашылады</p></div><button class="text-button" data-page="levels">Барлық деңгейді көру →</button></div>' +
      '<section class="level-grid">' + [1, 2, 3, 4].map(function (n) { return levelCard(n, true); }).join("") + '</section>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button class="text-button" data-action="free-mode">Еркін жаттығу режимі ↗</button></div>';
  }
  function statCard(label, value, note) {
    return '<div class="card stat-card"><div class="stat-label">' + esc(label) + '</div><strong class="stat-value">' + esc(value) + '</strong><div class="stat-note">' + esc(note) + '</div></div>';
  }
  function renderLevels() {
    const list = [1, 2, 3, 4].map(function (n) {
      const score = bestByLevel(n);
      const locked = n > state.unlocked;
      return '<article class="card level-row"><span class="level-icon">' + (locked ? "🔒" : "0" + n) + '</span>' +
        '<div class="level-row-copy"><h3>' + esc(LEVELS[n - 1].name) + ' <span class="pill ' + (locked ? "locked" : "") + '">' +
        (locked ? "Құлыптаулы" : (score ? "Ең жақсысы: " + score + "/50" : "Ашық")) + '</span></h3><p>' + esc(LEVELS[n - 1].theme) + ' · 50 сұрақ</p></div>' +
        '<div class="level-row-score"><span>Прогресс</span><div class="level-mini-track"><div class="level-mini-fill" style="width:' + score * 2 + '%"></div></div></div>' +
        '<div class="level-row-action">' +
        (locked ? '<span style="font-size:10px;color:#99a3b2">Алдыңғы деңгейден 70% қажет</span>' :
          '<button class="button button-blue button-small" data-start-level="' + n + '" data-mode="guided">Бастау →</button>') +
        '</div></article>';
    }).join("");
    app.innerHTML = '<header class="page-title"><div><span class="eyebrow">Оқу бағдарламасы</span><h1>Тест деңгейлері</h1><p>Әр деңгейде 50 сұрақ · өту межесі — 70%</p></div>' +
      '<div class="mode-switch"><button class="selected" data-action="set-guided">Кезеңмен өту</button><button data-action="free-mode">Еркін жаттығу</button></div></header>' +
      (state.unlocked < 4 ? '<div class="notice">Келесі деңгейді ашу үшін алдыңғы деңгейді кемінде 70% нәтижемен аяқта. Еркін жаттығуда деңгейлер ашылу шартына бағынбайды.</div>' : "") +
      '<section class="level-list">' + list + '</section>';
  }
  function startTest(level, mode, ids) {
    const selected = ids ? BANK.filter(function (q) { return ids.includes(q.id); }) : BANK.filter(function (q) { return q.level === level; });
    if (!selected.length) return;
    const sequence = shuffle(selected);
    state.session = {
      mode: mode,
      level: level,
      title: ids ? "Қателерді қайталау" : LEVELS[level - 1].name,
      questions: sequence.map(function (q) {
        const choices = buildChoices(q);
        return { id: q.id, choices: choices, selected: null };
      }),
      index: 0,
      startedAt: Date.now()
    };
    save();
    page = "quiz";
    render();
  }
  function currentSessionQuestion() {
    const session = state.session;
    return session.questions[session.index];
  }
  function renderQuiz() {
    const session = state.session;
    if (!session) { page = "home"; render(); return; }
    const item = currentSessionQuestion();
    const q = BANK[item.id - 1];
    const total = session.questions.length;
    const pos = session.index + 1;
    const progress = pct(pos, total);
    const remaining = total - pos;
    app.innerHTML = '<section class="quiz-wrap"><div class="quiz-head"><div class="quiz-level"><span class="level-icon">' +
      (session.mode === "mistakes" ? "↻" : "0" + session.level) + '</span><div><strong>' + esc(session.title) +
      '</strong><span>' + (session.mode === "free" ? "Еркін жаттығу" : session.mode === "mistakes" ? "Қате жауаптарды бекіту" : "Кезеңмен өту") +
      '</span></div></div><div class="quiz-tools"><button class="text-button" data-action="quit">Тесттен шығу ✕</button><div class="quiz-counter">' + pos +
      ' / ' + total + ' <small>сұрақ · қалды: ' + remaining + '</small></div></div></div>' +
      '<div class="quiz-progress"><div class="progress-fill" style="width:' + progress + '%"></div></div>' +
      '<article class="card question-card"><div class="question-tag"><span class="question-number">СҰРАҚ ' + String(q.id).padStart(3, "0") +
      '</span><span class="topic-tag">' + esc(q.topic) + '</span></div><h2>' + esc(q.text) + '</h2><div class="answers">' +
      item.choices.map(function (choice, index) {
        const letters = ["A", "B", "C", "D"];
        const isCorrect = item.selected !== null && choice === q.answer;
        const isWrong = item.selected === choice && choice !== q.answer;
        const answerClass = isCorrect ? " correct" : (isWrong ? " incorrect" : "");
        return '<button class="answer-option' + answerClass + '" data-choice="' + index + '" ' + (item.selected ? "disabled" : "") + '>' +
          '<span class="answer-letter">' + letters[index] + '</span><span>' + esc(choice) + '</span></button>';
      }).join("") + '</div>' +
      (item.selected ? '<div class="answer-feedback ' + (item.selected === q.answer ? "positive" : "negative") + '" role="status" aria-live="polite">' +
        (item.selected === q.answer ? '<strong>Дұрыс жауап!</strong>' : '<strong>Қате жауап.</strong> Дұрыс жауап: <strong>' + esc(q.answer) + '</strong>') +
        '<span>Түсіндірме: ' + esc(q.answer) + '</span></div>' : "") +
      '<div class="quiz-footer"><span class="quiz-footer-note">Жауапты таңдап, келесі сұраққа өт</span><div class="quiz-buttons">' +
      '<button class="button button-pale" data-action="previous" ' + (session.index === 0 ? "disabled" : "") + '>← Алдыңғы сұрақ</button>' +
      '<button class="button button-blue" data-action="next" ' + (!item.selected ? "disabled" : "") + '>' +
      (pos === total ? "Нәтижені көру ✓" : "Келесі сұрақ →") + '</button></div></div></article></section>';
  }
  function finishTest() {
    const session = state.session;
    if (!session || session.questions.some(function (q) { return !q.selected; })) return;
    const items = session.questions.map(function (entry) {
      const q = BANK[entry.id - 1];
      const correct = entry.selected === q.answer;
      return { id: q.id, topic: q.topic, correct: correct, selected: entry.selected, answer: q.answer };
    });
    const score = items.filter(function (item) { return item.correct; }).length;
    const percent = pct(score, items.length);
    const attempt = {
      id: Date.now(),
      mode: session.mode,
      level: session.level,
      title: session.title,
      score: score,
      total: items.length,
      percent: percent,
      date: new Date().toISOString(),
      items: items
    };
    state.attempts.push(attempt);
    items.forEach(function (item) {
      if (item.correct) {
        if (!state.mastered.includes(item.id)) state.mastered.push(item.id);
        delete state.mistakes[item.id];
      } else {
        state.mistakes[item.id] = {
          id: item.id,
          selected: item.selected,
          answer: item.answer,
          topic: item.topic,
          level: session.level,
          updatedAt: attempt.date
        };
        const masteredIndex = state.mastered.indexOf(item.id);
        if (masteredIndex !== -1) state.mastered.splice(masteredIndex, 1);
      }
    });
    if (session.mode === "guided" && percent >= 70 && session.level >= state.unlocked && session.level < 4) {
      state.unlocked = session.level + 1;
    }
    state.session = null;
    save();
    page = "results";
    renderResult(attempt);
  }
  function renderResult(attempt) {
    const mistakes = attempt.items.filter(function (item) { return !item.correct; });
    const unlockedNow = attempt.mode === "guided" && attempt.percent >= 70 && attempt.level < 4 && state.unlocked === attempt.level + 1;
    const allGuided = [1, 2, 3, 4].every(function (level) { return state.attempts.some(function (a) { return a.mode === "guided" && a.level === level; }); });
    const overall = overallMetrics();
    const message = attempt.percent >= 90 ? "Сен болмыс тақырыбын өте жақсы меңгердің!" :
      attempt.percent >= 75 ? "Жақсы нәтиже! Біліміңді одан әрі бекіте түс." :
      attempt.percent >= 50 ? "Негізгі түсініктер бар. Қателермен жұмыс жасап, қайта байқап көр." :
      "Кейбір категорияларды қайталау қажет. Қателермен жұмыс бөлімін пайдалан.";
    const details = mistakes.length ? mistakes.map(function (item) { return mistakeCard(item, true); }).join("") :
      '<div class="card empty-state"><div class="empty-icon">✓</div><h2>Қате жауап жоқ!</h2><p>Бұл тесттегі барлық сұраққа дұрыс жауап бердің.</p></div>';
    const fullSummary = allGuided ? '<section class="result-section"><h2>Төрт деңгей бойынша қорытынды</h2>' +
      '<div class="card"><div class="chart-area">' + [1, 2, 3, 4].map(function (level) {
        const score = bestByLevel(level);
        return '<div class="chart-col"><div class="chart-bar" style="height:' + Math.max(3, score * 2.2) + 'px"></div><span>' + level + '-деңгей</span></div>';
      }).join("") + '</div><div style="display:flex;justify-content:space-between;padding-top:15px;font-size:11px;color:#79879a"><span>Үздік нәтижелердің жиыны</span><strong>' +
      overall.bestTotal + ' / 200 · ' + pct(overall.bestTotal, 200) + '%</strong></div></div></section>' : "";
    app.innerHTML = '<div class="quiz-wrap"><section class="result-hero"><div><span class="eyebrow" style="color:#80dce5">' +
      (attempt.mode === "mistakes" ? "ҚАЙТА ТАПСЫРУ НӘТИЖЕСІ" : "ТЕСТ АЯҚТАЛДЫ") + '</span><h1>' + esc(grade(attempt.percent)) +
      ' — ' + attempt.score + ' / ' + attempt.total + '</h1><p>' + esc(message) + '</p>' +
      (unlockedNow ? '<p style="margin-top:12px;color:#a8f3d9">Керемет! Келесі деңгей ашылды.</p>' : "") +
      (attempt.mode === "guided" && attempt.percent < 70 && attempt.level < 4 ? '<p style="margin-top:12px;color:#ffd9aa">Бұл деңгейді қайта тапсырып, білімді бекіту қажет.</p>' : "") +
      '</div><div class="score-circle" style="--score-angle:' + attempt.percent * 3.6 + 'deg"><span>' + attempt.percent + '%</span></div></section>' +
      '<div class="result-stats"><div class="card result-stat"><strong style="color:#23a77a">' + attempt.score + '</strong><span>Дұрыс жауап</span></div>' +
      '<div class="card result-stat"><strong style="color:#df7954">' + mistakes.length + '</strong><span>Қате жауап</span></div>' +
      '<div class="card result-stat"><strong>' + attempt.total + '</strong><span>Жалпы сұрақ</span></div></div>' +
      '<div style="display:flex;gap:9px;flex-wrap:wrap;margin:15px 0"><button class="button button-blue" data-page="mistakes">Қателермен жұмыс →</button>' +
      (mistakes.length ? '<button class="button button-pale" data-action="retake-last">Қателерімді қайта тапсыру</button>' : "") +
      '<button class="button button-pale" data-page="levels">Деңгейлерге оралу</button><button class="button button-pale" data-page="achievements">Жалпы нәтижелер</button></div>' +
      fullSummary + '<section class="result-section"><h2>Қате жауаптар · ' + mistakes.length + '</h2><div class="mistake-list">' + details +
      '</div></section><section class="result-section"><h2>Тест нәтижесі</h2><div class="card"><div class="topic-results">' +
      attemptTopicRows(attempt) + '</div></div></section></div>';
    app.focus();
  }
  function attemptTopicRows(attempt) {
    const map = {};
    attempt.items.forEach(function (item) {
      map[item.topic] = map[item.topic] || { n: 0, c: 0 };
      map[item.topic].n++;
      if (item.correct) map[item.topic].c++;
    });
    return Object.keys(map).map(function (topic) {
      const item = map[topic]; const rate = pct(item.c, item.n);
      return '<div class="topic-row"><span>' + esc(topic) + '</span><div class="progress-track" style="margin:0"><div class="progress-fill" style="width:' + rate + '%"></div></div><strong>' + rate + '%</strong></div>';
    }).join("");
  }
  function mistakeCard(item, compact) {
    const q = BANK[item.id - 1];
    return '<article class="card mistake-card"><p class="mistake-question">' + esc(q.text) + '</p>' +
      (item.selected ? '<p class="mistake-detail"><strong>Сенің жауабың:</strong> ' + esc(item.selected) + '</p>' : "") +
      '<p class="mistake-detail"><strong>Дұрыс жауап:</strong> ' + esc(q.answer) + '</p>' +
      '<div class="explanation"><strong>Түсіндірме:</strong> ' + esc(q.answer) + ' Бұл сұрақ «' + esc(q.topic) + '» тақырыбына жатады.</div>' +
      (compact ? "" : '<div class="mistake-actions"><button class="button button-pale button-small" data-action="read-question" data-id="' + q.id + '">Қайталап оқу</button></div>') +
      '</article>';
  }
  function renderMistakes() {
    const list = Object.keys(state.mistakes).map(function (id) { return state.mistakes[id]; }).sort(function (a, b) { return a.id - b.id; });
    app.innerHTML = '<header class="page-title"><div><span class="eyebrow">Қателерді бекіту</span><h1>Қателермен жұмыс</h1><p>Қате сұрақтар мұнда автоматты түрде жиналады. Дұрыс жауап бергенде меңгерілгендерге ауысады.</p></div>' +
      (list.length ? '<button class="button button-blue" data-action="retake-mistakes">Қателерімді қайта тапсыру →</button>' : "") + '</header>' +
      (list.length ? '<div style="display:flex;gap:10px;margin-bottom:15px"><span class="pill" style="font-size:11px">' + list.length + ' қате сұрақ</span><span class="pill" style="background:#edf4ff;color:#3477ca;font-size:11px">' + state.mastered.length + ' меңгерілген</span></div>' +
        '<section class="mistake-list">' + list.map(function (item) { return mistakeCard(item, false); }).join("") + '</section>' :
        '<div class="card empty-state"><div class="empty-icon">✓</div><h2>Қателер жоқ — жарайсың!</h2><p>Тесттерде қате жіберген сұрақтарың осы бөлімде пайда болады. Қайталап тапсырып, меңгерілген сұрақтар қатарына өткізе аласың.</p><button class="button button-blue" data-page="levels">Тест тапсыру →</button></div>');
  }
  function renderReview() {
    const level = document.getElementById("reviewLevel") ? document.getElementById("reviewLevel").value : "all";
    const topic = document.getElementById("reviewTopic") ? document.getElementById("reviewTopic").value : "all";
    const query = document.getElementById("reviewQuery") ? document.getElementById("reviewQuery").value.toLowerCase().trim() : "";
    const filtered = BANK.filter(function (q) {
      return (level === "all" || q.level === Number(level)) && (topic === "all" || q.topic === topic) &&
        (!query || (q.text + " " + q.answer).toLowerCase().includes(query));
    });
    const topics = Array.from(new Set(BANK.map(function (q) { return q.topic; })));
    app.innerHTML = '<header class="page-title"><div><span class="eyebrow">Білімді бекіту</span><h1>Сұрақтар мен жауаптарды қайталау</h1><p>200 сұрақтың дұрыс жауаптары мен тақырыптарын қарап шық.</p></div><span class="pill" style="font-size:11px">Барлығы 200 сұрақ</span></header>' +
      '<div class="review-toolbar"><input class="review-search" id="reviewQuery" type="search" placeholder="Сұрақтан іздеу…" value="' + esc(query) + '" style="min-width:190px;border:1px solid #e3e8f0;border-radius:8px;padding:9px 12px;font:inherit;font-size:11px">' +
      '<select id="reviewLevel"><option value="all">Барлық деңгей</option>' + LEVELS.map(function (item, i) { return '<option value="' + (i + 1) + '" ' + (level === String(i + 1) ? "selected" : "") + '>' + (i + 1) + '-деңгей · ' + esc(item.short) + '</option>'; }).join("") + '</select>' +
      '<select id="reviewTopic"><option value="all">Барлық тақырып</option>' + topics.map(function (item) { return '<option ' + (topic === item ? "selected" : "") + '>' + esc(item) + '</option>'; }).join("") + '</select></div>' +
      '<p style="font-size:10px;color:#8b97a8;margin:0 0 10px">' + filtered.length + ' сұрақ көрсетілді · жауапты ашу үшін сұрақты бас</p><section class="review-list">' +
      filtered.map(function (q) {
        return '<details class="card review-item"><summary>' + String(q.id).padStart(3, "0") + '. ' + esc(q.text) + '</summary>' +
          '<div class="review-answer"><span class="topic-tag">' + esc(q.topic) + '</span><p style="margin:12px 0 0"><strong>Дұрыс жауап:</strong> ' + esc(q.answer) + '</p>' +
          '<p style="margin:6px 0 0"><strong>Түсіндірме:</strong> ' + esc(q.answer) + '</p></div></details>';
      }).join("") + '</section>';
    const qInput = document.getElementById("reviewQuery");
    qInput.addEventListener("input", function () {
      const pos = qInput.selectionStart;
      const value = qInput.value;
      renderReview();
      const newInput = document.getElementById("reviewQuery");
      newInput.focus();
      newInput.setSelectionRange(pos, pos);
    });
    document.getElementById("reviewLevel").addEventListener("change", renderReview);
    document.getElementById("reviewTopic").addEventListener("change", renderReview);
  }
  function renderAchievements() {
    const m = overallMetrics();
    const topics = topicStats().filter(function (item) { return item.correct > 0; });
    const strongest = topics.slice().sort(function (a, b) { return b.rate - a.rate; }).slice(0, 3);
    const weakest = topics.slice().sort(function (a, b) { return a.rate - b.rate; }).slice(0, 3);
    const badges = [
      ["✦", "Алғашқы қадам", "Бірінші тестті аяқта", state.attempts.length > 0],
      ["✓", "Мінсіз нәтиже", "Тесттен 100% жина", state.attempts.some(function (a) { return a.percent === 100; })],
      ["↗", "Алға ұмтыл", "2-деңгейді аш", state.unlocked >= 2],
      ["◆", "Төрт белес", "Барлық деңгейді аш", state.unlocked >= 4],
      ["◎", "Қателерді жең", "10 сұрақты меңгер", state.mastered.length >= 10],
      ["★", "Үздік нәтиже", "Жалпы 180/200 балл жина", m.bestTotal >= 180]
    ];
    const history = state.attempts.slice().reverse().slice(0, 10);
    app.innerHTML = '<header class="page-title"><div><span class="eyebrow">Жеке кабинет</span><h1>Менің жетістіктерім</h1><p>Нәтижелерің осы құрылғыда автоматты сақталады.</p></div>' +
      '<button class="button button-pale" data-action="export">Нәтижені жүктеу ↓</button></header>' +
      '<section class="stats-grid" style="margin-bottom:20px">' + statCard("Үздік жалпы балл", m.bestTotal + " / 200", "Әр деңгейдегі үздік нәтиже") +
      statCard("Орташа нәтиже", m.average + "%", state.attempts.length + " тест негізінде") +
      statCard("Меңгерілген сұрақ", state.mastered.length, "Қате тесттен кейін дұрыс жауап берген") + '</section>' +
      '<div class="section-heading"><div><h2>Жетістіктер</h2><p>Белгілер тест нәтижелеріне қарай ашылады</p></div></div><section class="achievement-grid">' +
      badges.map(function (b) { return '<article class="card achievement ' + (b[3] ? "" : "locked") + '"><div class="achievement-icon">' + (b[3] ? b[0] : "🔒") + '</div><h3>' + esc(b[1]) + '</h3><p>' + esc(b[2]) + (b[3] ? " · Ашылды" : "") + '</p></article>'; }).join("") +
      '</section><section class="result-section"><h2>Тақырыптар бойынша нәтиже</h2><div class="card"><div class="topic-results">' +
      (strongest.length ? strongest.map(function (item) { return topicRow(item, "Жақсы меңгерілген"); }).join("") : '<p style="font-size:11px;color:#8794a6">Тақырыптық нәтиже тест тапсырғаннан кейін көрсетіледі.</p>') +
      (weakest.length ? weakest.map(function (item) { return topicRow(item, "Қайталау қажет"); }).join("") : "") +
      '</div></div></section><section class="result-section"><h2>Соңғы тест нәтижелері</h2><div class="card">' +
      (history.length ? '<div style="overflow-x:auto"><table class="history-table"><thead><tr><th>Тест</th><th>Күні</th><th>Балл</th><th>Нәтиже</th></tr></thead><tbody>' +
        history.map(function (a) { return '<tr><td>' + esc(a.title) + '</td><td>' + new Date(a.date).toLocaleDateString("kk-KZ") + '</td><td>' + a.score + ' / ' + a.total + '</td><td><strong>' + a.percent + '%</strong> · ' + esc(grade(a.percent)) + '</td></tr>'; }).join("") +
        '</tbody></table></div>' : '<div class="empty-state" style="padding:25px"><p>Тапсырылған тест нәтижелері әзірге жоқ.</p></div>') +
      '</div></section><section class="result-section"><h2>Сақталған прогресс</h2><div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:15px"><span style="font-size:11px;color:#78869b">Бұл браузерде сақталған деректерді қажет болса өшіруге болады.</span><button class="button button-danger button-small" data-action="clear-data">Прогресті тазарту</button></div></section>';
  }
  function topicRow(item, label) {
    return '<div class="topic-row"><span>' + esc(item.topic) + '</span><div><div style="display:flex;justify-content:space-between;font-size:9px;margin-bottom:4px"><span>' + label + '</span><span>' + item.correct + ' / ' + item.total + '</span></div>' +
      '<div class="progress-track" style="margin:0"><div class="progress-fill" style="width:' + Math.round(item.rate * 100) + '%"></div></div></div><strong>' + Math.round(item.rate * 100) + '%</strong></div>';
  }
  function render() {
    if (page === "home") renderHome();
    else if (page === "levels") renderLevels();
    else if (page === "quiz") renderQuiz();
    else if (page === "mistakes") renderMistakes();
    else if (page === "review") renderReview();
    else if (page === "achievements") renderAchievements();
    document.querySelectorAll(".nav-link").forEach(function (button) {
      button.classList.toggle("active", button.dataset.page === page || (page === "results" && button.dataset.page === "achievements"));
    });
    const badge = document.getElementById("mistakeNavCount");
    badge.textContent = Object.keys(state.mistakes).length;
    badge.style.display = Object.keys(state.mistakes).length ? "" : "none";
    document.getElementById("mainNav").classList.remove("open");
  }
  function showToast(message) {
    let toast = document.querySelector(".toast");
    if (!toast) { toast = document.createElement("div"); toast.className = "toast"; document.body.appendChild(toast); }
    toast.textContent = message;
    toast.classList.add("visible");
    window.setTimeout(function () { toast.classList.remove("visible"); }, 2600);
  }
  function downloadResults() {
    const content = {
      exportDate: new Date().toISOString(),
      totalQuestions: BANK.length,
      unlockedLevel: state.unlocked,
      masteredQuestions: state.mastered,
      mistakes: Object.values(state.mistakes),
      attempts: state.attempts
    };
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "bolmys-quiz-natizheleri.json";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }
  function handleAction(action, target) {
    if (action === "start-first") startTest(1, "guided");
    else if (action === "resume" && state.session) { page = "quiz"; render(); }
    else if (action === "free-mode") {
      if (page === "levels") {
        const modeButtons = document.querySelectorAll(".mode-switch button");
        modeButtons.forEach(function (button) { button.classList.toggle("selected", button.dataset.action === "free-mode"); });
        document.querySelectorAll(".level-row-action").forEach(function (container, i) {
          container.innerHTML = '<button class="button button-pale button-small" data-start-level="' + (i + 1) + '" data-mode="free">Еркін бастау ↗</button>';
        });
        return;
      }
      page = "levels"; render();
      const modeButtons = document.querySelectorAll(".mode-switch button");
      modeButtons.forEach(function (button) { button.classList.toggle("selected", button.dataset.action === "free-mode"); });
      document.querySelectorAll(".level-row-action").forEach(function (container, i) {
        container.innerHTML = '<button class="button button-pale button-small" data-start-level="' + (i + 1) + '" data-mode="free">Еркін бастау ↗</button>';
      });
    } else if (action === "set-guided") {
      renderLevels();
    } else if (action === "previous" && state.session && state.session.index > 0) {
      state.session.index--; save(); renderQuiz();
    } else if (action === "next" && state.session) {
      if (!currentSessionQuestion().selected) return;
      if (state.session.index === state.session.questions.length - 1) finishTest();
      else { state.session.index++; save(); renderQuiz(); }
    } else if (action === "quit") {
      if (window.confirm("Тесттен шығу керек пе? Жауаптарың сақталып, кейін жалғастыра аласың.")) { page = "home"; render(); }
    } else if (action === "retake-mistakes") {
      const ids = Object.keys(state.mistakes).map(Number);
      if (ids.length) startTest(0, "mistakes", ids);
    } else if (action === "retake-last") {
      const attempt = state.attempts[state.attempts.length - 1];
      const ids = attempt.items.filter(function (item) { return !item.correct && state.mistakes[item.id]; }).map(function (item) { return item.id; });
      if (ids.length) startTest(0, "mistakes", ids);
      else { page = "mistakes"; render(); }
    } else if (action === "read-question") {
      const q = BANK[Number(target.dataset.id) - 1];
      if (!q) return;
      page = "review"; render();
      const query = document.getElementById("reviewQuery");
      query.value = q.text.slice(0, 45);
      renderReview();
    } else if (action === "export") downloadResults();
    else if (action === "clear-data") {
      if (window.confirm("Барлық тест нәтижелері, қателер және прогресс осы браузерден өшірілсін бе?")) {
        state = emptyState(); save(); page = "home"; render();
      }
    }
  }
  document.addEventListener("click", function (event) {
    const target = event.target.closest("button, [data-page], [data-start-level], .level-card.available");
    if (!target) return;
    if (target.dataset.page) {
      page = target.dataset.page;
      render();
      return;
    }
    if (target.dataset.startLevel) {
      const level = Number(target.dataset.startLevel);
      const mode = target.dataset.mode || "guided";
      if (mode === "guided" && level > state.unlocked) {
        showToast("Бұл деңгейді қайта тапсырып, білімді бекіту қажет.");
        return;
      }
      startTest(level, mode);
      return;
    }
    if (target.classList.contains("answer-option") && state.session && !currentSessionQuestion().selected) {
      const choice = state.session.questions[state.session.index].choices[Number(target.dataset.choice)];
      state.session.questions[state.session.index].selected = choice;
      save(); renderQuiz(); return;
    }
    if (target.dataset.action) handleAction(target.dataset.action, target);
  });
  document.getElementById("menuToggle").addEventListener("click", function () {
    nav.classList.toggle("open");
  });

  if (!Array.isArray(window.QUIZ_SOURCE) || BANK.length !== 200) {
    console.error("Сұрақтар базасы 200 сұрақтан тұруы керек. Қазіргі саны:", BANK.length);
    app.innerHTML = '<div class="card empty-state"><h2>Сұрақтар базасын жүктеу қатесі</h2><p>Сұрақтар саны 200 емес. Бетті жаңартып көріңіз немесе қолдау қызметіне хабарласыңыз.</p></div>';
    return;
  }
  render();
})();
