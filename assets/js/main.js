/* ダイニングバー 52番街 — 共通スクリプト */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // パララックス用の画面の高さ：スマホのアドレスバーが出たり隠れたりしても変わらない値（ページの初期の表示領域）。
  // window.innerHeight はアドレスバーの出入りで変わるため、指を離したときに位置の計算が変わってカクッと動いてしまう
  const stableVH = () => document.documentElement.clientHeight || window.innerHeight;
  // 画面の大きさが本当に変わったときだけ fn を呼ぶ（アドレスバーの出入りだけでは呼ばない）
  const onViewResize = (fn) => {
    let w = window.innerWidth, h = stableVH();
    window.addEventListener('resize', () => {
      const nw = window.innerWidth, nh = stableVH();
      if (nw === w && nh === h) return;
      w = nw; h = nh;
      fn();
    });
  };
  /* ---------- ローディング画面 ----------
     head のスクリプトが <html class="is-loading"> を付けて表示。ページ（画像・フォント）の読み込みが
     終わったら、最低表示時間を待ってフェードアウトし、'loader:done' を知らせる。
     最初のページは minFirst、同じタブの2ページ目以降は minRepeat。読み込みが遅くても max で消す。 */
  const LOADER = { minFirst: 1800, minRepeat: 500, max: 4000, fade: 900 };
  const rootEl = document.documentElement;
  const loaderEl = document.querySelector('.loader');
  const loaderActive = () => rootEl.classList.contains('is-loading');
  const whenLoaderDone = new Promise((resolve) => {
    if (!loaderEl || !loaderActive()) { resolve(); return; }
    document.addEventListener('loader:done', () => resolve(), { once: true });
    // head の保険（6秒）で消えた場合にも進める
    setTimeout(() => { if (!loaderActive()) resolve(); }, 6100);
  });
  if (loaderEl && loaderActive()) {
    // TOP：ローディング画面のロゴを、実際のヒーローのロゴと同じ位置（縦・横）にそろえる（CSSで同じ配置にしてあるので通常はずれない）
    const heroLogo = document.querySelector('.hero__logo img');
    const loaderInner = loaderEl.querySelector('.loader__inner');
    const loaderLogo = loaderEl.querySelector('.loader__logo');
    const alignToHero = () => {
      if (!heroLogo || !loaderInner || !loaderLogo || !loaderActive()) return;
      loaderInner.style.transform = '';
      const h = heroLogo.getBoundingClientRect();
      const l = loaderLogo.getBoundingClientRect();
      const dx = h.left - l.left;
      const dy = h.top - l.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) loaderInner.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    };
    alignToHero();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignToHero).catch(() => {});
    window.addEventListener('resize', alignToHero);
    window.addEventListener('load', alignToHero, { once: true });

    const minShow = rootEl.classList.contains('is-loading-quick') ? LOADER.minRepeat : LOADER.minFirst;
    const pageLoaded = new Promise((r) => {
      if (document.readyState === 'complete') r();
      else window.addEventListener('load', r, { once: true });
    });
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
    const cap = new Promise((r) => setTimeout(r, LOADER.max));

    // プログレスバー：実際の読み込み（すぐ読む画像・フォント・ページ全体）の割合と、最低表示時間の経過の
    // 小さい方まで、なめらかに伸ばす。読み込みが終わったら100%まで伸ばしてから消す
    const fill = loaderEl.querySelector('.loader__fill');
    const pct = loaderEl.querySelector('.loader__pct');
    const imgs = [...document.images].filter((im) => im.loading !== 'lazy');
    let done = 0;
    let fontsDone = false;
    let pageDone = false;
    let forceFull = false;
    const total = imgs.length + 2;
    imgs.forEach((im) => {
      if (im.complete) { done++; return; }
      const fin = () => { done++; };
      im.addEventListener('load', fin, { once: true });
      im.addEventListener('error', fin, { once: true });
    });
    fontsReady.then(() => { fontsDone = true; });
    pageLoaded.then(() => { pageDone = true; });
    let shown = 0;
    const target = () => {
      if (forceFull) return 1;
      const real = (done + (fontsDone ? 1 : 0) + (pageDone ? 1 : 0)) / total;
      const time = Math.min(1, performance.now() / Math.max(1, minShow));
      return Math.min(real, time, 0.98); // 100% は消す直前だけ
    };
    const paint = () => {
      const t = target();
      shown = reduceMotion.matches ? t : shown + (t - shown) * 0.18;
      if (t - shown < 0.002) shown = t;
      if (fill) fill.style.transform = `scaleX(${shown.toFixed(4)})`;
      if (pct) pct.textContent = `${Math.round(shown * 100)}%`;
    };
    let progressRaf = 0;
    const loop = () => { paint(); if (loaderActive()) progressRaf = requestAnimationFrame(loop); };
    progressRaf = requestAnimationFrame(loop);
    // 100%まで伸ばしてから次へ（最大0.4秒待つ）
    const fillToEnd = () => new Promise((resolve) => {
      forceFull = true;
      const t0 = performance.now();
      const check = () => {
        paint();
        if (shown >= 0.999 || performance.now() - t0 > 400) { shown = 1; paint(); resolve(); return; }
        setTimeout(check, 30);
      };
      check();
    });

    Promise.race([Promise.all([pageLoaded, fontsReady]), cap]).then(() => {
      const wait = Math.max(0, minShow - performance.now()); // performance.now() はページを開いてからの経過時間
      setTimeout(async () => {
        await fillToEnd();
        cancelAnimationFrame(progressRaf);
        rootEl.classList.add('loader-out');
        rootEl.classList.remove('is-loading');
        try { sessionStorage.setItem('loaderSeen', '1'); } catch (e) { /* noop */ }
        document.dispatchEvent(new Event('loader:done'));
        setTimeout(() => {
          rootEl.classList.remove('loader-out');
          loaderEl.remove();
        }, LOADER.fade + 100);
      }, wait);
    });
  }

  /* ---------- 表示アニメーション ----------
     ・タイトル（.h1 / .h2）：画面に入ると一文字ずつ浮かび上がる
     ・その他のパーツ：画面に入ると下からフェードイン（並んでいるものは少しずつ時間差）
     head の小さなスクリプトが <html> に .anim を付けたときだけ動く（動きを減らす設定では付かない） */
  // 「ちょっと気取った、」の写真：ゆっくり（2.7秒＝ほかの3倍）、0.25秒ずつ1枚ずつ（early は使わず、文章と同時に始める）
  const PHOTO_STEP = { early: 700, dur: 2700, stagger: 0.25 };
  const REVEAL = {
    titles: 'main .h1, main .h2',
    // 下からフェードインさせるパーツ（外側のものが選ばれていれば、その中のパーツは個別には動かさない）
    parts: [
      // ヒーローのロゴと文字、お知らせの帯（.ticker）は最初から表示（対象外）。
      // 帯は画面のいちばん下にあり、表示の判定ライン（下から8%）より下なので、対象にすると読み込み時に見えなくなる
      '.breadcrumb', '.tabs', '.eyebrow', '.lead', 'p.small', '.note', '.chip-list', '.rule',
      '.btn-row', '.btn', '.signature',
      '.media', '.welcome__photo', '.map', // 「ちょっと気取った、」の写真3枚は .media として1枚ずつ
      '.vision', '.access-dl', '.dress-img', // アクセスの住所・ビジョン（ビジョンの写真は .vision ごと）
      '.live-card', '.jz-card', '.menu-card', '.goods__item', '.gallery', '.photo-grid',
      '.box', '.plan', '.svc', '.steps > li', '.tbl', '.week', '.cmp-wrap', '.lines', '.row',
      '.accordion', '.live-item', '.toolbar', '.news-item', '.pager',
      '.sitemap__group', '.timeline > li', '.contact-links', '.form', '.cta-band',
      'main .grid > article', 'main .grid > a',
      'main #concept .link-arrow', // 「ちょっと気取った、」の「店名の由来を読む」（順番に出すため）
    ].map((s) => (s.startsWith('main') ? s : `main ${s}`)).join(','),
    // 順番に出すセクション：{ セクション: [1番目, 2番目, …] }。各段は、前の段（表示中のもの）が出終わる少し前（overlap）から始まる。
    // 前の段が画面に入っていない（スマホで下にある等）ときは待たない
    order: {
      // 段は文字列（セレクタ）か { sel, … }：
      //   early … 前の段が出終わるこの時間（ms）前から始める（省略時 overlap）
      //   dur   … フェードインにかかる時間（ms、省略時 partDur）
      //   stagger … 並んだものの時間差（秒、省略時 stagger）。together: true なら全部同時
      //   with    … true なら前の段と同じ段（前の段と同時に始まる）。あとの段はこの段の出終わりを待たない
      // タイトル → 文章 → ボタン → 写真（文章→ボタンと同じ間合い＝ボタンが出終わる overlap（0.3秒）前から、2秒かけてフェードイン）
      '#welcome': ['.h2, .eyebrow, .rule', '.lead', '.btn-row', { sel: '.welcome__photo', dur: 2000 }],
      // ジャズライブ・イベント：見出し（英字・タイトル・ボタン）が出終わったらすぐ（early: 0）、フライヤーのカードを順に
      '#live': ['.h2, .eyebrow, .sec-head .btn', { sel: '.live-card', early: 0 }],
      // こだわりの音響空間で、：見出しが出終わったらすぐ（early: 0）、カードを順に
      '#jazz': ['.h2, .eyebrow', { sel: '.jz-card', early: 0 }],
      // タイトル → 文章と写真（同時。写真は3枚を1枚ずつ、ゆっくり）→ リンク（文章のあと）
      '#concept': ['.h2, .eyebrow, .rule', '.lead', { sel: '.concept-photos img', ...PHOTO_STEP, early: undefined, with: true }, '.link-arrow'],
    },
    // スマホ（900px以下）で写真が文章より上に来るセクションの順番（order を置き換える）：写真を先に出す
    orderSp: {
      // ようこそ：タイトル → 写真 → 文章 → ボタン（スマホは写真がタイトルと文章の間）
      '#welcome': ['.h2, .eyebrow, .rule', { sel: '.welcome__photo', dur: 1200 }, '.lead', '.btn-row'],
      // ちょっと気取った、：写真 → タイトル → 文章 → リンク（スマホは写真がいちばん上）
      '#concept': [{ sel: '.concept-photos img', dur: 1200 }, '.h2, .eyebrow, .rule', '.lead', '.link-arrow'],
    },
    overlap: 300, // 次の段を、前の段が出終わるこの時間（ms）前から始める
    waitMax: 3000, // 前の段が画面に入らないときに待つ上限（ms）
    charDur: 700, // タイトルの一文字が出るのにかかる時間（ms、CSS の .char と合わせる）
    partDur: 900, // パーツのフェードインにかかる時間（ms、CSS の [data-reveal] と合わせる）
    charStep: 45, // 一文字ごとの時間差（ms）
    charTotal: 1100, // 長いタイトルでも全体でこの時間（ms）以内に出し切る
    // 下層ページのタイトル上の英字（eyebrow）は少し速く：一文字の時間差・一文字が出る時間（ms）
    eyebrowStep: 30, eyebrowDur: 450,
    titleGap: 200, // 英字のあと h1 が出始めるまでの間（ms）
    titleGapTop: 0, // TOP のほかのセクション：タイトルが出終わってから、その下のパーツが出始めるまでの間（ms。0＝出終わったらすぐ）
    heroImgDur: 5400, // 下層ページ：タイトル横の写真のフェードインの時間（ms。ほかのパーツ partDur の6倍）
    stagger: 0.08, // 並んだパーツの時間差（秒）
    staggerMax: 0.48,
  };
  const animOn = document.documentElement.classList.contains('anim');
  // 下層ページ（.anim--h1）：ページタイトル（h1）だけ一文字ずつ。ほかのパーツは最初から表示
  const h1Only = document.documentElement.classList.contains('anim--h1');
  if (window.matchMedia('(max-width: 900px)').matches) Object.assign(REVEAL.order, REVEAL.orderSp);
  if (h1Only) {
    REVEAL.titles = 'main .page-hero .eyebrow, main .h1';
    REVEAL.parts = 'main .page-hero__inner--split > :is(.media, .video)'; // タイトル横の写真（メニュー・ミュージシャン・採用情報）
    // 英字の最後の一文字が出始めてから titleGap（ms）後に、h1 の一文字目が出始める。
    // タイトル横の写真は、h1 の一文字目と同時に（同じ段・together）、heroImgDur（ms）かけてフェードイン
    REVEAL.order = { '.page-hero': ['.eyebrow', { sel: '.h1, .page-hero__inner--split > :is(.media, .video)', early: REVEAL.eyebrowDur - REVEAL.titleGap, together: true, dur: REVEAL.heroImgDur }] };
  }
  // 店舗についてのタブで移るときは、次のページのタイトルを動かさない（head のスクリプトが読む）
  // 店舗についてのタブが横にスクロールするとき（狭い画面）、今のページのタブが見える位置へ
  document.querySelectorAll('.tabs').forEach((tabs) => {
    const cur = tabs.querySelector('[aria-current]');
    if (cur && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = Math.max(0, cur.offsetLeft - tabs.offsetLeft - 16);
  });
  document.querySelectorAll('.tabs a').forEach((a) => {
    a.addEventListener('click', () => { try { sessionStorage.setItem('skipTitleAnim', '1'); } catch (e) { /* 保存できなければ通常どおり */ } });
  });
  window.__revealReady = true;
  if (animOn) {
    // タイトルを一文字ずつの <span class="char"> に分ける（<br> や数字用の <span> はそのまま残す）
    const splitChars = (node, chars) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const ch of n.textContent) {
            if (/\s/.test(ch)) { frag.appendChild(document.createTextNode(ch)); continue; }
            const s = document.createElement('span');
            s.className = 'char';
            s.textContent = ch;
            chars.push(s);
            frag.appendChild(s);
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          splitChars(n, chars);
        }
      });
    };
    const titles = [...document.querySelectorAll(REVEAL.titles)];
    titles.forEach((t) => {
      const chars = [];
      splitChars(t, chars);
      const fast = t.classList.contains('eyebrow');
      const step = fast ? REVEAL.eyebrowStep : Math.min(REVEAL.charStep, REVEAL.charTotal / Math.max(1, chars.length));
      chars.forEach((c, i) => c.style.setProperty('--ci', `${Math.round(i * step)}ms`));
      if (fast) t.style.setProperty('--cdur', `${REVEAL.eyebrowDur}ms`); // CSS の .char の時間
      t.classList.add('split-title');
    });

    // フェードインさせるパーツに印を付ける（タイトルの中・すでに印のある要素の中は除く）
    const parts = [];
    document.querySelectorAll(REVEAL.parts).forEach((el) => {
      if (el.closest('.split-title, .hero__inner') || (el.parentElement && el.parentElement.closest('[data-reveal]'))) return;
      el.setAttribute('data-reveal', '');
      parts.push(el);
    });
    document.documentElement.classList.add('reveal-marked'); // 印付けが済んだ（CSS の「印が付く前は隠す」を外す）
    // 同じ親に並ぶパーツは少しずつ遅らせる
    const groups = new Map();
    parts.forEach((el) => {
      const key = el.parentElement;
      const n = groups.get(key) || 0;
      groups.set(key, n + 1);
      el.style.setProperty('--rd', `${Math.min(n * REVEAL.stagger, REVEAL.staggerMax).toFixed(2)}s`);
    });

    const targets = [...titles, ...parts];
    // 順番に出すセクション：各パーツが何段目か（stepOf）。2段目以降の並んだパーツの時間差は、段の中で数え直す
    const stepOf = new Map();
    Object.entries(REVEAL.order).forEach(([secSel, steps]) => {
      const sec = document.querySelector(secSel);
      if (!sec) return;
      let step = -1;
      steps.forEach((entry) => {
        const { sel, together, early, dur, stagger, with: same } = typeof entry === 'string' ? { sel: entry } : entry;
        if (!same || step < 0) step++;
        [...sec.querySelectorAll(sel)].filter((el) => targets.includes(el)).forEach((el, k) => {
          stepOf.set(el, { sec, step, overlap: early ?? REVEAL.overlap, noWait: !!same });
          if ((step > 0 || together || stagger != null) && el.hasAttribute('data-reveal')) {
            const gap = together ? 0 : Math.min(k * (stagger ?? REVEAL.stagger), REVEAL.staggerMax);
            el.style.setProperty('--rd', `${gap.toFixed(2)}s`);
          }
          if (dur && el.hasAttribute('data-reveal')) el.style.setProperty('--rdur', `${dur}ms`); // フェードインの時間（CSS）
        });
      });
    });
    // ほかのセクション（REVEAL.order にないもの）：タイトルが出終わってから REVEAL.titleGapTop（ms）後に、その下のパーツをフェードイン。
    // セクションの中にタイトルが複数あるとき（52番街ギャラリーとグッズなど）は、それぞれのタイトルの下のまとまりごとに
    if (!h1Only) {
      const ordered = Object.keys(REVEAL.order).map((q) => document.querySelector(q)).filter(Boolean);
      document.querySelectorAll('main section').forEach((sec) => {
        if (ordered.includes(sec) || ordered.some((o) => o.contains(sec) || sec.contains(o))) return;
        const inSec = targets.filter((el) => sec.contains(el) && !stepOf.has(el));
        const heads = inSec.filter((el) => el.classList.contains('split-title'));
        if (!heads.length) return;
        // タイトルのまわりはタイトルと同じ段（0段目）：見出し枠（.sec-head）があればその中すべて、
        // なければ同じ親の英字（.eyebrow）と線（.rule）だけ
        const headBox = (t) => t.closest('.sec-head') || t.parentElement;
        const isHeadPart = (t, el) => (t.closest('.sec-head') ? true : el.matches('.eyebrow, .rule') && el.parentElement === t.parentElement);
        heads.forEach((t) => {
          stepOf.set(t, { sec: t, step: 0, overlap: REVEAL.overlap });
          inSec.filter((el) => el !== t && headBox(t).contains(el) && isHeadPart(t, el) && !heads.some((h) => h !== t && headBox(h).contains(el)))
            .forEach((el) => stepOf.set(el, { sec: t, step: 0, overlap: REVEAL.overlap }));
        });
        // 残りのパーツは、文書の順で直前にあるタイトルのまとまりの1段目
        inSec.filter((el) => !stepOf.has(el)).forEach((el) => {
          const prev = heads.filter((t) => t.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).pop() || heads[0];
          stepOf.set(el, { sec: prev, step: 1, overlap: -REVEAL.titleGapTop });
        });
      });
    }
    // ローディング画面が消えてから動かし始める（裏で再生されて見逃さないように）
    whenLoaderDone.then(() => {
    if ('IntersectionObserver' in window) {
      // 出し終わる時刻（ms）：タイトルは最後の一文字、パーツは時間差（--rd）の分も含める
      const endsAt = new WeakMap();
      const finishTime = (el, now) => {
        if (el.classList.contains('split-title')) {
          const chars = el.querySelectorAll('.char');
          const ci = chars.length ? parseFloat(chars[chars.length - 1].style.getPropertyValue('--ci')) || 0 : 0;
          return now + ci + (parseFloat(el.style.getPropertyValue('--cdur')) || REVEAL.charDur);
        }
        const dur = parseFloat(el.style.getPropertyValue('--rdur')) || REVEAL.partDur;
        return now + (parseFloat(el.style.getPropertyValue('--rd')) || 0) * 1000 + dur;
      };
      const reveal = (el) => {
        el.classList.add('is-inview');
        if (!endsAt.has(el)) endsAt.set(el, finishTime(el, performance.now()));
        // 出終わったら印を外し、ボタンのホバーなど本来の動きに戻す
        if (el.hasAttribute('data-reveal')) {
          const done = (e) => {
            if (e.target !== el || e.propertyName !== 'opacity') return;
            el.removeEventListener('transitionend', done);
            el.removeAttribute('data-reveal');
            el.classList.remove('is-inview');
            el.style.removeProperty('--rd');
            el.style.removeProperty('--rdur');
          };
          el.addEventListener('transitionend', done);
        }
      };
      // 順番に出すパーツ：同じセクションの前の段（表示中・表示予定のもの）が出終わる少し前まで待つ（もう出ていれば、すぐ）
      const revealInOrder = (el) => {
        const { sec, step, overlap } = stepOf.get(el);
        const now = performance.now();
        let until = now;
        stepOf.forEach((s, t) => {
          if (s.sec !== sec || s.step >= step || s.noWait) return;
          const end = endsAt.get(t);
          if (end && end - overlap > until) until = end - overlap; // この段の early（省略時 overlap）だけ早めに始める
        });
        endsAt.set(el, finishTime(el, until)); // 待っている間も「いつ出終わるか」を次の段が使えるように
        if (until <= now) reveal(el);
        else setTimeout(() => reveal(el), until - now);
      };
      // 前の段がまだ始まっていないうちは待たせる（ホイールで移るとスクロールの途中で写真が先に画面に入るため）。
      // 前の段が「始まった」「画面より上へ通り過ぎた」「表示されていない（スマホで非表示など）」なら進める。
      // 文字が画面に入らないまま止まったときのため、waitMax たったら出す
      const waiting = new Map(); // 待っているパーツ → 待ち始めた時刻
      let waitTimer = 0;
      const prevStarted = (el) => {
        const { sec, step } = stepOf.get(el);
        for (const [t, s] of stepOf) {
          if (s.sec !== sec || s.step >= step || s.noWait || endsAt.has(t)) continue;
          if (!t.getClientRects().length || t.getBoundingClientRect().bottom <= 0) continue;
          return false;
        }
        return true;
      };
      const tryWaiting = () => {
        waiting.forEach((since, el) => {
          if (prevStarted(el) || performance.now() - since > REVEAL.waitMax) { waiting.delete(el); revealInOrder(el); }
        });
        if (waiting.size && !waitTimer) waitTimer = setTimeout(() => { waitTimer = 0; tryWaiting(); }, 200);
      };
      // waitMax は「スクロールが止まってから」数える（スクロールの途中や、前のセクションを見ている間は数えない）
      window.addEventListener('scroll', () => {
        if (!waiting.size) return;
        const now = performance.now();
        waiting.forEach((_, el) => waiting.set(el, now));
      }, { passive: true });
      const io = new IntersectionObserver((entries) => {
        const seen = [];
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          // 横に並ぶ列（スマホのライブ・グッズの横スクロールなど）は、画面外の右側の分も一緒に出す
          const row = en.target.parentElement && en.target.parentElement.matches('.live-cards, .goods')
            ? [...en.target.parentElement.children].filter((c) => c.hasAttribute('data-reveal') && !c.classList.contains('is-inview'))
            : [en.target];
          row.forEach((el) => { io.unobserve(el); seen.push(el); });
        });
        // 同時に画面に入ったものは、段の順に処理する（前の段の出終わる時刻が先に決まるように）
        const stepNum = (el) => (stepOf.has(el) ? stepOf.get(el).step : 0);
        seen.sort((a, b) => stepNum(a) - stepNum(b)).forEach((el) => {
          if (stepNum(el) === 0) reveal(el);
          else waiting.set(el, performance.now());
        });
        tryWaiting();
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0 }); // 少しでも画面に入ったら（背の高い要素でも必ず出るように）
      targets.forEach((el) => io.observe(el));
      // 速いスクロールで画面を素通りした要素も、通り過ぎた時点で出しておく（戻ったときに隠れていないように）
      let pending = targets.slice();
      let raf = 0;
      const sweep = () => {
        raf = 0;
        pending = pending.filter((el) => {
          if (el.classList.contains('is-inview')) return false;
          if (el.getBoundingClientRect().bottom > 0) return true;
          el.classList.add('is-inview');
          io.unobserve(el);
          if (el.hasAttribute('data-reveal')) {
            el.removeAttribute('data-reveal'); // 画面外なのでアニメーションなしで本来の状態へ
            el.style.removeProperty('--rd');
            el.style.removeProperty('--rdur');
            el.classList.remove('is-inview');
          }
          return false;
        });
        if (!pending.length) window.removeEventListener('scroll', onSweep);
      };
      const onSweep = () => { if (!raf) raf = requestAnimationFrame(sweep); };
      window.addEventListener('scroll', onSweep, { passive: true });
    } else {
      targets.forEach((el) => el.classList.add('is-inview'));
    }
    });
  }

  /* ---------- 夜空：ゆっくり点滅する星（canvas） ----------
     .night-sky（build.mjs が黒い背景のセクションとヒーローに挿入）に、
     大小さまざまな星を描き、1つずつ違う周期でゆっくり明滅させる。 */
  const SKY = {
    density: 1 / 2200, // 星の密度（px² あたり）
    maxStars: 650,
    dprMax: 1, // 描画の細かさ（星は小さくぼんやりした光なので1倍で十分。メモリを抑える）
    keepMargin: '600px 0px', // 画面からこの距離（上下）以内に来たセクションの canvas を確保する
    dropMargin: '1600px 0px', // この距離より離れたら空にしてメモリを返す（確保の距離と差をつけ、境目を行き来するたびに作り直さない）
    periodMin: 5, // 点滅の周期（秒）
    periodMax: 13,
    fps: 24, // 点滅の描き直しの回数（1秒あたり）
    scrollRest: 250, // スクロールが止まってから点滅の描き直しを再開するまで（ms）
    // キラッと光る輝き：大きく明るい星の一部が、glintMin〜glintMax 秒ごとに一瞬強く光る
    glintShare: 0.5, // 大きい星のうち光らせる割合
    glintMin: 4,
    glintMax: 9,
    // スクロール連動（パララックス）：セクションが画面を通過する間に、ページの流れと逆向き（下）へずらす幅（±px）。
    // 大きいほどページより遅れて流れ、遠くでゆっくり動いて見える。奥の星ほど大きくずらす。
    // 幅は「画面を通過する距離（画面の高さ＋セクションの高さ）が refRange のとき」の値。セクションの高さに比例して
    // 増減させるので、背の高い・低いセクションでも、どのページでも、星の見た目の速さは同じになる
    // 奥行き重視：奥の星はほぼ止まって見え、手前の星ほど速く流れる（星雲はほぼ止まって見える）。
    // 値を大きくするほどゆっくり見えるが、星のキャンバスが大きくなり重くなる（軽め：420 / 140 / 500）
    parallaxNear: 260, // 大きく明るい星（手前）
    parallaxFar: 620, // 小さく暗い星（奥）
    nebulaShift: 800, // 星雲
    refRange: 1100, // 上の幅の基準になる通過距離（px）。下層ページのヘッダー（画面800px＋ヘッダー約300px）に合わせる
    layers: 3, // 奥行きの段数（canvas の枚数。少ないほど軽い）
    // セクションの高さが画面のこの倍数を超えたら（会員規約など）、星空を画面1枚分の大きさにして画面に固定する（.is-tall）。
    // セクション全体の大きさで canvas を作ると、高さが1万px を超えてページが固まるため
    tallRatio: 2,
    // 色：白・シャンパンゴールド・淡い青（出現比率つき）
    colors: [[255, 252, 244, 0.62], [232, 214, 168, 0.24], [190, 205, 255, 0.14]],
  };
  // 決まった乱数（ページを開くたびに模様が変わらないように）
  const seeded = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // 星の光のにじみ（色ごとに1枚作って使い回す）
  const sprite = (r, g, b) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
    gr.addColorStop(0.1, `rgba(${r},${g},${b},.9)`);
    gr.addColorStop(0.22, `rgba(${r},${g},${b},.28)`);
    gr.addColorStop(0.5, `rgba(${r},${g},${b},.06)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return c;
  };
  const skies = [...document.querySelectorAll('.night-sky')];
  if (skies.length && document.createElement('canvas').getContext) {
    const sprites = SKY.colors.map(([r, g, b]) => sprite(r, g, b));
    const pickColor = (v) => {
      let acc = 0;
      for (let i = 0; i < SKY.colors.length; i++) { acc += SKY.colors[i][3]; if (v < acc) return i; }
      return 0;
    };
    // 星は奥行きごとに SKY.layers 枚の canvas に分けて描く。各 canvas は動く幅（amp）の分だけ上下に大きくし、
    // スクロールに合わせて canvas ごと上下に動かす（パララックス）。
    // 対応ブラウザは CSS のスクロール連動アニメーション（.is-tl）で動かす：スクロールと同じ描画で動くので遅れない。
    // 未対応ブラウザは毎フレーム JS で位置を合わせる。canvas の描き直しは点滅のためだけ（SKY.fps）
    const tl = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
    const layerAmp = (li) => SKY.parallaxFar + (SKY.parallaxNear - SKY.parallaxFar) * ((li + 0.5) / SKY.layers);
    const state = skies.map((el, i) => {
      const rnd = seeded(1000 + i * 7919);
      // 星雲の位置をセクションごとに変える（天の川は画面に固定した1枚の絵：「天の川」）
      el.style.setProperty('--n1x', `${10 + rnd() * 35}%`);
      el.style.setProperty('--n1y', `${10 + rnd() * 50}%`);
      el.style.setProperty('--n2x', `${55 + rnd() * 35}%`);
      el.style.setProperty('--n2y', `${40 + rnd() * 50}%`);
      el.style.setProperty('--n3x', `${30 + rnd() * 50}%`);
      el.style.setProperty('--n3y', `${5 + rnd() * 30}%`);
      // 星のレイヤー（奥 → 手前）。上下の端は .night-sky__stars のマスクで薄くして消す
      const old = el.querySelector('canvas');
      const wrap = document.createElement('div');
      wrap.className = 'night-sky__stars';
      const layers = Array.from({ length: SKY.layers }, (_, li) => {
        const canvas = document.createElement('canvas');
        canvas.className = 'night-sky__layer';
        canvas.width = canvas.height = 0; // 画面の近くに来るまでは確保しない（alloc）
        const base = layerAmp(li); // 実際の幅（amp）はセクションの高さに合わせて layout で決める
        wrap.appendChild(canvas);
        return { canvas, ctx: canvas.getContext('2d'), base, amp: base, stars: [] };
      });
      if (old) old.replaceWith(wrap); else el.appendChild(wrap);
      return { el, wrap, layers, tall: false, tl: tl && !reduceMotion.matches, range: '', alloc: false, seed: 5000 + i * 104729, visible: false, w: 0, h: 0, dpr: 1 };
    });

    // スクロール連動の区間：セクションが画面の下端に入る位置 → 上端から抜ける位置（ページのスクロール量）
    // 区間が変わったときは .is-tl を付け直してアニメーションを作り直す（Chrome は動いている途中の区間の変更を正しく反映しないため）
    const measure = (s) => {
      if (!s.tl) return;
      const r = s.el.getBoundingClientRect();
      const top = r.top + window.scrollY;
      const from = Math.round(top - stableVH()), to = Math.round(top + r.height);
      const range = `${from} ${to}`;
      if (range === s.range) return;
      s.range = range;
      s.el.classList.remove('is-tl');
      s.el.style.setProperty('--sky-s', `${from}px`);
      s.el.style.setProperty('--sky-e', `${to}px`);
      void s.el.offsetWidth;
      s.el.classList.add('is-tl');
    };

    const layout = (s) => {
      const w = s.el.clientWidth, secH = s.el.clientHeight;
      if (!w || !secH) return;
      s.tall = secH > stableVH() * SKY.tallRatio;
      s.el.classList.toggle('is-tall', s.tall);
      const h = s.tall ? s.wrap.clientHeight : secH; // 長いセクションは画面1枚分だけ描く
      const dpr = Math.min(window.devicePixelRatio || 1, SKY.dprMax);
      s.w = w; s.h = h; s.dpr = dpr;
      const rnd = seeded(s.seed);
      // 動く幅：通過距離（画面の高さ＋セクションの高さ）に比例させる（どのセクションでも同じ速さに見える）
      const scale = (stableVH() + h) / SKY.refRange;
      s.layers.forEach((L) => {
        L.stars = [];
        // 長いセクション：画面に固定した星空を、手前の星ほど大きく（画面の高さの約1〜4割）上へ流す
        L.amp = s.tall ? h * 0.8 * (1 - L.base / SKY.parallaxFar) : L.base * scale;
        L.canvas.style.setProperty('--amp', `${L.amp.toFixed(1)}px`);
      });
      s.neb = s.tall ? h * 0.1 : SKY.nebulaShift * scale;
      s.el.style.setProperty('--neb', `${s.neb.toFixed(1)}px`); // 星雲・天の川の動く幅（CSS の skyNebula）
      // 星は動く幅の分だけ上下にはみ出した範囲にも置く（動いたときに端に空白を作らない）。
      // 星の数は見えている範囲の密度（上限 maxStars）を保つように、はみ出す範囲の分も足す
      const pad = Math.max(...s.layers.map((L) => L.amp));
      const n = Math.round(Math.min(SKY.maxStars, w * h * SKY.density) * (h + 2 * pad) / h);
      for (let k = 0; k < n; k++) {
        const big = rnd() < 0.06; // 6% は大きめの明るい星
        const r = big ? 1.1 + rnd() * 0.9 : 0.35 + Math.pow(rnd(), 2) * 0.75;
        const st = {
          x: rnd() * w,
          y: rnd() * (h + 2 * pad) - pad, // セクションの上端が0
          r,
          a: big ? 0.75 + rnd() * 0.25 : 0.3 + rnd() * 0.55, // 一番明るいときの明るさ
          low: 0.12 + rnd() * 0.3, // 一番暗いときの割合（消えきらない）
          p: SKY.periodMin + rnd() * (SKY.periodMax - SKY.periodMin),
          ph: rnd() * Math.PI * 2,
          c: pickColor(rnd()),
          // キラッと光る輝き（周期と開始のずれ）
          gp: big && rnd() < SKY.glintShare ? SKY.glintMin + rnd() * (SKY.glintMax - SKY.glintMin) : 0,
          go: rnd() * 10,
        };
        // 奥行き（0=奥〜1=手前）：大きく明るい星ほど手前でよく動く
        const z = Math.min(0.999, (r - 0.35) / 1.65 * 0.7 + rnd() * 0.3);
        s.layers[Math.floor(z * SKY.layers)].stars.push(st);
      }
      measure(s);
      if (s.alloc || s.near) alloc(s, true);
    };

    // canvas の確保と解放：画面の近くに来たら大きさを決めて描き、離れたら大きさ0にしてメモリを返す
    const alloc = (s, force = false) => {
      if (!s.w || (s.alloc && !force)) return;
      s.alloc = true;
      s.layers.forEach((L) => {
        L.canvas.width = Math.round(s.w * s.dpr);
        L.canvas.height = Math.round((s.h + 2 * L.amp) * s.dpr);
      });
      draw(s, performance.now() / 1000, true);
    };
    const release = (s) => {
      if (!s.alloc) return;
      s.alloc = false;
      s.layers.forEach((L) => { L.canvas.width = 0; L.canvas.height = 0; });
    };

    // セクションが画面下端に入った時 +1 → 中央 0 → 上端から抜けた時 -1（CSS 未対応ブラウザ用）
    const scrollPos = (s) => {
      const r = s.el.getBoundingClientRect();
      const vh = stableVH();
      const p = (vh - r.top) / (vh + r.height);
      return 1 - 2 * Math.min(1, Math.max(0, p));
    };

    // 星を描く。full でなければ、画面に見えている部分（＋少し余裕）だけを描き直す（キャンバスが大きいので、全体を
    // 毎回描き直すと重く、スクロールが引っかかる）
    const draw = (s, t, full = false) => {
      if (!s.alloc) return;
      const { dpr } = s;
      const vh = stableVH();
      const sky = s.wrap.getBoundingClientRect();
      s.layers.forEach((L) => {
        const { ctx, amp } = L;
        const H = s.h + 2 * amp;
        let y0 = 0, y1 = H;
        if (!full) {
          const r = L.canvas.getBoundingClientRect(); // ずらした後の位置
          y0 = Math.max(0, Math.max(0, sky.top) - r.top - 24);
          y1 = Math.min(H, Math.min(vh, sky.bottom) - r.top + 24);
          if (y1 <= y0) return; // 見えていない
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y0, s.w, y1 - y0);
        ctx.clip();
        ctx.clearRect(0, y0, s.w, y1 - y0);
        for (const st of L.stars) {
          const sy = st.y + amp;
          if (sy < y0 - 40 || sy > y1 + 40) continue; // 描く範囲の外（にじみ・輝きの大きさ分の余裕）
          // サイン波でなめらかに明滅（動きを減らす設定では一定）
          const wave = reduceMotion.matches ? 0.75 : 0.5 + 0.5 * Math.sin((t / st.p) * Math.PI * 2 + st.ph);
          const eased = wave * wave * (3 - 2 * wave);
          const y = st.y + amp; // canvas は amp だけ上から始まる
          const d = st.r * 8; // にじみ込みの描画サイズ
          ctx.globalAlpha = st.a * (st.low + (1 - st.low) * eased);
          ctx.drawImage(sprites[st.c], st.x - d / 2, y - d / 2, d, d);
          // キラッと光る輝き：周期の終わりの12%で、ふくらんで強く光って消える
          if (st.gp && !reduceMotion.matches) {
            const ph = ((t + st.go) % st.gp) / st.gp;
            if (ph > 0.88) {
              const g = Math.sin(((ph - 0.88) / 0.12) * Math.PI);
              const gd = d * (1 + 2.2 * g);
              ctx.globalAlpha = Math.min(1, 0.95 * g);
              ctx.drawImage(sprites[0], st.x - gd / 2, y - gd / 2, gd, gd);
            }
          }
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      });
    };

    // CSS 未対応ブラウザ：スクロール位置に合わせて、レイヤーと星雲を動かす
    const follow = (s) => {
      const k = scrollPos(s) * (s.tall ? -1 : 1); // 画面に固定した星空は、ページと同じ向き（上）へ流す
      if (k === s.k) return;
      s.k = k;
      s.layers.forEach((L) => { L.canvas.style.transform = `translate3d(0, ${(-L.amp * k).toFixed(1)}px, 0)`; });
      s.el.style.setProperty('--sky-shift', `${(-(s.neb || 0) * k).toFixed(2)}px`);
    };

    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const s = state.find((x) => x.el === en.target);
        if (s) s.visible = en.isIntersecting;
      });
    }, { rootMargin: '100px 0px' });
    // canvas を確保しておく範囲（見える範囲より広め：速くスクロールしても描く前の空白が見えないように）
    const keep = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const s = state.find((x) => x.el === en.target);
        if (!s) return;
        s.near = en.isIntersecting;
        if (s.near) alloc(s);
      });
    }, { rootMargin: SKY.keepMargin });
    const drop = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const s = state.find((x) => x.el === en.target);
        if (s && !en.isIntersecting) release(s);
      });
    }, { rootMargin: SKY.dropMargin });
    const ro = new ResizeObserver((entries) => {
      entries.forEach((en) => {
        const s = state.find((x) => x.el === en.target);
        if (s) layout(s);
      });
    });
    state.forEach((s) => { io.observe(s.el); keep.observe(s.el); drop.observe(s.el); ro.observe(s.el); });
    // 画面の大きさが変わると通過距離（＝動く幅）も変わるので描き直す（アドレスバーの出入りだけでは描き直さない）
    onViewResize(() => state.forEach(layout));
    // 写真の読み込みなどでページの高さが変わったら、スクロール連動の区間を測り直す
    if (tl) {
      const remeasure = () => state.forEach(measure);
      new ResizeObserver(remeasure).observe(document.body);
      onViewResize(remeasure);
      window.addEventListener('load', remeasure);
    }

    if (!reduceMotion.matches) {
      let last = 0;
      // スクロール中（と止まった直後）は点滅の描き直しを休む：描き直しがスクロールの描画と重なって引っかかるのを防ぐ
      let scrolledAt = -1e9;
      window.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
      const frame = (now) => {
        requestAnimationFrame(frame);
        const tick = now - last >= 1000 / SKY.fps && now - scrolledAt > SKY.scrollRest; // 点滅の更新タイミング
        if (tick) last = now;
        state.forEach((s) => {
          if (!s.visible || !s.w) return;
          if (!tl) follow(s);
          if (tick) draw(s, now / 1000);
        });
      };
      requestAnimationFrame(frame);
    }
  }

  /* ---------- スマホのメニュー（ドロワー） ---------- */
  const drawer = document.getElementById('drawer');
  const openBtn = document.querySelector('.menu-toggle');
  const backdrop = document.querySelector('.drawer-backdrop');
  if (drawer && openBtn && backdrop) {
    // 右からスライドして開く（CSS .drawer.is-open）。背後は幕で暗くする。閉じるときはスライドし終えてから hidden に戻す。
    // ハンバーガーが×に変形して閉じるボタンを兼ねる
    let hideTimer = 0;
    const setOpen = (open) => {
      clearTimeout(hideTimer);
      openBtn.setAttribute('aria-expanded', String(open));
      openBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      document.body.classList.toggle('is-drawer-open', open);
      if (open) {
        drawer.hidden = backdrop.hidden = false;
        void drawer.offsetWidth; // 画面の右外の位置を確定させてから動かす
        drawer.classList.add('is-open');
        backdrop.classList.add('is-open');
      } else {
        drawer.classList.remove('is-open');
        backdrop.classList.remove('is-open');
        const ms = reduceMotion.matches ? 0 : parseFloat(getComputedStyle(drawer).transitionDuration) * 1000 || 0;
        hideTimer = setTimeout(() => { drawer.hidden = backdrop.hidden = true; }, ms);
      }
    };
    openBtn.addEventListener('click', () => setOpen(drawer.hidden || !drawer.classList.contains('is-open')));
    backdrop.addEventListener('click', () => setOpen(false));
    // リンクを押したとき：同じページ内へ移るリンク（#…）だけ閉じるアニメーションをする。
    // 別のページへ移るときは開いたまま遷移する（閉じる動きを見せない）
    drawer.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      if (!a) return;
      const to = new URL(a.href, location.href);
      const samePage = to.origin === location.origin && to.pathname === location.pathname && to.search === location.search;
      if (samePage || e.defaultPrevented || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey) setOpen(false);
    });
    // 「戻る」でページがキャッシュから復元されたとき、開いたままのメニューを動きなしで閉じる
    window.addEventListener('pageshow', (e) => {
      if (!e.persisted || drawer.hidden) return;
      const els = [drawer, ...openBtn.children];
      els.forEach((el) => { el.style.transition = 'none'; });
      setOpen(false);
      drawer.hidden = backdrop.hidden = true;
      void drawer.offsetWidth;
      els.forEach((el) => { el.style.transition = ''; });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) setOpen(false);
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => {
      if (e.matches && !drawer.hidden) setOpen(false);
    });
  }

  /* ---------- ヒーロー背景のパララックス（scroll() 未対応ブラウザ向け） ---------- */
  const heroImg = document.querySelector('.hero__media'); // 写真・動画をまとめて動かす
  const supportsScrollTl = window.CSS && CSS.supports && CSS.supports('animation-timeline: scroll()');
  if (heroImg && !supportsScrollTl && !reduceMotion.matches) {
    let raf = 0;
    const update = () => {
      raf = 0;
      // CSSと同じ：ヒーロー上端が固定ヘッダーに隠れてから、スクロール量の40%（1000pxまで）
      const start = 0; // ヒーローは固定ヘッダーの真下から始まる
      const y = Math.min(Math.max(0, window.scrollY - start), 1000) * 0.4;
      heroImg.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    update();
  }

  /* ---------- パララックス（[data-parallax] の写真・下層ページのヘッダーの背景写真） ----------
     枠が画面の下から入って上へ抜けるあいだに、写真を -range → 0（px）へ動かす＝ページより遅く流れる。
     最初から画面に見えている枠（ページヘッダー）は、読み込んだ位置から上へ抜けるまでの間で動かす。
     対応ブラウザは CSS のスクロール連動アニメーション（.px-tl）で動かす：スクロールと同じ描画で動くので遅れない。
     ここでは動かす区間（スクロール位置 --px-s → --px-e）だけを測って渡す。未対応ブラウザは scroll イベントで動かす */
  const pxImgs = [...document.querySelectorAll('[data-parallax], .page-hero > .page-hero__bg')];
  if (pxImgs.length && !reduceMotion.matches && supportsScrollTl) {
    const measure = () => {
      const vh = stableVH();
      pxImgs.forEach((img) => {
        const r = img.parentElement.getBoundingClientRect();
        const top = r.top + window.scrollY; // 枠の上端（ページ上の位置）
        const from = Math.max(0, top - vh).toFixed(0), to = (top + r.height).toFixed(0); // 下から入る（最初から見えていれば0） → 上へ抜ける
        if (img.dataset.pxRange === `${from} ${to}`) return;
        img.dataset.pxRange = `${from} ${to}`;
        // 区間が変わったときは .px-tl を付け直してアニメーションを作り直す（動いている途中の区間の変更は正しく反映されないため）
        img.classList.remove('px-tl');
        img.style.setProperty('--px-s', `${from}px`);
        img.style.setProperty('--px-e', `${to}px`);
        void img.offsetWidth;
        img.classList.add('px-tl');
      });
    };
    measure();
    // 写真の読み込みなどでページの高さが変わったら測り直す
    if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe(document.body);
    onViewResize(measure);
    window.addEventListener('load', measure);
  } else if (pxImgs.length && !reduceMotion.matches) {
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = stableVH();
      pxImgs.forEach((img) => {
        const frame = img.parentElement;
        const r = frame.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) return; // 画面外は動かさない
        const range = parseFloat(getComputedStyle(frame).getPropertyValue('--px-range')) || 160;
        const start = Math.min(vh, r.top + window.scrollY); // 動き始める位置（枠の上端の画面内の位置）
        const p = Math.min(1, Math.max(0, (start - r.top) / (start + r.height))); // 0：動き始め → 1：上へ抜ける
        img.style.transform = `translate3d(0, ${((p - 1) * range).toFixed(1)}px, 0)`;
      });
    };
    window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- ヒーローの背景動画：番号順に音声なしで自動再生 ----------
     data-hero-videos に並べた動画を順番に再生し、最後まで行ったら最初に戻る。
     2つの <video> を交互に使う。今の動画の終わる HERO_FADE 秒前に次の動画を再生し始め、
     上に重ねてフェードインさせる（止まった最後のコマや別の映像が見えないように）。
     次の動画の読み込みは、フェードが完全に終わって下に隠れた方の <video> にだけ行う。
     各 <video> には data-clip（1〜）を付けるので、CSS で動画ごとにトリミング位置を変えられる。
     動きを減らす設定・データセーバーでは再生せず、写真のまま。画面外に出たら一時停止。 */
  const HERO_PLAY_RATIO = 0.6; // ヒーローの動画を再生するのは、ヒーローがこの割合以上見えているときだけ
  const HERO_FADE = 1.2; // 切り替えのフェード（秒）。CSS の .hero__video の transition と合わせる
  const heroMedia = document.querySelector('[data-hero-videos]');
  const saveData = navigator.connection && navigator.connection.saveData;
  if (heroMedia && !reduceMotion.matches && !saveData) {
    const list = heroMedia.dataset.heroVideos.split(',').map((s) => s.trim()).filter(Boolean);
    const players = [...heroMedia.querySelectorAll('video')];
    if (list.length && players.length >= 2) {
      let index = 0; // 今表示している動画の番号（0始まり）
      let cur = players[0];
      let next = players[1];
      let nextIndex = -1; // next に読み込んである動画の番号
      let switching = false;
      let visible = true;
      const load = (v, i) => {
        v.muted = true;
        v.defaultMuted = true;
        v.playsInline = true;
        v.dataset.clip = String(i + 1);
        v.src = list[i];
        v.preload = 'auto';
        v.load();
      };
      const play = (v) => {
        if (!visible) return;
        const p = v.play();
        if (p && p.catch) p.catch(() => { /* 自動再生できない端末：写真のまま */ });
      };
      const preloadNext = () => {
        nextIndex = (index + 1) % list.length;
        load(next, nextIndex);
      };
      // 次の動画へ：上に重ねて再生 → 映像が出たらフェードイン → 終わったら前の動画を片付けて、その次を読み込む
      const beginSwitch = () => {
        if (switching) return;
        switching = true;
        const incoming = next;
        const outgoing = cur;
        const ni = (index + 1) % list.length;
        if (nextIndex !== ni) load(incoming, ni);
        const show = () => {
          incoming.classList.add('is-top', 'is-on');
          outgoing.classList.remove('is-top');
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            // 次の動画が完全に見えてから、下の前の動画を一瞬で消して止める（その後で次の次を読み込む）
            outgoing.style.transition = 'none';
            outgoing.classList.remove('is-on');
            outgoing.pause();
            void outgoing.offsetWidth; // ここで不透明度0を確定させる
            outgoing.style.transition = '';
            index = ni;
            cur = incoming;
            next = outgoing;
            switching = false;
            preloadNext();
          };
          incoming.addEventListener('transitionend', (e) => { if (e.propertyName === 'opacity') finish(); }, { once: true });
          setTimeout(finish, HERO_FADE * 1000 + 400); // transitionend が来ない場合の保険
        };
        incoming.addEventListener('playing', show, { once: true });
        try { incoming.currentTime = 0; } catch (e) { /* 読み込み前 */ }
        play(incoming);
      };
      players.forEach((v) => {
        v.addEventListener('timeupdate', () => {
          if (v !== cur || switching || !v.duration) return;
          if (v.duration - v.currentTime <= HERO_FADE + 0.1) beginSwitch();
        });
        v.addEventListener('ended', () => { if (v === cur) beginSwitch(); }); // 念のため
        v.addEventListener('error', () => { if (v === cur && !switching) beginSwitch(); }); // 読み込めない動画は飛ばす
      });
      // 最初の動画：写真の上にフェードイン。始まったら次を読み込んでおく
      cur.addEventListener('playing', () => {
        cur.classList.add('is-top', 'is-on');
        if (nextIndex < 0) preloadNext();
      }, { once: true });
      // ヒーローが半分近く画面の外に出たら止める（下の「ようこそ」を見ているあいだに動画の再生・切り替えが続くと、
      // スクロールの描画とぶつかって星や銀河が引っかかるため）。HERO_PLAY_RATIO 以上見えているときだけ再生
      new IntersectionObserver((entries) => {
        visible = entries[0].intersectionRatio >= HERO_PLAY_RATIO;
        if (visible) {
          play(cur);
          if (switching) play(next); // 切り替えの途中なら、重ねている次の動画も再開
        } else {
          players.forEach((p) => p.pause());
        }
      }, { threshold: [0, HERO_PLAY_RATIO] }).observe(heroMedia);
      // 別のタブから戻ったときに再開（ブラウザは見えていない動画を止めるため）
      document.addEventListener('visibilitychange', () => {
        if (document.hidden || !visible) return;
        play(cur);
        if (switching) play(next);
      });
      load(cur, 0);
      play(cur);
    }
  }

  /* ---------- 絞り込み（ライブ・お知らせ） ---------- */
  document.querySelectorAll('[data-filter-group]').forEach((group) => {
    const target = document.getElementById(group.dataset.filterGroup);
    if (!target) return;
    const empty = target.querySelector('[data-empty]');
    const buttons = [...group.querySelectorAll('button[data-filter]')];
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.filter;
        buttons.forEach((b) => {
          const on = b === btn;
          b.classList.toggle('chip-fill', on);
          b.classList.toggle('chip', !on);
          b.setAttribute('aria-pressed', String(on));
        });
        let shown = 0;
        target.querySelectorAll('[data-cat]').forEach((it) => {
          const match = key === 'all' || it.dataset.cat.split(' ').includes(key);
          it.hidden = !match;
          if (match) { if (shown < 12) fadeUp(it, shown * 40); shown++; } // 表示された項目を順にふわっと
        });
        if (empty) { empty.hidden = shown > 0; if (!empty.hidden) fadeUp(empty); }
      });
    });
    // 一覧の中身が入れ替わったら（Google カレンダーの月送り）、選んでいる絞り込みをかけ直す
    target.addEventListener('list:updated', () => buttons.find((b) => b.getAttribute('aria-pressed') === 'true')?.click());
  });

  /* ---------- クリックで開閉する部分の高さアニメーション（共通） ----------
     el の高さを from → to（px）へなめらかに変える。終わったら高さの指定を外す。 */
  const EASE_OPEN = 'cubic-bezier(.22, .7, .2, 1)';
  const slideHeight = (el, from, to, done) => {
    if (reduceMotion.matches || from === to) { done && done(); return; }
    const dur = Math.min(700, Math.max(320, Math.abs(to - from) * 0.9)); // 動く量に合わせて 0.32〜0.7秒
    el.style.overflow = 'hidden';
    const anim = el.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: dur, easing: EASE_OPEN });
    anim.onfinish = () => { el.style.overflow = ''; done && done(); };
    anim.oncancel = () => { el.style.overflow = ''; }; // 途中で逆向きに押されたときは、次の動きに任せる
    return anim;
  };
  // 新しく現れた要素を、少し下からふわっと表示する
  const fadeUp = (el, delay = 0) => {
    if (reduceMotion.matches) return;
    el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 450, delay, easing: EASE_OPEN, fill: 'backwards' });
  };

  /* ---------- 続きを読む（スマホのみ折りたたみ） ----------
     開くとき：折りたたんだ高さ → 全文の高さへのばしてから、下のぼかしを消す
     閉じるとき：全文の高さ → 折りたたんだ高さへ縮める。見出しが画面の上に隠れていたら、そこまで戻す */
  document.querySelectorAll('.readmore').forEach((box) => {
    const btn = box.querySelector('.readmore__toggle');
    const body = box.querySelector('.readmore__body');
    if (!btn || !body) return;
    box.classList.add('is-collapsed');
    btn.setAttribute('aria-expanded', 'false');
    let anim = null;
    btn.addEventListener('click', () => {
      const from = body.getBoundingClientRect().height;
      if (anim) anim.cancel();
      const collapse = !box.classList.contains('is-collapsed');
      btn.setAttribute('aria-expanded', String(!collapse));
      btn.textContent = collapse ? '続きを読む' : '閉じる';
      if (collapse) {
        box.classList.add('is-collapsed');
        const to = body.getBoundingClientRect().height;
        box.classList.add('is-sliding');
        body.style.maxHeight = 'none'; // 縮めている間は高さの上限を外す（アニメーションで高さを決める）
        anim = slideHeight(body, from, to, () => { body.style.maxHeight = ''; box.classList.remove('is-sliding'); anim = null; });
        const top = box.getBoundingClientRect().top;
        const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 64;
        if (top < headerH) window.scrollBy({ top: top - headerH - 16, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      } else {
        box.classList.remove('is-collapsed');
        body.style.maxHeight = '';
        const to = body.getBoundingClientRect().height;
        box.classList.add('is-sliding'); // のびている間はぼかしを残す
        anim = slideHeight(body, from, to, () => { box.classList.remove('is-sliding'); anim = null; });
      }
    });
  });

  /* ---------- スマホのメニュー：「店舗について」の下層ページを「＋」で開閉 ---------- */
  document.querySelectorAll('.drawer__toggle').forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    // 今いるページが下層ページなら、最初から開いておく
    if (panel.querySelector('[aria-current="page"]')) { panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
    let anim = null;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', btn.getAttribute('aria-label').replace(open ? '開く' : '閉じる', open ? '閉じる' : '開く'));
      const from = panel.hidden ? 0 : panel.getBoundingClientRect().height;
      if (anim) anim.cancel();
      panel.hidden = false;
      if (open) {
        const to = panel.getBoundingClientRect().height;
        anim = slideHeight(panel, from, to, () => { anim = null; });
        [...panel.children].forEach((a, i) => fadeUp(a, 40 + i * 50));
      } else {
        anim = slideHeight(panel, from, 0, () => { panel.hidden = true; anim = null; });
        if (!anim) panel.hidden = true; // 動きを減らす設定（アニメーションなし）
      }
    });
  });

  /* ---------- モーダル（<dialog class="modal">） ----------
     [data-modal-open="ID"] で開く。閉じる：×ボタン・[data-modal-close]・Esc・外側（暗い部分）をクリック。フェードして閉じる */
  document.querySelectorAll('[data-modal-open]').forEach((btn) => {
    const dlg = document.getElementById(btn.dataset.modalOpen);
    if (!dlg || typeof dlg.showModal !== 'function') return;
    let timer = 0;
    const close = (after) => {
      if (!dlg.open || dlg.classList.contains('is-closing')) return;
      const done = () => {
        dlg.classList.remove('is-closing');
        dlg.close();
        document.documentElement.classList.remove('is-modal-open');
        if (after) after();
      };
      if (reduceMotion.matches) { done(); return; }
      dlg.classList.add('is-closing');
      clearTimeout(timer);
      timer = setTimeout(done, 300);
    };
    btn.addEventListener('click', () => {
      dlg.classList.remove('is-closing');
      document.documentElement.classList.add('is-modal-open');
      dlg.showModal();
      const body = dlg.querySelector('.modal__body');
      if (body) body.scrollTop = 0;
    });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    // Esc：ブラウザ標準の「すぐ閉じる」を止めてフェードで閉じる
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) { close(); return; } // 外側（暗い部分）
      const c = e.target.closest('[data-modal-close]');
      if (!c) return;
      const href = c.getAttribute('href');
      if (href && href.startsWith('#')) {
        e.preventDefault(); // 閉じ終わってから、ページ内のその場所へ移動
        close(() => requestAnimationFrame(() => { const t = document.querySelector(href); if (t) t.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' }); }));
      } else close();
    });
  });

  /* ---------- アコーディオン（details）：開閉をなめらかに ---------- */
  document.querySelectorAll('.accordion details').forEach((det) => {
    const sum = det.querySelector('summary');
    if (!sum) return;
    let anim = null;
    sum.addEventListener('click', (e) => {
      if (reduceMotion.matches) return; // 動きを減らす設定では標準の開閉
      e.preventDefault();
      const from = det.getBoundingClientRect().height;
      if (anim) anim.cancel();
      if (!det.open || det.classList.contains('is-closing')) {
        det.classList.remove('is-closing');
        det.open = true;
        const to = det.getBoundingClientRect().height;
        anim = slideHeight(det, from, to, () => { anim = null; });
        [...det.children].filter((c) => c !== sum).forEach((c) => fadeUp(c, 60));
      } else {
        det.classList.add('is-closing'); // ＋/− の表示を先に戻す
        const to = sum.getBoundingClientRect().height;
        anim = slideHeight(det, from, to, () => { det.open = false; det.classList.remove('is-closing'); anim = null; });
      }
    });
  });

  /* ---------- Google ドライブの共有フォルダから写真を表示 ----------
     <div data-drive-gallery data-drive-key="APIキー" data-drive-folder="フォルダID"
          data-drive-limit="6" data-drive-size="480" data-drive-alt="代替テキスト">
       （ここに書いた写真は、未設定・読み込み失敗時にそのまま表示される）
     </div>
     data-drive-more="ボタンのID" … 続きを読み込むボタン（ギャラリーページ）
     子要素が <a> の場合は、拡大表示（ライトボックス）用のリンクとして作る */
  const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
  const CACHE_MIN = 10; // 同じ一覧は10分間ブラウザに保存して、APIの呼び出しを減らす
  // 画像URL：公開ファイルを指定幅で配信。表示できない場合はサムネイルURLに切り替える
  const driveImg = (id, w) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
  const driveThumb = (id, w) => `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`;

  /* ---------- ドライブの写真の読み込み（失敗したら少し待って取り直す） ----------
     ドライブの画像は、一度にたくさん頼むと一時的に断られることがある。そこで
     ・同時に読み込むのは DRIVE_PARALLEL 枚まで（順番待ち）
     ・失敗したら URL を変えたり、少し待ったりして DRIVE_RETRY の順に取り直す
     ・読み込み中は「読込中…」、最後までだめなら「画像を読み込めません」の仮の画像を出す */
  const DRIVE_PARALLEL = 4;
  const DRIVE_RETRY = [ // [使うURL, 待つ時間(ms)]
    ['img', 0], ['thumb', 0], ['img', 1500], ['thumb', 3500], ['img', 7000],
  ];
  const placeholder = (text) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#101830"/><text x="200" y="207" fill="#CBB27C" font-size="20" font-family="sans-serif" text-anchor="middle" letter-spacing="3">${text}</text></svg>`);
  const PH_LOADING = placeholder('読込中…');
  const PH_FAILED = placeholder('画像を読み込めません');
  let driveActive = 0;
  const driveQueue = [];
  const driveNext = () => {
    while (driveActive < DRIVE_PARALLEL && driveQueue.length) { driveActive++; driveQueue.shift()(); }
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tryLoad = (src) => new Promise((resolve) => {
    const p = new Image();
    p.decoding = 'async';
    p.onload = () => resolve(p.naturalWidth > 0);
    p.onerror = () => resolve(false);
    p.src = src;
  });
  // id の写真を幅 w で読み込み、成功した URL を返す（だめなら null）
  const loadDrive = (id, w) => new Promise((resolve) => {
    driveQueue.push(async () => {
      let ok = null;
      for (let i = 0; i < DRIVE_RETRY.length && !ok; i++) {
        const [kind, ms] = DRIVE_RETRY[i];
        if (ms) await wait(ms);
        const src = kind === 'img' ? driveImg(id, w) : driveThumb(id, w) + (i > 1 ? `&r=${i}` : '');
        if (await tryLoad(src)) ok = src;
      }
      driveActive--;
      driveNext();
      resolve(ok);
    });
    driveNext();
  });
  // <img> にドライブの写真を入れる：まず「読込中…」、画面に近づいたら読み込み（失敗時は取り直し → だめなら「画像を読み込めません」）
  const lazyDrive = (img, id, size) => {
    img.src = PH_LOADING;
    img.classList.add('is-ph');
    const start = () => loadDrive(id, size).then((src) => {
      img.src = src || PH_FAILED;
      img.classList.remove('is-ph'); // 失敗時の「画像を読み込めません」は明滅させない
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '400px 0px' });
      io.observe(img);
    } else start();
  };

  // フォルダの写真を一覧で取得し、並べ替えて返す（1回の呼び出しで最大1000枚。それ以上は続けて取得）。
  // 並び順：① 最初に並べる写真（pinned：site.config.mjs の galleryPinned と同じ名前のファイル、その順）
  //         ② 残りを新しい順。日付は、ファイル名が「撮影日-時刻」（20221224-112206-01.jpg など）ならその日時、
  //            そうでなければドライブに入れた日時（まとめてアップロードしても撮影日の順に並ぶ）
  // 代替テキスト：pinned の文言 → ドライブの「説明」欄 → 「52番街の写真（2022年12月）」（名前に日付があるとき）
  const nameDate = (name) => {
    const m = /^(\d{4})(\d{2})(\d{2})[-_](\d{2})(\d{2})(\d{2})/.exec(name || '');
    return m ? { t: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), y: m[1], mo: +m[2] } : null;
  };
  async function listDriveImages(key, folder, pinnedJson) {
    let pinned = [];
    try { pinned = JSON.parse(pinnedJson || '[]'); } catch (e) { /* 書式が違うときは使わない */ }
    const cacheKey = `drive:${folder}`;
    let files = null;
    try {
      const hit = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (hit && Date.now() - hit.t < CACHE_MIN * 60000) files = hit.files;
    } catch (e) { /* 保存できない環境では毎回取得 */ }
    if (!files) {
      files = [];
      let pageToken = '';
      do {
        const params = new URLSearchParams({
          q: `'${folder}' in parents and mimeType contains 'image/' and trashed = false`,
          key,
          pageSize: '1000',
          fields: 'nextPageToken,files(id,name,description,createdTime)',
        });
        if (pageToken) params.set('pageToken', pageToken);
        const res = await fetch(`${DRIVE_API}?${params}`);
        if (!res.ok) throw new Error(`Drive API ${res.status}`);
        const data = await res.json();
        files.push(...(data.files || []));
        pageToken = data.nextPageToken || '';
      } while (pageToken);
      try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), files })); } catch (e) { /* noop */ }
    }
    const base = (n) => (n || '').replace(/\.\w+$/, '');
    const pinIndex = new Map(pinned.map((p, i) => [p.n, i]));
    return files.map((f) => {
      const d = nameDate(f.name);
      const pin = pinIndex.has(base(f.name)) ? pinIndex.get(base(f.name)) : -1;
      const alt = (pin >= 0 && pinned[pin].alt) || (f.description || '').trim() || (d ? `52番街の写真（${d.y}年${d.mo}月）` : '');
      return { ...f, alt, pin, time: d ? d.t : Date.parse(f.createdTime) || 0 };
    }).sort((a, b) => {
      if (a.pin >= 0 || b.pin >= 0) return (a.pin < 0 ? 1e9 : a.pin) - (b.pin < 0 ? 1e9 : b.pin);
      return b.time - a.time || (b.name || '').localeCompare(a.name || ''); // 同じ日時（同じ投稿の複数枚）は名前の逆順
    });
  }

  function driveItem(file, box) {
    const size = Number(box.dataset.driveSize) || 480;
    const img = document.createElement('img');
    lazyDrive(img, file.id, size);
    // 代替テキスト（listDriveImages で決めたもの）。なければ共通の文言
    img.alt = file.alt || box.dataset.driveAlt || '52番街の写真';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = size;
    img.height = size;
    if (!box.hasAttribute('data-lightbox')) return img;
    const a = document.createElement('a');
    a.href = driveImg(file.id, 1600);
    a.dataset.driveId = file.id; // 拡大表示でも失敗時に取り直せるように
    a.className = 'photo-grid__item';
    a.appendChild(img);
    return a;
  }

  document.querySelectorAll('[data-drive-gallery]').forEach(async (box) => {
    const { driveKey: key, driveFolder: folder } = box.dataset;
    if (!key || !folder) return; // 未設定：HTMLの写真のまま
    const limit = Number(box.dataset.driveLimit) || 48;
    const more = box.dataset.driveMore ? document.getElementById(box.dataset.driveMore) : null;
    let shownCount = 0;
    const load = async () => {
      box.setAttribute('aria-busy', 'true');
      try {
        const all = await listDriveImages(key, folder, box.dataset.drivePinned);
        const files = all.slice(shownCount, shownCount + limit);
        if (!shownCount) {
          if (!files.length) return; // フォルダが空：HTMLの写真のまま
          box.replaceChildren();
        }
        files.forEach((f) => box.appendChild(driveItem(f, box)));
        shownCount += files.length;
        if (more) more.hidden = shownCount >= all.length;
      } catch (e) {
        console.warn('[drive gallery]', e); // 失敗時：HTMLの写真のまま
      } finally {
        box.removeAttribute('aria-busy');
      }
    };
    if (more) more.addEventListener('click', load);
    load();
  });

  /* ---------- ギャラリー：スクロールに合わせて続きを読み込む ----------
     [data-gallery] … 最初の数枚はページに書き出し済み。「もっと見る」ボタン（.gallery-more）を押したら
     data-page-size 枚ずつ追加する。写真の出どころは2通り：
       ・Google ドライブ（data-drive-key と data-drive-folder があるとき）… 共有フォルダを新しい順に
       ・それ以外 … ビルド時に作る一覧 data-gallery-src（gallery.json）
     「もっと見る」ボタンで pageSize 枚ずつ読み込み、最後まで出したらボタンを消す */
  const galleryEl = document.querySelector('[data-gallery]');
  if (galleryEl) {
    const pageSize = Number(galleryEl.dataset.pageSize) || 24;
    const base = galleryEl.dataset.galleryBase || '';
    const moreBtn = document.querySelector('.gallery-more'); // 「もっと見る」ボタン
    const statusEl = document.querySelector('.gallery-status');
    const countEl = document.querySelector('[data-gallery-count]');
    const { driveKey, driveFolder } = galleryEl.dataset;
    let shown = galleryEl.querySelectorAll('.photo-grid__item').length;
    let finished = false;
    let loading = false;
    let next; // () => Promise<{ items: [{thumb, large, alt, fallback?}], done }>

    // 書き出し済みの写真の一覧（gallery.json）から続きを出す
    let list = null;
    const localNext = async () => {
      if (!list) {
        const res = await fetch(galleryEl.dataset.gallerySrc);
        if (!res.ok) throw new Error(`gallery.json ${res.status}`);
        list = await res.json();
      }
      const items = list.slice(shown, shown + pageSize).map((it) => ({
        thumb: base + it.t, large: base + it.l, alt: it.alt,
      }));
      return { items, done: shown + items.length >= list.length };
    };
    if (driveKey && driveFolder) {
      // ドライブ：書き出し済みの写真は置き換える。一覧が取れない・空のときは、書き出し済みの写真の一覧に切り替える
      let all = null;
      next = async () => {
        if (!all) {
          try {
            all = await listDriveImages(driveKey, driveFolder, galleryEl.dataset.drivePinned);
          } catch (e) {
            console.warn('[gallery] drive', e);
            all = [];
          }
          if (!all.length) { next = localNext; return { items: [], done: false }; }
          // 書き出し済みの写真をドライブの写真に置き換え、枚数もドライブの枚数に
          galleryEl.replaceChildren();
          shown = 0;
          if (countEl) countEl.textContent = `全${all.length}枚`;
        }
        const items = all.slice(shown, shown + pageSize).map((f) => ({
          driveId: f.id, // 一覧の写真は lazyDrive で読み込む（失敗時の取り直し・仮の画像つき）
          large: driveImg(f.id, 1600),
          alt: f.alt || '52番街の写真',
        }));
        return { items, done: shown + items.length >= all.length };
      };
    } else {
      next = localNext;
    }

    const append = (items) => {
      const frag = document.createDocumentFragment();
      items.forEach((it, i) => {
        const a = document.createElement('a');
        a.className = 'photo-grid__item is-new';
        a.href = it.large;
        a.style.setProperty('--gd', `${Math.min(i * 40, 600)}ms`); // 少しずつ時間差で出す
        const img = document.createElement('img');
        img.alt = it.alt;
        img.width = 600;
        img.height = 600;
        img.decoding = 'async';
        if (it.driveId) {
          a.dataset.driveId = it.driveId;
          lazyDrive(img, it.driveId, 600);
        } else {
          // 書き出し済みの写真：失敗したら1回だけ少し待って取り直し、だめなら「画像を読み込めません」
          img.src = it.thumb;
          img.loading = 'lazy';
          img.addEventListener('error', () => {
            if (img.dataset.retry) { img.src = PH_FAILED; return; }
            img.dataset.retry = '1';
            setTimeout(() => { img.src = `${it.thumb}${it.thumb.includes('?') ? '&' : '?'}r=1`; }, 1500);
          });
        }
        a.appendChild(img);
        frag.appendChild(a);
      });
      galleryEl.appendChild(frag);
      shown += items.length;
    };

    const setStatus = (text) => { if (statusEl) statusEl.textContent = text; };
    const finish = () => {
      finished = true;
      setStatus('');
      if (moreBtn) moreBtn.hidden = true; // 全部出したらボタンを消す
    };

    const loadMore = async () => {
      if (loading || finished) return;
      loading = true;
      setStatus('読み込み中…');
      if (moreBtn) moreBtn.disabled = true;
      try {
        const { items, done } = await next();
        append(items);
        if (done) { finish(); return; }
        setStatus('');
        if (moreBtn) moreBtn.hidden = false;
      } catch (e) {
        console.warn('[gallery]', e);
        setStatus('写真を読み込めませんでした。');
        if (moreBtn) moreBtn.hidden = false; // もう一度押せるように残す
        return;
      } finally {
        loading = false;
        if (moreBtn) moreBtn.disabled = false;
      }
    };

    // 「もっと見る」ボタンで続きを読み込む（書き出し済みの分より多くあるときだけボタンを出す）
    if (moreBtn) {
      moreBtn.addEventListener('click', loadMore);
      const total = countEl ? Number((countEl.textContent.match(/\d+/) || [0])[0]) : 0;
      if (!(driveKey && driveFolder) && total > shown) moreBtn.hidden = false;
    }
    // ドライブのときは最初の分をすぐ読み込む（書き出し済みの写真と入れ替える）
    if (driveKey && driveFolder) loadMore();
  }

  /* ---------- 過去のライブ：チャンネルの最近の動画（YouTube） ----------
     ふだんは build.mjs がビルド時に取得して書き出した動画を表示する。
     site.config.mjs の youtube.apiKey（YouTube Data API v3）が入っていれば、ページを開くたびに最新の動画に入れ替える。
     失敗したとき（キーの制限・回数の上限など）は、書き出してある動画のまま */
  document.querySelectorAll('[data-youtube-archive]').forEach(async (box) => {
    const key = box.dataset.ytKey;
    const channel = box.dataset.ytChannel;
    if (!key || !channel) return;
    const count = Number(box.dataset.ytCount) || 3;
    const exclude = box.dataset.ytExclude ? new RegExp(box.dataset.ytExclude) : null;
    try {
      // チャンネルのアップロード一覧（UC… → UU…）を新しい順に取得（1回あたり割り当て1ユニット）
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=25&playlistId=UU${channel.slice(2)}&key=${encodeURIComponent(key)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`YouTube API ${res.status}`);
      const data = await res.json();
      const list = (data.items || [])
        .map((it) => ({ id: it.snippet?.resourceId?.videoId, title: it.snippet?.title || '', published: it.snippet?.publishedAt || '' }))
        .filter((v) => v.id && !/^(Private|Deleted) video$/.test(v.title) && !(exclude && exclude.test(v.title)))
        .slice(0, count);
      if (!list.length) return;
      box.replaceChildren(...list.map((v) => {
        // build.mjs の ytCard と同じ形
        const a = document.createElement('a');
        a.href = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
        a.className = 'stack-s plain-link';
        a.target = '_blank'; // YouTube は別タブで開く
        a.rel = 'noopener';
        const wrap = document.createElement('span');
        wrap.className = 'video';
        const img = document.createElement('img');
        Object.assign(img, { className: 'media ar-16-9', src: `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg`, alt: '', width: 480, height: 270, loading: 'lazy', decoding: 'async' });
        wrap.appendChild(img);
        const text = document.createElement('span');
        text.className = 'text';
        text.textContent = v.title.replace(/^【52番街】\s*/, '');
        a.append(wrap, text);
        const d = new Date(v.published);
        if (!isNaN(d)) {
          const date = document.createElement('span');
          date.className = 'small';
          date.textContent = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} 公開`;
          a.appendChild(date);
        }
        return a;
      }));
    } catch (e) {
      console.warn('過去のライブ：YouTube から取得できませんでした', e);
    }
  });

  /* ---------- Google カレンダー（ライブスケジュール・営業カレンダー） ----------
     data-cal-id="カレンダーID" data-cal-key="APIキー" の両方が入っていれば、Google カレンダーの予定を表示する。
     data-cal-id が空のあいだは、data-cal-sample の仮の予定（assets/calendar/sample.json）を表示する。
     ・live/index.html の data-cal-live  … 予定を公演の一覧として月ごとに表示
     ・news/index.html の data-cal-month … 休業日・イベント日を月表示
     読み込み失敗のときは、HTML に書いてある内容のまま。予定の書き方は README.md を参照 */
  const CAL_RANGE = 12; // 前後に移動できる月数
  const CAL_TYPES = { closed: '休業', disco: 'Disco Night', premium: 'Premium Friday', live: 'ライブ' };
  const CAL_WEEK = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const calToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の今日
  const calAdd = (ymd, days) => new Date(Date.parse(`${ymd}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
  const calDow = (ymd) => new Date(`${ymd}T00:00:00Z`).getUTCDay();
  const calMonth = (offset) => { // 今月から offset か月後の「YYYY-MM」
    const [y, m] = calToday().split('-').map(Number);
    return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
  };
  const calUrl = (v) => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } };
  const calEl = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  // 数字（時刻・金額）だけ明朝体にして入れる
  const calNum = (node, text) => {
    text.split(/(\d[\d,:〜~–-]*円?)/).forEach((t) => { if (t) node.append(/^\d/.test(t) ? calEl('span', 'n-m', t) : t); });
    return node;
  };
  // 説明欄（Google カレンダーは HTML で返すことがある）を行ごとの文字にする
  const calLines = (html) => {
    const doc = new DOMParser().parseFromString(html.replace(/\r?\n/g, '<br>'), 'text/html');
    doc.querySelectorAll('a[href]').forEach((a) => { if (!/^https?:/.test(a.textContent.trim())) a.append(` ${a.getAttribute('href')}`); });
    doc.querySelectorAll('br').forEach((n) => n.replaceWith('\n'));
    doc.querySelectorAll('p, div, li').forEach((n) => n.append('\n'));
    return doc.body.textContent.split('\n').map((l) => l.trim()).filter(Boolean);
  };
  const calParse = (ev) => {
    const allDay = !!ev.start.date;
    const start = allDay ? ev.start.date : ev.start.dateTime.slice(0, 10);
    const o = { title: ev.summary, start, end: allDay ? calAdd(ev.end.date, -1) : start, prices: [], text: [], type: '', image: '', ticket: '', label: '', time: '' };
    if (!allDay) o.time = `${ev.start.dateTime.slice(11, 16)}〜${ev.end.dateTime.slice(11, 16)}`;
    calLines(ev.description || '').forEach((line) => {
      const m = line.match(/^(種別|時間|料金|画像|チケット|ラベル)\s*[:：]\s*(.+)$/);
      if (!m) { o.text.push(line); return; }
      const v = m[2].trim();
      if (m[1] === '料金') o.prices.push(v);
      else o[{ 種別: 'type', 時間: 'time', 画像: 'image', チケット: 'ticket', ラベル: 'label' }[m[1]]] = v;
    });
    // 種別：説明欄の「種別」があればそれを、なければタイトルから判断する
    const kind = o.type || o.title;
    o.type = /休業|定休|休み|貸切/.test(kind) ? 'closed' : /disco|ディスコ/i.test(kind) ? 'disco' : /premium|プレミアム/i.test(kind) ? 'premium' : 'live';
    return o;
  };
  const calReady = (box) => (box.dataset.calId && box.dataset.calKey) || box.dataset.calSample;
  const calCache = new Map(); // 一度見た月は取り直さない
  const calLoad = (box, ym) => {
    if (!calCache.has(ym)) {
      const [y, m] = ym.split('-').map(Number);
      const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
      const q = new URLSearchParams({
        key: box.dataset.calKey, timeMin: `${ym}-01T00:00:00+09:00`, timeMax: `${next}-01T00:00:00+09:00`,
        timeZone: 'Asia/Tokyo', singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
        fields: 'accessRole,items(summary,description,start,end,status)',
      });
      const url = box.dataset.calId ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(box.dataset.calId)}/events?${q}` : box.dataset.calSample;
      calCache.set(ym, fetch(url)
        .then((res) => { if (!res.ok) throw new Error(`Calendar API ${res.status}`); return res.json(); })
        .then((data) => {
          // 公開設定が「予定あり／なし」だけだとタイトルが読めない → HTML の内容のままにする
          if (data.accessRole === 'freeBusyReader') throw new Error('カレンダーの公開設定が「予定の表示（すべての予定の詳細）」になっていません');
          return data;
        })
        .then((data) => (data.items || []).filter((e) => e.status !== 'cancelled' && e.summary && e.start && e.end).map(calParse)
          .filter((e) => e.start.slice(0, 7) <= ym && e.end.slice(0, 7) >= ym)) // 仮の予定は全部の月が入っているので、この月の分だけにする

        .catch((e) => { calCache.delete(ym); throw e; }));
    }
    return calCache.get(ym);
  };
  // 月送り：render(月, 予定) を呼ぶ。最初の月が読めたときだけ onReady で表示を切り替える
  const calPager = async (box, nav, render, onReady) => {
    const [prev, next] = ['prev', 'next'].map((k) => nav.querySelector(`[data-cal-${k}]`));
    const label = nav.querySelector('.month__label');
    let offset = 0, token = 0;
    const show = async (to) => {
      const my = ++token;
      const ym = calMonth(to);
      const events = await calLoad(box, ym);
      if (my !== token) return; // 続けて押されたときは最後の月だけ表示する
      offset = to;
      label.textContent = ym.replace('-', '.');
      prev.disabled = offset <= -CAL_RANGE;
      next.disabled = offset >= CAL_RANGE;
      render(ym, events);
    };
    const move = (d) => show(offset + d).catch((e) => {
      console.warn('Google カレンダーから取得できませんでした', e);
      label.textContent = '読込エラー';
    });
    try {
      await show(0);
    } catch (e) {
      console.warn('Google カレンダーから取得できませんでした', e);
      return;
    }
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    label.setAttribute('aria-live', 'polite');
    prev.hidden = next.hidden = false;
    if (onReady) onReady();
  };

  // 公演の一覧（live/index.html に書いてある .live-item と同じ形）
  const calImages = new URL('../images/', document.querySelector('script[src*="main.js"]').src).href;
  const calImage = (ev) => {
    const img = calEl('img', 'live-item__img media ar-4-5');
    const none = () => { img.onerror = null; img.classList.add('live-item__img--none'); img.src = `${calImages}logo-white.png`; img.alt = ''; };
    Object.assign(img, { width: 220, height: 275, loading: 'lazy', alt: `${ev.title}のフライヤー` });
    const drive = /drive\.google\.com/.test(ev.image) && ev.image.match(/(?:\/d\/|[?&]id=)([\w-]+)/);
    if (drive) {
      img.onerror = () => { img.onerror = none; img.src = driveThumb(drive[1], 600); };
      img.src = driveImg(drive[1], 600);
    } else {
      const src = calUrl(ev.image) || (/^[\w.-]+\.(jpe?g|png|webp)$/i.test(ev.image) ? calImages + ev.image : '');
      if (!src) { none(); return img; }
      img.onerror = none;
      img.src = src;
    }
    return img;
  };
  const calLiveItem = (ev) => {
    const item = calEl('article', 'live-item');
    item.dataset.cat = ev.type + (ev.prices.some((p) => p.includes('学生')) ? ' student' : '');
    const date = calEl('div', 'live-item__date');
    date.append(calEl('span', 'date date--l', `${+ev.start.slice(5, 7)}.${+ev.start.slice(8)}`), calEl('span', 'small', CAL_WEEK[calDow(ev.start)]));
    const body = calEl('div', 'stack-s');
    const past = ev.end < calToday();
    const label = past ? '終了しました' : ev.label;
    if (label) body.append(calEl('span', 'chip self-start', label));
    body.append(calEl('h3', 'title', ev.title));
    ev.text.forEach((t) => body.append(calEl('p', 'small', t)));
    if (ev.time) body.append(calNum(calEl('p', 'small'), ev.time));
    const price = calEl('div', 'live-item__price');
    ev.prices.forEach((p) => price.append(calNum(calEl('p', p.startsWith('当日') ? 'small' : ''), p)));
    const ticket = calUrl(ev.ticket);
    if (ticket && !past) {
      const a = calEl('a', 'btn btn-gold', 'チケット購入');
      Object.assign(a, { href: ticket, target: '_blank', rel: 'noopener' });
      price.append(a);
    }
    item.append(date, calImage(ev), body, price);
    return item;
  };
  document.querySelectorAll('[data-cal-live]').forEach((list) => {
    if (!calReady(list)) return;
    const empty = list.querySelector('[data-empty]');
    calPager(list, document.querySelector('[data-cal-nav="live"]'), (ym, events) => {
      list.replaceChildren(...events.filter((e) => e.type !== 'closed').map(calLiveItem), empty);
      list.dispatchEvent(new Event('list:updated')); // 選んでいる絞り込みをかけ直す
    });
  });

  // 営業カレンダー（月表示）。data-cal-closed … 毎週の定休日（0=日 … 6=土、複数は「0,1」）
  document.querySelectorAll('[data-cal-month]').forEach((box) => {
    if (!calReady(box)) return;
    const regular = (box.dataset.calClosed || '').split(',').filter(Boolean).map(Number);
    calPager(box, box.querySelector('[data-cal-nav]'), (ym, events) => {
      const first = `${ym}-01`;
      const today = calToday();
      const rows = [];
      for (let d = calAdd(first, -calDow(first)); d.slice(0, 7) <= ym; d = calAdd(d, 7)) {
        const tr = calEl('tr');
        for (let i = 0; i < 7; i++) {
          const day = calAdd(d, i);
          const td = calEl('td');
          tr.append(td);
          if (day.slice(0, 7) !== ym) continue;
          td.append(calEl('span', 'cal__day', String(+day.slice(8))));
          if (day === today) { td.classList.add('is-today'); td.setAttribute('aria-current', 'date'); }
          const todays = events.filter((e) => e.start <= day && day <= e.end);
          // 定休日でも、イベントやライブがあれば「定休日」は出さない
          if (!todays.length && regular.includes(i)) todays.push({ type: 'closed', title: '定休日' });
          if (todays.some((e) => e.type === 'closed')) td.classList.add('is-closed');
          todays.forEach((e) => {
            const tag = calEl(e.type === 'closed' ? 'span' : 'a', `cal__ev cal__ev--${e.type === 'closed' ? 'closed' : 'live'}`);
            if (e.type !== 'closed') tag.href = '../live/#schedule';
            tag.title = e.title;
            // スマホでは短い表示（.cal__short）に切り替え、くわしくは下の一覧で見せる
            tag.append(calEl('span', 'cal__full', e.title), calEl('span', 'cal__short', e.type === 'closed' ? '休' : '♪'));
            td.append(tag);
          });
        }
        rows.push(tr);
      }
      box.querySelector('tbody').replaceChildren(...rows);
      box.querySelector('[data-cal-list]').replaceChildren(...events.map((e) => {
        const md = (s) => `${+s.slice(5, 7)}/${+s.slice(8)}`;
        const li = calEl('li');
        li.append(calEl('span', 'n-m', md(e.start) + (e.end > e.start ? `〜${md(e.end)}` : '')), calEl('span', e.type === 'closed' ? 'tag-strong' : 'tag', CAL_TYPES[e.type]), calEl('span', '', e.title));
        return li;
      }));
    }, () => {
      document.querySelectorAll('[data-cal-only]').forEach((n) => { n.hidden = false; });
      if (location.hash === '#calendar') document.getElementById('calendar').scrollIntoView();
    });
  });

  /* ---------- 写真の拡大表示（ライトボックス） ---------- */
  const lightbox = document.getElementById('lightbox');
  if (lightbox && typeof lightbox.showModal === 'function') {
    // 写真は2枚の <img> を重ね、読み込み（デコード）が済んでから入れ替えてクロスフェードする（途中まで描かれた写真を見せない）
    const imgs = [...lightbox.querySelectorAll('.lightbox__img')];
    const lbCap = lightbox.querySelector('.lightbox__caption');
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let list = [];
    let index = 0;
    let cur = 0; // 今見えている <img> の番号（0 / 1）
    let token = 0; // 速く連打されたときは最後の操作だけ反映する
    const ready = (img) => (img.decode ? img.decode() : Promise.resolve()).catch(() => {});
    // 閉じるボタンの上端を、表示中の写真の上端にそろえる（写真は枠の中で縦横比を保って中央に置かれる）
    const closeBtn = lightbox.querySelector('.lightbox__close');
    const alignClose = () => {
      const img = imgs[cur];
      const st = img.parentElement.getBoundingClientRect();
      const nw = img.naturalWidth, nh = img.naturalHeight;
      if (!nw || !nh || !st.height) return;
      const k = Math.min(st.width / nw, st.height / nh);
      const top = st.top + (st.height - nh * k) / 2 - lightbox.getBoundingClientRect().top;
      closeBtn.style.top = `${Math.max(8, Math.round(top))}px`;
    };
    window.addEventListener('resize', () => { if (lightbox.open) alignClose(); });
    // 開くときの写真の拡大アニメーション（lb-zoom）が終わったら、もう一度そろえる
    lightbox.addEventListener('animationend', (e) => { if (e.target.classList.contains('lightbox__stage')) alignClose(); });
    // 写真を入れる：ドライブの写真は、失敗したら取り直し（それでもだめなら「画像を読み込めません」）
    const setSrc = async (img, a) => {
      if (!a.dataset.driveId) { img.src = a.href; return; }
      img.src = a.href;
      await ready(img);
      if (img.naturalWidth > 0) return;
      const src = await loadDrive(a.dataset.driveId, 1600);
      img.src = src || PH_FAILED;
    };
    const preload = (i) => {
      const a = list[(i + list.length) % list.length];
      if (a) { const p = new Image(); p.decoding = 'async'; p.src = a.href; }
    };
    const LB_LOADING_DELAY = 200; // この時間（ms）たっても次の写真が出なければ「読込中…」にする
    const show = (i, dir = 1, instant = false) => {
      index = (i + list.length) % list.length;
      const a = list[index];
      const thumb = a.querySelector('img');
      const t = ++token;
      const next = imgs[1 - cur];
      const prev = imgs[cur];
      lightbox.style.setProperty('--lb-dir', dir);
      lbCap.textContent = `${index + 1} / ${list.length}`;
      // 入ってくる写真を、アニメーションなしで開始位置（進む向きの少し先・透明）に置いてから読み込む
      next.classList.add('no-anim');
      next.classList.remove('is-current', 'is-leaving');
      next.alt = thumb ? thumb.alt : '';
      // 読み込みに時間がかかるときは、今の写真を「読込中…」に替えて、押したことが分かるようにする（読み込めたら入れ替え）
      let loaded = false;
      const phTimer = setTimeout(() => {
        if (loaded || t !== token || prev.src === PH_LOADING) return;
        prev.src = PH_LOADING;
        prev.alt = '読込中';
        prev.classList.add('is-ph', 'is-current'); // 開いた直後は見えていないので、見える状態にする
        prev.classList.remove('is-leaving');
        ready(prev).then(alignClose);
      }, LB_LOADING_DELAY);
      setSrc(next, a).then(() => ready(next)).then(() => {
        loaded = true;
        clearTimeout(phTimer);
        if (t !== token) return;
        next.classList.remove('is-ph');
        prev.classList.remove('is-ph'); // 明滅を止めてからフェードアウト
        void next.offsetWidth; // 開始位置を確定させてから動かす
        if (!instant) next.classList.remove('no-anim');
        next.classList.add('is-current');
        next.removeAttribute('aria-hidden');
        prev.classList.toggle('no-anim', instant);
        prev.classList.remove('is-current');
        prev.classList.add('is-leaving');
        prev.setAttribute('aria-hidden', 'true');
        cur = 1 - cur;
        alignClose();
        if (instant) requestAnimationFrame(() => next.classList.remove('no-anim'));
        preload(index + dir); // 次に開きそうな写真を先に読んでおく
      });
    };
    const open = (i) => {
      lightbox.classList.remove('is-closing');
      imgs.forEach((im) => { im.classList.add('no-anim'); im.classList.remove('is-current', 'is-leaving', 'is-ph'); });
      imgs[cur].src = PH_LOADING; // 前に見た写真が残らないように（見えない状態。時間がかかれば show が「読込中…」を出す）
      show(i, 1, true);
      lightbox.showModal();
      preload(i - 1);
    };
    // 閉じる：フェードアウトしてから閉じる（Esc キーでも同じ）
    let closing = 0;
    const close = () => {
      if (!lightbox.open || lightbox.classList.contains('is-closing')) return;
      if (reduce) { lightbox.close(); return; }
      lightbox.classList.add('is-closing');
      clearTimeout(closing);
      closing = setTimeout(() => { lightbox.classList.remove('is-closing'); lightbox.close(); }, 300);
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-lightbox] a');
      if (!a) return;
      e.preventDefault();
      list = [...a.closest('[data-lightbox]').querySelectorAll('a')];
      open(list.indexOf(a));
    });
    lightbox.querySelector('[data-lb="close"]').addEventListener('click', close);
    lightbox.querySelector('[data-lb="prev"]').addEventListener('click', () => show(index - 1, -1));
    lightbox.querySelector('[data-lb="next"]').addEventListener('click', () => show(index + 1, 1));
    lightbox.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox || e.target.classList.contains('lightbox__stage')) close(); });
    lightbox.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); } // ブラウザ標準の「すぐ閉じる」を止めてフェードで閉じる
      if (e.key === 'ArrowLeft') show(index - 1, -1);
      if (e.key === 'ArrowRight') show(index + 1, 1);
    });
    // スマホ：左右にスワイプで切り替え
    let sx = null, sy = 0;
    lightbox.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lightbox.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }, { passive: true });
  }
})();
